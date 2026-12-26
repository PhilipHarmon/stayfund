# StayFund prediction service

## Local setup

From the repository root, use Python 3.12. Keep the research checkout outside
this repository. It must contain `data/train.csv`, `data/breed_labels.csv`,
`data/color_labels.csv` and an importable `notebooks/model_v2.py`.
Set `STAYFUND_RESEARCH_DIR` if it differs from `~/workspace/research/ai-fur-good`.

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r predict/requirements.txt
# First generation only, when the three generated JSON files are absent
.venv/bin/python scripts/make_fixtures.py
.venv/bin/python -m pytest predict/tests/ -q -x
cd predict
../.venv/bin/uvicorn app:app --host 0.0.0.0 --port "${PORT:-8000}"
```

In another terminal, run `curl -s localhost:8000/health` on the default port.
If a golden assertion fails, stop. Record the case, field, expected and actual
values. Check category alignment, feature order, calibration and derived features
in that order. Never edit expectations, widen tolerances or rerun generation
to clear a failure. Regeneration requires a verified generator fix and Fred's sign-off.

## Runtime and contract

- `PORT` defaults to 8000 in the launch command.
- `MODELS_DIR` defaults to the repository's `models/` beside `predict/`.
- Set a nonempty `PREDICT_KEY` to require the matching `x-predict-key` header on
  `POST /predict`. Leave it unset for local work. `GET /health` is always public.
- `STAYFUND_RESEARCH_DIR` is used only during generation. The service needs
  `categories.json` and `labels.json` beside `app.py` at startup.

From the repository root, with local authentication disabled, try fixture A.

```bash
.venv/bin/python -c "import json; print(json.dumps(json.load(open('predict/tests/fixtures.json'))[0]['input']))" |
  curl -s localhost:8000/predict -H 'Content-Type: application/json' --data-binary @-
```

Use only `calDays` and `calPlong` for downstream calculations and `display` for
the estimate. Raw predictions are audit fields. Calibration is monotonic, so
the directions of the regressor's pre-calibration `pred_contrib` reasons remain
valid for the calibrated estimate. Contribution sizes are on the raw scale.

Both boosters loaded with 25 features each on Python 3.12.14 using all eight
exact [requirements](requirements.txt) pins from build sheet §3.1, including
LightGBM 4.7.0. No pin changes.

## Phase 6 Render sketch — not yet executed or verified

Plan a free Render web service named `stayfund-predict` with the repo root as
working directory. Build with `pip install -r predict/requirements.txt`.
Start with `cd predict && uvicorn app:app --host 0.0.0.0 --port $PORT`.
Set `MODELS_DIR=../models` and configure `PREDICT_KEY` only in the dashboard.
Use `/health` for health checks and add it to the 10-minute keep-warm rotation
in Phase 6. The future API allows 75 seconds for cold starts. Verify memory
for both boosters (~24 MB on disk) and the LightGBM/pandas runtime, model
path resolution after changing directory, and cold-start health responses.
