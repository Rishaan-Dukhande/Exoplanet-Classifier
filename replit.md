# Exoplanet Classification System

A deep-space "mission console" web app where anyone can classify real Kepler/TESS star light curves as Exoplanet vs Non-Exoplanet using a trained Keras CNN, with an animated confidence bar, light-curve chart, CSV upload, fun facts, an educational explainer, and a surveyed-sky star map.

## Run & Operate

- Web frontend (React/Vite): workflow `artifacts/exoplanet: web` (port 22980, path `/`)
- Model API (Python/FastAPI + Keras): workflow `artifacts/exoplanet: exo-model` (port 8000, path `/exo-api`)
- `pnpm --filter @workspace/exoplanet run typecheck` — typecheck the web artifact
- Python deps are managed by uv at the workspace root (`pyproject.toml` / `uv.lock`)
- Test endpoints through the shared proxy: `curl localhost:80/exo-api/health`

## Stack

- Frontend: React + Vite + Tailwind + recharts + framer-motion + wouter (base = BASE_URL)
- Backend: Python 3.11, FastAPI, uvicorn, TensorFlow-CPU, NumPy
- Model: Keras CNN, binary classification, input shape (3197, 1)

## Where things live

- `artifacts/exoplanet/server/app.py` — FastAPI backend; all routes under `/exo-api`
- `artifacts/exoplanet/server/` — bundled model assets (`cnn_exoplanets.keras`, `sample_lightcurves.npz`, `model_setup.py`); load files via `model_setup.paths["<filename>"]`
- `artifacts/exoplanet/src/` — frontend (Home/Classifier + Universe pages, components, `hooks/use-exoplanet.ts`, `hooks/use-universe.ts`)
- `artifacts/exoplanet/src/context/exoplanet-context.tsx` — `ExoplanetProvider` wraps `useExoplanet` so Classifier + Universe share `activeSampleId`/`prediction`/`predictSample`
- `artifacts/exoplanet/src/pages/Universe.tsx` — interactive canvas sky chart of all 570 stars; `src/components/TopNav.tsx` — Classifier/Universe tabs
- `artifacts/exoplanet/.replit-artifact/artifact.toml` — dual-service config (web + exo-model), dev + production

## API contract

- `GET /exo-api/health` -> `{ status }`
- `GET /exo-api/samples` -> `{ samples: [{ id, trueLabel, flux }] }` (~12 curated real samples, ~700-pt downsampled flux)
- `GET /exo-api/universe` -> `{ stars: [{ id, trueLabel, ra, dec, distanceLy }], field: {...note...} }` (all ~570 dataset stars; positions/distances are deterministic representative placements within Kepler's real field — dataset has no real coords)
- `POST /exo-api/predict` `{ id }` or `{ flux: number[] }` -> `{ label, confidence(0..1), probability(0..1 = exoplanet), flux }`; `{ id }` accepts ANY `KIC-{index:04d}` in range (all 570 stars), not just curated samples; errors return `{ error }` with non-200 status

## Architecture decisions

- Two services in one artifact: static React web at `/`, Python model API at `/exo-api`. Model is Python/Keras, so the backend is FastAPI (not the Express/OpenAPI stack).
- Preloaded samples serve `model_input` directly (already preprocessed) for exact predictions; uploads are z-scored best-effort and resampled to 3197.
- Predict handles both sigmoid `(N,1)` and softmax `(N,2)` outputs; confidence = certainty in the predicted label.
- Dev workflow cwd = artifact dir (`python server/app.py`); production run cwd = workspace root (`python artifacts/exoplanet/server/app.py`).

## Gotchas

- After changing a service's dev `run` in `artifact.toml`, `verifyAndReplaceArtifactToml` will NOT update an existing workflow's command — rename the service to force recreation (verify with `listWorkflows()`).
- Loading the Keras model crashes the bash-tool syscall sandbox; only test the model via a running workflow + curl, not by running the script under the bash tool.

## User preferences

- No emojis anywhere in the UI.

## Pointers

- See the `pnpm-workspace` skill for workspace structure and conventions.
