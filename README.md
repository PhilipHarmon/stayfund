# StayFund — Sponsor the Wait

StayFund predicts how long a shelter animal is likely to wait for adoption, turns that wait into a concrete monthly sponsorship ("Milo will likely wait ~52 more days — sponsor his stay"), and when an animal is adopted, automatically rolls the sponsorship to the animal with the highest predicted unfunded care cost. Demo payments are simulated.

It is an entry in **AI Fur Good**, the PetFinder.my × Kaggle hackathon (submission deadline February 28, 2027), built by Stolen Hours Software.

## Status

- **Model: frozen (v2).** LightGBM regressor + classifier, 25 features, isotonic calibration; held-out MAE 29.2 days vs. a 32.7-day baseline, and 58.8% precision in the highest-risk quintile. Pricing uses calibrated outputs only. Artifacts live in `models/`; the freeze record is `models/frozen_config.json`.
- **App: in build.** Phase 0 (prediction service + golden fixtures) complete and accepted 2026-12-25. Phase 2 complete — web front end (browse + animal page) in place; sponsorships arrive in Phase 4. See docs/phase-2-build-sheet.md. The full product spec is `docs/app-spec-v1.md`.

## Layout

- `predict/` — Python/FastAPI prediction service (loads the frozen model, serves calibrated predictions)
- `scripts/make_fixtures.py` — independent training-side generator for categories, labels and seven golden cases
- `api/` — Node/Express API (demo sessions, ranked animals, seed loader); sponsorships and the roll-over engine come in later phases
- `web/` — the public demo front end — later phase
- `models/` — the frozen model artifacts (the single source of truth for predictions)
- `docs/` — the approved app spec and the build sheets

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

## Data

Built on the PetFinder.my adoption dataset hosted on Kaggle (competition starter data plus the historical adoption dataset). Competition data is used for non-commercial purposes only. No data was scraped from the live PetFinder.my site, per the competition rules. Training data does not live in this repo.

## License

Code: MIT (see `LICENSE`). Documentation: CC BY 4.0.
