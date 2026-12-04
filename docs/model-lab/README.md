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

## Status on 2026-12-04, 12:00 UTC

**Installed in production** (ENG-338, as recorded by the server agent on 03/12):
- platform V14 and the durable record;
- backend `a5d2f60`, on total return;
- worker binding `15f4c3d` (#264) with template `ba30912a`;
- the backfill.

Nothing was installed on 04/12. Everything below is merged on `main` and waits for the install order in [ENG-338](https://linear.app/financestocks/issue/ENG-338). The frontoffice deploys from `main` on Vercel, so its screens are live and show only what the installed backend serves.

| Phase | Code | Installed |
|---|---|---|
| 0 Visible and durable | Done | Yes |
| 1 A run you can read | Done: B1.3 and B1.5 (backend #145), B1.4 (backtest #23, backend #146), period guard in sessions (#147) | No: backend release and worker binding #265 |
| 2 How sure | Done, B2.1–B2.10 and F2.1–F2.4 (table in `plan.md`). B2.8 regimes is behind `JOB_CONTRACT_V2_ENABLED` (backend #174, open) | No: V15, backend release, worker bindings |
| 3 Hold-out | Done: B3.1 and B3.2 (backend #162, V16; orchestrator #52/#53), F3.1 (frontoffice #190). Turned on by backend #171 (open) | No: V16, binding #272, then merge #171 |
| 4 Try to break it | Done except B4.5 (paused). Flags `PLACEBO_SUITE_ENABLED` and `SIGNAL_TEST_ENABLED` stay off | No: worker binding #268 (merged) |
| 5 Models, cards, review | Not started | — |
| 6 Over time | Not started | — |

**Cross-phase work (research R5 and R6):**
- R5, reuse without overfitting:
  - stage keys (#164), counted looks and honest set numbers (#173, V18), picked-forward headline (frontoffice #191);
  - exact copies refused (#166), claims picked after results capped at unclear (#175, D6), no final fit when a job asks (ml-lab #26, orchestrator #55);
  - shared training per training key: orchestrator #56 merged with the flag off, binding finance-infra #277 open.
- R6, timing:
  - timing contract v2 (backend #167, frontoffice #189);
  - exchange sessions as instants (data-ops #144);
  - the variant's time grain (#168, V17).

**Backend `main` needs platform V19.** Atlas Pro (backend #176, infra #276) moved the backend's schema range to 19..19. A backend release from `main` therefore needs V15 → V19 applied first.

**Still open:**
- R5 unit 6, pricing each distinct training once: after unit 2 is installed and the guards are on screen;
- R5 unit 7a, the four benchmark series in the bundle: next contract round;
- the B2.1 bootstrap's measured coverage (about 89% for a 90% range): measure, then correct;
- turning on shared training, the placebo suite and the signal test: each is its own PR after an installed canary. The signal test also needs the template decision on finance-infra #249.

## Work in progress: do not duplicate

Each line is a unit reserved on the founder's laptop station. A cloud agent must pick something else.

| Unit | Scope | Repo |
|---|---|---|
| `eng259/r5-u2-worker-tree/r1` | R5 unit 2, one training per training key (flag off): binding finance-infra #277 | finance-research-orchestrator, finance-infra |

## Free units, in suggested order

1. **B2.1 coverage:** measure the bootstrap's coverage on null series and correct the block length or method if it stays under 90%. Backend only (`app/model_lab_statistics.py`); every interval on the site moves, so ship it with a before/after table.
2. **R5 unit 7a:** the four benchmark series in the bundle (R5 D2). It changes the job contract: run the B0.4 proof (rule 2) and add a binding.
3. **Phase 5** (B5.1, B5.2, F5.1): model object and card from the kept variant, then candidates. Read `plan.md` Phase 5 first; B5.3 needs the registry ADR (ENG-199).

R5 unit 6 (pricing each distinct training once) waits until unit 2 is installed and turned on.

## Founder decisions

Counsel and the data licences (R2, R3) are parked by the founder (03/12): they do not move the product forward now. Keep building on `picks` universes and the current price source, and do not raise them as pending.

## Small follow-ups

- **Retry wait:** add a screen-reader announcement when it ends (from #169, finding F5).
- **Verdict numbers:** apply the rule in [`../design/founder-verdicts.md`](../design/founder-verdicts.md), "How to add a verdict". Parallel branches do not pick FV numbers.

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
