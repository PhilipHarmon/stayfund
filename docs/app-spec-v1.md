# StayFund — App Spec v1 (for Philip's approval before any code)

Drafted by Fred, 2026-12-16. Status: **APPROVED by Philip 2026-12-16** — the four open questions are answered in §13; build starts with the Phase 0 build sheet.
Companion documents: `concept-and-plan.md` (concept, rules check, rubric), `kickoff-2026-12-15.md` (division of labor, writeup skeleton), `model-v2-report.md` + `models/frozen_config.json` (the frozen model), `how-it-works-2026-12-16.md` (teardown: SHAP reasons, ONNX evaluation).

---

## 1. Product summary

StayFund — "Sponsor the wait" — is a working digital fundraising system for animal shelters and rescuers. A machine-learning model trained on 14,993 historical PetFinder.my listings predicts how long a newly listed animal will wait for adoption and the probability that it becomes a long-wait animal (no adoption after 100 days). The system turns that prediction into a concrete monthly sponsorship — a specific animal, a specific dollar amount, and an expected end date — ranked across all listed animals by a need score, so the next donor dollar always lands where the predicted unfunded care cost is largest. When a sponsored animal is adopted, the sponsorship automatically rolls over to the next highest-need animal and the donor is notified, converting one-off sympathy into steady, predictable funding for the animals who wait longest. All payments in the demo are simulated and labeled as such; the model, its calibration, and its pricing math are real.

---

## 2. Ground rules this spec inherits (not re-decided here)

- **The model is frozen.** LightGBM regressor + classifier, 25 features, retrained on all 14,993 rows. Artifacts in `models/`: `stayfund_v2_regressor.txt`, `stayfund_v2_classifier.txt`, `calibration.json`, `breed1_freq.json`, `frozen_config.json`. The app consumes these artifacts; it never retrains, re-tunes, or re-picks features.
- **Pricing consumes calibrated outputs only.** Raw model outputs are overconfident at the extremes (model-v2-report.md). Every number shown to a user or used in money math passes through the isotonic maps in `calibration.json` first. This is a hard requirement, tested in Phase 0.
- **Description-length features (`desc_chars`/`desc_words`) do not exist** in this system. They were dropped permanently as leakage insurance.
- **Competition rules constraints:** purely digital fundraising; no real payments; judges must be able to test the live system on fresh inputs; the demo stays online through judging; entry code is open-source licensed (MIT) — the repo is public, with no secrets in it (env vars only, per house rules).
- **House stack and process:** React + Node/Express + MongoDB on Render; Muse Code builds from this spec, one driver per repo, diffs before push; Fred verifies live; nothing public ships without Philip's eyes.

---

## 3. Users, roles, and access

| Role | Who | Can do |
|---|---|---|
| Visitor | anyone, no account | Browse ranked animals, view any animal page, view the Method & Cost page |
| Rescuer | shelter/rescuer identity | Add animals, mark own animals adopted |
| Donor | sponsor identity | Create/cancel sponsorships (simulated), view own sponsorships and notifications |
| Demo-judge | judge or tester identity | Everything a rescuer and donor can do, **plus mark any animal adopted** (so the full sponsor → adoption → roll-over loop can be driven end-to-end in one session) |

**Access design (no login wall):** the competition requires judges to test on fresh inputs, and we use no paid APIs, so there is no reason to gate anything. Read access is fully public. Write actions use **one-click demo identities**: buttons labeled "Continue as demo rescuer" / "Continue as demo donor" / "Continue as judge" create a session instantly (server creates a demo user record, returns a JWT; no password, no email). Optional email+password signup may exist but must never be required for any flow. Demo identities are labeled as demo identities in the UI.

**Abuse hygiene for a public writable demo:** rate-limit write endpoints (30 writes/hour/IP via express-rate-limit, the house pattern); an admin reset endpoint (`POST /api/admin/reseed`, header `x-admin-key` = `ADMIN_KEY` env var) restores the seeded state; no user-generated HTML is rendered unescaped.

---

## 4. Flows

### 4a. Rescuer adds an animal (the judge fresh-input path)

A single form. Every field maps to the frozen model's inputs — the mapping below is exact and complete. The form collects **20 raw inputs**; the remaining **5 features are derived server-side** (§5). Nothing the model needs may be left implicit, and no extra field may be sent to the model.

| # | Form field (label shown to user) | Input type | Stored raw field | Model feature | Encoding / values |
|---|---|---|---|---|---|
| 1 | Pet name (optional) | text | `Name` | → derived `has_name` | free text, may be empty |
| 2 | Species | select | `Type` | `Type` (cat.) | Dog = 1, Cat = 2 |
| 3 | Primary breed | select, populated from `breed_labels.csv` filtered by species | `Breed1` | `Breed1` (cat.) + → derived `breed1_freq` | breed ID 1–307 |
| 4 | Second breed (optional — for mixed breeds) | select, same list + "None" | `Breed2` | `Breed2` (cat.) + → derived `is_mixed_breed` | breed ID, default 0 = none |
| 5 | Sex | select | `Gender` | `Gender` (cat.) | Male = 1, Female = 2, Mixed (group/litter) = 3 |
| 6 | Main color | select from `color_labels.csv` | `Color1` | `Color1` (cat.) | color ID 1–7 |
| 7 | Second color (optional) | select + "None" | `Color2` | `Color2` (cat.) + → `color_count` | color ID, default 0 |
| 8 | Third color (optional) | select + "None" | `Color3` | `Color3` (cat.) + → `color_count` | color ID, default 0 |
| 9 | Age (months) | number, 0–180, helper text "e.g. 3 = a 3-month-old kitten" | `Age` | `Age` | integer months; server clips to [0, 180] (training clipped at 180; 255-month rows were data-entry noise) |
| 10 | Size when fully grown | select | `MaturitySize` | `MaturitySize` (cat.) | Small = 1, Medium = 2, Large = 3, Extra large = 4, Not sure = 0 |
| 11 | Fur length | select | `FurLength` | `FurLength` (cat.) | Short = 1, Medium = 2, Long = 3, Not sure = 0 |
| 12 | Vaccinated | select | `Vaccinated` | `Vaccinated` (cat.) | Yes = 1, No = 2, Not sure = 3 |
| 13 | Dewormed | select | `Dewormed` | `Dewormed` (cat.) | Yes = 1, No = 2, Not sure = 3 |
| 14 | Sterilized | select | `Sterilized` | `Sterilized` (cat.) | Yes = 1, No = 2, Not sure = 3 |
| 15 | Health | select | `Health` | `Health` (cat.) | Healthy = 1, Minor injury = 2, Serious injury = 3 |
| 16 | Number of animals in this listing | number ≥ 1 | `Quantity` | `Quantity` | integer, default 1 |
| 17 | Adoption fee (RM — the currency of the PetFinder.my data; 0 = free) | number ≥ 0 | `Fee` | `Fee` | default 0. **Must be collected in RM**: the model learned fee magnitudes in RM, so collecting another currency here would silently corrupt the feature. (Display currency for *costs* is a separate question — §13.) |
| 18 | State (Malaysia) | select from `state_labels.csv` | `State` | `State` (cat.) | state ID |
| 19 | Number of photos in the listing | number 0–30 | `PhotoAmt` | `PhotoAmt` | integer, default 0. v1 does **not** upload images (see §10); the count is what the model uses |
| 20 | Number of videos in the listing | number 0–8 | `VideoAmt` | `VideoAmt` | integer, default 0 |
| 21 | Description | textarea | `Description` | → derived `desc_unique_ratio`, `desc_has_contact` | free text, may be empty |

Form defaults must match training-data conventions exactly: `Breed2` = 0, `Color2` = `Color3` = 0, `Fee` = 0, `VideoAmt` = 0, empty `Name`, empty `Description`. No field may be silently pre-filled with a "typical" value the user didn't choose.

On submit: API stores the animal with `status: listed`, calls the prediction pipeline (§5), stores the returned prediction + reasons, computes pricing (§6), and returns the animal page URL. The new animal immediately appears in the public ranking (§4b). The submit path must handle a cold prediction service gracefully (§10).

### 4b. Donor browses animals ranked by need

Home page = the ranked browse list. Default sort: **need score descending** (§6), tie-breaks in order: higher calibrated P(long-wait), then oldest `createdAt` first. Each card shows: placeholder visual (species/breed initial tile — no photos in v1), name (or "Unnamed"), species + breed name (resolved via label tables), age in months/years, **calibrated expected stay** (display rules §5.4), daily cost, remaining cost of care, amount already pledged, need score as a "still needed" dollar figure, a "long-wait risk" badge when applicable (§5.4), and a Sponsor button. A banner on the page states plainly: *"Demo — listings include historical PetFinder.my data from Kaggle; all sponsorships are simulated. Predictions are estimates."* Filters (species, long-wait only) are allowed but the default view is the full ranking, unfiltered.

### 4c. Animal page

Sections, in order:
1. Identity: name, species, breed(s), sex, age, size, colors, health/vaccination facts, state, description (as entered), listing source badge ("Added by a rescuer" / "Demo listing — historical PetFinder.my data").
2. **The estimate** (all numbers calibrated, all labeled as estimates): expected stay (display rules §5.4); long-wait probability as a plain sentence ("Animals with this profile had about a X% chance of still waiting after 100 days" — X = calibrated P(long-wait) × 100, rounded); daily cost of care with its assumption note ("at an assumed $1.90/day for a medium cat — see Method & Cost"); expected remaining cost of care.
3. **Why this animal** — the top model reasons, in plain language (§5.5), headed "Why the model expects a longer wait" and, when present, a shorter "Working in their favor" list. Framed as associations the model found, never as certainties or causal claims.
4. **Sponsorship**: amount pledged so far vs remaining cost (progress bar), the tiers (§6.3) with the suggested tier marked, and the Sponsor button opening §4d.
5. If adopted: an "Adopted 🎉" state (no emoji in UI per house style — use a plain "Adopted" banner), sponsorship section replaced by what happened to its sponsorships ("2 sponsorships rolled over to animals still waiting").

### 4d. Sponsor flow — SIMULATED checkout

1. Donor picks a tier or a custom monthly amount (≥ $1) on the animal page and clicks **"Simulate sponsorship"** (the button is never labeled "Donate", "Pay", or "Sponsor now" without the word *simulated* nearby).
2. Checkout panel states, in plain text at the top: **"This is a simulated checkout. No payment is taken, no card is charged, and no money moves. StayFund's demo does not collect payment details."** The card field is a fixed, disabled display ("Demo card •••• 4242 — not collected"). The form must not contain a live card-number input anywhere.
3. On confirm, the server creates the sponsorship (§7) with `pledgeTotal` computed per §6.3, updates the animal's `fundsRaised` and need score, and shows a confirmation: monthly amount, expected duration ("until Milo's expected adoption in ~52 days, or until he's adopted — then it rolls to the next animal that needs it most"), and the pledge total.
4. **Simulated hooks, named (competition rules require this in the writeup; the app mirrors it on the Method & Cost page):** in a production version, (i) card capture and recurring monthly billing would be handled by a payment processor (e.g. Stripe), (ii) sponsorship state would be driven by processor webhooks, and (iii) payouts to shelters/rescuers would be processor transfers. **In this demo all three are simulated** — state changes happen locally, no processor is integrated, no credentials exist.

### 4e. The roll-over moment

Trigger: an animal with active sponsorships is marked adopted (by its owning rescuer, or by any demo-judge).
1. Server sets `status: adopted`, records an adoption event (§7).
2. For each active sponsorship on the animal, in creation order: select the roll-over target = the listed animal (excluding the adopted one) with the highest current need score; tie-breaks: higher calibrated P(long-wait), then oldest `createdAt`. Recompute that sponsorship's `pledgeTotal` against the **new** animal (§6.3), point the sponsorship at the new animal, append to its history, increment `rolloverCount`, and create a donor notification: *"Great news — Milo was adopted! Your $15/month sponsorship now supports Bella, who is expected to wait ~78 more days and still needs $121 of care. [View Bella]"*.
3. If no listed animal exists, the sponsorship becomes `completed` and the notification says the sponsorship ended because no animal is currently waiting (demo edge case; must not error).
4. Donor sees notifications on a "My sponsorships" page (and a count badge). No email is sent (demo).
5. The adopted animal's page shows the roll-over outcome (§4c.5). The donor's sponsorship list shows the lineage ("Started with Milo → now supporting Bella").

---

## 5. Prediction pipeline (the contract the whole app hangs on)

### 5.1 Shape

`POST /predict` on the prediction service (§8) accepts the **20 raw fields** of §4a (plus `Name` and `Description`) and returns the full 25-feature vector, raw and calibrated outputs, and the reason list. Feature engineering lives **only** in the prediction service's Python module — the same module the seed generator (§9) imports — so there is exactly one implementation of every derived feature. The Node API never re-implements feature logic; it passes raw fields through and stores what comes back.

### 5.2 Derived features — exact definitions (copied from `notebooks/model_v2.py`; do not paraphrase in code)

- `has_name` = 1 if `Name` is a non-empty string after trimming whitespace, else 0.
- `is_mixed_breed` = 1 if `Breed2 != 0`, else 0.
- `color_count` = (number of `Color1`, `Color2`, `Color3` slots with value > 0). Range 1–3 in practice (Color1 is required).
- `breed1_freq` = `breed1_freq.json[Breed1]` — the breed's share of all 14,993 training listings (JSON object, breed ID as string key → proportion; 176 breeds present). **Breed not in the table → 0.0** (the frozen fallback: an unseen breed is treated as maximally rare, which is the honest reading of "never listed in training").
- `desc_unique_ratio`: lowercase the description; tokens = regex `[a-z0-9]+` matches; ratio = unique tokens ÷ total tokens; **empty description (or zero tokens) → 0.0**.
- `desc_has_contact` = 1 if the description matches regex `whatsapp|wechat|\bcall\b|\bsms\b|phone|contact|\d{7,}` (case-insensitive), else 0.
- `Age` is clipped to [0, 180] before the model sees it.
- The 14 categorical features (`Type, Breed1, Breed2, Gender, Color1, Color2, Color3, MaturitySize, FurLength, Vaccinated, Dewormed, Sterilized, Health, State`) are passed to LightGBM as native categoricals, exactly as in training — integer codes, declared categorical, never one-hot encoded.
- Feature order for both boosters is the `features` array in `frozen_config.json`. The service must load that file and assert its vector matches it at startup.

### 5.3 Model application and calibration — exact order

1. Regressor: `raw_days = max(0, regressor.predict(features))`.
2. Classifier: class probabilities for classes 0–4; `raw_plong = P(class 4)`. (The classifier's expected-days output is **not** used anywhere in the app — it exists in the notebook for comparison only. Pricing and display use the regressor for days and the classifier only for P(long-wait).)
3. Calibration (isotonic maps from `calibration.json`, piecewise-linear interpolation between adjacent (x, y) points; below the smallest x use the first y; above the largest x use the last y — this matches scikit-learn `IsotonicRegression(out_of_bounds="clip")`):
   - `cal_days = clip(interp(raw_days, days_x, days_y), 0, 100)`
   - `cal_plong = clip(interp(raw_plong, plong_x, plong_y), 0, 1)`
4. **Nothing downstream may read `raw_days` or `raw_plong`.** They are stored on the animal record for transparency/audit only.

### 5.4 Display rules for the stay estimate

- Constant: `LONG_WAIT_DISPLAY_THRESHOLD = 0.5`.
- If `cal_plong >= 0.5`: the stay is displayed as **"100+ days"** with the sub-line "More likely than not to still be waiting after 100 days — the longest-wait group in the data." Never render a fake precise number for this group.
- Else: display **"~N days"** where N = `cal_days` rounded to the nearest whole day, sub-line "Estimated wait until adoption."
- Everywhere a prediction appears, the word "estimate" (or "expected") appears with it, and the global footer (§10) carries the full caveat.

### 5.5 "Why this animal" — reason extraction

- Source: LightGBM's native contribution output (`Booster.predict(..., pred_contrib=True)`, i.e. SHAP values for the tree ensemble) computed on the **regressor** for this animal's feature vector, at prediction time, in the prediction service. (Calibration is monotonic, so it cannot change which features pushed the estimate up or down — reasons computed pre-calibration remain valid for the calibrated number. The service's README states this.)
- Selection: drop the bias/intercept term. **Up reasons:** features with contribution ≥ +1.0 day, sorted descending, top 3. If none reaches +1.0, show the single largest positive contribution with the softened heading "No single dominant factor — the estimate comes from the whole profile; the largest contributor is:". **In-their-favor reasons:** contributions ≤ −1.0 day, sorted ascending (most negative first), top 2.
- The API stores, per reason: `{feature, contributionDays (rounded to 0.1), text}`. The web UI displays **text only** (no contribution numbers — false precision for donors); the numbers stay available via the API for the writeup/notebook.
- **Templates.** `{name}` = the animal's name or "This animal". All phrasing is associational ("listings like this tended to…"), never causal. One template per feature that can surface; a generic fallback covers any other feature:

| Feature | Up template (pushes wait longer) | Down template (in their favor) |
|---|---|---|
| `Age` | "Age works against {name}: at {Age} months old, they're past the young-animal window when most adoptions happen." | "Youth helps: at {Age} months old, {name} is in the age range that usually finds a home fastest." |
| `PhotoAmt` | "Only {PhotoAmt} photo(s) on the listing — listings with more photos tended to be adopted sooner." | "{PhotoAmt} photos on the listing — well-photographed listings tended to move faster." |
| `breed1_freq` | "A less commonly listed breed — rarer breeds in the data tended to wait longer than the popular ones." | "A commonly listed breed — familiar breeds tended to find homes sooner." |
| `Breed1`/`Breed2` (use breed names) | "{BreedName} listings tended to wait longer than average in the training data." | "{BreedName} listings tended to be adopted faster than average in the training data." |
| `is_mixed_breed` | "Listed as a mixed breed — mixed-breed listings tended to wait longer than single-breed ones." | — (0 contributes ~nothing; if it surfaces downward: "A recognised single breed, which tended to help.") |
| `Color1` | "Coat color plays a quiet role: {ColorName} animals tended to wait longer in the data." | "{ColorName} coats tended to be adopted a little faster in the data." |
| `MaturitySize` | "Expected to grow {SizeLabel} — larger animals tended to wait longer." | "Expected adult size ({SizeLabel}) tended to help listings move." |
| `Quantity` | "One of {Quantity} animals listed together — group listings tended to take longer to place." | — |
| `Sterilized` | "Not yet sterilized — sterilized animals tended to be adopted sooner." (only when value = 2) | "Already sterilized — that tended to shorten waits." (only when value = 1) |
| `Health` | "Has a health issue noted ({HealthLabel}) — those listings tended to wait longer while they healed." | "Listed in good health, which tended to help." |
| `desc_has_contact` | "The listing text has no contact cue (no phone/WhatsApp mention) — listings that made contacting easy tended to move faster." (when value = 0) | "The listing text includes a contact cue, which tended to help it move." (when value = 1) |
| `desc_unique_ratio` | "A very generic description — similar wording appears across many listings, and those tended to wait longer." (when ratio < 0.35) | "A distinctive, detailed description — those listings tended to do better." (when ratio ≥ 0.6) |
| `Fee` | "An adoption fee of RM {Fee} is attached — fee listings tended to wait longer than free ones." | "No adoption fee — free listings tended to move faster." (when Fee = 0 and it surfaces) |
| `Type` | "{Species} listings in this data waited longer on average." | "{Species} listings in this data were adopted faster on average." |
| fallback | "Their {FeatureLabel} ({ValueLabel}) is a profile the model associates with longer waits." | "Their {FeatureLabel} ({ValueLabel}) is a profile the model associates with shorter waits." |

---

## 6. Need score and pricing math

### 6.1 Daily cost of care — configurable constants, flagged as assumptions

All in **one server config file** (`api/src/config/costs.js`), mirrored verbatim on the Method & Cost page and in the writeup. These are **illustrative demo assumptions, not shelter-verified figures** — every surface that shows a dollar figure derived from them links to that statement.

```
BASE_DAILY_COST_USD   = { Dog: 2.50, Cat: 1.90 }        // per animal per day
SIZE_MULTIPLIER       = { 0 (Not sure): 1.00, 1 (Small): 0.85, 2 (Medium): 1.00,
                          3 (Large): 1.25, 4 (Extra large): 1.50 }
dailyCost(animal)     = BASE_DAILY_COST_USD[Type] * SIZE_MULTIPLIER[MaturitySize] * Quantity
```

### 6.2 Need score — the formula (exact)

```
costBasisDays   = (cal_plong >= LONG_WAIT_DISPLAY_THRESHOLD) ? 100 : cal_days
remainingCost   = costBasisDays * dailyCost(animal)
fundsRaised     = sum of pledgeTotal over this animal's sponsorships with status = active
needScore       = max(0, remainingCost - fundsRaised)
```

- All three inputs to the formula are **calibrated** (§5.3). Using raw outputs anywhere in this formula is a build failure.
- Assumption, stated on the Method page: a listing's predicted stay is treated as its *remaining* stay (the demo does not model time already waited).
- Ranking (§4b) sorts on `needScore` computed at read time from stored fields (or a stored value recomputed on every write that touches the animal or its sponsorships — either is acceptable if the acceptance tests pass; recomputing on writes is simpler to keep correct).
- An animal with `needScore = 0` shows a "Fully sponsored" badge and sorts below all animals with need > 0 (it still needs a home, just not money).

### 6.3 Sponsorship tiers and pledge math

- Tiers offered: **$5, $10, $15, $25, $50 / month**, plus custom (≥ $1).
- Suggested tier: `months = max(1, ceil(costBasisDays / 30))`; `suggestedMonthly = remainingCost / months`; suggested tier = the smallest tier ≥ `suggestedMonthly`, or $50 if none is. Marked "Suggested" in the UI; the donor may pick anything.
- At sponsorship creation: `pledgeTotal = monthlyAmount * months` (months of the animal being sponsored, per the formula above). `fundsRaised` and `needScore` update immediately — a donor must *see* the need score drop because of their pledge.
- On roll-over (§4e), `pledgeTotal` is recomputed against the new animal with the same `monthlyAmount`. The old animal keeps its historical record; its `fundsRaised` no longer counts the rolled sponsorship.

---

## 7. Data model (MongoDB)

**users** — `_id`, `role` (`rescuer` | `donor` | `judge`), `displayName`, `email` (nullable; demo users have none), `passwordHash` (nullable; demo users have none), `isDemo` (bool), `createdAt`.

**animals** — `_id`, `ownerId` (user _id; seeded animals belong to a single `seed-rescuer` demo user), `source` (`seeded` | `user`), `petfinderPetId` (string, nullable; set for seeds), `status` (`listed` | `adopted`), `name` (nullable), the 20 raw fields from §4a stored under their dataset names (`Type, Breed1, Breed2, Gender, Color1, Color2, Color3, MaturitySize, FurLength, Vaccinated, Dewormed, Sterilized, Health, State, Age, Quantity, Fee, VideoAmt, PhotoAmt, Description`), `derived` subdocument (`hasName, isMixedBreed, colorCount, breed1Freq, descUniqueRatio, descHasContact`), `prediction` subdocument (`modelVersion: "stayfund-v2-frozen"`, `rawDays, calDays, rawPlong, calPlong`, `reasons: [{feature, contributionDays, text}]`, `predictedAt`), `pricing` subdocument (`dailyCost, costBasisDays, remainingCost, fundsRaised, needScore`, `pricedAt`), `adoptedAt` (nullable), `createdAt`, `updatedAt`. Indexes: `{status: 1, "pricing.needScore": -1}` for the ranking query.

> **Amended 2026-12-26 (Phase 1 dual red-team):** `reasons` is the Phase 0 object `{ up, favor, softened }`, not a flat array; and the field-level contract in `docs/phase-1-build-sheet.md` Appendix A supersedes this paragraph where names or shapes differ. See the Errata section at the end of this document.

**sponsorships** — `_id`, `donorId`, `animalId` (current animal), `originalAnimalId`, `monthlyAmount`, `pledgeTotal` (current, recomputed on roll-over), `status` (`active` | `completed` | `cancelled`), `rolloverCount`, `history: [{event: "created" | "rolled_over", fromAnimalId (nullable), toAnimalId, pledgeTotal, at}]`, `createdAt`, `updatedAt`.

**adoptionEvents** — `_id`, `animalId`, `triggeredBy` (user _id), `at`, `rollovers: [{sponsorshipId, fromAnimalId, toAnimalId}]` (empty if the animal had no sponsorships).

**notifications** — `_id`, `userId` (donor), `type` (`adoption_rollover` | `sponsorship_completed`), `sponsorshipId`, `fromAnimalId`, `toAnimalId` (nullable), `message` (the rendered text from §4e), `read` (bool, default false), `createdAt`.

No collection stores payment instruments of any kind. There is deliberately no `payments` collection.

---

## 8. Architecture

### 8.1 Services (house stack, Render free tier)

| Service | Runtime | Job |
|---|---|---|
| `stayfund-web` | React (Vite), Render static site | The UI. Calls only the API. |
| `stayfund-api` | Node/Express, Render web service | Users/sessions (JWT), animals, sponsorships, roll-over engine, ranking, admin reseed. Owns Mongo. Passes raw listing fields to the prediction service and stores results. |
| `stayfund-predict` | Python 3 + FastAPI, Render web service | Loads the two frozen boosters, `calibration.json`, `breed1_freq.json`, `frozen_config.json` at startup. `GET /health`, `POST /predict` (§5.1). Stateless; no DB. Called server-to-server by the API only (not browser-facing; a shared-secret header `x-predict-key` = `PREDICT_KEY` env var on both services). |
| MongoDB | Atlas M0 (free) | §7. |

Repo: one public monorepo `stayfund/` with `web/`, `api/`, `predict/`, `scripts/`, `models/` (the frozen artifacts, copied in — they are part of the open-source submission), `README.md`, `LICENSE` (MIT). Secrets only in Render env vars; `.env.example` files carry placeholders only.

**Keep-warm:** add all three services' health/home endpoints to the existing demo keep-warm rotation (10-minute one-shot pings) so judges never meet a sleeping stack. The demo must stay warm through the judging period, not just to the Feb 28 deadline.

### 8.2 Where the model runs — the two options, evaluated honestly

**Option (i): tiny prediction service loading the `.txt` models (RECOMMENDED for v1).**
The frozen boosters are LightGBM text dumps (regressor 3.3 MB, classifier 20.3 MB). A small FastAPI service loads them with the LightGBM Python runtime — the *same* runtime that produced the validated numbers in `model-v2-report.md`.
- *For:* predictions are bit-identical to the validated notebook pipeline (no conversion step exists that could silently change them); native categorical handling is exactly as trained; `pred_contrib` reasons (§5.5) are available natively; calibration and feature engineering live in one Python module shared with the seed generator; build time is days, and every acceptance number in this spec can be checked against golden fixtures (§11, Phase 0).
- *Against:* a third service to keep warm; a Python runtime alongside the house Node stack; inference has a network hop (irrelevant at demo scale — predictions take milliseconds and are computed once per animal, then cached in Mongo; browse traffic never calls the model).

**Option (ii): ONNX export with in-browser inference (STRETCH — Budget Deployment play, not v1).**
Convert both boosters to ONNX and run them with onnxruntime-web in the browser; the API then never serves predictions.
- *For:* marginal inference cost is literally $0 and the rubric's Operating Cost / Budget Deployment language explicitly names client-side inference and classical ML as what it rewards; no prediction service to keep warm.
- *Against (honestly):* (1) ~24 MB of model files shipped to every visitor's browser before the first prediction — a poor demo experience and hostile to the mobile judges the video screening depends on; (2) LightGBM's **native categorical splits are the known conversion hazard** — ONNX converters have historically mishandled them, which would silently change predictions away from the validated numbers; trusting it requires a parity harness over all 14,993 training rows; (3) `pred_contrib`/SHAP has no onnxruntime-web equivalent, so the "why this animal" feature would need a separate approximation; (4) calibration + feature engineering would be re-implemented in JavaScript — a second source of truth for the exact logic this spec works to keep singular.
- *The decisive point:* with predictions cached in Mongo and seeded animals precomputed, live inference happens **once per newly added animal**. The real inference bill for the entire judging period is effectively $0 under option (i) too. ONNX's savings are narrative, not real, at demo scale — so v1 buys correctness, and ONNX is attempted only as a post-core stretch, gated on a parity test (max |Δ calibrated days| < 0.5 day and max |Δ cal. P(long)| < 0.01 across all 14,993 training rows). If parity fails, the stretch is dropped and the writeup makes the cost case with the caching architecture instead — which is true either way.

### 8.3 Prediction caching

Predictions are deterministic per raw-input vector. The API stores the prediction on the animal at creation and never re-predicts unless the animal is edited (v1 has no edit flow — out of scope). Seeded animals arrive with predictions precomputed (§9). Browse and animal pages read only Mongo.

---

## 9. Demo dataset (seed)

- **Source:** `data/train.csv` (PetFinder.my historical listings, distributed via Kaggle). **Use statement, shown in-app (footer + Method page) and in the writeup:** these are Kaggle competition datasets used non-commercially, in a demo context, under the competition's data rules. Seeded listings are historical listings presented as current demo listings; their historical outcomes are **never displayed** (showing them would misrepresent what the model knows).
- **Slice:** 60 listings, selected by `scripts/make_seed.py` with fixed seed 42: stratified across AdoptionSpeed classes with class 4 oversampled to ~40% (the product is about long waits; the ranking must show them), remainder spread across classes 1–3 with a few class 0; both species represented (≥ 40% each); prefer rows with a name, a non-empty description, and PhotoAmt ≥ 1; spread across at least 8 states. Selection criteria are code, not hand-picking — no cherry-picked animals.

> **Amended 2026-12-26:** selection is the deterministic state round-robin procedure in `docs/phase-1-build-sheet.md` Step 5.4 (not seed-42 sampling), and listing descriptions are scrubbed of contact information before prediction. See the Errata section at the end of this document.
- **Generation:** `make_seed.py` imports the prediction module from `predict/` (single source of truth, §5.1), computes features + prediction + pricing inputs for each selected row, and emits `scripts/seed.json`. `scripts/seed.js` loads it into Mongo (idempotent: wipe-and-reseed the seeded slice only, identified by `source: seeded`; user-added animals are preserved unless a full admin reseed is invoked).
- **Coexistence:** judge-added animals are ordinary `source: user` animals. They are predicted through the same pipeline, priced by the same formula, and ranked in the same list. There is no separate "demo" ranking.

---

## 10. Edge cases and honesty requirements

- **Estimates, always labeled.** Every predicted stay, probability, and dollar figure derived from them is presented as an estimate. Global footer on every page: *"StayFund demo. Predictions are estimates from a model trained on historical PetFinder.my listings (Malaysia, via Kaggle); real waits vary. Sponsorships are simulated — no real money moves."*
- **100+ rule** (§5.4) is absolute: no animal with calibrated P(long-wait) ≥ 0.5 ever shows a precise day count.
- **No real payments, ever.** No payment library is loaded, no card data is collected, the checkout's simulated nature is stated before the confirm button (§4d). The words "donate/pay" never appear without "simulated" attached to the action.
- **No real-shelter claims.** The app never claims real shelters receive anything. Seeded animals are labeled as demo listings from historical data. Dollar figures are "expected cost of care under stated assumptions" (§6.1), never "what this shelter spends."
- **Unseen breed:** a breed ID present in the label table but absent from `breed1_freq.json` → frequency 0 (§5.2). The form only offers label-table breeds, so a truly unknown breed cannot be submitted; the "mixed" expression is `Breed2`, which the model handles.
- **Unseen state/category values:** LightGBM treats unseen categorical levels as a default path; the pipeline must not error. (Covered by a golden fixture.)
- **Empty description / no name:** derived features fall to their defined zeros (§5.2); the animal still predicts and ranks.
- **Prediction service cold or down at animal creation:** the API waits up to 75 s (free-tier cold start) with the UI showing "Estimating this animal's wait…". On timeout, the animal is saved with `prediction: null`, excluded from the ranking, shown in the rescuer's list as "estimate pending," and a background retry (on the keep-warm cadence) fills it in. A judge must never see a stack trace or a dead end.
- **Adoption with no roll-over target:** handled per §4e.3 — sponsorship completes with a notification; no error.
- **Need score reaches 0:** "Fully sponsored" badge (§6.2); sponsorships remain active until adoption (the money is pledged against the stay; adoption is what ends it).
- **Duplicate submissions / double-clicks:** sponsorship creation is idempotent per (donor, animal, amount) within 10 seconds (client disables the button; server dedupes on a request token).
- **Age extremes:** the form caps at 180 months and the server clips (§4a) — a 255-month "cat" can never reach the model.
- **Time:** the demo does not simulate the passage of months. Sponsorships end by adoption, cancellation, or roll-over only. The confirmation text (§4d.3) says "expected duration," not a billing schedule.

---

## 11. Build phases for Muse Code

Ordered; each phase is independently testable and demoable. One driver per repo; Fred verifies each phase live before the next begins. **Phase 0 golden fixtures are the contract for everything after.**

**Phase 0 — Prediction service + golden fixtures.**
Build `predict/` (FastAPI, loads frozen artifacts, `/health`, `/predict` per §5) and `scripts/make_fixtures.py`, which runs the *training-side* code path (the functions in `notebooks/model_v2.py`) on 5 fixed training rows + 2 synthetic edge rows (breed absent from `breed1_freq.json`; empty name + empty description) and writes expected outputs to `predict/tests/fixtures.json`.
*Test:* pytest asserts the service reproduces every fixture within 0.1 day (cal. days) and 0.005 (cal. P(long)), including the calibration step and the reason list's top feature. Startup asserts the feature vector matches `frozen_config.json`.

**Phase 1 — API + data model + seed.**
`api/` (Express, JWT sessions incl. one-click demo identities, §7 schemas, ranking endpoint `GET /api/animals` per §4b sort, `GET /api/animals/:id`), `scripts/make_seed.py` + `seed.js` per §9.
*Test:* after seeding, the ranking endpoint returns 60 animals sorted by need score desc with correct tie-breaks; every seeded animal has a calibrated prediction and a non-empty reason list; seeded class-4-heavy animals (cal. P(long) ≥ 0.5) carry the 100+ display flag.

**Phase 2 — Web: browse + animal page.**
`web/` home (ranked cards, banner, filters) and animal page (§4c) with estimate display rules, why-reasons, tiers display, footer caveat.
*Test:* manual pass against §4b/§4c checklists on desktop and phone widths; a seeded 100+ animal shows "100+ days" and no precise number anywhere on its page.

**Phase 3 — Add-animal flow (fresh input).**
Form per §4a (all 21 inputs, exact defaults, breed/state selects from the label tables), demo-rescuer one-click session, create → predict → ranked appearance; cold-service loading state and pending fallback (§10).
*Test:* end-to-end — add a brand-new animal with a breed missing from `breed1_freq.json` and an empty description; it appears in the ranking with a sane estimate and reasons; add a senior black cat with no photos and confirm it ranks near the top (the model's known high-need profile).

**Phase 4 — Sponsorships + simulated checkout.**
Sponsor flow per §4d (simulated-checkout labeling, disabled demo card, no card input), pledge math (§6.3), need-score/funds updates, "My sponsorships" page, cancel.
*Test:* sponsor a seeded animal; its `fundsRaised` rises by exactly `pledgeTotal`, need score falls by the same; sponsor to zero → "Fully sponsored" badge; grep the built web bundle for any payment-library or card-input code — there must be none.

**Phase 5 — Adoption + roll-over.**
Mark-adopted (owner rescuer; any animal for judge role), adoption events, roll-over engine (§4e), notifications, lineage display.
*Test:* scripted scenario — donor sponsors animal A; judge marks A adopted; sponsorship now points at the highest-need listed animal B with a recomputed pledge; donor has one unread notification with the §4e wording; A's page shows the roll-over outcome; edge test: adopt the only listed animal → sponsorship completes with notification, no error.

**Phase 6 — Hardening + demo readiness.**
Keep-warm wiring for all three services; rate limits; admin reseed endpoint; a scheduled nightly auto-reseed during the judging window so every judging morning starts from the clean seeded state (added by Fred 2026-12-16 when Philip approved the publicly writable demo); Method & Cost page (model summary + validation numbers from `model-v2-report.md`, the §6.1 constants, the §4d.4 simulated-hooks statement, the §9 data-use statement, the per-1,000-users cost estimate); README (architecture, how to run, license); `.env.example`s; final end-to-end run-through of the Phase 3–5 scenario as a judge would do it, start to finish, timed.
*Test:* cold-start drill — let all services sleep, then run the judge scenario; every step completes, no dead ends. Fred live-verifies; Philip gives the public-ship yes.

*(Out of scope for the build phases, tracked in the plan: the Kaggle notebook cleanup, the ≤1,500-word writeup, and the ≤3-minute video — Feb 9–21 per `concept-and-plan.md`. The Method & Cost page exists partly so the writeup's required contents have a live counterpart judges can check.)*

---

## 12. Acceptance checklist — mapped to the rubric and the deliverables

**Data Science & Modeling (30)**
- [ ] Live predictions come from the frozen artifacts, proven by Phase 0 golden fixtures (service output = training-pipeline output).
- [ ] All displayed/priced numbers are calibrated; a test asserts no API response contains a raw prediction in a display or pricing field.
- [ ] "Why this animal" reasons render on every animal page, from the model's own contributions.
- [ ] Method page states the validation honestly: held-out MAE 29.2 days vs 32.7 baseline; rescuer-grouped 29.4 vs 33.4; top-risk-quintile precision 58.8% vs 28% base rate; class-4 = 100-day floor caveat.

**Impact & Viability (30)**
- [ ] The full loop works live: add animal → prediction → sponsorship → adoption → roll-over → notification.
- [ ] Need-score ranking demonstrably moves money toward the longest-wait profiles (Phase 3 senior-cat test).
- [ ] Money flow is explained in-app (Method page): who would pay, how funds would reach shelters, which hooks are simulated (§4d.4).
- [ ] Roll-over is real state machinery (events, history, lineage), not a screenshot.

**Functionality & UX (20)**
- [ ] A judge with no instructions can add an animal and sponsor one within the video's 3 minutes — verified by the Phase 6 timed run-through.
- [ ] No login wall anywhere in the test path; one-click demo identities work first try.
- [ ] Cold-start drill passes; pending-prediction fallback works; mobile layout holds.

**Operating Cost & Margin (10)**
- [ ] Method page publishes the cost table: three free-tier services + Atlas M0 = $0/month at demo scale; inference is once-per-animal and cached; estimated monthly hosting + inference cost per 1,000 active users stated against expected funds raised (writeup requirement).
- [ ] (Stretch, only if attempted) ONNX parity test results published; shipped only if parity passed (§8.2).

**Writeup & Demo Video (10)**
- [ ] Writeup ≤ 1,500 words containing all four required contents: who pays / how money reaches shelters; which payment hooks are simulated; how the model was validated; cost per 1,000 users vs funds raised.
- [ ] Video ≤ 3 minutes, shot from the live demo, telling one animal's story through the full loop (add → sponsor → adopted → roll-over).
- [ ] Media gallery: cover image + screenshots of the live system.

**Submission deliverables (all must stay online through judging)**
- [ ] Live demo link (public, no login wall) — `stayfund-web` URL.
- [ ] Public Kaggle Notebook that runs end to end (the v2 pipeline, cleaned).
- [ ] Public GitHub repo (MIT) with the full system + model artifacts + README.
- [ ] Writeup submitted on Kaggle before Feb 28, 2027, 11:59 PM UTC — internal target Feb 22–28 window per plan, never the last day.

---

## 13. Decisions — Philip's answers (2026-12-16, spec approved)

1. **Name and URL.** "StayFund" is confirmed as the name. The demo lives on a **plain Render subdomain** (e.g. `stayfund.onrender.com`), not a Stolen Hours subdomain. Fred's note, agreed in the same exchange: keeping a publicly writable competition demo at arm's length from the company domain is tidy, and moving it under stolenhourssoftware.com later is a small job if it becomes a portfolio piece.
2. **Display currency.** **USD** everywhere on screen (§6 stands as specced). The *fee* field stays RM — that's a model input, §4a — and is not a display-currency decision.
3. **A publicly writable demo.** **Confirmed.** Anyone can add animals and simulate sponsorships during judging; the admin reseed is the cleanup lever, and Phase 6 gains a scheduled nightly auto-reseed during the judging window (see §11).
4. **Daily-cost constants.** **Use the spec amounts** — §6.1's $2.50/day (dog) and $1.90/day (cat) with size multipliers, labeled as illustrative assumptions everywhere they appear. The writeup defends them as food-and-consumables only, excluding staff and veterinary overhead.

*All four answers are now baked into the sections they touch. The spec is approved; the Phase 0 build sheet is the next artifact.*

---

## Errata (applied 2026-12-26, from the Phase 1 dual red-team)

These amendments were produced by the cold dual red-team of the Phase 1 build sheet (ChatGPT + Claude, reconciled by Fred) and ruled on by Philip. Where this section and the body of the spec disagree, this section governs until the body is revised.

- **E1 (§7):** `prediction.reasons` is the Phase 0 object `{ up, favor, softened }`, not a flat array.
- **E2 (§9):** the selection method is the deterministic state round-robin procedure of the Phase 1 build sheet, Step 5.4, replacing seed-42 RNG sampling. Eligibility, class quotas (4→24, 3→12, 2→12, 1→8, 0→4), the ≥ 8-state spread, the ≥ 40%-per-species floor, and the no-hand-picking rule are unchanged.
- **E3 (§9):** listing descriptions are scrubbed of contact information (phone numbers, emails, URLs, social handles) before prediction; predictions are computed on the scrubbed text, so stored predictions match the text stored beside them.
- **E4 (§10):** browse includes only animals with `listed == true`, `prediction != null`, and `pricing != null`.
- **E5 (§7):** API responses never contain `rawDays`/`rawPlong`; for long-wait animals, API responses carry `calDays` as `null`. Stored values are unaffected.
- **E6 (§7):** the field-level contract in the Phase 1 build sheet's Appendix A supersedes §7's inventory paragraph where names or shapes differ (`ownerId` → `rescuerId`; `status` → `listed` + `adoptedAt`; `petfinderPetId` → `petId`; 21 raw fields including `Name`; `pricing` without `costBasisDays`).
