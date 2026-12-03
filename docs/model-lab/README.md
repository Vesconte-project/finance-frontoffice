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

## Status on 2026-12-03

- **Frontoffice:** the new IA is in `main` (finance-frontoffice #166 IA shell, #167 composer, #168 panels on fixtures, #169 polish; #164 and #165 merged in the same batch). Merged is not installed.
- **Backend and engines:** merged (Phase 0 and B1.1; see the status tables in `plan.md`). Nothing from V14 onwards is installed.
- **Install chain for the server agent:** [ENG-338](https://linear.app/financestocks/issue/ENG-338). It runs in order: V14, backend, backfill, orchestrator binding, then backend #137 and #134.
- **Backend gaps the UI found:** the [ENG-259](https://linear.app/financestocks/issue/ENG-259) comment of 03/12 01:26 (composer and panels fields and routes that are not served).

## Open founder decisions

- **Data licences:** Sharadar or EODHD for delisting data, and Yahoo for prices (R2).
- **Counsel:** the question list in R3. Nothing is shown outside the `internal` plan until counsel answers (decision 5).
- **logo.dev:** whether to buy it for company logos.
- **Free composer lock:** whether it may show more of the fake run block. About 85% of it is covered today.

## Small follow-ups

- **Retry wait:** add a screen-reader announcement when it ends (from #169, finding F5).
- **Verdict numbers:** apply the rule in [`../design/founder-verdicts.md`](../design/founder-verdicts.md), "How to add a verdict". Parallel branches do not pick FV numbers.

## Rules every agent must know

1. **Merge is not install.** Read the latest `finance-prod/<component>/…` check on the merged commit. Neutral means observed, not installed.
2. **Run the consumer's contract tests before any contract change.** In the B0.4 incident the backend changed the compiled job, and the worker, which rebuilds the job from its pinned template, refused every run. Run the orchestrator's policy tests first.
3. **No production data leaves the server.**
4. **Locked previews never call the API.** They are fake and generated in the browser.
5. **Respect the compute budget.** Read [ENG-335](https://linear.app/financestocks/issue/ENG-335) on agent compute and long jobs on the laptop before you start one.
