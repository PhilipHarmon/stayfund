# StayFund — Sponsor the Wait

StayFund predicts how long a shelter animal is likely to wait for adoption, turns that wait into a concrete monthly sponsorship ("Milo will likely wait ~52 more days — sponsor his stay"), and when an animal is adopted, automatically rolls the sponsorship to the next longest-waiting, most under-funded animal.

It is an entry in **AI Fur Good**, the PetFinder.my × Kaggle hackathon (submission deadline February 28, 2027), built by Stolen Hours Software.

## Status

- **Model: frozen (v2).** LightGBM regressor + classifier, 25 features, isotonic calibration; held-out MAE 29.2 days vs. a 32.7-day baseline, and 58.8% precision in the highest-risk quintile. Pricing uses calibrated outputs only. Artifacts live in `models/`; the freeze record is `models/frozen_config.json`.
- **App: in build.** Phase 0 is the prediction service plus golden fixtures (see `docs/phase-0-build-sheet.md`). The full product spec is `docs/app-spec-v1.md`.

## Layout

- `predict/` — Python/FastAPI prediction service (loads the frozen model, serves calibrated predictions)
- `api/` — Node/Express API (animals, sponsorships, roll-over engine) — later phase
- `web/` — the public demo front end — later phase
- `models/` — the frozen model artifacts (the single source of truth for predictions)
- `docs/` — the approved app spec and the build sheets

## Data

Built on the PetFinder.my adoption dataset hosted on Kaggle (competition starter data plus the historical adoption dataset). Competition data is used for non-commercial purposes only. No data was scraped from the live PetFinder.my site, per the competition rules. Training data does not live in this repo.

## License

Code: MIT (see `LICENSE`). Documentation: CC BY 4.0.
