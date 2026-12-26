# StayFund — Phase 1 Build Sheet: API + Data Model + Seed

**Version 1.1 — 2026-12-26.** Supersedes v1.0 (2026-12-26), which was dual red-teamed cold by ChatGPT (40 findings) and Claude (19 findings) under Philip's multi-auditor arrangement; both returned "not buildable as written." Every change in v1.1 traces to the reconciliation at `~/workspace/build-sheets/dual-red-team-reconciliation-phase-1-2026-12-26.md`; the finding map is Appendix C. (v1.0's text is preserved verbatim inside the red-team input pack.)

**Status:** ready to build once (a) the `codex/phase-0` branch is merged to `main` and (b) this sheet is added to the repo as `docs/phase-1-build-sheet.md`. Both open rulings from the red-team are settled (Philip, 2026-12-26): demo identity is a fresh isolated user per click (Step 7.1), and the description scrub is ON (Step 5.2). No builder starts from this sheet until Fred confirms both gates in writing.

**Implements:** app-spec-v1 §3 (users/roles), §4b (browse), §6 (need score and pricing math — including the §6.3 tier *calculation* as pure functions; sponsorship *writes* remain Phase 4), §7 (data model), §8.3 (prediction caching rule), §9 (demo dataset), §11 Phase 1 paragraph. **Spec errata carried by this sheet** (Fred applies them to `docs/app-spec-v1.md` when this sheet lands; until then this sheet governs): §7 `reasons` shape, §9 selection method, §9 data-scrub rule, §10 browse filter. The errata are listed in full after Step 8.

**Builder:** Codex (branch `codex/phase-1`), graded by Fred against Step 7's numbered test contract. Muse Code is the fallback builder; the sheet is builder-agnostic.

---

## Preamble — read before touching anything

You are building Phase 1 of StayFund on top of a merged, accepted Phase 0. The repo `main` contains `predict/` (the frozen prediction service), `models/` (frozen artifacts), and `docs/` (the spec and build sheets — `docs/` was seeded with the repo; it is not part of Phase 0's file layout and Phase 0 never governed it).

**Sources of truth, in order:** (1) this sheet, including its appendices and the spec errata it carries; (2) `docs/app-spec-v1.md` as amended by those errata; (3) `docs/phase-0-build-sheet.md` for the prediction pipeline's contracts. If two sources conflict and this sheet does not name the resolution, **stop and report** — do not pick one silently.

**train.csv is not in the repo and never enters it.** Step 5's seed generator needs it (plus the research training module `model_v2.py` and its environment). If they are absent in your environment, that is expected and handled: build everything else, mark the seed-dependent checkpoints PROVISIONAL per Step 8, and say so in your report. The reviewer runs the generator and the provenance test in the grading environment. Never fabricate a `seed.json`, and never hand-pick animals.

---

## Step 0 — Verify the base (pytest only; never regenerate)

From the repo root:

1. `git status` clean; you are on `main` (create `codex/phase-1` from it before Step 1).
2. In `predict/`: create the environment from `predict/requirements.txt` exactly as Phase 0 Step 7 specifies, then run the Phase 0 test suite (`python -m pytest tests/ -q`).
3. **Do not run the Phase 0 fixture generator.** Phase 0 Step 6 is explicit: any regeneration of the golden files after acceptance is a new acceptance event, not a refresh, and the generator rewrites files under `predict/` that this phase treats as read-only. The committed fixtures are the evidence; you test them as they stand.
4. Expected: the full suite green. One known exception: if the kitten case still carries the struck Checkpoint-3c reason-shape assertion (Phase 0 grading erratum, 2026-12-25), that single assertion fails while every golden assertion passes. Report it verbatim and proceed — it is Fred's to fix at the repo level, never yours to edit.
5. Confirm `models/` is byte-identical to `main` (`git diff --stat main -- models/` is empty) and that you have not modified anything under `predict/` or `models/`.

**Checkpoint 0:** suite result reported (pass count, any failure quoted), base clean, branch created.

---

## Step 1 — Repo layout additions

Phase 0's layout stands untouched. Phase 1 adds exactly this:

```
stayfund/
├── api/
│   ├── package.json
│   ├── package-lock.json        (committed — clean-install reproducibility is part of the contract)
│   ├── src/
│   │   ├── index.js             (boot only: config check → connect → listen)
│   │   ├── app.js               (express app factory: createApp({ db }) → app; no listen, no connect)
│   │   ├── config.js            (env: PORT, MONGODB_URI, JWT_SECRET, PREDICT_URL — §8.3's server-side base URL)
│   │   ├── lib/
│   │   │   ├── pricing.js       (ALL §6 math — the only place it exists; see Step 4)
│   │   │   └── serialize.js     (toSummary(animal), toDetail(animal) — the only API projections; see Step 7)
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   └── Animal.js
│   │   └── routes/
│   │       ├── sessions.js      (POST /api/sessions/demo)
│   │       └── animals.js       (GET /api/animals, GET /api/animals/:id)
│   ├── scripts/
│   │   └── seed.js              (the seed loader — lives INSIDE api/ so Node module resolution finds api/node_modules; run as `node scripts/seed.js` from api/)
│   └── tests/
│       ├── pricing.test.js
│       ├── seed.test.js
│       ├── loader.test.js
│       └── api.test.js
├── scripts/
│   └── make_seed.py             (seed generator — reviewer-run; see Step 5)
├── predict/                     (Phase 0 — read-only in this phase)
├── models/                      (frozen — read-only always)
└── docs/
```

Notes:

- `api/src/index.js` **fails fast**: if `JWT_SECRET` or `MONGODB_URI` is unset, it exits non-zero with a plain message naming the missing variable. A silently unsigned-token server is a defect, not a default.
- No `web/` in this phase. No root package.json. `README.md` changes only in Step 8, and only on a COMPLETE result.

**Checkpoint 1:** tree matches exactly; lockfile present after Step 2's install.

---

## Step 2 — API dependencies (exact pins)

In `api/package.json` (Node 20+; record the exact `node --version` and `npm --version` in your report):

- dependencies: `express` 4.21.2, `mongoose` 8.9.5, `jsonwebtoken` 9.0.2
- devDependencies: `jest` 29.7.0, `supertest` 7.0.0, `mongodb-memory-server` 10.1.3

Install once, commit the resulting `package-lock.json`. If any pin fails to install or resolve, **stop and report** — do not substitute a nearby version. Note: `mongodb-memory-server` downloads a `mongod` binary on first use; if your environment cannot download it, the DB-backed tests cannot run there — report that plainly (it does not block the pure pricing tests) and mark affected checkpoints PROVISIONAL.

`api/.env.example` (placeholders only): `PORT=`, `MONGODB_URI=`, `JWT_SECRET=`, `PREDICT_URL=`.

**Checkpoint 2:** `npm test` runs (an empty suite is fine at this step), `node src/index.js` with env set boots and `GET /health` answers `{ "status": "ok" }`; lockfile committed.

---

## Step 3 — Data model (spec §7, as amended by Appendix A)

Implement `User` and `Animal` exactly per **Appendix A**, which is the field-level contract (types, requiredness, defaults, nullability, indexes) that §7's inventory leaves loose. Where Appendix A and §7 disagree, Appendix A governs and the disagreement is reported.

Non-obvious points, called out so they are not rediscovered mid-build:

- `Animal.prediction` is a nullable subdocument. `null` is the §8.3 pending state (estimate not yet computed): the animal exists, is listed, and is **excluded from browse** until prediction and pricing exist (Step 7). Phase 3 owns the retry that fills it; Phase 1 only permits the state.
- `Animal.pricing` is nullable under the same rule.
- `prediction.reasons` is the Phase 0 object shape — `{ up: [...], favor: [...], softened: Boolean }` — never a flat array (Erratum E1). Each reason entry is the Phase 0 object unchanged: `{ feature, label, contribution, text }`.
- `prediction.rawDays` / `prediction.rawPlong` are stored (audit) and **never appear in any API response** (Step 7's serializers omit them; §5.5's rule applied at the API boundary).
- Indexes: the §7 ranking index `{ listed: 1, 'pricing.needScore': -1, 'prediction.calPlong': -1, createdAt: 1 }`, a partial unique index on `petId` for seeded animals (`partialFilterExpression: { seed: true }`), and `User.email` unique.
- `seedOrder` (Number, seeds only, null otherwise) records the deterministic selection order from Step 5. It is stored for audit and idempotency checks; ranking does **not** sort by it (ranking's third key is `createdAt`, which Step 5 staggers deterministically — test T-L4 verifies the stagger survives insertion).

**Checkpoint 3:** both models compile; the ranking index and the partial unique index exist (test T-A6 asserts them); a document violating Appendix A (e.g. an Animal with a string `prediction.calDays`) fails validation.

---

## Step 4 — Pricing library (spec §6; the only pricing implementation)

`api/src/lib/pricing.js` implements §6 completely and is the **single source of truth** for every number in §6. Nothing else in the codebase computes a price, a need score, a tier, or the long-wait flag.

**Constants** (§6.1, values verbatim from the spec):

```js
const DAILY_COST = { Dog: 2.50, Cat: 1.90 };            // keyed by species NAME
const SIZE_MULT  = { 1: 0.85, 2: 1.00, 3: 1.25, 4: 1.50 }; // keyed by §7 MaturitySize code
const LONG_WAIT_P = 0.5;
const TYPE_NAME  = { 1: 'Dog', 2: 'Cat' };              // §7 Type code → §6.1 species name; the ONLY place this mapping exists
const TIERS = [10, 25, 50, 100, 200];
```

**Functions:**

- `dailyCostFor(typeCode, sizeCode)` → `DAILY_COST[TYPE_NAME[typeCode]] * SIZE_MULT[sizeCode]`. An unknown `typeCode` (not 1 or 2), an unknown `sizeCode` (not 1–4 — **code 0 is invalid input, not a default**), or a non-numeric value **throws `RangeError`**. Silent defaults are how wrong prices ship.
- `computePricing({ typeCode, sizeCode, calDays, calPlong, fundsRaised })` → `{ dailyCost, remainingCost, fundsRaised, needScore, longWait }` where `remainingCost = dailyCost * calDays`, `needScore = max(0, remainingCost - fundsRaised)`, `longWait = calPlong >= LONG_WAIT_P`. `fundsRaised` defaults to 0 when absent. `calDays`/`calPlong` must be finite numbers ≥ 0; anything else throws `RangeError`. **No rounding anywhere** — values are stored and ranked at full precision; presentation rounding is Phase 2's concern and does not exist in this phase.
- `tierFor(needScore)` → the §6.3 tier by need score: `< 25 → 10`; `25–99.99… → 25`; `100–249.99… → 50`; `250–499.99… → 100`; `≥ 500 → 200`. (Boundaries are inclusive at the bottom: exactly 25 → 25; exactly 100 → 50; exactly 500 → 200.)
- `suggestedTier(remainingCost)` → the smallest tier ≥ 25% of `remainingCost`; if no tier reaches 25% (remainingCost > 800), returns 200. Pure read-only calculation (§4c/§6.3) — it creates nothing and mutates nothing; sponsorship writes are Phase 4.

**Parity rule:** `LONG_WAIT_P` also lives in the Phase 0 Python pipeline, which owns the display bucket. The two must never diverge: the seed tests (T-S5) assert that for every seeded animal, `computePricing(...).longWait` equals `(prediction.display.bucket === '100+ days')` from the pipeline's own output. If they ever disagree, the pipeline's bucket is right and this library has a bug — stop and report.

**Checkpoint 4:** pricing tests T-P1…T-P9 (Step 7) green.

---

## Step 5 — Seed generator (`scripts/make_seed.py`) — reviewer-run

Runs **only** in an environment holding `train.csv` and the research training module (`model_v2.py`) — the grading environment. It imports the Phase 0 pipeline (`predict/`) for prediction; its selection code is its own. Deterministic: same inputs, same outputs, byte-for-byte.

### 5.1 CSV reading contract

- Read `train.csv` with `PetID` as string, always.
- A field counts as **missing** if it is empty, whitespace-only, or — case-insensitively, after stripping — one of `nan`, `na`, `n/a`, `null`. Never let a parser turn a missing name into the string `"nan"` and call it present (that corrupts the `has_name` feature and the eligibility filter alike). Parse with explicit missing-value handling and verify with an assertion: zero selected rows may have a missing `Name` or `Description`.

### 5.2 The scrub — RULED ON (Philip, 2026-12-26)

Before anything else touches the text, scrub `Description` of contact patterns: phone numbers (including Malaysian mobile formats and spaced/dashed variants), email addresses, URLs, and social-media handles. Replace each match with a single space. Count the replacements and print the count in the generator's output. **The frozen pipeline then runs on the scrubbed text**, so every stored prediction honestly corresponds to the description stored beside it in `seed.json`. Rationale: real listings in this dataset contain real people's phone numbers (the model has a contact-detection feature precisely because of this), and `seed.json` is committed to a public repository. Pet names are not contact information and are never scrubbed.

### 5.3 Eligibility (§9's preferences, applied as the filter — v1.0's definition)

A row is eligible iff ALL hold: `Name` non-empty after stripping; `Description` non-empty after stripping (of the post-scrub text, when the scrub is on); `PhotoAmt >= 1`. Missing values per §5.1 never count as non-empty. (An earlier v1.1 printing hardened this filter without authority; that text is withdrawn — see Appendix C.)

### 5.4 Selection — deterministic state round-robin (Erratum E2)

§9 as written prescribes seed-42 RNG sampling. This sheet replaces it, on evidence — all procedures below were executed by Fred against the real data (2026-12-26, corrected run): evenly-spaced-by-`PetID` picks (v1.0's method) satisfy the species constraint (35/25) but land only **7 distinct states**, failing §9 — `PetID` order clusters regionally. Seed-42 sampling passes (9 states, minority species 29) but only ~21% of random draws pass both constraints; that is luck, not a procedure. The round-robin below satisfies both constraints by construction on the current data (14 distinct states, species 32/28), and the §5.5 assertions remain the backstop if a future data refresh changes the picture.

**The procedure:**

1. Group eligible rows by `AdoptionSpeed` class. Quotas: **class 4 → 24, class 3 → 12, class 2 → 12, class 1 → 8, class 0 → 4** (§9: class 4 oversampled to ~40%, remainder spread across 1–3, a few class 0). Verify each class pool ≥ its quota; if any pool is short, **stop and report** the class and its count — never repeat a row to fill a quota.
2. Within each class, select by **state round-robin**: sort the class's distinct `State` values ascending; within each state, sort rows by `PetID` ascending; cycle through the states in ascending order, each visit taking that state's next untaken row, until the class quota is filled.
3. The seed array order is: class 4's picks (in the order taken), then class 3's, 2's, 1's, 0's. `seedOrder` is the position in this array (0–59).

### 5.5 Generation-time assertions (the generator verifies; the JS tests never re-derive)

The generator itself asserts, and aborts with a named message if any fails:

- Per-class counts equal the quotas exactly (checked **here**, where `AdoptionSpeed` exists — `seed.json` never carries it).
- 60 distinct `PetID`s; ≥ 8 distinct `State` values; **each species ≥ 24 animals** (§9's ≥ 40% each — checked, not hoped for).
- Every selected animal has at least one reason across `up` + `favor` from the pipeline. If one has none, **stop and report its PetID** — do not swap it for another animal and do not relax the rule; Fred and Philip decide.
- Every output record's keys are within the Appendix B allowlist (recursive check — no outcome field under any name, no extra source column).

### 5.6 Prediction import

For each selected row: build the raw-field object (the 21 dataset-named fields), call the Phase 0 pipeline's `predict_one` (imported from `predict/`, never re-implemented), and store the result via the Appendix B transformation. `modelVersion` comes from the pipeline's own response. The generator never computes a feature, a calibration, or a reason itself.

### 5.7 Output

`scripts/seed.json`: a JSON array of exactly 60 records in seed order, each in the Appendix B shape (raw fields under dataset names, `petId`, the transformed `prediction` and `pricing` subdocuments, `seedOrder`). `pricing` is computed by the generator calling the same formulas as Step 4 (implemented once in Python for the generator's use, and cross-checked by the loader's parity test T-L2 — the JS library remains the runtime source of truth). No `AdoptionSpeed`, no outcome field, no `RescuerID` (it is not one of the 21 fields and never enters the seed).

**Checkpoint 5 (reviewer-run):** generator output prints: per-class counts, distinct states, species split, scrub count (if on), all assertions passed. `seed.json` committed by the reviewer, not the builder, when the builder's environment lacked the data.

---

## Step 6 — Seed loader (`api/scripts/seed.js`)

Run as `node scripts/seed.js` from `api/` (so `mongoose` resolves from `api/node_modules`). Reads `MONGODB_URI` from the environment. Behavior, in order:

1. **Upsert the seed rescuer** by email: `{ email: 'seed-rescuer@stayfund.demo', name: 'StayFund Seed (system)', role: 'rescuer', passwordHash: null }`. This user owns the 60 seeded animals. It is a system record — it is **never** issued as a demo session (Step 7), and its email is the upsert key.
2. **Validate everything before deleting anything.** Load `../scripts/seed.json`; verify: exactly 60 records; 60 distinct `petId`s; every record within the Appendix B allowlist; every record's `pricing` parity — recompute `needScore`/`remainingCost`/`longWait` from the record's stored `prediction` values via `lib/pricing.js` and require agreement within 1e-9. **Any failure aborts the load with the database untouched.**
3. **Replace the seeded slice:** delete `Animal` documents with `seed: true`, then insert the 60 with `rescuerId` = the seed rescuer, `listed: true`, `adoptedAt: null`, `seed: true`, and `createdAt` = `2026-01-01T00:00:00.000Z + seedOrder seconds` (the deterministic stagger that makes the ranking's third key meaningful). `predictedAt`/`pricedAt` are the real load time. Nothing else is touched: user-added animals, demo users, and all other collections survive a reseed byte-for-byte.
4. Seeded `ObjectId`s are **not** stable across reseeds (recorded ruling, Phase 1): nothing in Phase 1 references them. This ruling is revisited before Phase 4 creates sponsorship references.
5. **Idempotent:** running it twice in a row leaves counts, ordered `petId` lists, and pricing identical (test T-L3). Overlapping concurrent runs are prevented by the validate-then-delete order plus the partial unique index: a second run colliding on `petId` fails loudly rather than duplicating.

**Checkpoint 6:** loader tests T-L1…T-L4 green.

---

## Step 7 — Routes and the test contract

### 7.1 Routes

**`POST /api/sessions/demo`** (§3, as ruled 2026-12-26) — body `{ "role": "donor" | "rescuer" | "admin" }`. **Every call creates a fresh user** (Philip's ruling: isolated per click — no shared canonical demo identities; one visitor's session can never see or touch another's records): email `demo-<role>-<8 lowercase hex chars>@stayfund.demo` (random suffix; collisions retried), `name` = `Demo Donor` / `Demo Rescuer` / `Demo Admin` by role, `passwordHash: null`. Response 200: `{ token, user }` where `user` is the §7 public shape `{ id, name, email, role, createdAt }` and `token` is a JWT signed with `JWT_SECRET` carrying claims `{ sub: <user id>, role: <role> }` with a **7-day expiry**. The token's `sub` and `role` must match the returned user (test T-A5). Invalid or missing role → **400** with the error envelope (below).

**`GET /api/animals`** (§4b) — returns `{ animals: [...] }`: animals with `listed == true` AND `prediction != null` AND `pricing != null` (Erratum E4), sorted by the §10 order: `needScore` desc → `calPlong` desc → `createdAt` asc → `petId` asc (the final key makes the order total and deterministic). Each entry is `serialize.toSummary(animal)`.

**`GET /api/animals/:id`** — 200 with `serialize.toDetail(animal)`; a nonexistent **or malformed** id → **404** (a malformed ObjectId is a not-found, never a 500).

**Serializers** (`lib/serialize.js`) — the only projections that exist:

- `toSummary`: `{ id, petId, name, type, breed, gender, ageMonths, size, photoUrl, prediction: { display, longWait }, pricing: { dailyCost, remainingCost, fundsRaised, needScore }, rescuerId, createdAt }`. `longWait` is `pricing`-consistent (parity-ruled in Step 4). **When `longWait` is true, the summary carries no precise day count anywhere** — `display` is the pipeline's bucket object (whose `days` is null for the 100+ bucket) and no other day-valued field is present.
- `toDetail`: the full Appendix A animal record **minus** `prediction.rawDays` and `prediction.rawPlong` (audit-only, never API output), **plus** `prediction.display` as stored, with the same long-wait rule: when `longWait` is true, `prediction.calDays` is present as `null`, not as a number. §5.2's display content (photo, name, breed, age, size, shelter state, display bucket, reasons, pricing) all comes from this projection in Phase 2 — Phase 1's job is that the projection exists and is safe.

**Error envelope** — every error response from every route: `{ "error": { "code": <string>, "message": <string> } }` with a sane status (400 validation, 404 not-found, 500 `{ code: 'internal' }` with no stack or internals in the body).

**No prediction calls:** neither read route ever calls the prediction service (§8.3); reads serve stored values only.

### 7.2 The test contract (numbered; this is the definition of done)

**Pricing (`pricing.test.js`) — pure, no database:**

- **T-P1** Case 1: Dog, size 2, calDays 61.3, calPlong 0.42, funds 0 → dailyCost 2.50, remainingCost 153.25, needScore 153.25, longWait false.
- **T-P2** Case 2: Dog, size 4, calDays 61.3, calPlong 0.42, funds 20 → dailyCost 3.75, remainingCost 229.875, needScore 209.875, longWait false. (Money tolerance ±0.01 in assertions; stored values unrounded.)
- **T-P3** Case 3: Cat, size 1, calDays 88.4, calPlong 0.31, funds 0 → dailyCost 1.615, remainingCost 142.766, needScore 142.766, longWait false.
- **T-P4** Case 4: Dog, size 2, calDays 100, calPlong 0.50, funds 50 → remainingCost 250, needScore 200, **longWait true** (the ≥ 0.5 boundary itself).
- **T-P5** Case 5 (out-of-domain robustness input — a calDays of 130 exceeds the pipeline's calibrated range; the library must still price it): Cat, size 3, calDays 130, calPlong 0.31, funds 0 → dailyCost 2.375, remainingCost 308.75, needScore 308.75, longWait false.
- **T-P6** Just below the boundary: calPlong 0.4999 → longWait false.
- **T-P7** Partial funding: Dog, size 2, calDays 61.3, calPlong 0.42, funds 100 → remainingCost 153.25, needScore 53.25.
- **T-P8** Invalid inputs throw `RangeError`: size code 0; type code 3; negative calDays; `calPlong` NaN.
- **T-P9** Tiers: `tierFor(24.99)=10`, `tierFor(25)=25`, `tierFor(99.99)=25`, `tierFor(100)=50`, `tierFor(249.99)=50`, `tierFor(250)=100`, `tierFor(499.99)=100`, `tierFor(500)=200`; `suggestedTier(229.875)=100` (25% = 57.47 → smallest tier ≥ is 100), `suggestedTier(153.25)=50`, `suggestedTier(40)=10`, `suggestedTier(1000)=200`.

**Seed file (`seed.test.js`) — runs when `scripts/seed.json` exists; skips with a named reason when it does not (PROVISIONAL path):**

- **T-S1** Exactly 60 records; 60 distinct `petId`s.
- **T-S2** Recursive key allowlist per Appendix B on every record (no outcome field under any name; keys checked, not text).
- **T-S3** Every record: `name` non-empty (the silent-drop tripwire), `prediction.reasons.up` and `.favor` are arrays, `prediction.calPlong` ∈ [0, 1], `prediction.calDays` > 0, `pricing.needScore` ≥ 0.
- **T-S4** Non-vacuous mix: at least one record with `longWait` true AND at least one with it false.
- **T-S5** Parity: for every record, `pricing.longWait` (recomputed via `lib/pricing.js`) equals `(prediction.display.bucket === '100+ days')`.

**Provenance (`predict/tests/test_seed_provenance.py`) — reviewer-run, needs train.csv:**

- **T-V1** For each of the 60 `petId`s in `seed.json`: rebuild the raw-field object from the source row (applying the §5.2 scrub state recorded in the generator's output), run the frozen pipeline, and compare the stored `prediction` (features, calDays ±0.1, calPlong ±0.005, display bucket, reasons' features) and the stored `pricing` inputs against the fresh outputs. Any mismatch fails with the `petId` named. This is the test that proves the seed's predictions came from the frozen pipeline and from nothing else.

**Loader (`loader.test.js`) — in-memory Mongo:**

- **T-L1** After a load: 60 seeded animals, all owned by the single seed rescuer; exactly one user with the seed-rescuer email.
- **T-L2** Parity: every loaded animal's stored `pricing` matches `lib/pricing.js` recomputation within 1e-9.
- **T-L3** Idempotency, strengthened: load → snapshot (ordered seeded `petId` list, all pricing values, a pre-inserted user-added animal, a pre-created demo user) → load again → snapshot identical, user-added animal and demo user untouched, demo-user count unchanged.
- **T-L4** The `createdAt` stagger survived insertion: seeded animals sorted by `createdAt` are in `seedOrder` order.
- **T-L5** Corrupt-artifact abort: a `seed.json` copy with one record's `needScore` altered → the loader aborts and the pre-existing seeded animals are still all present.

**API (`api.test.js`) — in-memory Mongo + supertest; `PREDICT_URL` pointed at an unreachable address for the whole file, so any prediction-service call fails loudly:**

- **T-A1** `GET /health` → 200, body exactly `{ "status": "ok" }`.
- **T-A2** Demo sessions: each of the three roles → 200 with token + user of that role; **two calls with the same role return two different users** (the isolation ruling, tested).
- **T-A3** Invalid role (`"superuser"`, missing, numeric) → 400 with the error envelope.
- **T-A4** The seed rescuer can never be obtained via the demo route (no role value yields its email).
- **T-A5** Token consistency: decoding the returned token yields `sub` == the returned user's `id` and `role` == the user's role.
- **T-A6** The ranking index and the partial unique `petId` index exist on the Animal collection.
- **T-A7** Browse on the seeded set: 200; order obeys need desc → calPlong desc → createdAt asc → petId asc; every long-wait summary has `display.days === null` and **no numeric day-valued field anywhere in the summary object** (deep check, not a spot check); no summary contains `rawDays` or `rawPlong` keys.
- **T-A8** Browse on controlled records (inserted directly, labelled synthetic): empty collection → 200 `{ animals: [] }`; an adopted animal excluded; a `prediction: null` animal excluded; fully-funded (need 0) animals sort after positive-need ones; a complete tie on (need, calPlong, createdAt) orders by `petId` asc.
- **T-A9** Detail: seeded id → 200 with reasons and display; long-wait animal's detail has `prediction.calDays === null`; detail contains no `rawDays`/`rawPlong`; nonexistent well-formed id → 404 envelope; malformed id (`abc`) → 404 envelope.
- **T-A10** Browse and detail both succeed with `PREDICT_URL` unreachable (proves zero prediction calls on reads).

**Checkpoint 7:** every applicable test green; any test skipped only via the named PROVISIONAL path.

---

## Step 8 — Completion states, README, and the final report

This phase has exactly two honest end states:

- **PROVISIONAL:** everything built and every test that *can* run in the builder's environment green, but the seed generator and/or provenance test not yet run (data absent). The root `README.md` is **not** changed. The report names precisely what remains for the reviewer.
- **COMPLETE:** the seed was generated (all §5.5 assertions passed), T-V1 provenance green, and the full JS suite green against the committed `seed.json`. Only now does the root `README.md` status line change to "Phase 1 complete — API, data model, and seed in place; sponsorships arrive in Phase 4," and `api/README.md` is written (how to install, set env, run tests, load the seed, boot the server — two minutes, no folklore).

**Final report format** (in the PR description or your return message):

1. Base commit hash; branch name; commit list.
2. Step 0 suite result (counts; any failure quoted verbatim).
3. Every checkpoint's status, including which state — PROVISIONAL or COMPLETE — and why.
4. The test contract by number: pass / fail / not-run for T-P, T-S, T-V, T-L, T-A groups, with failures quoted.
5. Environment: `node --version`, `npm --version`, whether the `mongod` binary downloaded, Python version for any generator/provenance run, the generator's printed summary (class counts, states, species, scrub count) when run.
6. Every interpretation you were forced to make, and every place this sheet and the spec disagreed that you had to resolve — even ones this sheet pre-resolved, if you noticed them independently.
7. A clean statement of what was **not** done: nothing merged, nothing deployed, no files outside the Step 1 layout touched, `predict/` and `models/` unmodified.

---

## Failure protocol (all steps)

On any failed checkpoint or test: **stop; do not edit expected values, tolerances, fixtures, or assertions; do not relax a rule to make a test pass.** Report the step, the expected value, the actual value, and the smallest input that reproduces it. This applies to pricing mismatches, ranking-order failures, selection/assertion failures in the generator, schema and session failures, loader aborts, and HTTP-contract failures alike. If a failure traces to this sheet being wrong, say so plainly — the sheet has been wrong before (see Appendix C) and correcting it is cheaper than building around it.

**Do-not list:** no changes under `predict/` or `models/`; no `web/` code; no sponsorship, adoption, notification, or admin endpoints (Phases 4–5); no rate limiting (§12 is Phase 6); no hand-picked or hand-edited seed animals; no outcome fields anywhere in `seed.json`, the database seed path, or API responses; no raw prediction values in any API response; no secrets in the repo (`.env.example` placeholders only); no dependency substitutions without stopping to report.

---

## Spec errata carried by this sheet

Fred applies these to `docs/app-spec-v1.md` when this sheet lands in the repo. Until then, this sheet governs.

- **E1 (§7):** `prediction.reasons` is the Phase 0 object `{ up, favor, softened }`, not a flat array. §7's field list is amended to say so.
- **E2 (§9):** the selection method is the deterministic state round-robin procedure of Step 5.4, replacing seed-42 RNG sampling, on the evidence recorded there. §9's other requirements (eligibility, quotas, constraints, no hand-picking) are unchanged.
- **E6 (§7):** the field-level contract in Appendix A supersedes §7's inventory paragraph where names or shapes differ (`ownerId` → `rescuerId`; `status` → `listed` + `adoptedAt`; `petfinderPetId` → `petId`; 21 raw fields including `Name`; `pricing` without `costBasisDays` — the basis is `calDays`, with the long-wait display rule carried by `display`, not by a second day count). §7's prose is rewritten to match at the next spec revision; until then Appendix A governs.
- **E3 (§9):** the Step 5.2 description scrub (ruled ON by Philip, 2026-12-26).
- **E4 (§10):** browse includes only animals with `listed == true`, `prediction != null`, and `pricing != null`.
- **E5 (§7):** API responses never contain `rawDays`/`rawPlong`; for long-wait animals, API responses carry `calDays` as `null`. Stored values are unaffected.

---

## Appendix A — Field-level contract (governs Step 3)

**User** (Mongoose types; timestamps on):

| Field | Type | Required | Default / rule |
|---|---|---|---|
| name | String | yes | — |
| email | String | yes | unique, lowercase |
| role | String enum `donor` / `rescuer` / `admin` | yes | — |
| passwordHash | String | no | `null` for demo and seed users |
| createdAt / updatedAt | Date | — | timestamps |

**Animal:**

| Field | Type | Required | Default / rule |
|---|---|---|---|
| petId | String | yes | partial-unique among `seed: true` |
| rescuerId | ObjectId ref User | yes | — |
| name | String | yes | from seed `Name` (Appendix B) |
| type / breed / gender / color | Number / String / Number / String | yes | §7 shapes; breed and color are display strings composed from the raw fields (`Breed1` name, plus ` / Breed2` name when present; same pattern for colors) — composition happens in the generator, never in the API |
| ageMonths / size / furLength / fee | Number | yes | from raw `Age` / `MaturitySize` / `FurLength` / `Fee` |
| vaccinated / dewormed / sterilized / health | Number | yes | raw codes, unchanged |
| quantity / state | Number | yes | raw codes, unchanged |
| photoUrl | String | no | `null` in Phase 1 (no photo source exists yet) |
| description | String | yes | the (possibly scrubbed) listing text |
| listed | Boolean | yes | `true` |
| adoptedAt | Date | no | `null` |
| seed | Boolean | yes | `false` for runtime animals |
| seedOrder | Number | no | seeds only; `null` otherwise |
| prediction | subdocument or `null` | no | `null` = pending (§8.3) |
| prediction.features | Object (25 keys) | — | as returned by the pipeline |
| prediction.derived | `{ hasName, isMixedBreed, colorCount, breed1Freq, descUniqueRatio, descHasContact }` | — | camelCase mapping of the pipeline's derived features (Appendix B) |
| prediction.rawDays / rawPlong | Number | — | stored, audit-only, never in API output |
| prediction.calDays / calPlong | Number | — | — |
| prediction.display | `{ bucket, days, label }` | — | the pipeline's object, unchanged |
| prediction.reasons | `{ up: [reason], favor: [reason], softened: Boolean }` | — | reason = `{ feature, label, contribution, text }`, unchanged |
| prediction.modelVersion | String | — | from the pipeline response |
| prediction.predictedAt | Date | — | when the estimate was computed |
| pricing | subdocument or `null` | no | `null` while prediction is pending |
| pricing.dailyCost / remainingCost / fundsRaised / needScore | Number | — | full precision, unrounded |
| pricing.longWait | Boolean | — | parity-ruled (Step 4) |
| pricing.pricedAt | Date | — | — |
| createdAt / updatedAt | Date | — | timestamps; seeds carry the Step 6 stagger |

---

## Appendix B — Seed transformation (governs Step 5.6)

Phase 0's `predict_one` returns `{ features, derived, prediction: { rawDays, rawPlong, calDays, calPlong, display, modelVersion }, reasons }` (§4.2 of the Phase 0 sheet). The seed record stores:

- The **21 raw fields under their dataset names** (`Type, Breed1, Breed2, Name, Age, Gender, Size…` — the dataset's own columns, exactly as the pipeline received them, post-scrub for `Description`).
- `petId` (from `PetID`), `seedOrder`.
- `prediction`: `{ features, derived: { hasName ← has_name, isMixedBreed ← is_mixed_breed, colorCount ← color_count, breed1Freq ← breed1_freq, descUniqueRatio ← desc_unique_ratio, descHasContact ← desc_has_contact }, rawDays, rawPlong, calDays, calPlong, display, reasons, modelVersion, predictedAt }` — values copied, never recomputed; the only renames are the six derived keys.
- `pricing`: `{ dailyCost, remainingCost, fundsRaised: 0, needScore, longWait, pricedAt }` computed from the stored `calDays`/`calPlong` via the Step 4 formulas.
- The Appendix A display fields (`name`, `breed`, `color`, `ageMonths`, `size`, `furLength`, `fee`, `vaccinated`, `dewormed`, `sterilized`, `health`, `quantity`, `state`, `description`, `type`) composed per Appendix A's rules.

**Allowlist (T-S2):** a seed record's keys are exactly: the 21 raw names, `petId`, `seedOrder`, `prediction`, `pricing`, and the Appendix A display fields listed above. Anything else fails the test.

---

## Appendix C — What changed from v1.0, and why (finding map)

For the auditors' and Philip's verification. C = Claude's report, G = ChatGPT's report (both 2026-12-26); reconciliation file named at the top of this sheet.

- Step 0 rewritten: pytest-only, generator rerun forbidden (C-B1; G-4, G-5).
- Reasons shape settled on the Phase 0 object; Erratum E1 (C-B2; G-2).
- Long-wait responses carry no precise day count anywhere; T-A7 deep-checks it; Erratum E5 (C-B3; G-3).
- Quota verification moved into the generator (§5.5); T-S tests no longer attempt it (C-B4; G-6).
- Selection: §9 amended with evidence; Erratum E2 (C-B5; G-1). **Correction (Fred, 2026-12-26, before any build):** v1.1's first printing inverted the class quotas (class 0 ↔ class 4), understated §9's species floor as 15 instead of 24, and hardened §5.3's eligibility filter without authority — all Fred's transcription errors, caught by re-reading v1.0 and §9 during the Phase 0 landing prep. The quotas and filter are restored to v1.0's, and because v1.0's evenly-spaced procedure itself fails §9's state spread on the real data (7 states), the adopted procedure is the state round-robin of Step 5.4 (verified: 14 states, species 32/28). The reconciliation memo's first empirical paragraph was likewise wrong and is corrected there.
- Demo identity: fresh user per call, ruled by Philip 2026-12-26; T-A2 tests isolation (C-B6; G-10).
- Description scrub added (§5.2), pending Philip's word (C-H7; G-8).
- Loader moved inside `api/` (C-H10; G-11). Name/derived mapping specified (Appendix B) with the T-S3 tripwire (C-H8; G-9, G-19).
- Ranking made a total order: staggered `createdAt` + `petId` final key (C-H9; G-13, G-14).
- Provenance test T-V1 added (C-H11; G-28). Vacuous-test guards T-S4 (C-M12; G-31). Pricing contract completed: inputs, defaults, throws, no rounding, boundary tests T-P4/T-P6/T-P8 (C-M14; G-21, G-22, G-32). Error envelope + malformed-ID 404 (C-M16; G-25). Pending-state browse filter; Erratum E4 (C-M17; G-12). Lockfile + `docs/` correction (C-M19; G-39).
- ChatGPT-only accepts: completion states (Step 8) (G-7); loader validate-before-delete + T-L5 (G-15); seeded-ID ruling (Step 6.4) (G-16); CSV missing-value contract (§5.1) (G-17); tier calculation into Phase 1 (Step 4) (G-27); JWT claims/expiry/fail-fast (Steps 1, 7.1) (G-24); field-level contract (Appendix A) (G-23); threshold parity (Step 4, T-S5) (G-20); controlled-record browse tests T-A8 (G-30, G-34); idempotency strengthened T-L3 (G-33); empty-reasons stop-and-report (§5.5) (G-37); allowlist over grep (T-S2) (G-38); numbered tests + widened failure protocol (G-40).
- Claude-only accepts: Step 8's "long-wait at the top" overclaim deleted — the formula ranks by need, and the sheet now says only what the formula does (C-M13); cost-key mapping made explicit (`TYPE_NAME`) (C-M15); synthetic controlled records for API tests (C-M18, folded into T-A8).
- Partial rebuttals recorded in the reconciliation (G-29, G-32, G-35; C-B6's upsert-key point) — the sheet adopts their substance where it survived verification.
