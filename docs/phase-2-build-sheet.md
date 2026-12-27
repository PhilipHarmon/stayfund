# StayFund — Phase 2 Build Sheet: Web (Browse + Animal Page)

**Version 1.2 — 2026-12-27.** Drafted by Fred against the **built** Phase 1 API (clean grading clone, commit `1224b4b` + the Phase 1 landing on `main`). Amended from v1.0-draft the same day: the six rulings in Appendix C were decided by Philip on 2026-12-27 and are folded into the steps below. **v1.1 (2026-12-27):** the dual red-team (ChatGPT + Claude, blind) both returned **Not buildable** on v1.0 — 27 distinct defects after reconciliation, 6 blocker-grade, **zero findings rejected**. Every amendment (A-1…A-27 in `~/workspace/build-sheets/dual-red-team-reconciliation-phase-2-2026-12-27.md`) is applied in this version. **v1.2 (2026-12-27):** one ruling — Philip's Appendix F ruling on verbatim reason texts vs. the state-code ban, issued after Codex stopped before Step 4 on the collision; see the changelog. Where this sheet and the built code disagree, the built code governs the interface and this sheet is wrong — stop and report.

**Status:** v1.2 — build in progress on branch `codex/phase-2`. Codex stopped before Step 4 on a genuine collision between R-2/Step 6.1 and Step 6.3 (a served reason text embedding a raw state code); Philip ruled on 2026-12-27 (Appendix F) and this version carries the clarification. Checkpoints 0–3 stand; the build resumes at Step 4 under v1.2. No step is pending a ruling.

**Changelog:**
- **v1.1 → v1.2 (2026-12-27, Philip's ruling after Codex's Step 4 stop):** Codex stopped before Step 4 when the first long-wait fixture (petId `08fb442fa`) served a reason text embedding a raw state code — "Their State (41325) is a profile the model associates with longer waits" — colliding R-2/Step 6.1 (the raw code never renders) with Step 6.3 (reason texts render verbatim). Philip ruled: reason texts render **verbatim as served**; R-2 bans the code as a rendered **data field**, not inside the model's own sentences (Appendix F, new). Touches: header and Status (this block); Step 4.2 (served-verbatim-text bullet added); Step 6.1 (R-2 paragraph rescoped to the code as a data field); Step 6.3 (verbatim requirement explicitly includes code-embedding reason strings); T-W9 (rescoped page-wide outside the verbatim served texts; identity-section no-state-field assertion kept); Appendix C R-2 (clarification of scope recorded — the ruling stands); failure-protocol do-not list (aligned); Appendix F added; closing line updated. Checked against the ruling and needing no change: T-W8 and M-2 (the day-count rules govern a different quantity), T-W10 (already binds the ReasonsList to exactly the served texts).
- **v1.0 → v1.1 (2026-12-27, dual red-team reconciliation):** Step 4.2's 100+ prohibition redefined (a precise individualized predicted stay is what is banned; the two prescribed "after 100 days" threshold sentences are explicitly permitted) and its long-wait predicate declared per response shape (A-1, A-3); root README flip assigned to Fred (A-2); environmental-unavailability rules separated from acceptance failure (A-4); synthetic fixtures renamed under one `synthetic-` convention and the variant set completed and fully derived — pending, pricing-pending, overfunded added (A-5); capture procedure concretized with a committed capture tool (A-6) and selection rules that guarantee the properties the tests assert (A-7); group/unknown-size cost note (A-8); card sub-lines (A-9); literal "Suggested" label (A-10); custom-tier display line (A-11); §9 footer line (A-12); §6.1 cost disclosure on browse + detail (A-13); §4.3 exception list (A-14); progress proportion capped with an objective `aria-valuenow` test (A-15); numeric-absence assertions rescoped to components (A-16); order-permutation test (A-17); T-W13 fresh-build + defined scan (A-18); `api.js` status/error contract (A-19); coverage build-out incl. new T-W14 (A-20); SPA fallback routing + M-3 isolation (A-21); checkpoint regrouping (A-22); single photo rule (A-23); age/RM/banner wording (A-24); attribute-surface scan (A-25); E6 drift note (A-26); Step 0 pointers (A-27).
- **v1.0-draft → v1.0 (2026-12-27):** the six Appendix C rulings folded in (same-origin proxying, state line omitted, R-3 basis confirmed, disabled Sponsor button, adopted banner only, Method & Cost as plain text).

**Implements:** app-spec-v1 §11 Phase 2 paragraph, and through it §4b (browse), §4c (animal page), §5.4 (display rules), §5.5 (reason display), §6.2 (need score / Fully sponsored badge), §6.3 (tiers display), §10 (banner/footer honesty text). Spec errata carried in: **E4** (browse = `listed == true`, `prediction != null`, `pricing != null` — enforced server-side by the built API; the web consumes it, never re-filters it) and **E5** (no `rawDays`/`rawPlong` in any response; long-wait `calDays` is `null` — the web never sees a long-wait day count and must never reconstruct one).

**Builder:** the real OpenAI Codex — its first genuine StayFund run (Philip's ruling, 2026-12-27; the Dec 25–26 builds credited to "Codex" were run on Claude Code — see the grading reports' attribution corrections). Branch `codex/phase-2`. Graded by Fred against Step 9's numbered test contract, from a clean checkout.

---

## Preamble — read before touching anything

You are building Phase 2 of StayFund on top of a merged, accepted Phase 0 (prediction service) and Phase 1 (API + data model + seed), both graded PASS and landed on `main`. Phase 2 is the public web front end: the ranked browse page and the animal page. It is **read-only** — it creates nothing, sponsors nothing, adopts nothing. Sponsorships are Phase 4; the add-animal form is Phase 3; adoption and roll-over are Phase 5; the Method & Cost page is Phase 6.

**Sources of truth, in order:** (1) this sheet, including its appendices; (2) the **built Phase 1 API code** (`api/src/app.js`, `api/src/routes/`, `api/src/lib/serialize.js`, `api/src/models/Animal.js`) for every route, field name, and response shape; (3) `docs/app-spec-v1.md` as amended by its Errata section, for product content (texts, orderings, display rules). Appendix A of this sheet transcribes the built API contract; it was taken from the code, not from any earlier sheet. If Appendix A and the code disagree, the code governs and you stop and report the disagreement.

**The API is finished for this phase.** You may not modify anything under `api/`, `predict/`, `models/`, `scripts/`, or `tools/`, and you may not add endpoints. Everything Phase 2 renders comes from the two read endpoints in Appendix A. If you believe Phase 2 needs something the API does not expose, that is a ruling for Fred/Philip (Appendix C records the rulings Philip has already decided for the known cases) — do not improvise a workaround that changes the product's meaning.

**No secrets.** The web app needs no key, token, or credential of any kind. Browse and detail are public reads; Phase 2 never calls `POST /api/sessions/demo` (sessions belong to the write flows of Phases 3–5). The only configuration is the API base URL (Step 2).

---

## Step 0 — Verify the base (never regenerate anything)

From the repo root, on an up-to-date `main` (it carries the Phase 1 landing merge and the grader-verified `scripts/seed.json`):

1. `git status` clean. Create branch `codex/phase-2` from `main` before Step 1.
2. Phase 0 suite, repo-root form: `.venv/bin/python -m pytest predict/tests/ -q`. Expected: **29 passed** (the count at Phase 1 grading). **Do not run the Phase 0 fixture generator** — regeneration is a new acceptance event, not a refresh. If `.venv` does not exist in your checkout, create it exactly as `docs/phase-0-build-sheet.md` Step 3.1 specifies (`python3.12 -m venv .venv` + its install line) before running (A-27).
3. Phase 1 suite: from `api/`, `npm ci` then `npm test`. Expected: all green (**59 passed** at Phase 1 grading, plus any seed-dependent tests running against the committed `scripts/seed.json`). If your environment cannot download the `mongodb-memory-server` binary, first point `MONGOMS_SYSTEM_BINARY` at an installed `mongod` (the fallback `api/README.md` documents) and retry. Only if **both** routes fail is the binary environmentally unavailable in your environment — report that plainly; the API-dependent fixture capture in Step 3 then cannot run there, and the affected work follows the environmental rules of Step 3.6/Step 10 (the end state is PROVISIONAL, never COMPLETE). Environmental unavailability is **not** a checkpoint failure and does **not** trigger the failure protocol's stop rule (A-4).
4. Confirm `web/` contains exactly one file, `README.md` ("Phase 2 — not built yet."), and that `git diff --stat main -- api/ predict/ models/` is empty in your working tree before you start.

**Checkpoint 0:** both suite results reported (counts; any failure quoted verbatim), base clean, branch created; the `mongod` situation stated in one line (downloaded / system binary used / environmentally unavailable).

---

## Step 1 — Repo layout additions

Phases 0–1 layout stands untouched. Phase 2 fills in exactly this, all inside `web/`:

```
stayfund/
├── web/
│   ├── package.json
│   ├── package-lock.json        (committed — clean-install reproducibility is part of the contract)
│   ├── index.html
│   ├── vite.config.js
│   ├── .env.example             (placeholder only: VITE_API_URL=)
│   ├── README.md                (replaced only on a COMPLETE result — Step 10)
│   ├── src/
│   │   ├── main.jsx             (mount + router only)
│   │   ├── App.jsx              (the two routes + the global footer; the browse banner renders on the browse route only)
│   │   ├── api.js               (the ONLY fetch code: getAnimals(), getAnimal(id); base URL from import.meta.env.VITE_API_URL, default empty = same-origin — Step 2, R-1)
│   │   ├── labels.js            (code → display-label maps; Appendix B; the only place they exist)
│   │   ├── format.js            (presentation formatting ONLY: money, age — Step 4.3; computes no prices, no days, no scores)
│   │   ├── pages/
│   │   │   ├── BrowsePage.jsx   (§4b — Step 5)
│   │   │   └── AnimalPage.jsx   (§4c — Steps 6–8)
│   │   ├── components/
│   │   │   ├── AnimalCard.jsx
│   │   │   ├── EstimateBlock.jsx
│   │   │   ├── ReasonsList.jsx
│   │   │   ├── SponsorshipPanel.jsx   (progress + tiers + disabled Sponsor button — Step 7)
│   │   │   └── States.jsx       (loading / error / not-found views)
│   │   └── styles.css
│   └── tests/
│       ├── setup.js             (Vitest setup: @testing-library/jest-dom matchers — Step 2)
│       ├── capture-fixtures.mjs (Step 3 — the committed capture tool; the only test-side file that touches a database)
│       ├── fixtures/            (REAL API responses captured per Step 3 + clearly-labeled synthetic variants)
│       ├── browse.test.jsx
│       └── animal.test.jsx
├── api/                         (Phase 1 — read-only in this phase)
├── predict/                     (Phase 0 — read-only in this phase)
├── models/                      (frozen — read-only always)
└── docs/
```

Notes:

- Exactly two routes: `/` (browse) and `/animals/:id` (animal page). No other page exists in this phase — in particular **no Method & Cost page** (Phase 6) and nothing may link to one (see Step 6.2).
- No root package.json. No changes outside `web/`.
- The placeholder visual is CSS (a species/breed initial tile per §4b). `photoUrl` is `null` for every animal the API can currently serve, and **Phase 2 ignores `photoUrl` whatever its value** (A-23): the CSS placeholder always renders, no `<img>` is ever emitted for it, and nothing in this phase depends on it. If a Step 3 capture ever returns a non-null `photoUrl`, report it as an anomaly in your capture report — do not build image handling for it. (Spec §4b/§10: no photos in v1. This note is the single authority on the point.)

**Checkpoint 1:** tree matches exactly; lockfile present after Step 2's install.

---

## Step 2 — Dependencies (exact pins) and environment

In `web/package.json` (Node 20+; record exact `node --version` and `npm --version` in your report):

- dependencies: `react` 18.3.1, `react-dom` 18.3.1, `react-router-dom` 6.28.0
- devDependencies: `vite` 5.4.11, `@vitejs/plugin-react` 4.3.4, `vitest` 2.1.5, `@testing-library/react` 16.0.1, `@testing-library/jest-dom` 6.6.3, `jsdom` 25.0.1

Install once, commit the resulting `package-lock.json`. If any pin fails to install or resolve, **stop and report** — do not substitute a nearby version.

**Scripts (declared in `package.json`):** `"dev": "vite"`, `"build": "vite build"`, `"preview": "vite preview"`, `"test": "vitest run"`. **Test setup:** `vite.config.js` carries the Vitest block — `test: { environment: 'jsdom', setupFiles: ['./tests/setup.js'] }` — and `tests/setup.js` contains exactly the jest-dom matcher import (`import '@testing-library/jest-dom/vitest'`). At this step the suite has no test files yet; the wiring check is `npx vitest run --passWithNoTests`, which must exit 0 (that is a wiring check, not a pass). From Step 5 onward the numbered tests exist and `npm test` runs them (A-18).

**Environment:** the app reads exactly one variable, `VITE_API_URL` (an API base URL, no trailing slash). It defaults to **empty — same-origin relative paths** — which is the supported configuration under R-1 (below): the browser only ever talks to the web origin, and a proxy carries `/api/*` to the API service. Set `VITE_API_URL` only for a non-proxied experiment; a browser pointed cross-origin at the API will be blocked (the API sends no CORS headers) and that is expected, not a bug to work around. `web/.env.example` carries the placeholder only. No other env var exists; no secret exists to put in one.

**R-1 DECIDED — same-origin proxying (Philip, 2026-12-27; Appendix C). No changes to `api/`:** the built API sends **no CORS headers** (`api/src/app.js` has no CORS middleware — verified), so the web origin never calls the API cross-origin. Two proxy hops make every browser request same-origin:

- **Local dev:** `vite.config.js` carries a dev-server proxy — `server: { proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: true } } }` (`4000` is the API's default `PORT`, per `api/README.md`; if the local API runs on another port, the target follows it). With `VITE_API_URL` unset, `api.js` fetches relative `/api/...` paths and the Vite server forwards them.
- **Production:** the Render static site that serves `web/dist/` carries **two rewrite rules, in this order** (A-21): **(1)** a rewrite/proxy rule mapping `/api/*` to the API service's origin, path preserved, so the deployed page and the API share an origin from the browser's perspective; **(2)** an SPA fallback — every other path rewrites to `/index.html` with a 200 (a rewrite, **not** a redirect), so a direct navigation or refresh of `/animals/:id` serves the app and the client router resolves the route. Rule (1) must take precedence over rule (2) for `/api/*` paths. Both rules are deployment configuration, recorded verbatim (including the API origin used) in `web/README.md` at completion (Step 10) — they are not code in this repo and change nothing under `api/`.

Tests are unaffected either way: the Step 3 fixture harness runs in-process, no browser origin involved. M-3's in-browser half runs against the dev proxy (the Vite dev server serves the SPA fallback for client routes itself).

**Checkpoint 2:** the Step 2 wiring check (`npx vitest run --passWithNoTests`) exits 0; `npm run build` produces `web/dist/`; lockfile committed.

---

## Step 3 — Fixtures: real API responses, captured — never hand-invented animals

The test contract (Step 9) runs against recorded responses of the **real built API** serving the **real committed seed**. Capture them with the API's own test-harness pattern — the one `api/tests/api.test.js` already uses (A-6): `MongoMemoryServer.create()` → `mongoose.createConnection(mongo.getUri())` → `createApp({ db })` from `api/src/app.js`, with the seed loaded by `loadSeed` from `api/scripts/seed.js`, driven in-process over HTTP (supertest, as the Phase 1 tests do).

**The capture tool (committed):** `web/tests/capture-fixtures.mjs` — the one file in `web/tests/` that touches a database. It resolves the API's dependencies (mongoose, mongodb-memory-server, supertest) and modules with `createRequire` anchored at `api/package.json` (e.g. `createRequire(new URL('../../api/package.json', import.meta.url))`), so it runs against the API's own installed tree without adding any dependency to `web/`. It starts a **fresh** in-memory database (nothing pre-exists in it — isolation is what makes the count assertions below meaningful), loads the seed, captures the responses in 3.2–3.3, derives the synthetic variants in 3.4, runs the assertions in 3.5, and writes the fixture files. **Run it once from the repo root: `node web/tests/capture-fixtures.mjs`.** It also prints the SHA-256 of the `scripts/seed.json` it loaded (the committed file is the authority; the hash is provenance for the report).

1. Load `scripts/seed.json` into the fresh in-memory database via `loadSeed` (`api/scripts/seed.js`) — the capture tool performs this and steps 2–4 in the one run above.
2. `GET /api/animals` → save the full body as `web/tests/fixtures/browse.json`.
3. **Selection (by the stated property, never by name):** from that body's order — the **first long-wait animal** (`prediction.longWait === true` on the summary) → `GET /api/animals/:id` → `detail-longwait.json`. For the normal fixture, walk the summaries in browse order fetching details until the first **non-long-wait** animal whose detail has `prediction.reasons.softened === false` → `detail-normal.json` (A-7: summaries carry no reasons, so the property T-W10 asserts must be selected on the captured detail, not assumed from the summary). The seeded animal whose detail has `prediction.reasons.softened === true` (the seed contains exactly one — asserted in 3.5, found by scanning details during the same walk) → `detail-softened.json`.
4. **Synthetic variants** (the Phase 1 T-A8 pattern — derived from a real captured response, edited in exactly the named fields, and labeled synthetic **in the filename** and in a `// SYNTHETIC:` comment in the test that uses it; A-5). Every synthetic filename carries the `synthetic-` prefix; no other synthetic files exist:
   - `synthetic-detail-partfunded.json` — from `detail-normal.json`: `pricing.fundsRaised` set to half of `pricing.remainingCost`; `pricing.needScore` reduced by the same amount.
   - `synthetic-detail-fullyfunded.json` — from `detail-normal.json`: `pricing.fundsRaised` = `pricing.remainingCost`; `pricing.needScore` = 0.
   - `synthetic-summary-fullyfunded.json` — the browse summary **of the same animal as `detail-normal.json`**, taken from `browse.json`: `pricing.fundsRaised` set to its `pricing.remainingCost`, `pricing.needScore` = 0, every other field unchanged. The file holds the single summary object; tests wrap it as `{ animals: [ … ] }` when mocking.
   - `synthetic-detail-adopted.json` — from `detail-normal.json`: `adoptedAt` set to `2026-12-01T00:00:00.000Z` and `listed` set to false. (No seeded animal is adopted; Step 8's banner is exercised only through this fixture, per R-5.)
   - `synthetic-detail-pending.json` — from `detail-normal.json`: `prediction` set to `null` **and** `pricing` set to `null` — the §10 estimate-pending record (T-W12).
   - `synthetic-detail-pricing-pending.json` — from `detail-normal.json`: `pricing` set to `null`, `prediction` untouched (Step 6.4 treats either null as pending; T-W12 covers both).
   - `synthetic-detail-overfunded.json` — from `detail-normal.json`: `pricing.fundsRaised` set to `pricing.remainingCost + 25`; `pricing.needScore` = 0 (T-W11's overfunding case).
   **No other edits.** These exist because every real seeded animal has `fundsRaised` 0 and none is adopted or pending — the funded, adopted, and pending states cannot be exercised on real data until Phases 4–5, and inventing whole animals would fake the evidence.
   **In-test derivations (the only other synthetic data permitted):** a Step 9 test may transform a committed fixture **in memory** (never on disk, never committed) for exactly the edge cases Step 9 names — the unnamed animal (T-W2), the unmapped label code (T-W9), the empty favor list (T-W10), the zero-remaining-cost panel (T-W11), and the adopted+pending combination (T-W12). Each such transformation is named in its test with a `// SYNTHETIC (in-test):` comment stating the field changed.
5. **Sanity-assert each capture at capture time:** browse body has **exactly 60** animals, of which **exactly 20** are long-wait summaries; **exactly one** detail across the whole seeded set has `reasons.softened === true`; every summary's key set equals Appendix A's summary shape; each detail contains no `rawDays`/`rawPlong` key anywhere (deep check). If a capture fails its assertion, **stop and report** — the API is not what this sheet says it is (this is an acceptance failure, not an environment cause; see 3.6).
6. **Environmental unavailability (A-4):** if the capture tool cannot run because no `mongod` binary is obtainable in your environment (download blocked **and** no `MONGOMS_SYSTEM_BINARY` candidate — Step 0.3), Step 3 is recorded as **PROVISIONAL-fixtures**: no fixture files are created, no substitute data is invented, and no assertion is altered. Work continues on Steps 1–2 and 4–8; in Step 9, every fixture-dependent test **skips with the named reason** "fixtures not captured (environment)" when its fixture file is absent (the test files check for the fixture's presence and skip — a missing file must never surface as a collection error or a failure). The end state in this case is PROVISIONAL (Step 10), and the report names fixture capture as the outstanding item for the reviewer.

**Checkpoint 3:** fixtures committed (or PROVISIONAL-fixtures declared with its named cause); capture assertions green; the three real detail fixtures' `petId`s and selection properties reported; the seed SHA-256 reported.

---

## Step 4 — Shared rules (every page, every component)

### 4.1 Consume the API exactly as built (Appendix A)

- Browse order is the **server's** order — need score desc → calPlong desc → `createdAt` asc → `petId` asc, computed by the API. **The web never re-sorts.** Render the array as received; filters (Step 5) remove entries, they never reorder them.
- The web renders only the fields Appendix A lists for each shape. The detail response also carries `prediction.features`, `prediction.derived`, `seedOrder`, and other stored fields — they are not display data; do not render them, do not compute from them.
- **`api.js` contract (A-19):** `getAnimals()` and `getAnimal(id)` fetch `${VITE_API_URL}/api/animals` (resp. `/api/animals/<id>`). On a 2xx response they resolve with the parsed body. On any non-2xx response they throw an `ApiError` (an `Error` with `name === 'ApiError'` and properties `status`, `code`, `message`) — `code`/`message` taken from the parsed `{ error: { code, message } }` envelope when the body parses as one. A network failure or a non-JSON body throws `ApiError` with `status` 0. Native `fetch` resolves on HTTP 404/500 — `api.js` performs the status check itself; a fulfilled promise is never conflated with success. Pages consume it as: `getAnimal` throwing `ApiError` with `status === 404` renders the not-found view (Step 6.4); any other throw renders the error view. No stack trace, no raw error body, ever (§10's "no dead ends" rule).

### 4.2 The 100+ rule is absolute (§5.4, Erratum E5)

- **Which field says long-wait (A-3):** the two response shapes carry the flag in different places, and each consumer uses its own shape's field. On a **summary** (browse), the predicate is `prediction.longWait === true`. On a **detail** (animal page), the predicate is `prediction.display.longWait === true` — the detail's stored prediction has **no** top-level `longWait`; its twin is `pricing.longWait`, and the serializer guarantees the two agree (Phase 1 parity rule). `EstimateBlock` and every animal-page consumer use the detail predicate.
- **What is prohibited (A-1):** for a long-wait animal, never display **a precise, individualized predicted stay** — a day count presented as *that animal's* expected wait — in any UI-generated surface: rendered text, tooltips, `alt` text, `aria-label`s, progress labels. The API enforces this upstream (`display.days` is `null`, detail `calDays` is `null`) — the web's job is to never undo it: **never compute a day count from pricing figures** (e.g. `remainingCost / dailyCost` is a day count in a trench coat; the Phase 1 sheet's Appendix D.7 records this leak explicitly), never render `pricing.costBasisDays` as a stay length, never show a "~N days" string for a long-wait animal anywhere.
- **What is explicitly permitted:** the pipeline's own label **`100+ days`**, and the two prescribed sentences whose "after 100 days" states the *classification threshold*, not the animal's predicted stay — the §5.4 long-wait sub-line ("More likely than not to still be waiting after 100 days — the longest-wait group in the data.") and the §4c.2 probability sentence ("…still waiting after 100 days"). These are required text, on cards and on the animal page alike; their presence is never a 100+ violation.
- **Out of scope of the ban:** the listing `description` is served text rendered verbatim (Step 6.1) — it is the listing's own words, not a UI disclosure, and is excluded from the day-count scans (its fidelity is asserted separately, in T-W9).
- **Served verbatim text is content, not a UI rendering of a field (Appendix F):** the listing `description` (Step 6.1) and the served reason texts (Step 6.3) render exactly as served. A served reason text may embed a raw state code (e.g. "Their State (41325) is a profile the model associates with longer waits") — that is the model's own sentence, and rendering it verbatim is required, not a violation. The state-code prohibition (Step 6.1; R-2 as clarified by Appendix F) bans the code as a standalone rendered field, label, or value — never the verbatim content of a served string.
- One sanctioned exception, and it is not a display: the §6.3 suggested-tier computation uses §6.2's `costBasisDays` definition (100 for a long-wait animal) as an internal input, per R-3 (Step 7) — that basis figure is never rendered, labeled, or hinted at as a stay length anywhere.
- A non-long-wait animal displays `prediction.display.label` verbatim (`~N days` — the pipeline already rounded it). The web never formats, re-rounds, or recomputes a stay length itself.

### 4.3 Presentation formatting (the only math the web may do)

- **Money:** API values are full-precision floats (e.g. `remainingCost` 229.875). Display as USD rounded to the nearest cent, two decimals, thousands separators: `$229.88`. This is display rounding only — it changes nothing stored, ranked, or compared. (Phase 1's sheet deferred presentation rounding to this phase explicitly.)
- **Age:** from `ageMonths`, fully specified (A-24): `< 12` → `1 month` if 1, else `N months`; `>= 12` → a years part (`1 year` if 1, else `N years`) plus, when the remainder is non-zero, a months part (`1 month` if 1, else `M months`). Worked: `12` → `1 year`; `13` → `1 year 1 month`; `24` → `2 years`; `27` → `2 years 3 months`.
- **Percent:** the §4c.2 probability sentence uses `Math.round(calPlong * 100)`.
- **Named exceptions (A-14):** exactly two further display computations exist, both in Step 7 — the progress proportion (§7.1, capped as specified there) and the §6.3 suggested-tier derivation (§7, per R-3). Beyond this list and those two, nothing else is computed. In particular the web never recomputes `needScore`, `remainingCost`, or any price — it renders the API's figures.

### 4.4 Honesty texts (verbatim, no paraphrase)

- **Browse banner (§4b),** at the top of the browse page: *"Demo — listings include historical PetFinder.my data from Kaggle; all sponsorships are simulated. Predictions are estimates."*
- **Global footer (§10),** on every page: *"StayFund demo. Predictions are estimates from a model trained on historical PetFinder.my listings (Malaysia, via Kaggle); real waits vary. Sponsorships are simulated — no real money moves."*
- **Dataset-use line (§9),** in the footer on every page, alongside the §10 text (A-12): *"The listings are Kaggle competition datasets, used non-commercially in this demo under the competition's data rules."* (§9 mandates this statement in the footer; its Method-page duplicate is Phase 6.)
- **Cost-assumption disclosure (§6.1),** as plain text (no link — R-6's form) on the browse page beneath the list and on the animal page with the estimate/panel (A-13): *"Care costs are illustrative demo assumptions, not shelter-verified figures."* This line is a shared constant exported from `format.js` (`COST_ASSUMPTION_NOTE`), used by both pages.
- Everywhere a prediction appears, the word "estimate" or "expected" appears with it (§5.4) — the EstimateBlock (Step 6.2) carries this; cards carry it via the banner + the display label's section heading "Estimated wait".

**Checkpoint 4:** `api.js`, `labels.js`, `format.js` in place; the banner and the two footer texts appear in the source exactly once each (in `App.jsx`), character-for-character as above; the cost-assumption disclosure appears exactly once as the `COST_ASSUMPTION_NOTE` constant in `format.js`.

---

## Step 5 — Browse page (§4b)

Route `/`. On load, one call: `getAnimals()`.

1. **Banner** (Step 4.4) at the top.
2. **The ranked list** of `AnimalCard`s in API order (Step 4.1). Each card shows, from the summary shape only:
   - placeholder visual: initial tile (species initial + breed initial) — `photoUrl` is ignored in this phase (Step 1 note);
   - name, or **"Unnamed"** if the name is empty/missing;
   - species name (from `type` via Appendix B) + breed string as served (`breed`);
   - age, formatted per Step 4.3;
   - **estimated stay:** `prediction.display.label` under the heading "Estimated wait", with the **§5.4 sub-line** beneath it (A-9) — long-wait: *"More likely than not to still be waiting after 100 days — the longest-wait group in the data."*; otherwise: *"Estimated wait until adoption."*; a **"Long-wait risk" badge** when `prediction.longWait` is true;
   - daily cost (`pricing.dailyCost`, money format) labeled "Estimated cost of care per day";
   - remaining cost (`pricing.remainingCost`) labeled "Estimated remaining cost of care";
   - amount already pledged (`pricing.fundsRaised`) labeled "Pledged so far";
   - **need:** `pricing.needScore` labeled "Still needed" — the card's headline money figure;
   - a **"Fully sponsored" badge** when `pricing.needScore === 0` (§6.2), in place of emphasis on the need figure (the figure itself still renders as `$0.00`);
   - the whole card links to `/animals/:id`.
   - a **Sponsor button, rendered disabled**, labeled exactly **"Sponsorship opens soon"** (R-4, decided — Appendix C): a `button` element with the `disabled` attribute — visible, clearly inactive, no click handler, no active styling. Render it inside the card but **outside** the card's link element (no nested interactive elements). It opens nothing — §4d is Phase 4.
   - beneath the list, the **cost-assumption disclosure** (Step 4.4).
3. **Filters** (client-side only — the API takes no query parameters and the full browsable set arrives in the one response): a species filter (All / Dogs / Cats, on `type`) and a **Long-wait only** toggle (on `prediction.longWait`). Default view is the full ranking, unfiltered (§4b). Filtering never re-sorts (Step 4.1). The result count after filtering is shown ("60 animals" / "12 animals"). **Zero-after-filter state (A-20):** when the active filters leave no animals, the list area shows *"No animals match those filters."* and the count line reads "0 animals" — never a blank area.
4. **States:** loading view while the call is in flight; error view (plain language + a Retry button that re-calls `getAnimals()`) on failure; an empty-database response (`{ animals: [] }`) renders a plain "No animals are listed yet." message — never a blank page.

**Checkpoint 5:** browse renders the Step 3 fixture's 60 animals in fixture order; T-W1…T-W6 (Step 9) green.

---

## Step 6 — Animal page (§4c.1–4c.3)

Route `/animals/:id`. On load, one call: `getAnimal(id)`. Sections in §4c's order. **Route changes (A-20):** when `:id` changes while the page is mounted, the page returns to the loading view and fetches the new animal — the previous animal's data is never rendered under the new URL.

### 6.1 Identity (§4c.1)

From the detail shape: name (or "Unnamed"); species (Appendix B, from `type`); breed string as served (`breed`); sex (from `gender`, Appendix B); age (Step 4.3); size (from `size`, Appendix B); colors as served (`color`); health (from `health`, Appendix B); vaccination facts — Vaccinated / Dewormed / Sterilized, each labeled from its code per Appendix B; the scrubbed listing `description` **as served** (Phase 1 already scrubbed the seed text before prediction — render it verbatim; never re-scrub, never edit); fee shown as `Adoption fee: RM <fee>` when `fee > 0`, "No adoption fee" when 0 — the fee renders **as served** (whole numbers without decimals: `RM 50`), is an RM model input (§4a), and is never converted to USD (A-24); and the **listing source badge**: `seed === true` → *"Demo listing — historical PetFinder.my data"*; otherwise *"Added by a rescuer"*.

**State (R-2, decided — Appendix C):** §4c.1 lists the animal's state in this section, but the detail response carries `state` only as a raw PetFinder.my code (e.g. `41324`) and **no state-name table exists anywhere in the repo** (`predict/labels.json` covers breeds, colors, species, sizes, health — not states). **The state line is omitted in Phase 2.** Do not render the raw code as a data field anywhere — no state line, label, or value — and do not invent names. (Scope clarified by Appendix F, Philip's ruling of 2026-12-27: this bans the code as a rendered field; it does not censor served verbatim text — the `description` above and the reason texts of Step 6.3 render exactly as served, including any reason string that embeds a code.) T-W9 asserts the omission, the absence of any state field, and that the code appears nowhere outside the verbatim served texts.

### 6.2 The estimate (§4c.2, §5.4)

`EstimateBlock`, all numbers as served. The long-wait branch is chosen by the **detail** predicate, `prediction.display.longWait` (Step 4.2, A-3):

- **Expected stay:** `prediction.display.label`, with the §5.4 sub-line verbatim — long-wait: *"More likely than not to still be waiting after 100 days — the longest-wait group in the data."*; otherwise: *"Estimated wait until adoption."*
- **Long-wait probability sentence,** verbatim frame with only X substituted: *"Animals with this profile had about a X% chance of still waiting after 100 days"* where X = `Math.round(prediction.calPlong * 100)`. (`calPlong` is present in the detail shape for every animal, long-wait included — this sentence is the one place a long-wait animal gets a number, and it is a probability, not a day count.)
- **Daily cost of care:** `pricing.dailyCost` (money format) with its assumption note as **plain text, no link**. The note is instantiated from the animal's own served values, quantity- and size-aware (A-8) — `<dailyCost>` is the money-formatted served total (never divided back down):
  - `quantity === 1`, size ≠ 0: *"at an assumed $<dailyCost>/day for a <size label, lowercased> <species, lowercased> — see Method & Cost"*
  - `quantity === 1`, size = 0: *"at an assumed $<dailyCost>/day for a <species, lowercased> — see Method & Cost"* (the size adjective is omitted — "a not sure cat" is not a sentence)
  - `quantity > 1`, size ≠ 0: *"at an assumed $<dailyCost>/day for this group of <quantity> <size label, lowercased> <species plural, lowercased> — see Method & Cost"*
  - `quantity > 1`, size = 0: *"at an assumed $<dailyCost>/day for this group of <quantity> <species plural, lowercased> — see Method & Cost"*
  (The §4c.2 example instantiated; the served rate is a per-listing total — `dailyCostFor` multiplies by `quantity` — so the note names the group it covers. The Method & Cost page itself is Phase 6 — the note stays plain text with no link in this phase, per the no-broken-links rule; R-6 confirmed exactly this interim state — Appendix C.)
- **Expected remaining cost of care:** `pricing.remainingCost` (money format), labeled an estimate.
- The **cost-assumption disclosure** (Step 4.4) appears on this page with the estimate/panel.

### 6.3 Why this animal (§4c.3, §5.5)

`ReasonsList`, rendering **`text` only** — never `contributionDays`, never the feature name as a separate element (§5.5: the numbers stay available via the API; the UI shows text only):

- Heading: **"Why the model expects a longer wait"**, followed by the `prediction.reasons.up` texts in served order.
- **Softened case:** when `prediction.reasons.softened === true`, the up list carries the single largest contributor under §5.5's softened framing — head the section **"No single dominant factor — the estimate comes from the whole profile; the largest contributor is:"** instead, and render the served `up` texts under it.
- When `prediction.reasons.favor` is non-empty: a second, shorter section headed **"Working in their favor"** with the `favor` texts in served order. When it is empty, the section is absent entirely.
- Framing line under the heading(s), verbatim: *"These are patterns the model found in past listings — associations, not certainties."* (§4c.3/§5.5's framing requirement, in the spec's own terms.)
- **Verbatim means verbatim (Appendix F):** reason texts render exactly as served, character-for-character — **including a reason string that embeds a raw state code** (e.g. "Their State (41325) is a profile the model associates with longer waits"). Under Philip's 2026-12-27 ruling, a code inside a served reason sentence is content, not a rendered data field, and is **not** a violation of Step 6.1/R-2. Do not strip, mask, or rewrite it.

### 6.4 Page states

Loading view; error view with Retry; **404 → a plain "That animal could not be found." view with a link back to `/`** (the trigger is `getAnimal` throwing `ApiError` with `status === 404` — Step 4.1; never render the envelope). **Pending:** if `prediction` or `pricing` is `null` in a detail response (the §8.3 pending state — the built browse filter keeps such animals out of the list, but a direct URL can still reach one), render Identity with an "Estimate pending" note in place of Steps 6.2–7 — never a crash, never invented numbers. **Precedence (A-20):** the pending state governs the §6.2–7 sections only; the adopted banner (Step 8) is independent of it — a record that is both adopted and pending shows the banner, Identity, and the pending note, and no sponsorship panel. A 404 (no record) is a different state from pending (a record without estimates) and renders the not-found view, never the pending note.

**Checkpoint 6:** animal page renders all three real detail fixtures correctly; T-W7…T-W10 (Step 9) green.

---

## Step 7 — Sponsorship panel, display only (§4c.4, §6.3)

What §4c.4 requires on the animal page: amount pledged so far vs remaining cost (progress bar), the §6.3 tiers with the suggested tier marked, and the Sponsor button opening §4d.

Buildable now, from the detail shape:

1. **Progress:** `pricing.fundsRaised` against `pricing.remainingCost`, rendered as figures ("$X pledged of an estimated $Y remaining cost of care") plus a progress bar. The figures always render **exactly as served** (money-formatted); only the bar's fill is bounded (A-15): the proportion is `min(1, fundsRaised / remainingCost)` when `remainingCost > 0`, and **1** when `remainingCost === 0` (nothing left to fund — consistent with the badge rule below). The bar is a `role="progressbar"` element with `aria-valuemin` 0, `aria-valuemax` 100, and `aria-valuenow` = `Math.round(100 × proportion)` — that integer is the tested representation (T-W11); physical clipping/overflow is judged in M-1. When `pricing.needScore === 0`, the panel shows the **"Fully sponsored"** badge (§6.2).
2. **Tiers:** the five §6.3 tiers — **$5, $10, $15, $25, $50 / month** — displayed as amounts, plus a non-interactive text item **"Custom — from $1/month"** (§6.3's tier set includes custom ≥ $1; A-11). Display only: no selection state, no checkout, no simulated-checkout panel (§4d is Phase 4, entire).

**Suggested tier — the derivation (R-3, decided — Appendix C):** §6.3's formula is: `months = max(1, ceil(costBasisDays / 30))`; `suggestedMonthly = remainingCost / months`; the suggested tier is the smallest of {$5, $10, $15, $25, $50} that is ≥ `suggestedMonthly`, else $50. The detail response serves `pricing.costBasisDays` for normal animals but **`null` for long-wait animals** (Phase 1's accepted long-wait serializer rule). **Philip confirmed (2026-12-27) that the web applies §6.2's own definition of the basis: `effectiveBasisDays = pricing.longWait ? 100 : pricing.costBasisDays`** — for a long-wait animal the basis is 100, exactly as §6.2 defines `costBasisDays` (`costBasisDays = (cal_plong ≥ 0.5) ? 100 : cal_days`). The web therefore marks the suggested tier for **every** animal, long-wait included (20 of the 60 seeded animals — the product's core cases). Worked check: a long-wait animal with `remainingCost` $250.00 → `months = max(1, ceil(100 / 30)) = 4` → `suggestedMonthly = $62.50` → no tier ≥ $62.50 → suggested tier **$50**. The basis is an internal input to this computation only: it is never rendered, labeled, or hinted at as a stay length (Step 4.2). This is the one place the web uses a figure the serializer withheld, and it does so under this named ruling, not by improvisation.

**Marking the suggested tier (A-10):** the suggested tier carries the visible word **"Suggested"** (§6.3: marked "Suggested" in the UI) — e.g. "$15 / month — Suggested". Exactly one tier in the panel is so marked.

**The Sponsor button (R-4, decided — Appendix C):** §4b's card and §4c.4 both name a Sponsor button, but everything it would open (§4d) is Phase 4 and no sponsorship endpoint exists. **The button renders disabled, labeled exactly "Sponsorship opens soon"** — here in the panel, and on the browse card (Step 5). A disabled `button` element: no link, no click handler, no active styling. It opens nothing and promises nothing beyond its label.

**Checkpoint 7:** progress renders; tiers render with exactly one tier marked "Suggested" for normal and long-wait animals alike (per the R-3 derivation above); the custom-tier line renders; the disabled "Sponsorship opens soon" button renders in the panel; T-W11 (Step 9) green in full.

---

## Step 8 — Adopted state (§4c.5)

The detail shape carries `listed` and `adoptedAt`. When `adoptedAt` is non-null, the animal page replaces the sponsorship panel with an **"Adopted"** banner (plain text, no emoji — §4c.5's house-style note) and the Estimate/Reasons sections remain as the record of the listing. The banner is independent of the pending state (Step 6.4 precedence): an adopted record with null prediction/pricing shows banner + Identity + the pending note, still no panel.

**Scope (R-5, decided — Appendix C): banner only.** §4c.5 also describes a roll-over outcome sentence ("2 sponsorships rolled over to animals still waiting"), but no field in the built API carries sponsorship or roll-over data — that machinery is Phases 4–5. **Phase 2 renders the "Adopted" banner and nothing more: no roll-over sentence, in any wording.** The outcome sentence arrives with Phase 5. Note for grading: no seeded animal is adopted, so this state is exercisable only through the labeled synthetic fixture `synthetic-detail-adopted.json` (Step 3.4 — from `detail-normal.json` with `adoptedAt` set and `listed` false).

**Checkpoint 8:** banner renders from the `synthetic-detail-adopted.json` fixture; the sponsorship panel is absent on the adopted page; no roll-over text appears anywhere (asserted in T-W12).

---

## Step 9 — The test contract (numbered; this is the definition of done)

Automated tests run under Vitest + Testing Library against the Step 3 fixtures, with the **global `fetch` mocked** — `api.js` itself is under test, including its URL construction and its status handling (Step 4.1, A-19). **No test talks to a live API or a live database.** If Step 3 ended PROVISIONAL-fixtures (Step 3.6), every fixture-dependent test below **skips with the named reason** "fixtures not captured (environment)" when its fixture file is absent — a skip under that named cause is the only legitimate skip in this contract (Checkpoint 9).

**Browse (`browse.test.jsx`):**

- **T-W1 (order):** rendering `browse.json` produces cards whose `id` sequence (read from each card's link destination, `/animals/<id>`) equals the fixture's `animals` sequence exactly — the web did not re-sort. **Permutation case (A-17):** the same summaries fed in a deterministically permuted array order (fields untouched, order only — an in-test transformation) render in exactly that permuted order, proving the page consumes input order rather than re-deriving it.
- **T-W2 (card content):** for the fixture's first card, every Step 5.2 element is present and correct against the fixture values: placeholder initial tile; name; species name; breed; formatted age; the "Estimated wait" heading with `display.label` **and** the §5.4 sub-line for the card's case; the long-wait badge iff `longWait`; daily cost, remaining cost, funds pledged, "Still needed" figure (all money per Step 4.3 formatting); the whole-card link to `/animals/<id>`; and the disabled Sponsor `button` labeled exactly "Sponsorship opens soon", rendered outside the link element. **Unnamed case (in-test derivation, A-20):** the first summary with `name` set to `""` renders "Unnamed".
- **T-W3 (100+ on card):** for the fixture's first long-wait summary: the card shows `100+ days`, the §5.4 long-wait sub-line verbatim, and the long-wait badge; the card's rendered text contains **no** precise individualized day count (Step 4.2's definition — the label and the sub-line's threshold sentence are permitted and required); the strings `rawDays`/`rawPlong` appear nowhere in the rendered output; and no `title`, `alt`, or `aria-label` attribute value on the card contains a day-count pattern beyond the permitted phrases (A-25).
- **T-W4 (filters):** species = Dogs leaves exactly the fixture's `type === 1` cards, in original relative order; species = Cats leaves exactly the `type === 2` cards; Long-wait only leaves exactly the `longWait === true` cards; **Dogs + Long-wait only together** leaves exactly the intersection; clearing restores all 60; the count line matches each filtered length; the default render is unfiltered. **Zero case (A-20):** with the fetch mock returning a body whose summaries are all dogs, species = Cats renders "No animals match those filters." and the count line "0 animals".
- **T-W5 (honesty texts):** the §4b banner text, the §10 footer text, the §9 dataset-use line, and the cost-assumption disclosure appear character-for-character (Step 4.4 strings) on the browse page.
- **T-W6 (fully sponsored card, synthetic):** `synthetic-summary-fullyfunded.json` (wrapped as `{ animals: [ … ] }` per Step 3.4) renders the "Fully sponsored" badge and a `$0.00` still-needed figure.

**Animal page (`animal.test.jsx`):**

- **T-W7 (estimate, normal):** `detail-normal.json` shows its `display.label` (`~N days`), the §5.4 "Estimated wait until adoption." sub-line, and the probability sentence with X = round(calPlong × 100) matching the fixture's `calPlong`. It also shows the §6.2 assumption note instantiated by Step 6.2's rules **computed from the fixture's own fields** (the test states the expected string's derivation — for a `quantity > 1` fixture this is the group wording naming the served quantity and the served daily-cost total); the §10 footer text, the §9 dataset-use line, and the cost-assumption disclosure appear on the page.
- **T-W8 (estimate, long-wait — the phase's critical test):** `detail-longwait.json` shows `100+ days` and the §5.4 long-wait sub-line verbatim; the probability sentence still renders (a probability is not a day count); the §6.2 assumption note renders per Step 6.2's rules from the fixture's fields. The page contains **no precise individualized day count** (Step 4.2's definition): the scan covers the full rendered text **excluding the verbatim description block** (served listing text, asserted separately in T-W9) and every `title`, `alt`, and `aria-label` attribute value (A-25); the `100+ days` label and the two prescribed threshold sentences are the only day-count-bearing strings permitted, and both are required.
- **T-W9 (identity):** `detail-normal.json`'s identity section shows name, species, breed, sex label, formatted age, size label, color string, health label, the three vaccination labels, the description **character-for-character as served**, the fee line per Step 6.1, and the source badge matching the fixture's `seed` value. The identity section contains **no state line at all** — no state field, label, or value anywhere in it. The raw `state` code string does **not** appear anywhere in the rendered page **outside the verbatim served texts** — the `description` and the reason texts (R-2 as clarified by Appendix F, A-16): inside a served reason text (or the description) the code may appear **exactly as served**, as the model's/listing's own words; anywhere else — any field, label, tooltip, or attribute — its appearance fails this test. **Unmapped-code case (in-test derivation):** a detail with `health` set to an unmapped code renders "Not recorded" for the health line, never the raw number.
- **T-W10 (reasons):** for `detail-normal.json`: every `reasons.up` text appears under the longer-wait heading, in order; every `reasons.favor` text appears under "Working in their favor"; the framing line *"These are patterns the model found in past listings — associations, not certainties."* appears verbatim. **Component-scoped absence (A-16):** the `ReasonsList` component's rendered text consists of exactly the served reason texts, the heading(s), and the framing line — no `contributionDays` value or feature name is rendered as data anywhere in the component (the assertion binds to the component's text set, not to a page-wide string ban). **Favor-empty case (in-test derivation):** `detail-normal.json` with `reasons.favor` set to `[]` renders no "Working in their favor" section. For `detail-softened.json`: the softened heading of Step 6.3 appears and the standard heading does not.
- **T-W11 (sponsorship panel):** `synthetic-detail-partfunded.json` shows the pledged and remaining figures exactly as served and the progress bar's `aria-valuenow` is exactly **50** (A-15 — the integer is the assertion; there is no rendering tolerance). `synthetic-detail-fullyfunded.json` shows "Fully sponsored" and `aria-valuenow` **100**. `synthetic-detail-overfunded.json` shows its figures exactly as served (funds above remaining cost are displayed, not hidden), the "Fully sponsored" badge, and `aria-valuenow` **100** (the fill is capped; the figures are not). **Zero-cost case (in-test derivation):** `synthetic-detail-fullyfunded.json` with `remainingCost` and `fundsRaised` both set to 0 shows the badge and `aria-valuenow` **100**. The five tier amounts ($5/$10/$15/$25/$50) and the "Custom — from $1/month" line render for `detail-normal.json`, with exactly one tier carrying the word **"Suggested"** — the tier computed from the fixture's served `costBasisDays` and `remainingCost` by the test's own hand calculation, stated in the test. For `detail-longwait.json`: the suggested tier is also marked, computed by the test's own hand calculation using basis **100** per R-3 (`months = max(1, ceil(100 / 30)) = 4`; the calculation stated in the test). The panel's Sponsor button is present, is a `button` element with the `disabled` attribute, and carries exactly the label "Sponsorship opens soon" (R-4). No part of T-W11 is skipped.
- **T-W12 (states):** a fetch mock **resolving** with HTTP 404 and the API's error envelope (fetch does not reject on 404 — Step 4.1) renders the not-found view with a working link to `/` and the global footer present; a fetch mock **rejecting** (network failure) renders the error view and Retry re-invokes the fetch; `synthetic-detail-pending.json` renders Identity + "Estimate pending" and no estimate, reasons, or sponsorship sections; `synthetic-detail-pricing-pending.json` renders the same pending state; `synthetic-detail-adopted.json` renders the "Adopted" banner, no sponsorship panel, and no roll-over text anywhere (R-5); **adopted+pending (in-test derivation):** the adopted fixture with `prediction` and `pricing` also nulled renders the banner + Identity + the pending note, still no panel (Step 6.4 precedence); **route change:** rendering `detail-normal.json`'s page and re-rendering with `detail-longwait.json`'s id (and its mock) shows the new animal and no longer shows the previous animal's name.
- **T-W13 (build hygiene):** run **`npm run build` fresh, immediately before this check** (A-18 — a stale or absent `dist/` proves nothing). Then: `grep -rE 'rawDays|rawPlong' web/dist` (case-sensitive) returns nothing; `package.json` and `package-lock.json` contain no payment-library package (case-insensitive grep for `stripe`, `paypal`, `braintree`, `adyen`, `square` as package names); and across this whole suite, **no rendered page contains an `<input>` element** (Phase 2 has no form and no card field of any kind — the DOM assertion, not a string grep, is the proof). (This pre-loads Phase 4's §11 grep, in the stronger form the red-team required.)
- **T-W14 (browse states, A-20):** with the fetch mock pending, the loading view renders; with the mock rejecting, the error view renders and its Retry button re-invokes the fetch and, on success, the list renders; with the mock resolving `{ animals: [] }`, "No animals are listed yet." renders.

**Manual pass (spec §11 Phase 2's own test — Fred runs it at grading; the builder runs it before reporting):**

- **M-1:** browse + one normal + one long-wait animal page at desktop width and at a phone width (~390px): no overflow, no clipped figures, cards and sections in spec order.
- **M-2:** the long-wait animal's page read end-to-end by a human: no precise day count anywhere, including anything the automated scan's regex could miss (e.g. a spelled-out number) and including tooltips and accessible names (A-25).
- **M-3:** with the real API + seed running locally against a **fresh, empty database** (the seed loader preserves user-added animals, so a reused database breaks the count — A-21) and the web served through the Step 2 dev proxy (R-1): browse shows 60 animals, first card is the highest-need animal, clicking through lands on the matching animal page, **and** loading an animal page by direct URL (fresh navigation to `/animals/<id>`, not a click-through) renders that animal. The API server process's own configuration (`MONGODB_URI`, `JWT_SECRET` per `api/README.md`) is set process-locally for the run — never committed, never under `api/` edits; the web itself needs neither. (The in-process equivalent of the count/order half is T-W1/T-W2.)

**Checkpoint 9:** every test green or skipped under the one named environment cause of Step 3.6. No ruling-based skips exist in v1.2 — all six rulings are decided and the Appendix F clarification is folded in.

---

## Step 10 — Completion states, README, and the final report

This phase has exactly two honest end states:

- **PROVISIONAL:** everything built and every test that *can* run in the builder's environment green, but a named piece could not run there — in practice, fixture capture blocked by the `mongod` binary being environmentally unavailable (Step 0.3/3.6: download blocked **and** no `MONGOMS_SYSTEM_BINARY` candidate). `web/README.md` is **not** changed. The report names precisely what remains for the reviewer. Environmental unavailability is the *only* PROVISIONAL cause in this phase, and it is never reported as a failure or a pass — it is a named gap (A-4).
- **COMPLETE:** the full Step 9 contract green against fixtures captured from the real API + real seed, and the manual pass run. Only now: `web/README.md` is written (install, env, dev — including the Step 2 proxy setup and **both** production Render rules of Step 2 recorded verbatim, with the API origin used — build, test; two minutes, no folklore), and `docs/phase-2-build-sheet.md` in the repo is this sheet's final version (Fred lands it; the builder does not edit `docs/`). **The root `README.md` status line — to "Phase 2 complete — web front end (browse + animal page) in place; sponsorships arrive in Phase 4" — is likewise Fred's change at landing, not the builder's (A-2):** the builder's file scope is `web/` only, without exception, and item 7 of the final report certifies exactly that.

**Landing (the Phase 0/1 pattern — no exceptions):** work stays on branch `codex/phase-2`; push the branch if your environment allows; if it does not, deliver a **git bundle** of the branch and say so. **There is no pull request in this workflow** — do not open one, draft or otherwise. Nothing is merged and nothing is deployed by the builder; Fred grades from a clean checkout of the exact commit, and Philip's yes lands it.

**Final report format** (in your return message):

1. Base commit hash; branch name; commit list; push or bundle, stated plainly.
2. Step 0 suite results (both suites, counts; any failure quoted verbatim).
3. Every checkpoint's status, including which end state — PROVISIONAL or COMPLETE — and why.
4. The test contract by number: pass / fail / not-run for T-W1…T-W14 and M-1…M-3, with failures quoted and every skip naming its environment cause (no ruling-based skips exist in v1.2).
5. Environment: `node --version`, `npm --version`, whether the `mongod` binary downloaded (or which system binary was used, or that it was environmentally unavailable), how fixtures were captured (the Step 3 tool), and the `scripts/seed.json` SHA-256 the capture loaded.
6. Every interpretation you were forced to make, and every place this sheet, the spec, and the built API disagreed — including any disagreement Appendix C already lists, if you hit it independently.
7. A clean statement of what was **not** done: nothing merged, nothing deployed, no files outside `web/` touched, `api/`/`predict/`/`models/` unmodified, no sponsorship/checkout/session code written.

---

## Failure protocol (all steps)

On any failed checkpoint or test: **stop; do not edit expected values, tolerances, fixtures, or assertions; do not relax a rule to make a test pass.** Report the step, the expected value, the actual value, and the smallest input that reproduces it. This applies to fixture-capture mismatches (the API is not what Appendix A says), ordering failures, 100+ leaks in any rendered surface, and formatting mismatches alike. If a failure traces to this sheet being wrong, say so plainly — the sheets have been wrong before (Phase 1 needed v1.2 and v1.3) and correcting the sheet is cheaper than building around it.

**The one exception (A-4): environmental unavailability is not a failure.** If a named external dependency cannot be obtained in your environment at all — in this phase, only the `mongod` binary, after both the download and the `MONGOMS_SYSTEM_BINARY` fallback — the stop rule does not apply to the work it blocks. That work follows Step 3.6/Step 10's PROVISIONAL path: skip with the named reason, build everything that does not depend on it, and report the gap precisely. A capture that *runs* and *mismatches* is an acceptance failure and stops the line; a dependency that cannot be *obtained* is an environment fact and does not.

**Do-not list:** no changes under `api/`, `predict/`, `models/`, `scripts/`, `tools/`, or `docs/`; no new API endpoints or query parameters; no client-side re-sorting of the browse list; no precise individualized day count derived, reconstructed, or hinted for a long-wait animal, in any surface including tooltips, alt text, and accessible names (the two prescribed threshold sentences of Step 4.2 are required text, not violations; the R-3 suggested-tier computation in Step 7 uses §6.2's basis internally and never renders it — that is the sole computational exception); no `contributionDays` or feature names rendered as data; no raw `state` code rendered as a data field (verbatim served reason texts and the description are content, not field renderings — Appendix F); no sponsorship writes, checkout, card inputs, payment libraries, or session calls (Phases 3–5); no Method & Cost page or links to it (Phase 6); no photos or external images (the placeholder tile is CSS; `photoUrl` is ignored — Step 1); no secrets anywhere (there are none to have); no dependency substitutions without stopping to report; **no pull request.**

---

## Appendix A — The built API contract (transcribed from the Phase 1 code, 2026-12-27)

Base: the API service (`api/src/app.js`). All errors: `{ "error": { "code": string, "message": string } }`.

**`GET /health`** → `{ "status": "ok" }`.

**`GET /api/animals`** → `{ "animals": [summary, …] }`. Server-filtered to `listed == true AND prediction != null AND pricing != null` (E4) and server-sorted `needScore` desc → `calPlong` desc → `createdAt` asc → `petId` asc. **Summary shape (exact key set, asserted by `api/tests/api.test.js`):**

```
{ id, petId, name, type, breed, gender, ageMonths, size, photoUrl,
  prediction: { display: { longWait, label, days }, longWait },
  pricing: { dailyCost, remainingCost, fundsRaised, needScore },
  rescuerId, createdAt }
```

Notes: `type`/`gender`/`size` are numeric codes (Appendix B); `breed` is a composed display string; `photoUrl` is `null`; `display.days` is `null` and `display.label` is `"100+ days"` when `longWait` is true, else `label` is `"~N days"` with `days` = N (the pipeline's rounding, floor(x + 0.5)). The summary carries **no** `calPlong`, `calDays`, `color`, or `description` — the card never needs them. The summary's `prediction.longWait` is synthesized by the serializer from `pricing.longWait` — it exists **only** on this shape (Step 4.2, A-3).

**`GET /api/animals/:id`** → the detail object; malformed or nonexistent id → 404 envelope. **Detail shape:** the full stored record with `id`/`rescuerId` as strings — `petId, name, type, breed, gender, color, ageMonths, size, furLength, fee, vaccinated, dewormed, sterilized, health, quantity, state, photoUrl, description, listed, adoptedAt, seed, seedOrder, createdAt, updatedAt`, plus:

```
prediction: { features, derived, calDays, calPlong,
              display: { longWait, label, days },
              reasons: { up: [{ feature, contributionDays, text }],
                         favor: [{ feature, contributionDays, text }], softened },
              modelVersion, predictedAt }        // or null (pending)
pricing:    { dailyCost, remainingCost, fundsRaised, needScore,
              longWait, costBasisDays, pricedAt } // or null (pending)
```

Serializer rules the web must know (from `api/src/lib/serialize.js`): `rawDays`/`rawPlong` are **never** present (E5); when the animal is long-wait, `prediction.calDays` is present as **`null`** and `pricing.costBasisDays` is present as **`null`**; `pricing.longWait` and `prediction.display.longWait` agree (Phase 1 parity rule). Reads never call the prediction service (§8.3) — every value is stored state.

**Drift note (A-26):** spec erratum E6 says "pricing without `costBasisDays`" and §6.1 names a server config file at `api/src/config/costs.js`. Both are stale against the built code: `pricing` **does** serve `costBasisDays` (nulled for long-wait, as above) and the cost constants live in `api/src/lib/pricing.js`. The built code governs; this Appendix follows the code. (A spec erratum E7 is a paperwork candidate for a later spec touch — it does not affect this phase.)

**`POST /api/sessions/demo`** exists (fresh demo user per call; roles `donor` | `rescuer` | `admin`) — **Phase 2 does not use it.** Listed here so its existence is not mistaken for an invitation.

---

## Appendix B — Display labels (transcribed from spec §4a and `predict/labels.json`)

The web's `labels.js` carries exactly these maps — transcribed from the named sources, not invented. (Breed and color need no map: the API serves them as composed strings.) It also carries the species plurals the Step 6.2 group note needs (A-8): Dog → dogs, Cat → cats.

| Field | Source | Map |
|---|---|---|
| `type` (species) | `labels.json` `species` | 1 → Dog, 2 → Cat |
| `size` | `labels.json` `sizes` | 0 → Not sure, 1 → Small, 2 → Medium, 3 → Large, 4 → Extra large |
| `health` | `labels.json` `health` | 1 → Healthy, 2 → Minor injury, 3 → Serious injury |
| `gender` | spec §4a row 5 | 1 → Male, 2 → Female, 3 → Mixed (group/litter) |
| `vaccinated` / `dewormed` / `sterilized` | spec §4a rows 12–14 | 1 → Yes, 2 → No, 3 → Not sure |
| `furLength` (not displayed in Phase 2; recorded for Phase 3) | spec §4a row 11 | 0 → Not sure, 1 → Short, 2 → Medium, 3 → Long |

An unmapped code renders as "Not recorded" — never as the raw number, never as a guessed label.

---

## Appendix C — Rulings — decided by Philip, 2026-12-27

All six rulings were decided by Philip on 2026-12-27, exactly as recommended, and are folded into the steps above. They are recorded here so the builder can see what was chosen and what was rejected; none of them is the builder's to revisit.

- **R-1 — Origin/CORS. DECIDED: same-origin proxying; no changes to `api/`.** The Vite dev-server proxy runs locally and a Render rewrite/proxy rule carries production (Step 2). The alternative — a minimal `api/` change adding CORS for the web origin — was considered and rejected: this phase's `web/`-only file scope stands.
- **R-2 — State display. DECIDED: the state line is omitted in Phase 2.** The API serves only the raw code (41324, …) and no state-name table exists in the repo; the raw code never renders as a data field and no names are invented (Step 6.1; T-W9 asserts the omission, the absence of any state field, and that the code appears nowhere outside the verbatim served texts). A verified state-name table may be revisited in a later phase. **Clarification of scope (Philip, 2026-12-27 — Appendix F):** the ban is on the code as a rendered **data field**. Served verbatim text — the listing description and the model's reason texts — renders exactly as served, including a reason string that embeds a code; that is content, not a state rendering. The ruling itself stands unchanged; this records what it always meant.
- **R-3 — Suggested tier for long-wait animals. DECIDED: confirmed.** The web applies §6.2's own definition of the basis — `effectiveBasisDays = pricing.longWait ? 100 : pricing.costBasisDays` — inside the §6.3 suggested-tier formula only (Step 7, derivation and worked check). The basis is an internal computation input; it is never displayed as a stay length (Step 4.2).
- **R-4 — The Sponsor button in Phase 2. DECIDED: render it disabled, labeled exactly "Sponsorship opens soon"** — on the browse card (Step 5) and in the animal page's sponsorship panel (Step 7). No link, no click handler, no active styling; §4d's flow remains Phase 4.
- **R-5 — Adopted page scope. DECIDED: banner only.** No roll-over outcome sentence until Phase 5 supplies the data (Step 8); the state is exercised via the `synthetic-detail-adopted.json` synthetic fixture (Step 3.4, asserted in T-W12).
- **R-6 — "See Method & Cost" without a page. DECIDED: confirmed — plain text, no link,** in §4c.2's assumption note (Step 6.2), until the Method & Cost page exists in Phase 6.

**Red-team note (2026-12-27):** the dual red-team of v1.0 did not reopen any of these rulings, and v1.1 respects all six. The one finding that touched a ruling's edge (the §6.1 disclosure's link form, against R-6) was resolved inside R-6's own terms — plain text, no link — and extended to the browse page, where the sheet had been silent (Amendment A-13).

---

---

## Appendix F — Ruling — Philip, 2026-12-27 (verbatim reason texts vs. the state-code ban)

**How this arose:** building under v1.1, Codex stopped before Step 4. The first long-wait fixture (petId `08fb442fa`, captured unchanged per Step 3) serves this reason text: *"Their State (41325) is a profile the model associates with longer waits."* Step 6.3 requires reason texts to render verbatim; R-2 and Step 6.1 prohibited rendering a raw state code. Both rules could not be obeyed at once. Codex preserved the fixture, invented no workaround, and stopped for a ruling — the failure protocol working as intended.

**The ruling:** reason texts render **verbatim as served**. R-2 bans the raw state code as a rendered **data field**; it does not censor the model's own sentences.

**The distinction, precisely:**

- **Prohibited:** the state code rendered as a standalone field, label, or value anywhere in the UI — including a state line in the identity section (Step 6.1), and including tooltips, `alt` text, and `aria-label`s presenting the code as the animal's state.
- **Permitted — indeed required:** the code appearing **inside the verbatim text of a served reason string** (Step 6.3), exactly as served, character-for-character. A code embedded in a served sentence is content — the model's own words — not a data field. The same treatment already applied to the listing `description`; this ruling extends it explicitly to reason texts.

**Where it is applied:** Step 4.2 (served-verbatim-text rule), Step 6.1 (R-2 paragraph rescoped), Step 6.3 (verbatim requirement clarified), T-W9 (rescoped: the code must not appear anywhere in the rendered page outside the verbatim reason texts and description; the identity section must contain no state field), Appendix C R-2 (clarification recorded), and the failure-protocol do-not list. This is a clarification of R-2's scope, not a reversal: the state line stays omitted, no state names are invented, and the code never renders as the animal's state.

---

*End of sheet v1.2. The six rulings were decided by Philip on 2026-12-27 and are folded in throughout; the dual red-team reconciliation (ChatGPT + Claude, both "Not buildable" on v1.0; 27 distinct defects, zero rejected) is applied in v1.1 — see `~/workspace/build-sheets/dual-red-team-reconciliation-phase-2-2026-12-27.md`; the Appendix F ruling (Philip, 2026-12-27) is applied in v1.2. Build in progress: Codex resumes at Step 4 on branch `codex/phase-2` under this version.*
