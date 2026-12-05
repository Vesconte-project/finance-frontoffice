# Model Lab: plan and research

Start here before any Model Lab work, in any repo. The plan and research were written on 2026-12-02 and moved here on 2026-12-03 so that later agents and the server agent can find them.

## Files

| File | What it is |
|---|---|
| [`plan.md`](plan.md) | The end-to-end plan: north star, contradictions resolved, Phases 0–6 with item ids (B0.1, F1.3…), the agent execution rules, the founder's decisions (§6) and the risks. Phases 0–4 carry a status (0 and 1 on 03/12, 2–4 on 04/12) |
| [`frame.md`](frame.md) | The understanding frame: run kinds K1–K9, the questions a researcher asks, the minimum data contract, and how each answer is drawn |
| [`ia-and-checks.md`](ia-and-checks.md) | Information architecture (objects, routes, glossary) and the check families (guard, claim, stress, trigger) with their states |
| [`repo-survey.md`](repo-survey.md) | What the code did on 02/12: the canary traced hop by hop, run-kind support and data-contract coverage on the 1–6 ladder |
| [`old-frontend-lessons.md`](old-frontend-lessons.md) | What the old research UI (Finance-main) got right and wrong, prior art outside the company, and the old q-series used as a coverage test |
| [`research/r1-label-mismatch.md`](research/r1-label-mismatch.md) | R1: the label is on total return and the backtest on price return |
| [`research/r2-history-delisting.md`](research/r2-history-delisting.md) | R2: years of history per asset, and sources and licences for delisting data |
| [`research/r3-counsel-questions.md`](research/r3-counsel-questions.md) | R3: questions for counsel on showing backtest results. Not legal advice |
| [`research/r4-settings-and-reuse.md`](research/r4-settings-and-reuse.md) | R4: every setting and the earliest stage of the chain it changes, what one run can reuse from another (one training for many rule sets), what that does to the trial count, and the units to build |
| [`research/r5-reuse-without-overfitting.md`](research/r5-reuse-without-overfitting.md) | R5: every path by which reuse or cheap sweeps can cause overfitting, the guard for each, the decisions taken on 04/12 (pricing, benchmarks, limits, final training) and the ordered units. **Read before any unit that shares, caches or recomputes results** |
| [`research/r6-events-sessions-timing.md`](research/r6-events-sessions-timing.md) | R6: events, sessions and timing. What event data and timestamps exist, returns split at the open and around events, "is it still worth it after the move", the leak paths of event timing with one guard each (G0 extended to instants), the contract changes that make frequency and session explicit, the staged path to extended hours and intraday, and the ordered units. **Read before any unit that uses an event, an open price or a time of day** |

## Status on 2026-12-05, 00:00 UTC

**Installed in production** (ENG-338, 04/12):
- schema platform V15 → V21 and production V3; the admin operator bound to `58b03e1`;
- backend `main` up to `ebaeaca`, released by the gate (later merges go out with the next release);
- worker binding #285: orchestrator `27f51f0`, ml-lab `e9cba7e`, settings catalogue `703977ef`, the new `gate.py`.

**Waiting for the server agent on 05/12 morning** (one list: ENG-338 comment of 05/12 00:02):
1. shared-training binding finance-infra #287 with the pin fix #289 (orchestrator `34b4cee`);
2. signal-test template in the worker, finance-infra #288 (once merged);
3. read-only `close ≠ adj_close` count for the signal test.

**Canaries:** moved on 04/12 by the founder to [ENG-348](https://linear.app/financestocks/issue/ENG-348). They no longer block flag-on merges or installs. The technical steps stay in finance-infra `docs/ENG259_SHARDS_CUTOVER.md`.

| Phase | Code | In production |
|---|---|---|
| 0 Visible and durable | Done | Yes |
| 1 A run you can read | Done | Yes |
| 2 How sure | Done, including B2.11, B2.12 and intervals v2 for compare and sets (backend #193, frontoffice #201). F2.5 is built in the UI pass | Yes; #193 with the next backend release |
| 3 Hold-out | Done | Yes |
| 4 Try to break it | Done except B4.5 (paused). B4.6–B4.8 done; presets and every hyperparameter editable (#185); placebo suite on (#191) | Yes; #191 with the next backend release. Signal test off |
| UI pass | Not started: the founder launches it when implementation is complete (ENG-347) | — |
| 5 Models, cards, review | Backend B5.1–B5.3 and owner consent (V21) done and installed; F5.1 screens done (#202). Live slots and submit-to-live wait for the registry and production work | Yes |
| 6 Over time | Not started | — |

**Cross-phase work:**
- R5: all units merged. Unit 7a (benchmarks) is on (#182). Unit 2 (shared training) is on in orchestrator #61 and waits for binding #287. Unit 6 (pricing each distinct training once) is merged behind `SHARED_TRAINING_PRICED` (#190); backend #195 turns it on after #287 is installed.
- R6 (timing): E2 done (backend #167/#169, frontoffice #189); C2 done in the first job-contract round (backend #172); E8 half done (C11 in V17, backend #168; C12 still open); C7 data half merged (data-ops #144, not yet published or read). E1 not yet requested from the server; E5 (G0-T harness) can start now. Checked against the PRs on 2026-12-05.
- Production (ENG-201): P0–P2 done, P1 installed, P2 flag off. P3a (model export and size/memory measurement) in progress.

**Signal test (B4.3), still off.** Done: warm-up preflight (#194), IC axis at 320–390 px (#203), template binding (#288). Left: install #288, the `close ≠ adj_close` count at 0, the founder's OK. The old note about finance-infra #249 was wrong: #249 is the market template.

**Still open:**
- calibration-gap and Brier intervals stay at 86–88% coverage on 4 folds × 63 days with long horizons: a real small-sample property, documented in ENG-346, not tuned;
- the joint bar needs a pre-registered test (ENG-346);
- warm-up rows per stock in the signal-test results need the next contract round;
- **Data, deferred by the founder to the end:** prices stop at 11/11 (ENG-261); the host monitor is down since 04/12 11:27.

## Next, in suggested order

1. Server agent, 05/12 morning: the three items above. Then merge backend #195.
2. P3a: export of the chosen variant's model and the measurement table (ENG-197), then the founder sets the quota; P3b isolated executor.
3. Signal test on, after the count and the founder's OK.
4. UI pass (ENG-347), launched by the founder.
5. Phase 6 and R6 units.

## Founder decisions

Counsel and the data licences (R2, R3) are parked by the founder (03/12): they do not move the product forward now. Keep building on `picks` universes and the current price source, and do not raise them as pending.

## Small follow-ups

- **Retry wait:** add a screen-reader announcement when it ends (from #169, finding F5).
- **Verdict numbers:** apply the rule in [`../design/founder-verdicts.md`](../design/founder-verdicts.md), "How to add a verdict". Parallel branches do not pick FV numbers.

## Run it locally

`npm run dev:lab`, then open <http://localhost:3000/lab>. No backend and no Docker: the Lab reads synthetic data from `FixtureSource` (`MODEL_LAB_FIXTURES=true`), and the repository's fixture backend (`scripts/e2e-backend-stub.mjs`) serves the ticker index for the stock picker. The fixture panel on Lab pages (`components/model-lab/PreviewStates.tsx`) switches role, plan and fixture states.

- It needs Clerk **Development** keys (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_…`, `CLERK_SECRET_KEY=sk_test_…`) in the private `.env.local` or the shell, as browser QA does: the site's Clerk middleware and provider refuse to render without them, even though the Lab on fixtures never calls Clerk. Production keys are refused; keyless provisioning stays off.
- Ports are fixed: the app on `localhost:3000`, the fixture backend on `127.0.0.1:3102`. If one is in use, the command stops; free the port, never pick another. Browser QA owns 3100 and 3101.
- Build output goes to `.next-lab/`. Ctrl+C stops both processes.
- It is for looking at the Lab, not QA: browser checks run with `npm run qa:browser`.
- The real backend instead: `npm run dev:platform` (Docker and Clerk and Stripe test keys; see `finance-infra/platform-local/README.md`).

## Rules every agent must know

1. **Merge is not install.** Read the latest `finance-prod/<component>/…` check on the merged commit. Neutral means observed, not installed.
2. **Run the consumer's contract tests before any contract change.** In the B0.4 incident the backend changed the compiled job, and the worker, which rebuilds the job from its pinned template, refused every run. Export `tests/export_model_lab_policy_contract.py` from finance-backend and run the orchestrator's policy tests against it.
3. **The frontoffice parser is strict.** `lib/model-lab/results.ts` validates the backend's results. An unknown value on a field it checks (a guard scale, a version, a reason on a guard that holds) fails the whole results page. New fields are ignored. Only add fields; if a value set must grow, ship the frontoffice change first.
4. **The frontoffice client reads a closed list of routes.** `lib/platform-client.ts` names every backend path the site may call. A new backend route is invisible to the site until it is added there (#172).
5. **Worker changes need a binding.** Orchestrator, backtest, ml-lab and strategy-lab changes reach production only through a finance-infra binding (`deploy/research-datasets/reviewed-runtimes.json`, `docs/ENG259_SHARDS_CUTOVER.md`) that the server agent installs. Backend-only changes deploy through the release gate; a schema migration needs a finance-infra registration and the server agent first.
6. **Check the Vercel deploy after a frontoffice merge.** On 03/12 two merges created no deployment. Look for a production deployment of the merge sha, and ask for one if it is missing.
7. **No production data leaves the server.**
8. **Locked previews never call the API.** They are fake and generated in the browser.
9. **Respect the compute budget.** Read [ENG-335](https://linear.app/financestocks/issue/ENG-335) on agent compute and long jobs on the laptop before you start one.
