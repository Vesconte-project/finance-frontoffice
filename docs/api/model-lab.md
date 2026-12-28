# Model Lab API

Status: **served by the backend**, except the alerts inbox. The `docs/model-lab-api.md` and `docs/api-contract.json` of `finance-backend` are the source of truth for what it serves. This document is the frontoffice's consumption note: `lib/model-lab/contract.ts` holds the TypeScript types, `lib/model-lab/backend-source.ts` the client, and `lib/model-lab/fixtures/` a synthetic implementation of the same interface for design review and browser QA. A route that is not served ends in `unavailable` or `not-found` and the page says so instead of inventing data.

## Modes

| Variable | Effect |
|---|---|
| `MODEL_LAB_FIXTURES=true` | Synthetic in-memory data. Never active when `VERCEL_ENV=production`. The browser QA server sets it. |
| not set | Platform API under `/v1/model-lab`. When it answers 404 to `GET /model-lab/viewer` (a backend without the routes), `/lab` (formerly `/models`) shows "The Model Lab is not open yet". |

## Who it opens for

`/lab/**`, `/alerts`, `/dashboard/research/synthetic` (the Lab's own jobs on example data) and `/api/model-lab/**` follow the state of `research.ai` in the backend's catalogue (`lib/surfaces.ts`, `lib/surface-access.ts`). For an account the site reads `GET /v1/accounts/{account_id}/access`; for a reader with no session, `GET /v1/features` (`lib/released-features.ts`). Releasing the feature in the backend changes every row below with no change on the site:

| Answer | Pages | `/api/model-lab/*` | Menu |
|---|---|---|---|
| Allowed | as described below | as described below | Alerts and Model Lab |
| Refused for the account's plan, billing or quota (`allowed: false`, any reason but the two below) | The same pages, which say what the plan leaves out | as described below; the backend refuses what the plan does not include | Alerts and Model Lab |
| Closed: `feature_internal`, `feature_qa`, or no such feature in the answer | 404 | 404, no body | neither |
| Signed out, `research.ai` not among the released features, or that list not read | 404 | 401 | neither |
| Signed out, `research.ai` released | Sign in, then back to the address asked for | 401 | Alerts and Model Lab, at the end of Today |
| Not read: platform API off, timeout, upstream error | Not opened, with a retry (below) | 503 | neither |
| Session token lapsed in an open page (a page load renews it) | Not opened, with a retry (below) | 401 | neither |

Not opened, a page says "Model Lab didn’t respond" when it is loaded or reached from outside the Lab. On a move between two Lab pages the layout stays and does not run again, so the page shows the site's general "This page didn’t load". Both have "Try again". A page asks before it returns anything, or its first markup would be sent inside the 404.

The backend decides the state of a feature before the account's plan, so a refusal for any other reason means that the feature is open and the account has no right to it now. The Lab is drawn for that reader too: "Free plan" with "See plans" on the home, the Pro prompt in place of Your run in the composer, the locked checks in a run. So a visitor who signs in from a link and has no plan finds the page they asked for. Before the release no ordinary account gets that answer.

`/dashboard/research` and `/dashboard/research/{id}` are saved AI research, the reader's own results: they need an account and stay readable after the feature closes. Every address under `/dashboard` sends a signed-out reader to sign in before the feature is asked about (`proxy.ts`), whether or not there is a page.

`GET /v1/features` names the released features and nothing about the others. A closed page has the status, the title and the drawn page of an address with no page. The raw response is not the same: Next's data in it still names the route and its script files, so a reader who looks at the source can tell that the address exists.

The server asks for the list with no session, keeps the answer for one minute (the backend's `max-age`) for all visitors, and waits ten seconds after a failed one. A backend without the route (404) has nothing released. An error, a timeout (three seconds) or a body that is not a list of names is a failed read: the pages stay closed and `/api/navigation` answers 503. Both are logged as `released_features_failed` with the status. The list does not say which released feature needs no account. The site names them in `OPEN_WITHOUT_ACCOUNT` (`lib/feature-access.ts`): once released they are open to every reader, whatever their session, and a list that cannot be read shows the page's own failed state. For any other, a visitor signs in first.

The menu that lists the entries asks `/api/navigation` when it opens; the entries are not in the page or its scripts, so static pages stay static. The first of the menus to open asks, or the menu of a company page on a phone. An account has the entries in its own menu, and in Today the ones that need no account; a visitor has all of them in Today. It keeps a 200, which is about this reader; after a 401 or a 503 the next opening asks again. The footer, the home and the marketing pages carry no link to a page behind a feature, because they would need a request on each page view. The sitemap lists only pages that need no account. The generic relay `/api/platform/*` answers 404 to `model-lab/*`. An access answer that fails is logged as `platform_session_failed` with its step (`access_request`, `access_response`) and status.

## Boundary

- The browser calls only `/api/model-lab/*` (one catch-all route, `app/api/model-lab/[...parts]/route.ts`). The route validates the request body (`lib/model-lab/validate.ts`) and calls the source. Browser code never reaches the backend or a provider directly.
- Server helpers call `/v1/model-lab/*` through `lib/platform-client.ts`, whose allowlist is closed: reads and writes are listed per path; `POST /model-lab/runs` requires an `Idempotency-Key`.
- JSON is snake_case on the platform and camelCase in the frontoffice; `lib/model-lab/case.ts` converts at the edge.
- Every list is wrapped (`{ theses: [...] }`), never a bare array.

## Routes

| Method and path | Purpose | Who |
|---|---|---|
| `GET /model-lab/viewer` | Role (`investor` or `admin`), plan, quota (`kind`, `unit`, `remaining`, `limit`, `period_ends_at`, `status`, `reason`; `status` is `available`, `exhausted` or `unavailable`, and `remaining` and `limit` are null when the balance cannot be read, with the cause in `reason`; parsed by `lib/model-lab/quota.ts`, where an unknown status reads as `unavailable`), unread alerts | signed in |
| `GET /model-lab/theses` · `GET /model-lab/theses/{id}` | Summaries; one thesis with versions, tests, its latest keep and its context | owner |
| `GET /model-lab/theses/{id}/evidence` | The latest completed run's performance, contributions and coverage. Checks, limits, history and (admins) `ordering` are not built: empty or null, with `not_built` in `unavailable` | owner |
| `POST /model-lab/theses/{id}/share` | Share the thesis with the other admins (read-only for them) | admin, owner |
| `GET /model-lab/tests/{id}/results` | Variants of a test, dimensions, series (see Test results) | owner |
| `POST /model-lab/quotes` | Price and preflight findings for a draft; no side effects | Pro |
| `POST /model-lab/runs` | Start a run from a draft (202). Requires `Idempotency-Key`; the same key returns the same run | Pro |
| `GET /model-lab/runs/{id}` · `POST /model-lab/runs/{id}/cancel` | Progress, stages, failure and refund; cancel. `{id}` is the job's; `test_id` is the run's own id in every state (absent from older backends), and `result_test_id` the same id only once its results can be read | owner |
| `GET /removals` · `POST /removals` `{kind: "thesis" \| "run" \| "definition", id}` · `POST /removals/{id}/undo` | Delete a thesis with its runs, a run (named by its `test_id`) or a saved set, and bring it back for 30 days. It is the one deletion of the whole site, the account included, so it names no account: the page reads the list on the server and the browser asks through `/api/platform/removals` (`lib/removals.ts`, one client; words and answers in `lib/model-lab/removals.ts`). `kinds` says what the backend deletes now: a delete action is drawn for those alone, and for none when the field is absent or the read fails. The date a thing is gone for good is `erase_after`, never computed here. Refusals carry a closed `detail.reason` (409; 403 `read_only_role`); a 404 on the ask reads as already deleted. A deleted run still counts as a try and its cost is not returned | owner |
| `GET /model-lab/alerts` · `POST /model-lab/alerts/read` | Inbox; mark ids or `all`. Not served yet: `/alerts` says so (see Errors) | owner |
| `GET /model-lab/panels/who-can-join[?model_id=…]` | The viewer's kept models with the three facts a panel needs to share, and the groups that share all three (BE-42). No panel is stored. Read raw by `lib/model-lab/panel-join.ts` | owner |
| `GET /model-lab/models` · `GET /model-lab/models/{test_id}-vNNN` | The viewer's models (every kept variant) and one model's card: each line `{value, source, reason}`, no score (B5.1, B5.3; finance-backend #178, #183). Parsed strictly by `lib/model-lab/models.ts` | owner; an admin reads a card once shared or proposed |
| `GET /model-lab/consents/propose` · `POST /model-lab/models/{id}/propose` `{account_id, consent_text_version, consent_text_sha256}` · `POST /model-lab/models/{id}/withdraw` `{account_id}` | The owner proposes a model to Vesconte with the consent text shown (201, 200 when already proposed, 409 with a closed `reason`), and withdraws it once, for good (409 `not_proposed`) (B5.2; finance-backend #187) | owner only (404 for anyone else) |
| `GET /model-lab/admin/shared` | Theses the admins shared, each with the model that stands for it (`model_id`, returns in percent) | admin |
| `GET /model-lab/admin/candidates` · `GET /model-lab/admin/candidates/{id}` | Models their owners proposed (read-only) with platform counts, and one candidate with its card and `vs_active` (null, `no_active_model`). `POST /admin/candidates` answers 410 `owner_must_propose` and is not in the client's route list | admin |
| `GET /model-lab/capabilities` | What the Lab offers, version 1: jobs, universe kinds, composer steps with every setting, feature families, result blocks, limits, each with its availability (finance-backend `docs/model-lab-capabilities.md`). Read raw by `lib/model-lab/capabilities.ts`: an unknown state reads as Not yet, a `retired` entry is not shown, an unknown universe kind is left out. `whenHolds` evaluates a constraint's `when`, with the pseudo-settings `variants_above` and `exitgap_below_conf` | owner |
| `GET /model-lab/runs?job=…[&universe_kind&kept&q&thesis_id&cursor&limit]` | The run index (BE-4): one job's runs, newest first, keyset cursor, `counts.by_job`. `universe_kind` is `one` or `list` only until runs store their rule (BE-6; any other kind is 422). A run with no assets serves `universe: {kind: null, count: 0}` and `unavailable.universe = "no_assets"`. Read raw by `lib/model-lab/run-index.ts` | owner |
| `POST /model-lab/universes/resolve` `{rule:{kind, ref, cap}, tickers?, draft?}` | A universe rule resolved to tickers (BE-5; a 404 reads as "not open"). `tickers` carries a chosen list (`one`, `list`). `draft?` is the composer's draft (sent with `assets: []`): a rule's members are then admitted by their prices in that test's period, a member without a year of them is in `dropped` as `thin_history`, the limit is `test_period_members` (its text is shown as served), and a list cut to the largest carries `resolved.cap_basis = "today"`. The reasons in `dropped` are the closed list of the contract (`Dropped`, kept in `tests/fixtures/universe-dropped.json`); their words are in `DROPPED_REASON`. Without `draft` the limit is `current_members` and the page says "Today's members only". A 422 for a request with `draft` is asked once more without it (`resolveForDraft`). The composer asks again when the test's period moves (`lib/model-lab/universe-follow.ts`). Read by `lib/model-lab/universes.ts` | owner |

`admin` is the role behind the permission `research.internal.run` today. The mapping is the backend's to confirm (ENG-259).

## Test results

`parseTestResults` (`lib/model-lab/results.ts`) checks the answer; a shape that does not fit is `upstream`.

- `status` is `completed` or `expired`. An `expired` test has `variants: []` and no series. After the job is purged `receipt` is null with `unavailable.receipt = "test_purged"`.
- A field without a stored source is `null`, with a reason code in the variant's or the top-level `unavailable`. The page words the reason and never reads null as zero.
- `dates` and `benchmark_series` are set once at the top when every variant shares them. Otherwise each variant carries its own, and the page draws one chart per period without re-aligning or re-basing.
- Units: `net_return` in percent, `excess_points` in points, `hit_rate` from 0 to 1. Series use 1 as the value before the first day, so `series[0]` already includes that day.
- The benchmark line and `excess_points` are served only when the run proves the benchmark had a price on every day. Otherwise both are null, with `benchmark_completeness_unknown` or `benchmark_days_missing`; the latter fills `benchmark_days_missing` and `benchmark_days_total` on the variant, and the page says the count. Runs from before the new engine and worker are installed are all unproven, so the page opens on the return after costs when no variant has points against the benchmark.
- Excess points can be present while the benchmark series is not: a series that does not match the recorded total is withheld as `benchmark_series_invalid`.
- `hit_rate` is the share of held position-days with a positive contribution. It is not model accuracy.
- `variants[].id` is the engine's variant name (`v001`, ...); `benchmark_symbol` is null for cash and for benchmarks that are not one symbol.
- `hold_out.status` is `sealed` (`not_opened`) or `opened` (`opened_once`) on a run that reserved a stretch, and `not_available` with `applied: false` on one that did not (`not_requested`; `not_built` from an older backend). `grids` is `{ status: "not_available", reason: "not_built" }`: there are no precomputed settings. `opened.test_id`, `variant_id` and `keep_index` are null once the run that opened it is deleted: the stretch stays opened, and the page says so without naming a run. The 409 of opening one carries the same `opened`.
- `hold_out.not_scored` names every completed variant without hold-out numbers to open: `{ variant_id, failure_code, failure_stage, failure_reason, unavailable }`, the codes null when the worker recorded none, and a null `failure_reason` with `unavailable.failure_reason`. It is optional: absent is an older backend and the hold-out shows as before; served, a shape that does not fit is `upstream`. For a variant it names, the hold-out says "No hold-out numbers" and why, where "Open hold-out" is offered to the others. The refusal `holdout_results_missing` carries the same row as `not_scored`; there a shape that does not fit is not a refusal, and the opening reads as failed.
- 500 means the stored results failed verification or a stored object no longer exists. It is permanent: the frontoffice reads it as `failed-verification` on this route only and offers no retry. 503 is temporary and keeps the retry.
- 409 means the run has not completed (queued, running, failed or cancelled). 404 is a test that is not the caller's, or a platform without this route yet.
- In the thesis detail a test's `status` can be `expired`, and its `cost` is null when what was charged is not recorded.
- In a variant's detail, `unscored_tail` feeds the run panel's "Last sessions" row: the sessions without a return, without a label and, when `sessions_without_prediction` is above 0, without a prediction, with the reason under it. `run_end_session`, `sessions_without_prediction` and `without_prediction_reason` are optional: absent or null, the row reads as before and the last scored session dates the end of the data; served, `run_end_session` dates it. With `unavailable["unscored_tail.coverage"]` (`coverage_mismatch`, `export_invalid`) no count is shown. Read by `readUnscoredTail` in `lib/model-lab/results.ts`; a new field that does not fit drops the three, not the row.
- In a variant's detail, `wins_losses` and `time_to_outcome` belong to the job "Gain before loss": how many of the predicted days got the gain first, the loss first or neither, and after how many trading days (`bins`, each day or each run of days, the last one open when an answer came later than the days given). They are what the stocks did, not how often the model was right. Both are optional: absent is an older backend, whose capabilities say `not_yet`; null carries its code in `unavailable` (`not_this_job` on every other job). Read by `readWinsLosses` and `readTimeToOutcome` in `lib/model-lab/run-context.ts`: counts that do not add up are `detail_part_unreadable`, never drawn. The words are in `lib/model-lab/outcomes.ts`.
- Every block that comes from a run's predictions (`prediction`, `unscored_tail`, `wins_losses`, `time_to_outcome`) can be null with `predictions_busy` (the backend reads a few runs at a time) or `bundle_read_deadline` (it ran out of time). The rest of the detail is served, and the next request tries again. The daily calls of one stock answer 503 instead.
- `test_periods` says how many of a run's test periods were scored and why the others were left out: `{ version: 1, planned, scored, left_out, reasons: [{ reason, count }] }`, on each result variant, on a variant's detail and on the opened hold-out's `results` (there, the periods whose test days meet the hold-out's dates). It feeds "Test periods" in the run panel, the count in the set's cells ("8/12" where the cells are narrow, named once in the grid's caption), and "Hold-out periods" in the hold-out and the model card. Every part is optional: absent is an older backend and shows nothing; null shows the mark with `unavailable.test_periods`; a shape that does not fit, or counts that do not add up, is null with `detail_part_unreadable`. An older backend may leave the hold-out's counts among its `metrics`; they are not shown as metrics.
- The same reason codes come as `reason` on each of `folds[]` and `prediction.folds[]` (a period whose `status` is not `completed` was left out, and none of its numbers is shown even when the run kept some; `no_outcomes_yet` marks a scored one whose outcomes are still to come, which has numbers in sample only), as `failure.reason` on a failed run, as `failure_reason` on `failed_variants[]`, on `hold_out.not_scored[]` and on a run index row. Beside each comes the code of where it stopped (`failure.code`, `failure_code`; `tests[]` of a thesis carries the code alone). `lib/model-lab/test-periods.ts` holds the one table of words for every code and every reason: the reason where there is one, else where it stopped, and a training without a reason adds that it was not recorded, or that the retention removed it (`results_expired`). Once the results are deleted the code of a run is null too, and the removal is all it says. A code it does not know reads as "The reason was not recorded.", never as the code. A failed run says nothing only when neither is served.

## Errors

`unauthenticated` (401), `forbidden` (403), `not-found` (404), `conflict` (409), `invalid` (400/422), `quota` (402), `rate-limited` (429 with `Retry-After`), `unavailable` (503), `failed-verification` (500, test results only), `upstream` (anything else). The frontoffice maps the status, never echoes backend text. On `/alerts` (moved from `/models/alerts` on 2026-12-02), a 404 for the inbox reads as "not open yet" (an `empty` state), because the backend does not serve the route; any other failure is an `error` with a retry. The page also reads the theses to show each source's latest run; the inbox stands without them.

## Rules the backend must keep

- The frontoffice is where everyone builds models, admins included: create, edit their own, run and test, read results and history. Admins also share theses with each other and read, without deciding, the models their owners proposed for production. Nothing else is served under `/model-lab/admin`.
- A model is private to its owner. Only an admin can share, only their own thesis, and only with the other admins. A customer's model is never shared, and `shared_at` is always null for a customer.
- A shared model is read-only for everyone but its owner.
- Selecting a candidate does not approve it. Approval, switching models on or off in production, versions and deployments, linking models to public pages, analytics, monitoring and audit logs are backoffice work (`finance-backoffice`). `review` on a candidate only reports the backoffice decision (`waiting`, `approved`, `declined`).
- A run is a research job. The backend compiles a draft into its existing research job (`/v1/research/jobs` compiler, `claim-next` worker, the `internal_research` queue for admin runs) and does not add a second way to run models (ENG-208).
- The platform returns numbers and thresholds ("3 of 5 checks hold"), never a verdict label about a thesis, and never a forecast.
- The quota `unit` is named by the API (`{ one, many }`); the UI renders whatever it names (unit still undecided, Linear PRD-80).
- A failed run refunds its cost and says so (`failure.refunded`). `failure.code` says where it stopped, and `failure.reason` why its training failed; a null reason comes with `failure.unavailable.reason`.
- A draft's sentence, `values.horizon`, `values.label`, `values.gain`, `values.loss`, `values.regime` and `values.bench` must agree; `validate.ts` rejects a draft that does not.

## Engine pieces this relies on

- `finance-strategy-lab`: panel consensus routing (`strategy_lab/routing/panel_consensus.py`).
- `finance-ml-lab`: `label.reference_price_column` for benchmark-relative labels.
