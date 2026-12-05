# O — Implementation map for the redesigned Model Lab (read-only, 2026-12-05)

Analyst O, read-only. No repo file was edited, committed or pushed. Nothing was created in Linear or Notion. No production API was called.
Side effects: `npm ci` created `finance-frontoffice/node_modules` (and `npm test` wrote `.test-build/`). `uv sync` created `finance-backend/.venv`. All three are gitignored, and `git status` shows no new entries.

Skills applied: `vesconte-ui-builder`, which supplies the mode, the reuse ladder, PromptPanel-only states, contract truth and the copy and date rules, and `topic-investigation-depth`, which governs the coverage statement at the end.

HEADs read: frontoffice (FO) `498eb39`, backend (BE) `f7e5334`, orchestrator (ORCH) `c89db1f`, infra (INFRA) `6d467b9`, feature-store `78edd5c`, data-ops `a4b1ac8`, ml-lab `66940f6`, strategy-lab `9465716`, backtest `3a8c189`, model-registry `678b85c`.

These are the same BE, ORCH, FO and INFRA HEADs that analysts K and M read, so their line references still hold. I spot-checked several, for example compiler `:35`, `:267`, `:123/135/171`, compare `:28`, api `:1212`, and policy `:216-238`.

Mode for the redesign: **Operate**.

---

## 1. Frontoffice Model Lab today

### 1.1 Routes (`app/(app)/lab/…`) and what the redesign does to each

| Route | File (lines) | Today | Redesign surface | Verdict |
|---|---|---|---|---|
| `/lab` | `page.tsx` (77) | `ThesisList` + `FirstUse` + `AlertsFeed`; title row with New thesis and Allowance (`:25`, `HomeTitle :69-77`) | Lab home grouped by job | **Replace body.** Keep `labContext`/`load`, `Problem`, `Allowance`, `PastDataNote`, the alerts PromptPanel (`:39-52`) |
| `/lab` layout | `layout.tsx:15-30` | `LabNav` tab row (admins only), `PreviewStates` fixture switcher | HomeMap IA (Lab home · Runs · New thesis · Feature Lab · Models) | **Change nav.** FV-29 says a row needs ≥2 real choices (`lib/choice.ts`). The IA items live in `lib/model-lab/ia.ts:32,113-126` |
| `/lab/runs` | — (none) | No runs index exists. Only `/lab/runs/[id]` | Runs index at scale | **New route.** Blocked on a backend list (§5) |
| `/lab/runs/[id]` | `runs/[id]/page.tsx` (147) | Results or progress; `RunBlocks` with 8 fixed blocks (`components/model-lab/run/RunBlocks.tsx:47-56`); `SetView`/`SetResults` for sets; `Signal` for signal tests | Run report with tabs per job (Overview, Checks, …) and RunSet | **Restructure into tabs.** Reuse every block component |
| `/lab/new` | `new/page.tsx` (51) → `components/model-lab/Composer.tsx` (655) | One long form: sentence, stocks, 4 layer sections at Advanced/Full, Checks, right rail (quote, price, findings, Start run); `DepthSwitch` | Stepper: Job → Stocks → Target → Features → Model → Rules → Review | **Replace layout.** Reuse the pieces (§1.6) |
| `/lab/theses/[id]` | `theses/[id]/page.tsx` (159) | Thesis summary, actions (`:129-135`, including "Try new rules" `:133`, always refused by BE), LatestRun, RunsBlock, Notes, Schedule, Lineage | Not a named surface in BRIEF-r3. The Runs index groups by thesis | **Open question:** keep it as the group page, or fold it into Runs. Drop "Try new rules" (K Increment 0) |
| `/lab/compare` | `compare/page.tsx` (192) + `components/model-lab/compare/CompareView.tsx` (397) | Facts, Overlay/SideBySide, Difference, ConfigDiff (last), Sides | Compare, same job only, with a guard | **Reorder and add the guard.** Reuse `Facts:89`, `Overlay:137`, `SideBySide:155`, `Difference:301`, `ConfigDiff:344`, `Sides:380` |
| `/lab/models`, `/lab/models/[id]` | `models/page.tsx` (73), `models/[id]/page.tsx` (58); `components/model-lab/models/ModelCardView.tsx`, `ProposeModel.tsx` | Kept variants grouped by thesis | Models grouped by job | **Regroup.** `ModelSummary` has no job (`lib/model-lab/models.ts:47-56`) |
| `/lab/panels*` | `panels/page.tsx` (98, still uses the legacy `EmptyState`, playbook "Known inconsistencies" `:170`), `panels/new`, `panels/[id]`; `PanelBuilder.tsx`, `panel/*` | Fixtures only; BE has no panel routes | Panels, later | **Keep hidden**, or show one honest "Not yet" board. Do not build |
| `/lab/review*` | `review/page.tsx` (176), `review/[id]/page.tsx` (131) | Admin, read-only | Not in BRIEF | **Unchanged** |
| Feature Lab | — | Nothing exists in FO | Catalogue, Dossier, Sets (v1), Later | **New routes.** Backend first (§5) |

### 1.2 Data layer (`lib/model-lab/`)

- **Source seam.** The `ModelLabSource` interface is at `source.ts:48-103`. It has two implementations:
  - `BackendSource` (`backend-source.ts:70-212`): `viewer :110`, `settings :115-122`, `listTheses :123`, `getTestResults :126`, `compareRuns :129-134`, `quote :164`, `submitRun :165`, panels `:169-176` (404 → not open), `listModels :181`, admin `:208-211`.
  - `FixtureSource` (`fixtures/source.ts:275`).
- `server.ts:13-21` (`openModelLab`) picks the source. `mode.ts:16-19` returns fixtures when `MODEL_LAB_FIXTURES === 'true'` and `VERCEL_ENV !== 'production'`.
- `context.ts:29-39` holds `labContext`, one per request (`cache`), and `context.ts:44-50` holds `load()`. `context.ts:22-26` holds `resolveDepth`; it goes away with the depth modes.
- **BFF.** `app/api/model-lab/[...parts]/route.ts:1-64` is one catch-all route handler for GET, POST and PATCH. It caps the body at 64 KiB and sets `Cache-Control: private, no-store`. It calls `lib/model-lab/bff.ts:95-108` (`handleModelLabRequest`), whose closed path table is at `:28-92`.
  - **Every new browser call needs a new branch here.**
- **Platform allowlist.** `lib/platform-client.ts:21-23` uses regexes over every backend path the server may call (README rule 4). A new BE route (capabilities, runs list, features, sets) is invisible to FO until it is added there.
- **Contract types.** `contract.ts` (1429 lines). `Draft` is at `:244-262`. `parseDraft` (`validate.ts:105-143`) **rebuilds** the draft key by key, so an unknown key is dropped silently. A new draft field must be added here too.
- **Vocabulary copies in FO, which K §5 says the redesign should stop hand-writing:**
  - `params.ts:97-126`: the 28 settings; `Depth` at `:13`; `FAMILIES` at `:189`.
  - `thesis-sentence.ts:11-53`: the who, universe, does, benchmark and condition lists.
  - `check-policy.ts:60,68`: `PLACEBO_OFFERED = false` and `HOLDOUT_OFFERED = false` are **stale**. BE has `PLACEBO_SUITE_ENABLED = True` at `model_lab_compiler.py:123` and `HOLDOUT_ENABLED = True` at `:135`.
  - `fixtures/settings-v1.ts` (629 lines) is a copy of BE `configs/model-lab-settings/v1.json`.
- **Results.** `results.ts` (957 lines) is a strict parser (README rule 3).
  - The BE variant detail serves `regimes`, `named_episodes`, `seed_variance` and `benchmarks` (`app/model_lab_api.py:995-1079`). FO **does not parse them** (grep finds no reader outside fixtures). Rendering them is frontend-only work.
- Other modules: `compare.ts` (134), `models.ts` (509), `settings.ts` (234, renders the hyperparameter catalogue generically), `composer-view.ts`, `why-data.ts`, `signal-view.ts`, `alerts-view.ts`, `holdout.ts`, `ia.ts`.

### 1.3 Fixtures and mocks

- `lib/model-lab/fixtures/` holds 18 files (≈4.9k lines): `source.ts` (997), `theses.ts` (`THESIS_SPECS`, `MANY_THESIS_SPECS`), `sets.ts`, `detail.ts`, `compare.ts`, `models.ts`, `panels.ts`, `quote.ts`, `signal.ts`, `checks.ts`, `envelope.ts`, `intervals.ts`, `alerts.ts`, `admin.ts`, `world.ts`, `random.ts`, `settings-v1.ts`.
- **Fixture state switch.** The cookie `model_lab_preview` (`fixtures/source.ts:128`) controls the state. Defaults are at `:105`. Axes include role, plan, credits, run, data, thesis, composer, panels, detail, set, review, checks, keep, holdout and settings. `components/model-lab/PreviewStates.tsx` draws the switcher.
  - New axes are needed for `job`, universe kind, scale (486 runs), feature catalogue and sets.
- **E2E backend stub.** `scripts/e2e-backend-stub.mjs` listens on port 3101 and serves `/v1/tickers/index` (`:185`) and the watchlist (`:127`) for the StockPicker. It has no Model Lab routes; those come from `FixtureSource`.

### 1.4 Tests

- **Unit/contract tests**, listed explicitly in the `npm test` script (`package.json`):
  - `tests/model-lab-{value-track,thesis-sentence,mode,fixtures,bff,models,results,compare,alerts-view,composer,settings}.test.ts`
  - plus `navigation-choice`, `site-copy-lint`, `format-guard` and `locked-preview`, which also apply to Lab screens.
  - **A new test file must be added to that long `tsc … tests/x.test.ts …` command, or it will not run.**
- **Playwright** (`e2e/`, run on the fixture server): `model-lab-{alerts,checks-keep,compare,composer,flow,holdout,home,panels,prediction,run-blocks,run-polish,set-view,settings,signal,thesis}.spec.ts`.
  - Local capture configs: `e2e/local/{composer-capture,model-lab-ia-capture,panels-capture}.spec.ts`.
  - Model Lab tests total ≈6.3k lines.
  - Expect `composer`, `home`, `flow`, `thesis`, `compare` and `run-blocks` to need rewriting.

### 1.5 Design-system primitives to reuse

All of these are verified to exist.

- **`components/ui/`:**
  - `SegmentedControl.tsx` is mandatory for single-choice segments (AGENTS invariant). It returns null below 2 options.
  - `Tabs.tsx:47` for the run-report tabs.
  - `FilterChip.tsx:29` for the Runs filters (job, stocks, kept).
  - `DataTable.tsx` (`TableShell`, `TableRow`, …) for the Runs index and the catalogue.
  - `PromptPanel.tsx:246` with `lib/state-copy.ts` for **all** states. The four surfaces are dialog, page, inline and overlay; overlay is scoped to locked rankings and the composer run block.
  - Also: `MissingValue.tsx:33` (dashed mark, FV-19), `Badge.tsx`, `Stat.tsx`, `Button.tsx` (`buttonClass`), `Skeleton.tsx`, `LoadingPulse`, `ExpandingSelector.tsx`, `Dialog.tsx`, `RetryButton.tsx`.
  - `EmptyState.tsx` is legacy; do not use it.
- **Lab helpers** (`components/model-lab/ui.tsx`): `Tag :33`, `CheckMark :19`, `Section :55`, `PageTitle :72`, `PastDataNote :90`, `pct :97`, `signed :102`.
  - `formatDate :107` and `formatWhen :111` are local date helpers. Check them against FV-20: dates must come from `lib/format-date.ts`, which exports `formatDay :52`, `formatMoment :77`, `formatMonth :91` and others.
- **Charts.** All Model Lab charts are hand-rolled SVG; none use recharts.
  - `EquityChart.tsx:56`, `Sparkline.tsx:6`.
  - `run/charts.tsx`: `YearBars :50`, `MonthDots :73`, `Episodes :129`, `CostYears :173`, `CostGrid :196`, `Legend :37`, ink swatches `:45-47`.
  - `ValueTrack.tsx:41`, with its multi-value "compare several" track.
- **Fonts.** IBM Plex Sans and Mono via `next/font/local` (`app/layout.tsx:2,16-30`, variables `--font-plex-sans`/`--font-plex-mono`).
- **Tokens** (`app/globals.css:4111-4175`): `--bg`, `--surface`, `--surface-soft`, `--line`, `--line-soft`, `--line-strong`, `--text`, `--text-muted`, `--text-body`, `--text-small`, `--accent` (light `#2557D6`, dark `#C99A48`), `--up` and `--down`, button roles; dark values at `:4135-4170`.
  - Typography utilities: `.text-page-title :1270`, `.text-label-sm :1227`.
  - **There are no family-hue tokens.** The design's six hues (`r3/gen/common.py:36-37,43-44`) and the five availability shapes (`common.py:122-151`) are new.
    - The hues are a colour-role change. `design-system.md:37,45` allows only accent, `--up`/`--down` and the scoped exceptions (`:48-54`), so this is rung 6 and needs a founder-approved scoped exception recorded in `design-system.md` before it is coded.
    - The availability tag is best built as a variant of `Tag` (rung 5).
- **Doc that must change with the redesign.** `design-system.md:66` cites `DepthSwitch` as the canonical "control beside content" example. Removing the depth modes needs a doc edit.

### 1.6 Reusable versus replaced composer parts

- **Reuse:**
  - `StockPicker.tsx` (194): loads `/api/tickers/index` once (`MAX_STOCKS = 100` at `:12`). This complies with the autocomplete invariant.
  - `ValueTrack.tsx` and `ParamEditor.tsx`, with its sweep checkbox at `:76-86`.
  - `composer/ModelSettings.tsx`: the hyperparameter catalogue, already data-driven.
  - `composer/TestQuote.tsx`: `WhatRuns :40`, `PriceBars :81`, `AllowanceBar :137`, `FindingList :219`, `DuplicatesPanel :245`.
  - `composer/ChecksSection.tsx`: rigor via a segmented control; the hold-out UI exists but is dead behind the stale flag.
  - `composer/RunPreview.tsx`: the Free overlay, fake and generated client-side.
  - Logic: `thesis-sentence.ts` (`describeThesis`), `validate.ts`, `composer-view.ts`.
- **Retire:**
  - `DepthSwitch.tsx`.
  - `SentenceBuilder.tsx` as the primary input. It may survive as the live sentence, wrapped in `.sentence`.
  - The Advanced/Full layer sections.
  - The admin "Register as candidate" checkbox (`Composer.tsx:397-404`), which BE always refuses (`not_available`).

### 1.7 docs/model-lab status

- `docs/model-lab/README.md:21-57` ("Status on 2026-12-05, 00:00 UTC"):
  - Phases 0–4 and 5 (backend plus F5.1) are done and in production. B4.5 is paused.
  - **UI pass (ENG-347): "Not started: the founder launches it when implementation is complete"**.
  - The signal test is off.
  - Phase 6 has not started.
- **R6 line (`:48`).** E2 is done (backend #167/#169, FO #189). C2 is done (backend #172). E8 is half done (C12 still open). The C7 data half is merged but not yet read. E1 has not been requested. E5 can start.
- **Rules every agent must follow (`:76-86`).** Merge is not install. Run the consumer contract tests before any contract change. The FO parser is strict, so ship FO first when a value set grows. The FO client reads a closed route list. Worker changes need an infra binding.
- `docs/features/model-lab-composer.md:3` still says "the backend does not serve yet". That is **stale**.
- `docs/design/founder-verdicts.md` has an **uncommitted** working-tree diff in FO that adds FV-32 to FV-35 (24 lines). It must be committed with the redesign, or by whoever owns it.

## 2. Running the dev server

- **Scripts** (`package.json`): `dev` (`next dev`), `build`, `start`, `lint`, `typecheck`, `verify` (`lint && typecheck && test`), `qa:browser` (preflight plus Playwright), `qa:frontend`. Two Docker stacks: `dev:local*` (`scripts/dev-local.mjs` → `finance-infra/dev-local/local.py`) and `dev:platform*` (`scripts/dev-platform.mjs` → `finance-infra/platform-local`).
- **`.env.example`** declares: `BACKEND_BASE_URL`, `CF_ACCESS_CLIENT_ID`/`SECRET`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_PLATFORM_API_ENABLED=false`, `CLERK_JWT_ISSUER`, `FINANCE_*_PORT`, `BFF_IP_PROOF_KEY`, plus Stripe, PostHog and Perplexity keys. **`MODEL_LAB_FIXTURES` is not in `.env.example`.** It is documented in `docs/api/model-lab.md:9`.
- **How the server reaches finance-backend.**
  1. `lib/platform-server.ts:28-59` (`platformSession`) calls Clerk `auth()`. Without a `userId` it throws 401.
  2. It builds `createPlatformClient({ baseUrl: BACKEND_BASE_URL, getToken: session.getToken, originHeaders: backendOriginHeaders })`.
  3. It reads `/v1/me` and picks the account: the personal account, or the organisation account that matches Clerk `orgId`.
- **Auth.** Each call sends `Authorization: Bearer <Clerk session JWT>` (`platform-client.ts:51-53`) with a single 401 retry. **No service token is used.** The Cloudflare Access client ID and secret are origin headers (`lib/backend.ts:29-30`).
  - `platformEnabled()` (`platform-server.ts:20-25`) requires `NEXT_PUBLIC_PLATFORM_API_ENABLED=true`. Otherwise the Lab is `unavailable`.
  - `proxy.ts:59-68` matches `/lab(.*)` and `/api/model-lab(.*)` so that `auth()` works. They are not protected; each page draws its own signed-out state.
- **Fixture or offline mode: yes.** With `MODEL_LAB_FIXTURES=true`, `FixtureSource` is used. No Clerk, backend or platform flag is needed for the Lab, because the fixture viewer does not call `auth()`.
  - Playwright runs `npm run dev -- --port 3100` with `MODEL_LAB_FIXTURES=true`, `NEXT_PUBLIC_CLERK_KEYLESS_DISABLED=true`, `STATE_GALLERY=true` and `BACKEND_BASE_URL=http://127.0.0.1:3101`, the stub (`playwright.config.ts:22-46,81-107`).
- **Minimum to show the Lab without production credentials:**
  ```
  MODEL_LAB_FIXTURES=true NEXT_PUBLIC_CLERK_KEYLESS_DISABLED=true npm run dev
  ```
  - Optionally add `node scripts/e2e-backend-stub.mjs` with `BACKEND_BASE_URL=http://127.0.0.1:3101`, so the StockPicker's `/api/tickers/index` works.
  - States are switched with the `model_lab_preview` cookie through `PreviewStates`.
  - For QA, use `npm run qa:browser`. Per AGENTS, do not hand-pick ports or start servers for QA.
  - The real local backend needs Clerk Development keys and Docker (`dev:platform`, inputs file under `finance-infra/platform-local/.state/`).
- **Next.js docs exist** at `node_modules/next/dist/docs/01-app/` (after `npm ci`). The relevant guides:
  - `01-getting-started/03-layouts-and-pages.md`, `05-server-and-client-components.md`, `06-fetching-data.md`, `10-error-handling.md`, `15-route-handlers.md`, `16-proxy.md`.
  - `03-api-reference/03-file-conventions/{page,layout,loading,error,route,dynamic-routes,route-groups,not-found}.md`.
  - `02-guides/{authentication,data-security,environment-variables,testing}`.

## 3. finance-backend Model Lab API

- **Router.** `app/model_lab_api.py:46` (`/v1/model-lab`). Routes and lines:
  - `viewer :114`, `settings :124`
  - `theses :180`, `theses/{id} :197`, `share :251`
  - `quotes :315`, `runs POST :456`, `runs/{id} :565`, `cancel :576`
  - `tests/{id}/results :717`, `variants/{v} :979`
  - `compare :1178`
  - `keep :1276`, `holdout/open :1389`
  - `theses/{id}/evidence :1588`
  - `models :1708`, `models/{id} :1721`
  - `admin/shared :1735`, `admin/candidates :1748/:1760/:1781 (410)`
  - `consents/propose :1790`, `propose :1801`, `withdraw :1831`
- **Contract files.** `docs/openapi.json` has 23 `/v1/model-lab` paths. `docs/api-contract.json` (`contract_version 2026-11-15.1`, 153 operations) has 24 Model Lab operations, all `status: migration`, auth `clerk-session-jwt`, consumers frontoffice and mobile. The `Draft` body is typed loosely in OpenAPI. The real schema is pydantic.
- **Missing routes:** runs list, panels, library, alerts, notes, watch, features, feature sets, capabilities. FO calls panels, library and alerts, and they 404 → "not open".
- **Capability or catalogue endpoint.** The only one for the Lab is `GET /settings` (`:124-133`, `model_lab_settings.py`, `configs/model-lab-settings/v1.json`), which serves the hyperparameter catalogue. `GET /v1/admin/analyst/research/capabilities` (`app/main.py:1308`) is admin-only and belongs to the orphaned analyst research; it is not the Lab. K's Increment 1 (`GET /v1/model-lab/capabilities`) does not exist.
- **Compiler** (`model_lab_compiler.py`, 1033 lines).
  - `Literal` vocabularies at `:34-39`. `PARAMS` (28 settings, mirroring FO `params.ts`) at `:59-88`.
  - `Sentence :211-220`, `Draft :263-279` (`assets` ≤100 `:267`, `families :270`, `holdout :277`, `hyper :279`). **No `job`, `universe rule` or `features` field.**
  - `preflight` (blocked options as reason strings) at about `:532-633`. `_apply` at about `:792-932`. Phase flags at `:111-171`.
- **Compare** (`model_lab_compare.py`): `FACTS = ('period','snapshot','benchmark','costs')` at `:28`; `compare()` at `:209-229`. **No job guard.** Only signal tests are refused (`model_lab_api.py:1210-1212`, 422).
- **Theses list** (`model_lab_api.py:137-194`): not paged. It carries `sentence` (so `does`), `assets`, status and the performance summary. It has no `model` field, so the "size" job (ridge) cannot be derived from the list. The thesis detail lists tests with id, kind, at, variants, cost and status, but **no metrics** (`:220-235`).
- **Prediction block.** It is binary only: `not_binary` at `model_lab_prediction.py:145`. A barrier (3-class) run or a ridge regression gets no calibration or hit block.
- **Tests:** 38 `tests/test_model_lab_*.py` files, plus `export_model_lab_policy_contract.py`, which exports the compiler vectors that ORCH must reproduce.
- **Running it locally.**
  - Quickstart (`README.md:648-657`): venv, `pip install -e .`, `.env`, apply the infra schema, `uvicorn app.main:app`.
  - Database: PostgreSQL 16. Migrations live in `sql/migrations/platform/V*.sql`; Flyway ownership comes from `finance-infra/schema`.
  - Full stacks: `finance-infra/platform-local/compose.yaml` and `dev-local/compose.yaml`. They need Docker, Python 3.12.8, uv 0.11.13 and about 6 GB of RAM.
  - Route tests with PostgreSQL: `FINANCE_INFRA_SCHEMA=../finance-infra/schema tests/pg_route_tests.sh` (`docs/model-lab-api.md:1237-1249`). This starts a `postgres:16` container with no network.
  - CI (`.github/workflows/ci.yml:52-66,80-84`): `uv sync --frozen --extra dev`, then `uv run --frozen pytest -q` (Python 3.12, `BACKEND_WHEEL_BUILD_TEST=1`), `scripts/generate_api_contract.py --check` and `lint-imports`.

## 4. Orchestrator and infra coupling: "3 repos per draft field"

When a field is added to the draft (for example `job`, a universe rule, `features` or a 3-class band), these files must change together, in this release order.

1. **FO first** (strict parser, README rule 3). Change `lib/model-lab/contract.ts:244-262` (`Draft`) and `validate.ts:105-143` (`parseDraft` rebuilds the object, so a missing key is silently dropped).
   - Also `params.ts` and/or `thesis-sentence.ts`, `fixtures/quote.ts` and `fixtures/source.ts`.
   - Also `platform-client.ts:21-23` if a new route is involved.
2. **BE.** In `app/model_lab_compiler.py`: the `Draft`/`Sentence` models, `PARAMS`, `preflight` (availability) and `_apply` (engine config), plus a new phase flag.
   - Also `configs/model-lab-pricing.json` (`layers`) and `app/model_lab_signal_compiler.py` when signals are affected.
   - Tests: `tests/test_model_lab_compiler.py` and `tests/export_model_lab_policy_contract.py`.
   - Docs: `docs/model-lab-api.md`, `docs/model-lab-translation.md`, and the regenerated `docs/openapi.json` and `api-contract.json`.
3. **ORCH.** In `finance_research_orchestrator/model_lab_policy.py`:
   - `variant_choice :212-273` requires the **exact** draft key set (`:216-217`) and sentence key set (`:233`). It hard-codes `universe == 'picks'` and `does ∈ {rise, outperform, barrier}` at `:236-238`, and requires `assets` to have 1–100 entries (`:227`).
   - `apply_choice :309-415` is the second copy of `_apply`.
   - The vocabularies `NUMERIC`, `CHOICES`, `ORDER`, `FAMILIES`, `WHO` and `BENCHMARKS` are at `:19-43`.
   - `canonical(config) == canonical(expected)` at `:546` refuses any byte difference.
   - Also update `model_lab_signal_policy.py` and the regenerated `tests/fixtures/model-lab-policy-contract*.json` (10 files plus settings and signal), with tests in `tests/test_model_lab_*policy*.py`.
   - **An unknown draft key makes the worker refuse every run.**
4. **INFRA.** In `deploy/research-datasets/reviewed-runtimes.json`, update:
   - `orchestrator_merge_sha` (today `34b4cee`), `backend_merge_sha`, the `runtime_lock` shas and `runtime_lock_file_sha256`;
   - if the catalogue or templates change, also `model_settings_sha256` (the copy is `deploy/research-datasets/model-lab-settings.json`), `market_template_sha256` (`market-template.json`) and `signal_template_sha256`.
   - These are guarded by `deploy/research-datasets/gate.py` and `tests/test_research_worker_template_guard.py`. The server agent installs the binding, then BE turns its flag on.
5. **FO fixtures copy the settings catalogue** (`fixtures/settings-v1.ts`). That makes five places in total for one setting.

**CI per repo:**

| Repo | CI |
|---|---|
| FO | `ci.yml` (`npm ci && npm run verify`, scoped by `scripts/ci-scope.mjs`); `frontend-qa.yml` (verify, build, `qa:browser` in 4 shards) |
| BE | pytest; API-contract check; import-linter; `schema-contract.yml` |
| ORCH | `python -m pytest -q` (`ci.yml:60`) |
| INFRA | `ci.yml`: secret scan, `ci/policy.py` selection, `ci/unit.py` in a network-less Python 3.12 container (`:80-98`), and a schema proof that checks out pinned owner commits and requires an identical successful main proof before an infra merge (`:143-201`) |

Engine repos are bound through the runtime lock.

**Cure:** K's Increments 1–3 (`K-architecture.md:477-500`). Increment 1 is a capability read model and is BE+FO only, with no worker change. Increment 2 is the last three-repo change: features and plain settings become a pinned catalogue.

## 5. Gap table

Legend: **E** = exists (file); **FE** = frontend only; **BE** = needs a backend contract, no worker change; **ENG** = needs ORCH+INFRA (and possibly ML or engine) work, a new draft field or kind; **DEC** = founder decision; **DATA** = data missing.

| Surface · element | Status | Evidence / note |
|---|---|---|
| **Home** · theses list | E | `GET /theses`, `ThesisList.tsx` |
| Home · grouped by job | FE partial → BE | Beat, rise and barrier can be read from `summary.sentence.does`. "Size" (ridge) is not in the summary, so a `job` field is needed (M §4.2) |
| Home · recent runs across theses | BE | No runs list; per-thesis reads would fan out, which is forbidden |
| Home · kept count | E | `GET /models` (`listModels`) |
| Home · allowance | E | `viewer.quota` (`model_lab_api.py:114-121`) |
| **Runs index** · 486 runs, search, filters (job, stocks, kept), group by thesis, paging | BE | No `GET /runs` list; `/theses` is not paged; test rows have no metrics (K §5.2, B §3) |
| **Stepper** · Job step, 4 "now" jobs | FE (mapping) | beat = `does: outperform`, rise = `rise`, barrier = `barrier`, size = `model: ridge` (compiler `:830-850`). Not stored as a job, so BE is needed for provenance |
| Stepper · availability tags on jobs and options | FE (fixture) → BE | No capability endpoint. Build against a capability **fixture**, then K Increment 1 |
| Job · crash, risk, rank | ENG | ML labels exist (M §4.1); not compiled |
| Job · rebound, fair value | DEC | — |
| Job · rating test | DATA | — |
| **Stocks** · one stock, my list (≤100), ETFs typed by hand | E | `StockPicker.tsx`; `Draft.assets` ≤100 |
| Stocks · 686-symbol coverage count | BE | The 686 figure comes from a doc, not a served value; show it as a documented figure, or have BE serve the dataset manifest count |
| Stocks · universe kind stored (rule + tickers) | BE+ENG | Only `universe == 'picks'` is accepted (ORCH `:236`) |
| Stocks · watchlist | ENG (or FE resolve) | FE could resolve the watchlist to tickers, but the rule would not be stored |
| Stocks · sector, country | BE+DATA wiring | No sector or country in the ticker index (`lib/ticker-search.ts:20-26`) or the manifest |
| Stocks · rotation, whole platform | DEC+ENG | Shard limit (M §1.2) |
| **Target** · horizon, gain/loss tracks, 2-class (rise/outperform), barrier 3-class | E | `ValueTrack`, sentence tracks |
| Target · 3-class neutral band, ATR barrier, "no benchmark" as explicit choice | ENG (no-bench: FE+BE small) | `bench: cash` works with rise/barrier (B §2a) but the UI hides it |
| **Features** · 3 runnable families (12 cols) | E | `params.ts:189`; families Momentum/Volatility/Liquidity |
| Features · individual features (45 tech + 10 ranks) | ENG | K Increment 2 |
| Features · saved feature sets | BE+ENG | No table or routes |
| **Model** · 6 models, presets, every hyperparameter | E | `GET /settings`, `ModelSettings.tsx` |
| **Rules** · conf, exit, smooth, minhold, cool, decay, sizing, maxexp, cost, slip, exec, pmode, cash | E | `ParamEditor` over `params.ts`; today some are behind Full/admin |
| **Review** · sentence, what runs, price per stage, findings with fixes, allowance, Start run | E | `POST /quotes`, `TestQuote.tsx`, `POST /runs` |
| Review · hold-out and placebo toggles | FE | Flip the stale flags at `check-policy.ts:60,68` |
| **Feature Lab** · Catalogue (140 features, family, timing, description) | BE | The feature-store registry has the data (`feature_store/catalog/contracts.py:22-48`, per K); no route |
| Feature Lab · Dossier (IC, decay per feature) | ENG | `feature_analysis` kind, K Increment 4 |
| Feature Lab · Sets v1 (3 curated) | BE | Plus ENG to use a set in a run |
| Feature Lab · "Later" board | FE | Honest tags only |
| **Run report** · tab row | FE | `Tabs.tsx`; split `RunBlocks` |
| Run · Overview for beat (ahead of benchmark, return over time, worst fall, trades and costs) | E | results, variant detail, `EquityChart`, `YearBars`, `Episodes`, `CostGrid` |
| Run · Checks tab | E | `run/Checks.tsx`, `Stress.tsx`, `HoldOut.tsx` |
| Run · RunSet (12 variants) | E | `SetView`, `SetResults`, `SetHeadline` |
| Run · regimes, named episodes, seed variance, multi-benchmark | FE | Served at `model_lab_api.py:1067-1079`; not parsed |
| Run · rise "Hit rate" | E partial | `hitRate` parsed (`results.ts:160`) |
| Run · barrier "Wins and losses", "Time to outcome" | BE | Prediction is binary only (`model_lab_prediction.py:145`) |
| Run · size "Predicted vs actual", "Error by size" | BE | Same: needs a results profile per task (K §2.10) |
| Run · crash, risk, rank blocks | ENG | — |
| **Compare** · facts, overlay, A−B, config diff | E | `/compare`, `CompareView` |
| Compare · lead with "what changed" | FE | Reorder; `config_diff` is served |
| Compare · same-job guard | FE interim (label row of `config_diff`) → BE | BE has no job fact (`model_lab_compare.py:28`) |
| Compare · picker of same-job runs | BE | Needs the runs list |
| **Models** · list and card, propose/withdraw | E | `/models`, `ModelCardView` |
| Models · grouped by job, against own benchmark | BE | `ModelSummary` has only the statement; needs job (or a FE read of `does` via the card, which is a fan-out and not allowed) |
| **Panels** · build, eligibility (same job, stocks, horizon), today | ENG/later | FO fixtures only; the BE registry composites invariant exists (M §4.2) |
| Ratings vs models | DATA | — |
| Nav · HomeMap IA (Lab home, Runs, New thesis, Feature Lab, Models) | FE | `ia.ts`, `LabNav`, FV-29 |
| Colour · family hue marks | Founder exception | No tokens; `design-system.md:37,45` |
| Depth modes removed | FE | `DepthSwitch`, `context.ts:22-26`, `params.ts:162-170`, `design-system.md:66` |

**Recommended order for the implementer.**
1. FE on fixtures: stepper, tabs, home, compare reorder, and render the served-but-unused blocks.
2. FE capability fixture plus a K Increment 1 backend route (`/capabilities`), with the platform-client allowlist and the BFF branch.
3. BE runs-list route with job, status, headline metric and kept flag, paged and filterable.
4. BE `job` stored at accept time. This is a BE draft field, so it is a 3-repo change unless it is derived at accept time from `does`/`model` without changing the draft. Deriving it that way is BE only and needs no worker change; this is my inference.
5. Everything in the ENG rows waits for K Increments 2–4.

## 6. Repository state and checks

**Branches.**
- `claude/youthful-tesla-kitdgc` is checked out and equals `origin/main` and the remote branch (0 ahead, 0 behind) in finance-frontoffice (`498eb39`), finance-backend (`f7e5334`), finance-research-orchestrator (`c89db1f`), finance-infra (`6d467b9`) and finance-feature-store (`78edd5c`). finance-data-ops is on that branch at `a4b1ac8`.
- finance-ml-lab, finance-strategy-lab, finance-backtest and finance-model-registry are on `main` and have **no** `claude/youthful-tesla-kitdgc` branch locally or on the remote.
- **Working tree.** FO has one uncommitted change, `docs/design/founder-verdicts.md` (+24 lines, FV-32 to FV-35). All the others are clean.

**Checks run** (Node 22.23.5, npm 10.9.9; Python 3.13.18, uv 0.11.32):

| Repo | Command | Result |
|---|---|---|
| FO | `npm ci` (node_modules was absent) | OK, 12.6 s |
| FO | `npm run verify` | **Pass**, exit 0, 55.5 s. Lint clean; typecheck clean; `node --test` 768/768; follow-on suites 1/1, 16/16, 6/6, 7/7 |
| BE | `uv sync --frozen --extra dev && uv run --frozen pytest -q` | **Pass**, exit 0. 2116 passed, 884 skipped (PostgreSQL and similar), 36 subtests passed, 132,561 warnings, 50.9 s |
| BE | `generate_api_contract.py --check` | Pass |
| BE | `lint-imports --no-cache` | 9 contracts kept, 0 broken |

Caveats on the BE run:
- It used Python 3.13; CI uses 3.12.
- `BACKEND_WHEEL_BUILD_TEST` was not set, so the wheel-build test did not opt in.
- PostgreSQL route tests are skipped without `PLATFORM_TEST_OWNER_URL`, as in CI.

Not run: FO `qa:browser` and `build`, ORCH pytest, INFRA `ci/unit.py`. Docker and psql exist on this host but were not used.

## Coverage statement

- **Read in full:** BRIEF-r3; `shared.py` lines 100–165 (JOBS, UNIVERSES, PANEL_R3, RUN_INDEX); `common.py` lines 28–44 and 120–151; analysis notes B and M; K sections 0, 1, 3 and 5–6; FO `docs/model-lab/README.md`; the FO source, server, mode, context, BFF, route handler, platform-server, platform-client, ia, LabNav, lab layout and home page; `parseDraft`; the BE theses, settings and viewer routes; the BE compare core; the ORCH `variant_choice` and `validate_model_lab_payload`; and the INFRA `reviewed-runtimes.json`.
- **Read in part:**
  - K §2 (only the headings and what other sections cite).
  - A-backend-surface (not opened; I relied on B, M and K, which cite it).
  - `design-system.md` (grep hits for colour, Lab and navigation).
  - `playbook.md` (grep hits).
  - Composer.tsx, RunBlocks and results.ts (targeted lines).
  - BE `_apply` and `preflight` (line ranges taken from K and M at the same HEAD; not re-read line by line).
- **Not read:**
  - Linear and Notion: ENG-347, the UI pass issue; ENG-329/342; the Agents OS plans.
  - FO `docs/model-lab/plan.md`, `frame.md` and `ia-and-checks.md`.
  - The round-3 boards themselves.
  - Gap: an existing ENG-347 plan or sequence could change the recommended order in §5. Check it before proposing phases.
