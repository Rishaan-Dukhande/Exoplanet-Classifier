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


def _extract_features(raw: np.ndarray):
    """
    Extract human-readable features from the raw light curve.
    We first z-score normalize (like the model does), then look for transit patterns.
    This explains what the AI looks for in language the user can understand.
    """
    raw = np.asarray(raw, dtype=np.float64).ravel()
    n = len(raw)
    
    # Z-score normalize (same as model preprocessing)
    mean = np.mean(raw)
    std = np.std(raw)
    if std == 0 or np.isnan(std):
        std = 1.0
    
    mi = (raw - mean) / std
    
    # 1. Detect transit-like dips
    # Points significantly below the mean (negative = dimmer = transit)
    threshold = -0.8  # ~0.8 std below mean
    deep_threshold = -1.2
    
    below = mi < threshold
    deep_below = mi < deep_threshold
    
    # Group consecutive dips into transit events
    def group_events(mask):
        events = []
        in_event = False
        start = 0
        for i, is_below in enumerate(mask):
            if is_below and not in_event:
                in_event = True
                start = i
            elif not is_below and in_event:
                in_event = False
                events.append((start, i))
        if in_event:
            events.append((start, n))
        # Merge nearby events (within 10 points)
        merged = []
        for e in events:
            if merged and e[0] - merged[-1][1] <= 10:
                merged[-1] = (merged[-1][0], e[1])
            else:
                merged.append(e)
        return merged
    
    all_events = group_events(below)
    deep_events = group_events(deep_below)
    
    # Filter to meaningful events (duration > 2 points, depth > 0.3 std)
    meaningful_events = []
    for s, e in all_events:
        dur = e - s
        if dur >= 2:
            depth = -np.mean(mi[s:e])  # how far below mean
            if depth > 0.3:
                meaningful_events.append((s, e, dur, float(depth)))
    
    num_transits = len(meaningful_events)
    
    # 2. Calculate dip depth
    max_depth = 0.0
    avg_depth = 0.0
    if meaningful_events:
        depths = [d for _, _, _, d in meaningful_events]
        max_depth = max(depths)
        avg_depth = np.mean(depths)
    
    # 3. Check periodicity
    # Use autocorrelation on the centered data to find repeating patterns
    periodicity_score = 0.0
    if n > 200:
        centered = mi - np.mean(mi)
        autocorr = np.correlate(centered, centered, mode='full')
        autocorr = autocorr[len(autocorr) // 2:]
        # Normalize
        autocorr = autocorr / autocorr[0] if autocorr[0] > 0 else autocorr
        
        # Find first significant peak after lag 0
        min_lag = max(20, int(n * 0.03))
        if len(autocorr) > min_lag + 20:
            peaks = []
            for i in range(min_lag + 5, len(autocorr) - 5):
                if autocorr[i] > autocorr[i - 1] and autocorr[i] > autocorr[i + 1]:
                    if autocorr[i] > 0.1:
                        peaks.append((i, float(autocorr[i])))
            
            if peaks:
                peaks_sorted = sorted(peaks, key=lambda x: x[1], reverse=True)
                best_peak = peaks_sorted[0][1]
                # Score: how much above the noise floor
                noise_floor = np.mean(np.abs(autocorr[min_lag:min_lag + 50]))
                periodicity_score = min(1.0, max(0.0, (best_peak - noise_floor) / 0.3))
    
    # 4. BLS-like transit detection
    # Test a grid of periods and find the best transit-like signal
    bls_score = 0.0
    if n > 200 and num_transits >= 2:
        test_periods = np.array([150, 250, 350, 450, 550, 650, 750, 850, 1000, 1200])
        test_periods = test_periods[test_periods < n // 2]
        
        best_snr = 0
        for period in test_periods:
            period = int(period)
            phases = np.mod(np.arange(n), period) / period
            
            for dur_frac in [0.03, 0.05, 0.08]:
                in_transit = phases < dur_frac
                out_transit = ~in_transit
                
                n_in = np.sum(in_transit)
                n_out = np.sum(out_transit)
                
                if n_in > 3 and n_out > 3:
                    mean_in = np.mean(mi[in_transit])
                    mean_out = np.mean(mi[out_transit])
                    std_out = np.std(mi[out_transit]) if n_out > 1 else 1.0
                    
                    if std_out > 0:
                        depth = mean_out - mean_in
                        if depth > 0:
                            # BLS SNR = depth / (std_out / sqrt(n_in))
                            snr = depth / (std_out / np.sqrt(n_in))
                            if snr > best_snr:
                                best_snr = float(snr)
        
        # Normalize: good BLS detection has SNR > 5
        bls_score = min(1.0, best_snr / 10.0)
    
    # 5. Transit shape score
    # Check if dips have flat bottoms (box-like) characteristic of transits
    transit_shape = 0.0
    if num_transits >= 2 and meaningful_events:
        shape_scores = []
        for s, e, dur, depth in meaningful_events:
            if dur >= 3:
                # Check if middle section is flat
                mid_start = s + dur // 4
                mid_end = e - dur // 4
                if mid_end > mid_start:
                    mid_vals = mi[mid_start:mid_end]
                    mid_std = np.std(mid_vals)
                    # Flat bottom = low std relative to depth
                    flatness = 1.0 - min(1.0, mid_std / (depth + 0.001))
                    shape_scores.append(float(flatness))
        
        if shape_scores:
            transit_shape = float(np.mean(shape_scores))
    
    # 6. Signal-to-noise of the transit signal
    snr = 0.0
    if num_transits > 0 and avg_depth > 0:
        snr = avg_depth / 1.0  # normalized by std=1 since mi is z-scored
    
    # 7. Consistency score
    # Do all transits have similar depth and duration?
    consistency = 0.0
    if len(meaningful_events) >= 2:
        depths = [d for _, _, _, d in meaningful_events]
        durs = [d for _, _, d, _ in meaningful_events]
        
        if len(depths) > 1:
            depth_cv = np.std(depths) / (np.mean(depths) + 0.001)
            dur_cv = np.std(durs) / (np.mean(durs) + 0.001)
            
            # Lower CV = more consistent = higher score
            consistency = 1.0 - min(1.0, (depth_cv + dur_cv) / 2)
    
    # Build feature dict
    features = {
        "numTransits": {
            "value": num_transits,
            "maxValue": 5,
            "score": min(1.0, num_transits / 3.0),
            "description": "Number of transit-like dips detected",
            "direction": "exo" if num_transits >= 2 else "neutral",
        },
        "dipDepth": {
            "value": round(max_depth, 3),
            "maxValue": 3.0,
            "score": min(1.0, max_depth / 2.0),
            "description": "Depth of the deepest light dip (flux decrease)",
            "direction": "exo" if max_depth > 0.5 else "neutral",
        },
        "periodicity": {
            "value": round(periodicity_score, 3),
            "maxValue": 1.0,
            "score": periodicity_score,
            "description": "Regularity of repeating dips (autocorrelation)",
            "direction": "exo" if periodicity_score > 0.3 else "neutral",
        },
        "blsPower": {
            "value": round(bls_score, 3),
            "maxValue": 1.0,
            "score": bls_score,
            "description": "Transit detection power (Box Least Squares)",
            "direction": "exo" if bls_score > 0.2 else "neutral",
        },
        "transitShape": {
            "value": round(transit_shape, 3),
            "maxValue": 1.0,
            "score": transit_shape,
            "description": "How well the dip matches a transit profile",
            "direction": "exo" if transit_shape > 0.3 and num_transits >= 2 else "neutral",
        },
        "signalToNoise": {
            "value": round(snr, 3),
            "maxValue": 5.0,
            "score": min(1.0, snr / 3.0),
            "description": "Signal-to-noise ratio of the transit signal",
            "direction": "exo" if snr > 0.5 else "neutral",
        },
        "consistency": {
            "value": round(consistency, 3),
            "maxValue": 1.0,
            "score": consistency,
            "description": "Consistency of transit depth and duration",
            "direction": "exo" if consistency > 0.3 and num_transits >= 2 else "neutral",
        },
    }
    
    # Calculate overall exoplanet score
    weights = {
        "numTransits": 1.0,
        "dipDepth": 1.2,
        "periodicity": 1.5,
        "blsPower": 1.5,
        "transitShape": 1.3,
        "signalToNoise": 1.0,
        "consistency": 1.2,
    }
    
    exo_score = 0
    total_weight = 0
    
    for key, weight in weights.items():
        f = features[key]
        if f["direction"] == "exo":
            exo_score += f["score"] * weight
        total_weight += weight
    
    overall_score = exo_score / total_weight if total_weight > 0 else 0.5
    
    # Top contributing features
    top_features = sorted(
        [(k, v) for k, v in features.items() if v["direction"] == "exo"],
        key=lambda x: x[1]["score"],
        reverse=True,
    )[:3]
    
    return {
        "features": features,
        "overallScore": round(overall_score, 3),
        "topContributingFeatures": [
            {
                "key": k,
                "name": v["description"],
                "score": round(v["score"], 3),
                "value": v["value"],
            }
            for k, v in top_features
        ],
    }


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
        raw_flux_for_features = None
        if req.id:
            idx = _index_from_id(req.id)
            data = _load_npz()
            if idx is None or not (0 <= idx < int(data["labels"].shape[0])):
                return JSONResponse(status_code=404, content={"error": f"Unknown sample id: {req.id}"})
            raw_flux_for_features = np.asarray(data["raw"][idx], dtype=np.float64)
            x = _model_input_for_index(idx)
            plot_flux = _downsample(raw_flux_for_features)
        elif req.flux is not None and len(req.flux) > 0:
            if len(req.flux) > 100000:
                return JSONResponse(status_code=400, content={"error": "Light curve exceeds maximum length of 100,000 points."})
            if not all(np.isfinite(v) for v in req.flux):
                return JSONResponse(status_code=400, content={"error": "Light curve contains non-numeric or infinite values."})
            raw_flux_for_features = np.asarray(req.flux, dtype=np.float64)
            x = _model_input_from_flux(req.flux)
            plot_flux = _downsample(raw_flux_for_features)
        else:
            return JSONResponse(status_code=400, content={"error": "Provide either a sample 'id' or a 'flux' array."})

        label, confidence, prob = _predict_array(x)
        features = _extract_features(raw_flux_for_features)
        return {"label": label, "confidence": confidence, "probability": prob, "flux": plot_flux, "features": features}
    except Exception as exc:  # noqa: BLE001
        logger.exception("Prediction failed")
        return JSONResponse(status_code=500, content={"error": f"Prediction failed: {exc}"})


def _predict_batch(indices: List[int]):
    """Batch-predict for many stars in one model call."""
    d = _load_npz()
    model = get_model()
    inputs = np.stack([d["model_input"][i] for i in indices], axis=0)
    out = np.asarray(model.predict(inputs, verbose=0))
    out = out.reshape(out.shape[0], -1)
    labels = d["labels"]
    results = []
    for i in range(out.shape[0]):
        prob = float(out[i, 0]) if out.shape[1] == 1 else float(out[i, -1])
        prob = max(0.0, min(1.0, prob))
        is_exo = prob >= 0.5
        results.append({
            "id": f"KIC-{indices[i]:04d}",
            "label": "Exoplanet" if is_exo else "Non-Exoplanet",
            "confidence": round(prob if is_exo else 1.0 - prob, 4),
            "probability": round(prob, 4),
            "trueLabel": "Exoplanet" if labels[indices[i]] == 1 else "Non-Exoplanet",
        })
    return results


class ScanRequest(BaseModel):
    count: int


@app.post("/exo-api/scan")
def scan(req: ScanRequest):
    try:
        data = _load_npz()
        n = int(data["labels"].shape[0])
        count = max(1, min(req.count, n))
        indices = list(range(count))
        results = _predict_batch(indices)
        exoplanets = [r for r in results if r["label"] == "Exoplanet"]
        return {
            "scanned": count,
            "exoplanetsFound": len(exoplanets),
            "exoplanets": exoplanets,
            "results": results,
        }
    except Exception as exc:  # noqa: BLE001
        logger.exception("Scan failed")
        return JSONResponse(status_code=500, content={"error": f"Scan failed: {exc}"})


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
