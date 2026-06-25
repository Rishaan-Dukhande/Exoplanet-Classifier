"""Exoplanet Classification System — Python backend.

Loads the Keras CNN trained on Kepler/TESS light curves and serves predictions.
All model files are loaded through model_setup.paths, never by raw path.
"""
import os

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")

import logging
from typing import List, Optional

import numpy as np
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from pydantic import BaseModel

import model_setup

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("exo-api")

SEQ_LEN = 3197
PLOT_POINTS = 700

# --- Lazy-loaded model + data ---------------------------------------------
_model = None
_npz = None
_samples_cache = None


def _load_npz():
    global _npz
    if _npz is None:
        _npz = np.load(model_setup.paths["sample_lightcurves.npz"], allow_pickle=True)
    return _npz


def get_model():
    global _model
    if _model is None:
        import tensorflow as tf

        logger.info("Loading Keras model...")
        _model = tf.keras.models.load_model(model_setup.paths["cnn_exoplanets.keras"])
        logger.info("Model loaded. input=%s output=%s", _model.input_shape, _model.output_shape)
    return _model


def _downsample(series: np.ndarray, points: int = PLOT_POINTS) -> List[float]:
    series = np.asarray(series, dtype=np.float64).ravel()
    n = series.shape[0]
    if n <= points:
        return [float(x) for x in series]
    idx = np.linspace(0, n - 1, points).astype(int)
    return [float(x) for x in series[idx]]


def _zscore(series: np.ndarray) -> np.ndarray:
    series = np.asarray(series, dtype=np.float64).ravel()
    std = series.std()
    if std == 0 or np.isnan(std):
        std = 1.0
    return (series - series.mean()) / std


def _curated_indices(labels: np.ndarray):
    """Pick a curated, interleaved set of real samples: all positives + several negatives."""
    pos = np.where(labels == 1)[0].tolist()
    neg = np.where(labels == 0)[0].tolist()
    rng = np.random.default_rng(42)
    rng.shuffle(neg)
    chosen_neg = neg[: max(7, 12 - len(pos))]
    # Interleave so the list isn't all-positive-then-all-negative
    ordered = []
    p, n = list(pos), list(chosen_neg)
    while p or n:
        if n:
            ordered.append(("neg", n.pop(0)))
        if p:
            ordered.append(("pos", p.pop(0)))
        if n:
            ordered.append(("neg", n.pop(0)))
    return ordered


def build_samples():
    global _samples_cache
    if _samples_cache is not None:
        return _samples_cache
    d = _load_npz()
    raw = d["raw"]
    labels = d["labels"]
    ordered = _curated_indices(labels)
    samples = []
    for kind, i in ordered:
        true_label = "Exoplanet" if labels[i] == 1 else "Non-Exoplanet"
        samples.append(
            {
                "id": f"KIC-{int(i):04d}",
                "_idx": int(i),
                "trueLabel": true_label,
                "flux": _downsample(raw[i]),
            }
        )
    _samples_cache = samples
    return samples


# --- Universe / sky map ----------------------------------------------------
# The dataset ships only light curves + labels (no sky coordinates or
# distances). These are real Kepler targets, which physically lie in Kepler's
# field of view in the Cygnus-Lyra region. We place each star deterministically
# within that real field and assign a representative distance within Kepler's
# real target range. Positions/distances are illustrative, not measured.
KEPLER_RA_CENTER = 290.67   # degrees (~19h 22m 40s)
KEPLER_DEC_CENTER = 44.5    # degrees
KEPLER_FIELD_RADIUS = 7.5   # degrees (approx)

_universe_cache = None


def _index_from_id(sample_id: str):
    try:
        return int(str(sample_id).split("-")[-1])
    except (ValueError, AttributeError):
        return None


def build_universe():
    global _universe_cache
    if _universe_cache is not None:
        return _universe_cache
    d = _load_npz()
    labels = d["labels"]
    n = int(labels.shape[0])
    rng = np.random.default_rng(2026)
    # Distribute deterministically within a disk around the real field center.
    theta = rng.uniform(0, 2 * np.pi, n)
    radius = KEPLER_FIELD_RADIUS * np.sqrt(rng.uniform(0, 1, n))
    ra = KEPLER_RA_CENTER + (radius * np.cos(theta)) / np.cos(np.deg2rad(KEPLER_DEC_CENTER))
    dec = KEPLER_DEC_CENTER + radius * np.sin(theta)
    # Representative distances (light years), log-uniform across Kepler's range.
    dist = np.power(10.0, rng.uniform(np.log10(300), np.log10(3000), n))
    stars = []
    for i in range(n):
        stars.append(
            {
                "id": f"KIC-{i:04d}",
                "trueLabel": "Exoplanet" if labels[i] == 1 else "Non-Exoplanet",
                "ra": round(float(ra[i]), 4),
                "dec": round(float(dec[i]), 4),
                "distanceLy": int(round(float(dist[i]))),
            }
        )
    _universe_cache = {
        "stars": stars,
        "field": {
            "name": "Kepler Prime Field",
            "constellation": "Cygnus / Lyra",
            "raCenter": KEPLER_RA_CENTER,
            "decCenter": KEPLER_DEC_CENTER,
            "radiusDeg": KEPLER_FIELD_RADIUS,
            "starCount": n,
            "exoplanetCount": int((labels == 1).sum()),
            "note": (
                "Star positions are representative placements within Kepler's real "
                "field of view (Cygnus/Lyra), and distances are illustrative estimates "
                "within Kepler's typical target range. This dataset provides light "
                "curves and classification labels only, not measured coordinates."
            ),
        },
    }
    return _universe_cache


def _model_input_for_index(idx: int) -> np.ndarray:
    d = _load_npz()
    mi = d["model_input"][idx]  # (3197, 1) already preprocessed
    return np.asarray(mi, dtype=np.float32)[np.newaxis, ...]


def _model_input_from_flux(flux: List[float]) -> np.ndarray:
    arr = np.asarray(flux, dtype=np.float64).ravel()
    if arr.shape[0] != SEQ_LEN:
        # Resample to the required length so arbitrary uploads still run.
        x_old = np.linspace(0, 1, arr.shape[0])
        x_new = np.linspace(0, 1, SEQ_LEN)
        arr = np.interp(x_new, x_old, arr)
    norm = _zscore(arr).astype(np.float32)
    return norm[np.newaxis, :, np.newaxis]


def _predict_array(x: np.ndarray):
    model = get_model()
    out = np.asarray(model.predict(x, verbose=0))
    out = out.reshape(out.shape[0], -1)
    if out.shape[1] == 1:
        prob = float(out[0, 0])
    else:
        # softmax over classes; class 1 == exoplanet
        prob = float(out[0, -1])
    prob = max(0.0, min(1.0, prob))
    is_exo = prob >= 0.5
    label = "Exoplanet" if is_exo else "Non-Exoplanet"
    confidence = prob if is_exo else 1.0 - prob
    return label, confidence, prob


# --- API -------------------------------------------------------------------
app = FastAPI(title="Exoplanet Classification API")


class PredictRequest(BaseModel):
    id: Optional[str] = None
    flux: Optional[List[float]] = None


@app.get("/exo-api/health")
def health():
    return {"status": "ok"}


@app.get("/exo-api/samples")
def samples():
    items = [{k: v for k, v in s.items() if not k.startswith("_")} for s in build_samples()]
    return {"samples": items}


@app.get("/exo-api/universe")
def universe():
    return build_universe()


@app.post("/exo-api/predict")
def predict(req: PredictRequest):
    try:
        if req.id:
            idx = _index_from_id(req.id)
            data = _load_npz()
            if idx is None or not (0 <= idx < int(data["labels"].shape[0])):
                return JSONResponse(status_code=404, content={"error": f"Unknown sample id: {req.id}"})
            x = _model_input_for_index(idx)
            plot_flux = _downsample(data["raw"][idx])
        elif req.flux is not None and len(req.flux) > 0:
            if not all(np.isfinite(v) for v in req.flux):
                return JSONResponse(status_code=400, content={"error": "Light curve contains non-numeric or infinite values."})
            x = _model_input_from_flux(req.flux)
            plot_flux = _downsample(np.asarray(req.flux, dtype=np.float64))
        else:
            return JSONResponse(status_code=400, content={"error": "Provide either a sample 'id' or a 'flux' array."})

        label, confidence, prob = _predict_array(x)
        return {"label": label, "confidence": confidence, "probability": prob, "flux": plot_flux}
    except Exception as exc:  # noqa: BLE001
        logger.exception("Prediction failed")
        return JSONResponse(status_code=500, content={"error": f"Prediction failed: {exc}"})


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8000"))
    # Warm the model + samples at startup so the first request is fast.
    try:
        build_samples()
        build_universe()
        get_model()
    except Exception:  # noqa: BLE001
        logger.exception("Warmup failed; will retry lazily on first request")
    uvicorn.run(app, host="0.0.0.0", port=port, log_level="info")
