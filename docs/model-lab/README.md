# Model Lab: plan and research

Start here before any Model Lab work, in any repo. The plan and research were written on 2026-12-02 and moved here on 2026-12-03 so that later agents and the server agent can find them.

## Files

| File | What it is |
|---|---|
| [`plan.md`](plan.md) | The end-to-end plan: north star, contradictions resolved, Phases 0–6 with item ids (B0.1, F1.3…), the agent execution rules, the founder's decisions (§6) and the risks. Phase 0 and 1 carry a status on 03/12 |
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

## Status on 2026-12-03, 21:00 UTC

**Installed in production** (ENG-338):
- V14 and the durable record;
- backend `a5d2f60`, on total return;
- worker binding `9ad19d0` with template `ba30912a`;
- the backfill.

The frontoffice deploys from `main` on Vercel. Merged is not installed: for any later backend merge, check its release before relying on it.

| Phase | State |
|---|---|
| 0 Visible and durable | Done and installed |
| 1 A run you can read | Code done. Remaining: the worker binding for B1.4 and the seeds (finance-infra, in CI, then the server agent installs it), and confirming that the backend releases of #144, #145 and #146 are installed |
| 2 How sure | Started: B2.1 intervals and B2.2 chance line (backend, in progress) |
| 3–6 | Not started |

**Merged on 03/12 (evening):**
- **Backend:**
  - #144: bundle v2 requested at admission;
  - #145: B1.3 run envelope, ledger and receipt, plus B1.5 six guards v1;
  - #146: reads the same-exposure member and keeps the reported seed.
- **Engines:**
  - backtest #23: B1.4 same-exposure comparator;
  - ml-lab #19: SVC seed;
  - orchestrator #45: exports and `random_seed`.
- **Frontoffice:**
  - #171: run page with the eight fixed blocks;
  - #172: the platform client admits the variant detail route;
  - #173: run envelope, ledger, receipt and guards on the run page;
  - #174: period guard read in `sessions`.

## Work in progress: do not duplicate

Each line is a unit reserved on the founder's laptop station. A cloud agent must pick something else.

| Unit | Scope | Repo |
|---|---|---|
| `eng259/worker-batch-b14-seeds/r1` | Worker binding for B1.4 and the seeds, plus the ENG-338 install note | finance-infra |
| `eng259/period-guard-fix/r1` | Period guard redefined as sessions covered (per-guard `definition_version: 2`) | finance-backend |
| `eng259/p2-intervals-chance/r1` | B2.1 block-bootstrap intervals and effective n; B2.2 chance line and deflated Sharpe | finance-backend (`app/model_lab_statistics.py`) |

## Free units (Phase 2 and follow-ups), in suggested order

Read `plan.md` §3 Phase 2 for each item's definition and exit criteria.

1. **B2.3 partial sets** (orchestrator and backend): completed variants publish and failed ones are recorded. This changes what the worker sends, so it needs a binding and the B0.4 proof.
2. **B2.4 stress** (orchestrator and backtest): costs ×2, one day late, break-even from the cost grid, a sub-period table. It also needs a binding.
3. **B2.8 regime block** (strategy-lab, backtest, backend): a label per date as known that day, with days and spells.
4. **B2.6 keep a variant** (backend): table, ledger event and thesis standing. It needs every guard to hold, and it needs a migration, which means a finance-infra registration and the server agent.
5. **B2.9 compare route** (backend): four comparability facts, a config diff, and the paired difference with its interval. It needs B2.1 merged.
6. **B2.7 prediction block** (backend): fold table, importance ranges and reliability bins from bundle v2 members. Only runs made after #144 is installed have them.
7. **F2.x frontoffice** (design work, separate units): intervals on headline figures, the outcome-range strip and the chance line, once B2.1 and B2.2 are merged. Also:
   - `?variant=` wired for sets.

   Done in `eng259/run-page-polish/r1` (2026-12-03): contributions in ink; equity on a log axis, rebased once at the first day; the benchmark's fall as an outline on the underwater area (drawn from the served benchmark line, shape only, until the backend serves its drawdown); "Share with admins", "Select as candidate" and the Review tab hidden behind `ADMIN_REVIEW_SERVED` in `lib/model-lab/ia.ts` until the platform serves `/model-lab/admin/shared` and `/admin/candidates`; a PromptPanel `warning` for a failed guard in its block; the receipt's quote lines by their stable `key` (backend #160), without "With nothing reused".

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
