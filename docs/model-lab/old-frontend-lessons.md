# Lessons from the old research UI (Finance-main) for the Model Lab

Date: 2026-12-02. Author: research sub-agent. Read-only study; nothing executed from the old tree; no repo edited.

## 0. What I read, and how far

| Source | Depth |
|---|---|
| `frame.md` | Full |
| `ui/experiments/inspector.py` (5.5k lines), `inspector_signal/outcome/robustness/drivers/construction/context/narrative/shared` | The five render functions in full or near-full, the verdict classifiers in `inspector_robustness.py` (lines 457–770), section titles and chart calls in the rest. Not every helper. |
| `ui/experiments/run_explorer.py`, `comparison.py`, `builder.py`, `decay_actions.py`, `diagnostics.py` | Composite score, filter bar, cards, scatter canvas, comparison tables; builder by controls. `diagnostics.py` only by name. |
| `ui/dashboard_app.py`, `ui/feature_lab/**` | Page order and descriptions; all seven Feature Lab tabs by statistics and charts (dossier by grep, not line by line). |
| `docs/research/**` | Overview, pipeline contracts, recommendations, template in full. Insights: the objective line of every note; `q01` headings and opening, `q22` time-slice table, `q42` in full. |
| `configs/experiments/questions/**` | Directory names (68), READMEs of q32/q33, one q33 spec. Not every YAML. |
| `artifacts/live_models/prod_baseline_spy`, `flows/live_pipeline.py` | Bundle JSON (config snapshot), `current.json`, flow structure. |
| Engine code (`src/stock_valuation`) | Only to learn what the UI did *not* show: docstrings of `mcpt_layered`, `robustness_validation`, `lookahead_audit`, `timing_contract`, `gates`, `synthetic_data`; `docs/lookahead_leakage_case_study.txt`. |
| Current product | `docs/api/model-lab.md` and `docs/design/founder-verdicts.md` in full; `lib/model-lab/contract.ts` types; one tab component. Not the pages. |
| Not read | Linear, Notion, backend code, the other repos. Statements about "what our API serves" come from `model-lab.md` and `contract.ts` only. |

Anything marked *(inferred)* is my reading, not something I saw in code.

---

## 1. Inventory of the old UI

The dashboard (`ui/dashboard_app.py`, Streamlit, wide layout) had five pages in this order: **Overview** (Run Explorer), **Run Details** (Experiment Inspector), **Build Experiment**, **Launch Runs** (CLI runner), **Research Lab** (Feature Lab). Sidebar: navigation, a "System Health" box (runtime state, visible/failed/unknown run counts), a Refresh button, CSV export on Overview. Its own tagline: "Overview → Run Details → Build → Launch → Lab".

### 1.1 Overview (`run_explorer.py`)

| View | Question it answered | Showed | Controls |
|---|---|---|---|
| Filter bar | Which runs am I looking at? | Run cohort | Search, status, strategy family, objective, tickers, turnover cap slider, optional columns, primary sort (Production Score, Sharpe, Total Return, Max Drawdown) |
| Comparison canvas | Which runs sit where on risk and return? | Two scatters: Sharpe vs |drawdown| and Return vs |drawdown|, one dot per run, colour = side-model AUC (Cividis), median guides, quadrant labels, benchmark dot ("Buy & Hold SPY"), selected-run overlay. Click selects. | Median guides toggle, benchmark overlay toggle |
| Selected-run banner | What is this run? | Name, status chip (PASS/WATCH/FAIL), timestamp, family; sticky line "Return [source] · Sharpe · Max DD" | — |
| Equity vs benchmark | Did it beat holding? | Strategy equity and buy-and-hold on one chart, rebased to 100 | — |
| Run behaviour card | How does it trade? | Time in market, average gross and net exposure, turnover, trade count, exposure source; words "selective / balanced / persistent", "high / moderate / low turnover" | — |
| Robustness heatmap | Is it stable across folds? | Table of fold × (Sharpe, return, drawdown), red–yellow–green gradient; a fallback panel when no walk-forward data | — |
| Trust and gates | Can I rely on the pipeline? | Rows: comparability, timing, regime, lookahead, invariance gate, warning count; PASS/WATCH/FAIL | — |
| Performance interpretation, technical diagnostics | Plain-words summary | Paragraphs and an expander of raw diagnostics | — |
| **Production Score** (`_compute_composite_fields`) | Which run is best? | One number per run: rank-weighted blend (Sharpe 0.25, return 0.10, drawdown 0.10, side AUC 0.15, min AUC 0.10, AUC stability 0.10, meta F1 0.10, meta secondary 0.10), ×0.85 if meta layer off, −0.05 for extreme trade rate | Used as default sort |

### 1.2 Run Details (`inspector*.py`) — the founder's answer to "what is a run"

A header (name, timestamp, archetype, objective, benchmark; mode, intent, allocator, overlay) and a chip row "N diagnostics notes" with an expander. Then five tabs, **in pipeline order**. Every tab uses the same skeleton from `inspector_narrative.py`: **Verdict** ("MAIN TAKEAWAY" box with up to five badges) → **Why this verdict** (≤4 bullets) → **Evidence** (charts, stat tiles) → **Implication** → **Forward link** ("Next: Construction shows…").

| Tab | Question | Evidence shown | Controls |
|---|---|---|---|
| **Signal** | What did the model say, and how decisively? | Signal identity table (contract, archetype, side, score type, meta, overlay, activation mode); conviction histogram with 0.5 line; tiles confidence/bias/participation; rolling mean and rolling std of the score (20-day); state-count and transition tables (expander); raw artifact paths and effective-architecture JSON (expander) | Scope selector (aggregate or one ticker) |
| **Construction** | How did the score become weights? | "What this construction does" headline; mapping signal→weights rows; target-weight histogram with mean line; exposure through time; turnover through time; constraints (gross, net, per-asset, turnover cap); debug tabs Transforms/State/Artifacts | Scope selector |
| **Outcome** | What happened? | Equity vs benchmark; drawdown area with worst point marked and tiles; periodic-return histogram with zero line and tiles (including Sharpe); benchmark-relative return path with three metrics; trade-return histogram, wins green and losses red, with four tiles | Scope selector |
| **Robustness** | Can it be trusted for deployment? | Trust label (High/Medium/Low/Inconclusive) and deployability (Deployable/Caution/Experimental/Not deployable); main blocker; decision basis rows; evidence cards each marked Primary/Secondary/Supporting: **Out-of-sample evidence** (true OOS present? path stability), **Path stability** (rolling 126-day Sharpe median and IQR on the OOS window, thresholds 1.0/0.8 and 0.4/1.3), **Decay** (mean fold IC, worst fold IC, mean decay gap, supported folds; fold IC bar comparison), **Validation breadth** (folds, coverage), **Technical safety** (gate status, missing/proxy artifacts); blockers list; appendix: pipeline summary, artifact coverage table, daily-simulation sample, execution metadata | Decay-analysis trigger (runs the analyser on demand), simulation selector |
| **Drivers** | Why does it work? | Top 10 features by mean |t| (bar); feature-significance heat-map over time; tiles tracked/material drivers, top-5 and top-10 share; IC time series with decay overlay; mean rolling IC per period (month/quarter/year); IC sign-flip rate, positive-IC share, zombie features; stable and unstable driver tables; error-bias figure; PSI/stationarity table; factor-or-regime-like drivers; explanation-coverage list | IC period grouping |

Run Details also carried a **gate summary** (timing, lookahead, regime, invariance) and **artifact status rows** (available / partial / proxy / missing / not produced / stale index) per run.

### 1.3 Comparison (`comparison.py`)

Two selectors (Run A, Run B). A four-row table: walk-forward R², walk-forward MSE, full-sample return, full-sample Sharpe, with reasons for blanks ("Not produced (preset disabled)", "Enabled but not produced", "Needs index refresh", "Hidden (blowup_sharpe_undefined)"). A banner: full-sample figures are not walk-forward KPIs. A diagnostics block on comparability. One equity chart for a common ticker with a buy-and-hold line. No difference series, no interval, no period alignment.

### 1.4 Build and Launch (`builder.py`, `runner.py`)

Layered-preset template picker; overrides for scope (dates, tickers), cost model toggle, execution mode; a resolved-preset preview; batch suite builder (Cartesian "research suite" such as `best_of_research_stack`, tickers, workers); command output log. Not an evidence view, but it shows the founder's model of "a run = template + overrides + resolved config".

### 1.5 Research Lab / Feature Lab (`ui/feature_lab`) — kind K1, as he practised it

Global scope control: assets, date range, horizon, direction (buy/sell), threshold, stationarity transform on/off.

| Tab | Question | Statistics and charts |
|---|---|---|
| Start Here | Which features first? | Scope summary table; shortlist (feature, role, IC, p-value, sign consistency, alpha status, lead/lag, NaN ratio, verdict) |
| Global Scan ("Leaderboard") | Which features relate to the target? | Per feature: IC, IC p-value, t-stat and p-value, ADF and KPSS p-values, Hurst exponent, best lag and IC at that lag, lead-lag gap and flag, optional mutual information. Warning when |IC| > 0.3 ("lookahead likely"). Single-feature view: **hit-vs-missed overlay histogram** ("less overlap = better"), **staircase test** (10 value buckets, win-rate per bucket, monotonicity score) |
| Families | Are features redundant? | Within-family Spearman heat-map; representative per family; multi-feature correlation matrix |
| Interactions | Do two features combine? | 2-D win-rate grid (bins per axis), ensemble "synergy" metric with recommendation |
| Regime & Time | When does a feature work? | Trap detector (stationarity windows flagged), stability metrics; **context split** (high vs low VIX-like variable, split by expanding median to avoid look-ahead): IC, hit rate, t-stat per regime, interaction slope; **period A vs B** comparison for decay |
| Dossier | Everything on one feature | Crisis-event identification (dates, duration), stress-vs-calm separation histogram, transition event study (z-score around regime change), rolling IC, IC decay by horizon, within-crisis AUC |
| Comparison | Feature vs feature | Table: IC returns, lead score, others |

### 1.6 What the engine stored that the UI barely showed

These existed in code or docs and are **not** rendered (or are dropped on purpose):

- Monte-Carlo permutation test (`mcpt_layered`: label or block permutation, per-fold p-values). The walk-forward table in `inspector.py` (~line 4495) **drops** `wf_mcpt_fold_p_value` and `wf_mcpt_fold_is_significant` before display.
- Bootstrap Monte-Carlo robustness (iid and block), permutation validation, class-balance sanity (`robustness_validation`).
- Lookahead audit, feature-causality audit (recompute features on truncated data: 134 features, 4,020 tests, 0 mismatches in the case study), placebo label shift (IC fell to ~0.017), feature-lag stress (`docs/lookahead_leakage_case_study.txt`). The UI shows only the gate's status word.
- Timing contract (`timing_contract.py`: `close_next_open` → lag 0, `open` and `close` → lag 1) and requested-vs-effective dates (`layered_run_manifest.json → intent_pins_validation.scope_expected / scope_actual`, `docs/research/00_overview.md`). Not on any screen.
- Embargo (`embargo_pct`, default 0.01) in splitters and feature-lab settings.
- Bundle and registry: `bundles/model_v…/bundle.json` (config snapshot, `_effective_architecture`, gate policy `require_pass_for: gate_status, timing_gate_status, lookahead_gate_status`) and `current.json` (version id, promoted-at, retrain id). Live flow: daily per-ticker signal upsert to a `market_signals` table; no expected-versus-realised view.

### 1.7 The research notes (`docs/research/insights`)

42 notes in one template: Objective, Experiment design (universe, window, pipeline, model family, levers, frozen controls), Evidence (tables), Core findings, What this means, Open questions, Next diagnostics, Reproduction (spec, command, artifacts). Evidence is a table of Return / Sharpe / MaxDD / Turnover / Trades per run, a **delta against baseline**, and **time-slice tables** (2006–12, 2013–19, 2020–25). Pairs of runs (baseline vs promoted) are the working unit.

---

## 2. What made it useful

1. **One fixed order that follows the chain.** Signal → Construction → Outcome → Robustness → Drivers is the frame's prediction → signal → portfolio → evidence order. A reader always knew where they were. Keep the fixed order; keep the "Forward link" idea as a one-line "next block" pointer.
2. **Behaviour beside return.** The behaviour card (time in market, gross/net exposure, turnover, trade count) sat next to the return line. It is the old form of P4 and C2. It stopped "good Sharpe" being read without "it was invested 40% of the time".
3. **Absence was a first-class state.** "Missing artifacts", "Not produced (preset disabled)", "Enabled but not produced", fallback panels with "Trust impact: partial observability", an explanation-coverage list. This is the frame's principle 8, and it is already the founder's habit. It is also the origin of our dashed missing-value mark.
4. **Fold-by-fold skill and its decay.** Fold IC against the walk-forward IC, the mean decay gap, "supported folds", worst-fold IC. This answered "does it hold, or did two folds carry it" (S4, S1) better than any headline number, and it is the nearest thing in the old UI to paired in/out-of-sample dots.
5. **Path stability on the OOS window only.** Rolling 126-day Sharpe, summarised by median and spread, computed after slicing to the effective out-of-sample window. A cheap and honest S6.
6. **Gross beside net.** The equity chart supported a dotted "no commission" line next to the net line (`create_equity_curve_figure`). Costs were visible as a gap, not a footnote.
7. **Requested versus effective period** was written down and linked to the manifest. The idea is right; the screen was missing (see section 4).
8. **Timing as an explicit contract** (trade-at, signal time, feature lag) with a gate. It anticipated L1.
9. **Feature-lab "staircase test"** (win rate by decile of a feature, with a monotonicity score) and the **hit-vs-missed overlay**. A reader can see in two charts whether a feature has any ordering power. It is the best novice-friendly K1 picture in the repo, and it is better than quantile tables.
10. **Lookahead-safe regime splits** (expanding median rather than full-sample median) and **A-vs-B period comparison**. Both are G3 and S1 done correctly in a single control.
11. **Sanity guards in the copy.** "IC above 0.3 is extremely rare; check lookahead." "A negative IC can be great." Small rules of thumb that stop the two commonest reader errors.
12. **Ablation and paired-run habit** (q32/q33/q40/q42: full system vs remove one part; baseline vs promoted on six assets with no tuning). It is the founder's real method, and no screen supported it.
13. **A finished finding has a shape** (the note template). "Frozen controls", "open questions" and "next diagnostics" are the model-card seed.

**Which views actually told him whether a model was good or trustworthy** (ranked by how much they carried):

| Rank | View | Why |
|---|---|---|
| 1 | Robustness → fold IC / decay gap, path stability | The only place that separated "works" from "worked once" |
| 2 | Outcome → equity vs benchmark with gross line, drawdown, relative path | The claim itself, with the comparator |
| 3 | Behaviour card + Construction (exposure, turnover through time) | Said what kind of strategy this is |
| 4 | Drivers → stability (sign flips, zombies, rolling IC by period) | Said whether the reason it works persists |
| 5 | Trust and gates, timing contract | Said whether the numbers are admissible |
| 6 | Feature Lab dossier (staircase, context split, period A/B) | K1 and regime evidence |

---

## 3. What was too technical, and how to translate it

Principle (frame §6.10): the same figures at every depth; simplifying means showing less, never rounding the caution away. **Reader** sees the translation; **Practitioner** sees the named statistic; **Quant** sees the raw series, the test and the path.

| Old element | Why it was too technical | Reader | Practitioner | Quant |
|---|---|---|---|---|
| IC, t-stat, p-value, "IC > 0.05 strong" | Three jargon words, thresholds that depend on horizon and universe | "Did the ranking line up with what followed?" as a staircase of 10 bars | Rank IC mean with whisker; hit rate by bucket | IC per date, overlap-adjusted t, HAC; IC by horizon |
| ADF, KPSS, Hurst | Stationarity jargon for a question a reader never asks | Hidden. One mark "behaves differently in recent years" only if a split shows it | Stationarity flag per feature in a table | Raw tests and windows |
| PSI / stationarity table, "zombie features" | Metaphor plus a model-monitoring term | "Input X now looks unlike what it was trained on" (dot beside the input) | Drift per input with threshold line (0.1 / 0.25 are common PSI rules of thumb) | PSI series, bin edges |
| Side / meta / overlay / allocator / hysteresis / `tanh_prob_map` / "contract" | Internal architecture words | One sentence of the claim ("holds SPY when macro stress is low") | Plain stage list: signal, gate, size, overlay | Resolved config and architecture manifest |
| Gates (timing, lookahead, regime, invariance) as PASS/WATCH/FAIL | Status words with no number | "N of M checks hold" (our current style) | Each check with its count and scale | Raw audit JSON, counts of mismatches |
| Mean |t| heat-map of features over time | A colour-magnitude grid; unreadable and breaks our rule | Top three inputs as bars with a stability dot | Dot-and-range per input across folds, sign marks | Per-fold importance table, SHAP optional |
| MCPT / permutation | Never shown | Strip of resampled outcomes with the observed result marked | Permutation p beside the interval, with n | Null distribution, block length, seed |
| MI, lead-lag gap, "lead score" | Niche | Hidden | Lead-lag chart on request | Table |
| Verdict sentences, "Deployable / Not deployable", trust labels | A verdict (our rule: numbers against thresholds, never a verdict); also a hidden weighting scheme | Counts and thresholds ("3 of 5 checks hold") | The same with each check's number | Thresholds and their source |
| Composite "Production Score" and its default sort | A weighted rank blend nobody can audit; makes a leaderboard | Not shown | Not shown | Not offered (sorting by one metric is allowed, with the trial count) |
| RdYlGn background gradients, Cividis colour by AUC | Colour carries magnitude (our rule forbids) | Bars and ticks | Bars and ticks | Bars and ticks |
| Emoji section markers, long captions, JSON dumps | Reads as slop (FV-10) | Nothing | Word budget per block | JSON only behind "Receipt" |
| Artifact file names (`signal_state_table.parquet`) | Implementation detail | Hidden | Hidden | Receipt, copyable ids |

Two tone lessons:
- The old copy explains each chart in a paragraph ("Implication", "Forward link"). Our rule is the opposite: the chart carries it. Keep **one line per block** at most, from a closed catalogue of sentences, and spend the saved space on charts.
- The old UI told the user what to conclude ("This signal provides a strong, stable input"). The new one states quantities with thresholds, in the past tense.

---

## 4. What it lacked, against the frame

Status: **Absent** = nothing in code or UI. **Computed, hidden** = engine produced it, UI dropped or never showed it. **Partial** = shown in a weaker form.

| Frame item | Old repo | Status |
|---|---|---|
| **Trial ledger (O1–O3)** | The q-series is ~68 directories and several hundred configs; each question starts from the winner of the previous ("promoted baseline", "frozen from Q41D"). No count of trials, no adjustment. The 42-note chain is a textbook forking path. | Absent. The single biggest gap. |
| **Intervals and n (P2)** | Point values in every table (e.g. Return 410.14, Sharpe 1.4887). Sharpe "quality flag" only for blow-ups. MCPT p-values existed per fold and were dropped from the table. No bootstrap interval shown. | Computed, hidden |
| **Hold-out discipline (O2, S4)** | Walk-forward only. Time-slice tables (2006–12 / 13–19 / 20–25) were read **after** choosing the design, on the same SPY history, so they are sub-periods, not hold-outs. Final-train windows existed in decay plots. No reserved period, no access log. | Absent |
| **Costs (P3, C1, C3)** | Gross dotted line and a cost-model toggle; q01 studied fees; turnover cap 0.15 in constraints. No cost drag per year, no break-even cost, no cost-multiplier or delay stress table. q04e relaxed the timing contract as an experiment, not a stress table. | Partial |
| **Provenance (V1–V4)** | Config snapshot in `bundle.json`, run manifest, `current.json`. No data-snapshot hash on screen, no engine commit, no seed shown. Artifacts were local files addressed by path. | Computed, hidden |
| **Survivorship and lifecycle (L2, L3)** | No hit for delisting, point-in-time membership or constituents in UI or docs. The live default list (AAPL, MSFT, NVDA, GOOGL, AMZN, META, TSLA, JPM, V, COST, MA, XOM…) is a hindsight list of survivors *(inferred)*. Core studies use index ETFs, which hides the issue. | Absent |
| **Same-exposure comparator (P4)** | Time in market shown; benchmark is full buy-and-hold. q40's "core + overlay" architecture is the founder's own workaround. | Partial |
| **Timing contract as data (L1)** | In code and gate; not in a result view. | Computed, hidden |
| **Effective period and dropped rows (Q2)** | Documented, in the manifest; never on a screen. | Computed, hidden |
| **Calendar-year and regime tables (S1, G1, G2)** | In notes (time slices), in feature-lab context splits; not in Run Details. Regime gate is a status. No days-in-regime or spell counts. | Partial |
| **Drawdown episodes (D1, D2)** | Only the worst point and one drawdown area. No duration, recovery, ranked episodes. (QuantConnect shows five.) | Partial |
| **Concentration (P5, A1)** | Top-5/10 share for features only. No best-days or per-asset share. | Partial |
| **Placebo and leakage checks (L6)** | Engine ran label-shift placebo, causality audit, lag stress; UI shows a status word. | Computed, hidden |
| **Paired comparison (K7)** | Two selectors, four rows, an equity chart. No paired difference, no interval, no comparability facts (it warns, but allows mixed periods). | Partial |
| **Sweeps (K5)** | Cartesian suites existed; Overview scatter of runs. No plateau-versus-peak view per dimension, no "1 of 64 tried", failed members only as status. | Partial |
| **Walk-forward in-sample vs out-of-sample (S4)** | Fold IC and "decay gap"; Sharpe per fold. In-sample per fold not paired visually. | Partial |
| **Prediction calibration (P7)** | Class probabilities and decision plots existed in `plots.py`; Brier in explorer score. Not in Run Details. | Partial |
| **Capacity (C4), borrow, taxes (C5)** | None | Absent |
| **Live versus backtest (K8)** | Daily signals to a table; no tracking difference, drift, or alert outcome record. | Absent |
| **Model card (screen 4)** | Bundle manifest and a research note, never joined. | Absent |
| **Candidate review (screen 5)** | Gate policy in the bundle config (`require_pass_for`). No reviewer view. | Absent |
| **Seed variance (S7)** | Not seen. | Absent |
| **Lineage (V3)** | Not seen across ML → signal → backtest (one pipeline, one run). | Absent |

### Things the old UI had that the frame does **not** list (add them)

1. **Where the PnL comes from by size of change** (q35–q39: small vs large target adjustments, "action qualification", "information distance"). A block "what share of the result came from the biggest 10% of position changes". Extends C2 and P5.
2. **Input redundancy and effective number of inputs** (Families heat-map, synergy). Feeds O6 (independent bets) and the trial-count adjustment (correlated variants are not independent trials).
3. **Staircase and overlap pictures** for K1 (bucket win rate, hit vs miss overlap).
4. **Lead-lag scan** (does the feature lead the target, or only move with it). A direct L1 symptom.
5. **Sanity guards**: a flag when an effect size is implausibly large for the market ("IC > 0.3").
6. **Leakage-audit panel** (causality recompute, label rebuild, placebo shift, lag stress) as counts: "4,020 tests, 0 mismatches".
7. **Execution-policy frontier** (q13–q19, q39: band width vs trades vs result). A turnover–return frontier chart.
8. **Architecture ablation ladder** (q33: remove one part at a time, signal only → full system).
9. **Cross-asset replication as paired dots** (q32, q42: six assets, baseline vs promoted, no tuning).

---

## 5. What the world does better

Sources are linked. I did not retrieve paper formulas; claims are limited to what the pages said. Where I rely on general knowledge, I say so.

| Practice | Who and when | What they do | Borrow for the Model Lab |
|---|---|---|---|
| Selection-adjusted Sharpe | Bailey and López de Prado, *J. Portfolio Management* 2014: [Deflated Sharpe Ratio (SSRN 2460551)](https://papers.ssrn.com/abstract=2460551) | Corrects the Sharpe ratio for selection bias under multiple testing and for non-normal returns and sample length; leaving out the number of trials tilts expected performance too optimistic; effective trial count is not the raw count when strategies overlap ([Wikipedia summary](https://en.wikipedia.org/wiki/Deflated_Sharpe_ratio)) | Trial ledger per thesis plus an adjusted headline. Show the raw count and an effective count (cluster correlated variants). Show the level a best-of-N would reach by chance. |
| Probability of backtest overfitting | Bailey, Borwein, López de Prado, Zhu, *J. Computational Finance* 2017: [PBO and CSCV (SSRN 2326253)](https://papers.ssrn.com/abstract=2326253) | Model-free combinatorially symmetric cross-validation estimates how often the in-sample best ranks below median out of sample; the authors argue plain hold-out is unreliable for backtests | Lab-depth "in-sample rank vs out-of-sample rank" scatter for sweeps (O5). Compute backend-side. |
| Higher evidence bar for new signals | Harvey, Liu, Zhu, *Rev. Financial Studies* 2016: [… and the Cross-Section of Expected Returns (NBER 20592)](https://nber.org/papers/w20592) | A new factor should clear t ≈ 3.0 given the number of tests tried; follow-up Harvey and Sancetta suggest local false-discovery rate ([NBER w34898](https://www.nber.org/system/files/working_papers/w34898/w34898.pdf)) | Draw the t-hurdle as a line on the K1 whisker; scale shifts with the ledger count. |
| Sharpe has sampling error | Lo, *Financial Analysts Journal* 2002: [The Statistics of Sharpe Ratios](https://traders.studentorg.berkeley.edu/papers/The-Statistics-of-Sharpe-Ratios.pdf) | Standard errors and tests for the Sharpe ratio; serial correlation can overstate annualised Sharpe (up to 65% in his hedge-fund example) | Interval on every headline metric; state the method (block bootstrap) in the Receipt. |
| Backtest metrics barely predict live results | Wiecki et al., Quantopian 2016: [All that Glitters Is Not Gold](https://c.mql5.com/forextsd/forum/208/All%20that%20Glitters%20Is%20Not%20Gold%20-%20Comparing%20Backtest%20and%20Out-of-Sample%20Performance%20on%20a%20Large%20Cohort%20o.pdf) (summary: [Quantpedia](https://quantpedia.com/quantopians-academic-paper-about-in-vs-out-of-sample-performance-of-trading-alg/)) | 888 algorithms: weak correlation between in-sample and out-of-sample Sharpe; more backtests run → larger gap | The strongest argument for the count and the hold-out. Quote it in the Glossary entry "trials". |
| Purge and embargo, combinatorial CV | López de Prado, *Advances in Financial Machine Learning* 2018, ch. 7 and 12; overview: [Purged cross-validation](https://en.wikipedia.org/wiki/Purged_cross-validation) | Remove train rows whose labels overlap the test window; embargo after the test set; CPCV yields many out-of-sample paths | Fold timeline that draws train, purge, embargo and test as bars. Show path count for CPCV when it exists. |
| One-page backtest report | QuantConnect LEAN report: [docs](https://www.quantconnect.com/docs/v2/cloud-platform/backtesting/report), [tear-sheet post](https://quantconnect.com/blog/leans-tear-sheet-the-lean-report-creator) | Five largest drawdown periods highlighted; rolling beta and Sharpe; crisis-event focus plots only for events inside the backtest window; custom HTML layout | Drawdown episode ranking; episode strip limited to episodes in the effective period; rolling beta at Lab depth. |
| Returns tear sheets | pyfolio (Quantopian; maintained as [pyfolio-reloaded](https://docsearch.algolia.com/mcp/docs/repo/stefan-jansen/pyfolio-reloaded)): underwater plot, rolling beta, return quantiles by horizon | Full tear sheet adapts to inputs (positions, transactions add sections) | Same "page assembles the blocks the run has" rule. Return-quantile box per horizon for the monthly return picture. |
| Factor tear sheets | alphalens: [README](https://raw.githubusercontent.com/quantopian/alphalens/master/README.rst) | Returns by quantile, IC, turnover, grouped (sector) analysis; explicitly ignores commissions and slippage | Template for K1 (quantile bars, IC by horizon, sector split). Our extra: costs and point-in-time universe. |
| Rolling and annual views for retail | Portfolio Visualizer (review: [Pickuma](https://dev.to/pickuma/portfolio-visualizer-review-backtesting-that-goes-beyond-the-equity-curve-28n2), third party; I did not reach the official docs) | Annualised return, volatility, Sharpe, Sortino, max drawdown, best/worst year, rolling-return and annual-drawdown charts | Reader-depth set: worst year, rolling 5-year versus benchmark. |
| Attribution and stress | Koyfin: [attribution in model portfolios](https://www.koyfin.com/help/release-notes/attribution-in-model-portfolios/) (allocation, selection, interaction against benchmark constituents over time), top drawdowns and stress tests ([blog](https://koyfin.com/blog/best-portfolio-management-software/)); Vanguard Advisors [stress testing](https://advisors.vanguard.com/strategies/portfolio-strategies/portfolio-analytics/stress-testing) (named historical shocks); FactSet [analytics](https://factset.com/analytics/fixedincome) (factor risk, stress, extreme events) | Named episodes, benchmark-relative attribution | Episode table with strategy vs benchmark vs exposure; A3 "market exposure versus selection" split. I found no public detail on Bloomberg PORT, so I make no claim about it. |
| Experiment trackers | Weights & Biases: [parallel coordinates](https://docs.wandb.ai/models/app/features/panels/parallel-coordinates), [parameter importance](https://docs.wandb.ai/guides/app/features/panels/parameter-importance); MLflow experiments UI: [Databricks blog](https://www.databricks.com/blog/accelerate-your-model-development-new-mlflow-experiments-ui), [docs](https://docs.databricks.com/aws/en/mlflow/visualize-runs) | Run table, scatter, bar, line and parallel coordinates across runs; sweeps default to parallel coordinates, importance and scatter; importance is linear correlation with the chosen metric | Compare-by-config-diff and per-dimension spread bars. **Do not** copy colour-by-metric lines, and note that importance here is in-sample correlation, not evidence. |
| Model cards | Mitchell et al., FAT* 2019: [Model Cards for Model Reporting](https://arxiv.org/pdf/1810.03993v1) | Nine sections: details, intended use, factors, metrics, evaluation data, training data, quantitative analyses, ethical considerations, caveats | Model-card screen skeleton (section 6.4). Replace "ethical" with "limits and known weak states". |
| Drift monitoring | [Evidently](https://docs-old.evidentlyai.com/presets/data-drift), [DataRobot](https://docs.datarobot.com/en/mlops/monitor/data-drift.html), [Oracle](https://docs.oracle.com/en/database/oracle/machine-learning/oml-notebooks/omlug/view-data-drift.html), [Qlik](https://help.qlik.com/en-us/cloud-services/Subsystems/Hub/Content/Sense_Hub/AutoML/monitor-drift.htm) | Per-feature drift table plus share of drifting features; PSI rules of thumb (< 0.1 low; 0.2–0.25 significant, vendor-specific) | K8 drift block; one dot per input, threshold line. |
| Regulatory framing | SEC Marketing Rule: [small-business guide](https://www.sec.gov/resources-small-businesses/small-business-compliance-guides/investment-adviser-marketing), [2023 sweep](https://sec.gov/news/press-release/2023-173) | Hypothetical (including backtested and model) performance needs policies making it relevant to the intended audience; commentators read the SEC as treating mass-audience use as generally non-compliant; nine advisers charged in 2023 for web-site hypothetical performance | **Flag for the founder and counsel**: whether the Model Lab's backtests shown to customers fall under this rule depends on Vesconte's status, which I cannot judge. Our "numbers, no verdict, no forecast" rule helps but is not the same thing. Not legal advice. |

**Net reading.** The quant world's best tools (QuantConnect, pyfolio) are rich in *portfolio* blocks and weak on the *evidence* blocks. The academic literature (DSR, PBO, Harvey et al., Lo) is rich on evidence and has no product. The gap between the two is the Model Lab's opportunity: portfolio blocks of the pyfolio kind, wrapped in a trial ledger, intervals and a protected hold-out.

---

## 6. Proposal for the new Model Lab

Respect the standing rules (founder verdicts, frame §4): numbers against thresholds; no colour for magnitude; month-first UTC dates (`lib/format-date.ts`); missing = dashed mark with reason (`MissingValue`); errors and warnings in PromptPanel; less text, charts carry the load; locked previews are fake and client-generated; no value computed in the browser (FV-06 / FV-rule on amounts).

API status codes: **S** served by the backend per `docs/api/model-lab.md`; **C** typed in `lib/model-lab/contract.ts` and fixtures, route not served; **G** no field anywhere.

What the current contract carries today: thesis summaries with sparkline, `checksHolding/Total`, `returnAfterCosts`, `benchmarkReturn` (S); evidence with 5 checks (`costs, periods, robust, recent, baseline`), `periods` array of points ahead or behind, equity series (thesis, baseline, benchmark), `PerformanceStats` (return, worst fall, Sharpe, benchmark return), contributions (share, hit rate, signals), limits (known/partly/unknown), snapshot id and hash, coverage, staleness, history, and, for admins, `ordering` (rank IC, stability, top-minus-bottom bps, positive periods, permutation p) (C); test results with variants (`netReturn`, `excessPoints`, `sharpe`, `hitRate`, `series`, dates, benchmark series and completeness, receipt quote) and dimensions (S); `holdOut` and `grids` explicitly not built (S, null).

### 6.1 Run list

**Keep / adapt / add**

| Old element | Decision |
|---|---|
| Overview filter bar | Adapt: keep search, status, kind, asset. Drop "strategy family", turnover slider. Failed and cancelled stay listed (status filter defaults to all). |
| Sharpe-vs-drawdown scatter | Adapt as the **set view** only (screen 2), never across theses. Colour by category, not magnitude. |
| Production Score and default sort | **Drop.** Order by recency. Sorting by a metric is an explicit action and shows "trial n of m" beside it. |
| Status chips PASS/WATCH/FAIL | Replace by ink shapes + "N of M checks hold" (already in `ThesisList`). |
| Overview "System Health" counts | Keep as one line: runs, failed, expired. |
| **Add** | Period bar on a shared month axis; excess with whisker; worst drop as a bar; "trial n of m"; snapshot date; caution marks (ink shapes) from `findings`. |

**Data needed**

| Field | Status | Note |
|---|---|---|
| thesis sentence, status, checks, return after costs, benchmark return, sparkline | S | `ThesisSummary` |
| effective start and end, trading days | G | needed for the period bar; also answers Q2 |
| excess points with interval and n | G | `excessPoints` exists on variants but no interval |
| worst drop | C (evidence stats), G on list | add to summary |
| trial index and count per thesis | G | the ledger; see 6.2 block 3 |
| snapshot date | C (evidence) | add to summary |
| caution flags (counts) | G | `findings[]` of the base envelope (frame §3.1) |
| failed and cancelled runs in the list | S for tests inside thesis detail | list needs them on the thesis row |

**Encoding.** One row per run: sentence; kind mark; a thin bar placed on a shared month axis (its length is the effective period; a dashed continuation shows requested vs effective if they differ); net line against benchmark line as a 28-px sparkline; excess as a dot with whisker on a scale that includes zero; worst drop as a bar growing left; "3 of 12" in words and a small dot strip for the trials; caution shapes at the end. Rows of the same thesis group under the sentence. No ranking numbers.

### 6.2 Run detail (eight fixed blocks)

Absent blocks stay in place as a dashed mark with the reason ("No hold-out was kept").

**Block 1 — Claim and assumptions strip**
- Keep from old: header fields (name, benchmark, mode), timing contract (trade-at, feature lag), constraints (gross, net, turnover cap).
- Add: universe and period used (not just requested), costs in plain terms, snapshot date.
- Data: sentence, benchmark symbol and type (price vs total return), costs, timing: C/G (draft values exist in `Draft`; run envelope assumptions G). Effective period G.
- Encoding: one line of five chips; the period chip shows two month labels and a hairline; mismatches (requested ≠ effective) get a shape and one tooltip.

**Block 2 — Outcome (equity, underwater, exposure on one time axis)**
- Keep: equity vs benchmark, **gross dotted beside net**, drawdown area with worst point, benchmark-relative path, periodic-return histogram.
- Adapt: log axis, rebased once at the first shared day (never re-based to force alignment). Add the "benchmark at same average exposure" thin line. Return histogram is monthly with zero marked and benchmark outline (D3).
- Drop: trade markers on the equity (clutter); win/loss green-red bars (colour is for direction only; use ink position).
- Data: equity thesis/benchmark S (series), baseline C; **gross and cost series G**; **drawdown series G** (derived from series, backend side); **exposure series G**; same-exposure comparator G; monthly returns G (derivable). 
- Encoding: stacked panels sharing x. Underwater is an area below the equity with the benchmark underwater as an outline. Exposure is a strip of height 0–1.

**Block 3 — How sure**
- Keep: fold IC + decay gap → paired dots; "supported folds" → n; path stability → rolling 126-day Sharpe as a band (median line, IQR band) on the OOS window; MCPT p-values → **bring back** as the strip of resampled outcomes; sanity guards.
- Add: interval and n on every headline number; **trial ledger line** ("1 of 64 tried; best-of-64 by chance ≈ x"); hold-out bar (hatched reserved stretch, mark per opening); in-sample vs out-of-sample per fold; "checks that tried to break it" row (placebo shift, causality recompute, lag stress, with counts).
- Data: `ordering.permutationP`, `rankIc*` C (admin only); `evidence.checks[].periods` C (periods only); interval, n effective, trial counts, hold-out status and access count G (frame §3.1, K4); per-fold IS/OOS G; placebo and audit counts G (engine exists in old repo; our engines: unknown, outside my reading).
- Encoding: left, a point with whisker (scale includes zero) and "n = 2,349 days, ~ 92 independent 10-day windows" (effective sample); middle, the outcome-range strip (dots; observed ringed); right, the period bar with hold-out hatching; below, fold pairs on a fold timeline.

**Block 4 — When**
- Keep: time-slice tables, context splits (IC and hit rate by regime), trap detector idea, A-vs-B period comparison.
- Add: calendar-year bars (excess, signed, benchmark tick); regime bars with days and spells; episode rows limited to episodes inside the effective period.
- Data: calendar years G (derivable from daily series once stored); regime labels per date G; episodes G; `periods` C (unlabelled).
- Encoding: one bar per year; regime bands as hairline-bounded spans behind the equity (never washes); per-regime bar with `days` and `spells` printed as counts.

**Block 5 — Why**
- Keep: Drivers stability concept; staircase and hit/miss overlay for K1; contributions; sign-flip rate.
- Replace: mean-|t| bars and significance heat-map with one **dot-and-range per input across folds** (median, range, sign mark). "Zombie" becomes "lost its sign in the last N folds".
- Add: IC by horizon (decay curve); calibration bins (predicted vs observed, point size = count); top-days concentration ("top 5 days carry x of the total"); PnL by size of position change (new, from q35–q39).
- Data: contributions C; ordering C; per-fold importance G; calibration bins G; IC by horizon G; top-day share G (derivable).
- Encoding: sorted bars with cumulative line for contribution; dot-and-range for inputs; staircase of 10 equal-width bars for K1.

**Block 6 — Tradability**
- Keep: turnover through time, exposure through time, constraints, trade count.
- Add: gross / cost / net stacked bar per year; **break-even cost marker** on a cost axis (assumed cost marked); slope chart base → +1 day delay → 2× costs; capacity only when an impact model exists (else dashed).
- Data: turnover, trades G (derivable if positions stored); costs series G; stress runs G.
- Encoding: stacked bars per year; a one-line cost axis with two ticks (assumed, break-even).

**Block 7 — Data**
- Keep: artifact status rows (as "what exists for this run"), effective vs requested, coverage list.
- Add: entities per date (area) with entries and exits as ticks; lifecycle counts (delisted, suspended held, return applied) or the **named limit** "universe built from today's list"; dropped rows by reason; benchmark days missing (S already: `benchmarkDaysMissing`).
- Data: benchmark completeness S; coverage `used/total/left` C; lifecycle G (needs data); dropped rows G.
- Encoding: one area chart; counts as words under it. When the data cannot support lifecycle, a PromptPanel inline with the named limit.

**Block 8 — Receipt**
- Keep: bundle `config_snapshot`, `_effective_architecture`, `current.json` fields (version, promoted at, retrain id), gate policy.
- Add: config hash, snapshot id and content hash, engine commits, seeds, lineage chain (ML → signal → backtest), registry stage.
- Data: snapshot id and hash C; quote receipt S (null after purge, `test_purged`); lineage admin C; config hash, commits, seeds G.
- Encoding: a compact "receipt" with copyable ids; lineage as three linked steps; raw JSON only at Lab depth behind a "copy".

**Depths.** Reader: blocks 1, 2, 3 (point with whisker + range strip + count), 6 headline only; at most five marks. Practitioner adds 4, 5 (contributions), 6 in full. Quant adds fold tables, timing contract, calibration, IC by horizon, lifecycle, receipt JSON, raw series export. Figures identical.

**Sweep detail (set view).** Opens first: dot strip of every variant's metric with the chosen ringed, count in words, chance line; one small line chart per dimension with faint other settings; failed variants kept as dashed dots; "same dates" flag. PBO scatter (in-sample rank vs out-of-sample rank) at Lab depth. Variant opens the eight blocks. Data: variants S (but failed members, trial counts, adjusted figure G).

### 6.3 Compare runs

| Old element | Decision |
|---|---|
| Run A / Run B selectors, four-row table | Adapt: selectors become "baseline" and "variant", seeded from a thesis's own versions. |
| "Full-sample is not walk-forward" banner | Replace by the comparability facts (period, snapshot, benchmark, costs) as four yes/no marks. |
| Equity chart for common ticker | Keep, overlaid only when facts match; otherwise side by side. |
| Blank-reason strings ("Not produced (preset disabled)") | Keep the idea; use `MissingValue` reasons. |
| **Add** | Difference series with interval band around zero; config diff listing only differing fields; paired per-year win bars; **ablation ladder** (q33: signal only → +regime → +vol split → +reliability, adding and removing one part at a time); **cross-asset paired dots** (q32/q42: baseline vs promoted for each asset). |

Data: comparability facts G (backend states them); both runs' series S; paired difference and interval G (backend); config diff G (resolved configs); ablation members G (needs engine expressibility, see section 7). Encoding: difference line with a pale band (outline-only band) around zero; paired dots joined by a line; no re-basing.

### 6.4 Model card

Skeleton from Mitchell et al. 2019, adapted; every line has a named source field, or a dashed mark.

| Section | Content | From old repo | Status |
|---|---|---|---|
| What it predicts | Sentence, universe, horizon, label | Bundle config (`horizon`, `label_type`, tickers) | C/G |
| Intended use and limits | Past-tense use, what it was not tested for | `limits` rows | C |
| Training window and snapshot | Window, snapshot id, hash | Bundle `config_snapshot`, manifest | C |
| Out-of-sample evidence | Interval, hold-out, in vs out pairs | Block 3 | G |
| Known weak states | Regimes and years where it failed | Block 4 | G |
| Drivers and stability | Dot-and-range per input | Block 5 | G |
| Trial history | Ledger for the thesis, versions, notes | `versions`, `notes` S | partly |
| Lineage and registry | Version chain, stage, who moved it | `current.json`, lineage | C |
| What monitoring watches | Drift list, alert rules | `watch` settings | C |

Encoding: one column of small panels, each a compact version of the block's chart; never a score or a grade.

### 6.5 Candidate review (admins)

| Old element | Decision |
|---|---|
| Gate policy `require_pass_for` in the bundle | Adapt into "N of M checks hold", each with its number and scale; **no PASS/FAIL colour fill**. |
| Robustness "deployability" label | Drop. The backoffice decides; the screen reports. |
| Appendix pipeline summary | Move into Receipt. |
| **Add** | Hold-out result and access count; ledger for the thesis (not the run); stress and break-even; provenance completeness (each V item present or marked); paired difference against the current active model; lifecycle position. |

Data: `admin/candidates` S for the list (review state: waiting / approved / declined); `checks` C; everything else G. Encoding: a table of checks (name, value, threshold, a bar on the scale); a paired-difference chart against active; a lifecycle strip.

### 6.6 Patterns to carry and patterns to refuse

| Carry | Refuse |
|---|---|
| Fixed order, one skeleton for every kind | Verdict boxes and "Deployable" labels |
| Behaviour beside return | Composite score, default sort by score |
| Absence as a state | RdYlGn / Cividis colouring by magnitude |
| Gross beside net | Emoji, paragraph captions, JSON dumps in the main flow |
| Fold-level IC and decay | Heat-maps of feature t-stats |
| Staircase + overlap pictures | Red/green win-loss bars |
| Lookahead-safe context splits | Leaderboard of Sharpe vs drawdown across theses |

### 6.7 Priorities (cheapest signal first)

1. Block 2 with gross, drawdown, exposure and the same-exposure line (stored series; no new engine).
2. Trial ledger and intervals (cheap to store, impossible to add later; frame §suggested order 2).
3. Block 4 (calendar years) and block 6 cost/delay stress; the set view with the chance line.
4. Hold-out and walk-forward pairs (block 3); resurrect permutation and bootstrap outputs if our engines have them.
5. Staircase, calibration, IC-by-horizon at Lab depth; leakage-audit counts.
6. Compare, model card, candidate review.

---

## 7. Coverage check: the old q-series against the proposed screens

Legend. **Yes** = the screens can answer it from stored blocks. **Partly** = needs a block not yet in the contract (named). **No** = the screens cannot answer it without a new view. **E** = the run itself needs an engine or draft feature the frame says may not exist; screens only display it. Kinds are the frame's K1–K9. I classified from directory names and the objective lines of the insight notes (full reading only of q01, q22, q42); rows marked † rest on the directory name alone.

| Q | Question (short) | Kind | Screens | Needs |
|---|---|---|---|---|
| q01 a | Costs after fees, timing vs basket vs long-short | K3 + K7 | Yes | Block 6 gross/cost/net; compare |
| q01 b | Signal-to-exposure mapping sensitivity | K5 | Yes | Set view; **E** for mapping options |
| q01 c | Mapping resolution (tanh vs prob vs binary) | K5 + K7 | Yes | Set view + compare |
| q02 | Horizon robustness by family | K5 | Yes | Set view with a horizon dimension; plateau line |
| q03 a–g | Stability across eras, regime specialisation, polarity by era | K6 + K4 | Partly | Block 4 calendar years and regimes; era splits as **named slices of one run**, not separate runs |
| q04 a | Macro stress first wave | K6 | Yes | Block 4 regimes |
| q04 b,c | Vol-primary, macro-conditioned synthesis | K6 + K7 | Partly | Regime definition shown as its own timing contract; **E** |
| q04 d | Macro source ablation | K7 | Yes | Ablation ladder |
| q04 e | Timing-contract relaxation | K7 + L-stress | Partly | Compare must show timing as a difference; stress block 6 |
| q04 f,g,h† | Release/market isolation, regime threshold sweep, vol interaction | K5 + K6 | Yes | Set view; regime bars; **E** |
| q05 | Crisis-proxy alpha layer, which stress definition | K6 + K7 | Partly | Compare of three regime definitions; episode block |
| q06† | Regime-scale surface | K5 | Yes | Two-dimension grid of bars |
| q07† | Alpha quality across regimes | K2/K6 | Partly | Prediction-layer IC by regime (block 5 + 4) |
| q08† | Entry-gate policy | K5 + K7 | Yes | Set view; suppressed-rows count |
| q09 | Probability-derived conviction scaling | K7 | Yes | Compare |
| q10† | Probability as action filter | K5 | Yes | Set view |
| q11 | Binary gate on signal magnitude | K5 | Yes | Set view; "rows suppressed" |
| q12 | Does magnitude carry conviction? | K2 | Partly | Staircase/calibration by score bucket (block 5) |
| q13 | Hard target-delta band | K5 | Yes | Set view + execution frontier chart |
| q14 | Partial band, head-to-head | K5 + K7 | Yes | Same |
| q15† | Signal persistence (EMA) | K5 | Yes | Set view; **E** |
| q16 | Hysteresis at operative thresholds | K5 | Yes | Set view; null result visible as a flat line |
| q17 | Hysteresis width frontier | K5 | Yes | Turnover–return frontier |
| q18 | Hysteresis without execution suppression | K7 | Yes | Compare/ablation |
| q19†, q20†, q20b† | Adaptive and environment-aware execution bands | K5 + K6 | Partly | Frontier by regime; **E** |
| q21† | Regime risk-allocation overlay scale | K5 | Yes | Set view |
| q22 | Volatility-conditioned exposure scaling, time slices | K5 + K6 | Yes | Set view + calendar-year bars; gains by sizing vs trading (block 6, PnL by size of change) |
| q22b,c | Time-slice validation, threshold confirmation | K4 (sub-period) | Partly | **Hold-out semantics**: these were confirmation on the same history; the screens must say so (hold-out "not kept") |
| q23 | Continuous vs stepwise vol function | K7 | Yes | Compare |
| q24 | Third vol bucket | K7 | Yes | Compare |
| q25 | Horizon 20d → 40d | K5 | Yes | Set view |
| q26 | Alpha-family transfer, fixed best stack | K1/K7 | Partly | Compare across feature sets; effective number of inputs |
| q27 | Release + q22 time-slice validation | K4 | Partly | Same hold-out note |
| q28, q29 | Reliability proxy, time-slice validation | K7 + K4 | Partly | Compare + calendar bars; **E** (reliability layer) |
| q30, q31 | Reliability calibration, confirmation | K5 | Yes | Set view |
| q32 | Cross-asset validation of reliability control | K7 × assets | Yes | Cross-asset paired dots (6.3) |
| q33 | System ablation attribution | K7 | Yes | Ablation ladder; **E** (specification only in the old repo) |
| q34† | Reliability stability sensitivity | K5 | Yes | Set view + neighbour range |
| q35 | Action granularity: where PnL and turnover come from | K3 diagnostic | **No** today | New block: PnL by size of position change |
| q36 | Action resolution and decision frequency | K5 | Partly | Same block + set view |
| q37 | Which daily updates are worth acting on | K3 diagnostic | No | Same new block |
| q38, q39 | Information-distance action trigger; execution mechanism comparison | K5 + K7 | Partly | New block + compare |
| q40 a–c | Buy-and-hold core + overlay architecture, refinement grid, confirmation sweep | K3 + K5 | Yes | Same-exposure comparator is the point; set view for grids |
| q41 a–d | State-conditioned persistence, asymmetric persistence, good-state floor, confirmation | K5 + K6 | Yes | Set view + regime bars (good vs bad state with days and spells) |
| q42 | Multi-asset validation, no tuning | K7 × assets | Yes | Cross-asset paired dots; ledger shows this was a frozen replication |

Summary (counted by eye from the table, variants of one number merged): roughly three quarters of the questions are answerable once blocks 2, 4, 6, the set view, compare and the ablation ladder exist; about a quarter need a named extra block or a hold-out statement. **Two have no home today** (q35, q37: PnL by size of change), and I propose that block explicitly. Every question that was a confirmation on the same history (q22b/c, q27, q29, q31) would, on the new screens, display "no hold-out was kept" and the trial count, which is the honest outcome.

Meta observation: the whole series is a chain in which each question's winner becomes the next question's baseline. The proposed ledger turns that chain into a visible number ("trial 214 on this thesis"). Without it, the new screens would show 42 well-presented, individually honest results that add up to a selected one.

---

## Appendix: approximate effort

About 60 tool calls (≈ 35 file reads/greps in the old tree, 12 web searches, 6 reads in the current repos), roughly 0.9M tokens processed including cache re-reads and about 110k of fresh output and reading. Well under the 12M budget.
