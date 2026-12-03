# Model Lab: information architecture and checks (2026-12-02, night)

Design doc only. No code changed, no PR. Author: design sub-agent (Fable).

**Read in full:** `frame.md`, `old-frontend-lessons.md`, `docs/api/model-lab.md`, `docs/design/playbook.md`, `docs/design/founder-verdicts.md`, the four thesis captures, and on branch `codex/model-lab-thesis-r2-e4376d7e`: `LabNav.tsx`, `models/layout.tsx`, `header-menus.ts`, and the pages for home, thesis, tests, runs, compare, admin, panel and alerts.
**In part (types and labels only):** `lib/model-lab/contract.ts`, `fixtures/theses.ts` (the check sentences), `Composer`, `EvidenceTab`, `SetResults`, `AlertsInbox`, the panel tabs, `Glossary`, `thesis-sentence.ts`.
**Not read:** `design-system.md`, the `vesconte-ui-critic` skill text, any backend or engine repo, Linear, Notion, the parallel repo survey.
**Data status marks:** **S** served per `docs/api/model-lab.md` · **C** typed in the frontoffice contract and fixtures only · **G** no field anywhere · **A** my assumption, for the survey to confirm.

## 1. Diagnosis of the current IA

### 1.1 The levels a user passes through

| Level | What is on screen | Control style |
|---|---|---|
| L0 Site header | Logo, search, Today (menu), Correlation, account menu: Watchlist, Research, **Alerts**, Model Lab | Header links and menu tiles |
| L1 Model Lab bar (`LabNav`) | Theses · Panels · **Alerts (2)** · New test · Admin (admins), then the depth switch (Guided, Advanced, Lab) and the allowance meter | Underline tabs |
| L2 Back link | "← All theses" | Text link |
| L3 Object header | Sentence, facts (Checks hold 1/5, Last test, Status, stocks), actions (Edit thesis, Test again, Share, Select candidate) | Title and buttons |
| L4 Object tabs | Thesis: Evidence · Tests · Watching · Notes and versions · How it was calculated. Panel: Today · Models and rule · Evidence · **Alerts** · How it was calculated. Admin: Shared models · Candidates | Underline tabs, same style as L1 |
| L5 Child page | `/models/tests/{id}` "Set of variants", back link "← Thesis", then a segmented measure switch and a select | Segmented control |
| Side doors | `/models/runs/{id}` (progress only; the bar lights "New test"), `/models/compare` (two buttons lead there, no nav item) | none |

### 1.2 Where it duplicates

1. **Two tab rows (verdict 1).** L1 and L4 are the same underline component about 280 px apart on the thesis, panel and admin pages. Nothing on screen says which row belongs to the Lab and which to the object.
2. **Alerts in five places (verdict 2).** The account menu tile; the Lab bar "Alerts (2)"; the strip on the Lab home (`AlertsFeed`); the panel tab "Alerts", which holds settings and replays and no alerts; and the thesis Watching tab ("Alert me when", "Send to: Model Lab alerts"). A fact for the record: the thesis tab list in code has no "Alerts" tab. The founder read the Lab bar's "Alerts (2)" as part of the thesis page. That is the stacked-tabs flaw producing the naming flaw.
3. **Test, run, results, set, variant: one thing with five names and two ids.** The bar says "New test". The button says "Run test". The job lives at `/models/runs/{id}`. Its output lives at `/models/tests/{id}` under the title "Set of variants" or "Test results". The quote panel calls each variant a test ("27 tests"), and the Tests tab calls 27 variants one test.
4. **Evidence with no source.** The thesis Evidence tab shows one headline (+11.6%) while the Tests tab holds sets of 12, 18 and 27 variants. The page never says which run or variant the headline came from. That hides the selection, which is the frame's largest risk (principle 2).
5. **Checks in seven forms.** The five thesis checks; the composer's "Extra checks" (scout, fading, robustness, look-ahead); "How careful" (fewer or more checks, yet the total always reads 5); "Before you run" findings; "What this test can support"; the candidate checks; "Checks held at each re-test". Four state vocabularies: holds/partly/fails, known/partly/unknown, OK/Warning/Problem, block/warn.
6. **One mark, two meanings.** The ring with a dash means "Partly" on Evidence and "Cancelled" on Tests.
7. **Compare is of theses, but evidence is of runs.** `/models/compare` overlays theses tested on different periods and asks the reader to "compare shapes, not endpoints". The frame forbids exactly this.

### 1.3 Names that collide or change meaning

| Word | Meanings today |
|---|---|
| Alerts | Site inbox · Lab bar item · panel settings tab · a delivery channel ("Model Lab alerts") · home strip |
| Watching, watch, Watchlist, follow | Watchlist = companies you follow (account menu). "Watching" = thesis status, thesis tab, panel status. Home says "Theses you follow". The sentence builder offers "my whole watchlist" |
| Today | Header menu (market rankings) · panel tab (today's flags) |
| Model | The product name · the route `/models`, which lists theses · "Shared models", which are theses · panel members · the sweep dimension "Model (3)", an algorithm family · "The model", a composer layer. No page shows a model |
| Lab | "Model Lab" · the admin depth "Lab" inside it |
| Test | A job · a variant · a tab · "Last test" · "re-test" |
| Evidence | Thesis tab · panel tab, with different contents |
| Checks | See 1.2 item 5 |
| Baseline | "Simple rule, no model" · "the obvious rule" · `baseline` |
| Limits | "What this test can support" · "Limits and delivery" (a weekly cap on alerts) |
| Research | Account menu "Saved AI research" · what the Lab is for |
| Admin | Lab bar tab · the backoffice |

### 1.4 Why the checks "make no sense" (verdict 3)

1. **One fixed list for every kind.** "Better than the obvious rule" assumes a trained model. "Still ahead after costs" assumes a simulated portfolio. A factor test has neither, and a classifier's skill is measured by none of the five.
2. **"Partly" has no definition.** Four of five checks read "Partly" in the capture and the header reads 1/5. No number or threshold is on the card.
3. **Five different things under one word.** Costs is an outcome. Periods and small changes are stress tests. "Recently" is monitoring. The simple rule is an ablation. None is a guard against leakage or look-ahead; those sit in another card with other marks, and look-ahead is an optional paid extra.
4. **Nothing is fixed before the run.** No threshold is shown, so none can be shown to predate the result.
5. **The count is a score.** "1/5" heads the thesis, the home list, compare, alerts and admin. It adds unlike things with equal weight, the same fault as the old Production Score, and an alert that says "2 → 1" does not say which check moved.
6. **Blind to selection.** A thesis with 57 variants tried and a thesis with one show the same five checks.

## 2. Proposed IA

### 2.1 The objects

| Object | What it is | Belongs to | Has |
|---|---|---|---|
| **Thesis** | A sentence the user believes, written so it can be tested. Versioned | The user | Runs, the trial ledger, a hold-out, a schedule, notes |
| **Run** | One execution of a thesis: fixed inputs, one start date, one receipt. Replaces "test" as a noun and merges today's run and test pages | One thesis | A kind (which layers it exercised), an operator, 1 to 64 variants, checks |
| **Variant** | One combination of settings inside a run. Every variant ever computed is one **trial** | One run | The eight evidence blocks |
| **Model** | A variant the user kept: its frozen predictor and rules, with a card. Keeping is recorded in the ledger | One thesis, one run | A model card, panel memberships, a candidate at most |
| **Panel** | Several models and an agreement rule | The user | Members, flags, a schedule, a replay run |
| **Candidate** | A model an admin put forward for production. The backoffice decides | Admins | A review page |
| **Check** | A named criterion fixed before the run, with a number, a threshold and evidence (section 3) | One run or variant | A family, a state |
| **Schedule** and **trigger** | How often a thesis or panel is re-tested, and which checks raise an alert when they change | A thesis or a panel | Re-test runs |
| **Alert** | A message that a trigger fired. It lives only in the site inbox | The account | A source link |

Chain: thesis → runs → variants → (kept) model → panel member or candidate. A schedule creates re-test runs. A trigger on a re-test creates an alert.

**The standing of a thesis is its kept variant.** A thesis with sets and nothing kept shows the spread of all variants and never the best one. A single run's only variant stands until another is kept.

### 2.2 Navigation: one level per object

Rule: **collections get the one tab row; objects get a path and a single page; blocks get a contents rail.** A page never shows two horizontal rows of the same control.

| Level | Control | Content |
|---|---|---|
| Site | Header, unchanged | The account menu keeps four tiles. Alerts opens `/alerts` |
| Lab bar, the only tab row | Underline tabs | **Theses · Models · Panels · Review** (admins). Right side: depth switch, allowance, the button "New thesis". No Alerts item (it is a site place). No "New test" item (it is an action) |
| Object page | A path in caption text, replacing the back link: `Theses / Recent strong performers… / Run 7` | One scrolling page. No tabs on thesis, run, model, panel or candidate |
| Inside a long page | A contents rail at the left from 1280 px (the block names, highlighted on scroll). Below that width the blocks simply follow in fixed order | The eight blocks of a run |
| Inside a block | Segmented controls for a view choice only (measure, period). They never navigate | — |

### 2.3 Routes

| New route | Screen | Replaces |
|---|---|---|
| `/lab` | Home | `/models` |
| `/lab/theses/new` · `/lab/theses/{id}/runs/new` (`?from={runId}` reuses a trained model) | Composer | `/models/new`, `?thesis=`, `&edit=1` |
| `/lab/theses/{id}` (anchors `#runs`, `#over-time`, `#notes`) | Thesis | `/models/theses/{id}?tab=…` |
| `/lab/runs/{id}` (`?variant=v003`) | Run: progress while it runs, results at the same address after | `/models/runs/{id}` and `/models/tests/{id}` |
| `/lab/compare?runs=a:v003,b:v001` | Compare runs | `/models/compare?ids=` |
| `/lab/models` · `/lab/models/{id}` | Models list and model card | new (today only `GET /library` behind the panel builder) |
| `/lab/panels` · `/new` · `/{id}` | Panels | `/models/panels…` |
| `/lab/review` · `/lab/review/{candidateId}` | Shared theses and candidates; candidate review | `/models/admin?tab=…` |
| `/alerts` (`?source={thesisId or panelId}`) | The site inbox | `/models/alerts` |

`/models/*` redirects to the new address. Reason for `/lab`: `/models` lists theses, and a real Model object would otherwise live at `/models/models/{id}`. The API path `/v1/model-lab` does not change. **Decisions for the founder:** the `/lab` rename and the noun "run". Both are reversible; everything else stands without them. **A:** one id must reach both progress and results. Today `Run.resultTestId` links them one way only.

### 2.4 Glossary: one word, one object, site-wide

| Term | Meaning | Retires |
|---|---|---|
| Thesis | A belief written as a testable sentence | — |
| Run | One test of a thesis. "Test" stays only as a verb on buttons | Test (noun), "Test results", "Set of variants" as a title |
| Variant · set | One setting combination · a run with several ("Set of 27") | "27 tests" |
| Trial | Any variant ever computed on a thesis. Counted, never reset | — |
| Kept | The variant chosen to stand for the thesis | the unnamed headline |
| Model | A kept variant, frozen, with a card | "Shared models" → "Shared theses"; the sweep dimension "Model" → "Method" |
| Panel · member · flag | Models that vote · one of them · a stock the panel marks today | panel tab "Today" → "Flags" |
| Check | Section 3. Families: guard, claim, stress, trigger | "Extra checks", "What this test can support", "Partly" |
| Schedule | Re-test cadence. The status reads "Re-tested monthly" | "Watching" (status, tab, panel status) |
| Trigger | A check that raises an alert when its state changes | panel tab "Alerts", "Alert me when" |
| Alert | A message in `/alerts`. Nothing else is called an alert | Lab bar "Alerts", "Model Lab alerts" (→ "In Alerts") |
| Hold-out | Dates kept aside and opened once | "Held back" |
| Baseline | The plain rule with no model. One name | "the obvious rule", "Simple rule, no model" |
| Depth: Guided · Advanced · Full | How much is shown; the figures never change | depth "Lab" |
| Review | Where admins put models forward | "Admin" |
| Watchlist · follow | Companies only. The Lab never uses "follow" or "watch" | "Theses you follow" |

### 2.5 Alerts, and what happens to "Watching"

- **Alerts is a site place.** One inbox at `/alerts`, reached from the account menu. Inside the Lab, a count is always a link into it, filtered: "2 alerts" on a thesis opens `/alerts?source={id}`. There is no second list.
- **The thesis-level "Watching" does exist, but as a block, under another name.** It was three things, and each gets a home:
  - the settings become **Schedule and triggers**, a block on the thesis page;
  - the history becomes **Over time**, part of the same block: one row per named check, one mark per re-test, in place of a count per month;
  - the messages go to Alerts.
- A re-test is a run with the operator `re-test`. It appears in the thesis's run ledger like any other run.
- The panel's "Alerts" tab becomes the panel's own **Schedule and triggers** block, the same component.

### 2.6 Screens

**Home, `/lab`.** Job: see where each thesis stands and open one.
1. Lab bar.
2. "Changed" strip: at most three trigger changes, each naming its check, with "All alerts →".
3. One row per thesis, newest first, never ranked: sentence · kind mark · period bar on a shared time axis · net line against benchmark · excess with whisker · worst fall as a bar · check strip by family · "57 trials" · schedule word.
- Data: sentence, sparkline, returns **S**; period, interval, worst fall on the row, trials, families **G**.

**Thesis, `/lab/theses/{id}`.** Job: judge the claim from everything tried on it. One page.
1. Path, sentence, stocks, actions: New run · Edit (creates a version) · Share · Put forward.
2. **Standing.** The kept variant's outcome chart in small, its check strip, and the ledger line: "Kept: run 7, variant 3 of 27 · 57 trials on this thesis · hold-out kept, not opened". Opens the run.
3. **Runs** (the frame's run list for one thesis). One row per run on a shared time axis: kind and operator · status · period bar · variants as a dot strip with the kept one ringed · cost · trial numbers. Failed, cancelled and expired runs stay. Versions appear as dividers. Selecting rows offers Compare.
4. **Schedule and triggers**, with Over time.
5. **Notes.**
- Data: runs list **S** (as tests); kept variant, ledger, period per run, check × re-test history **G**; schedule **C**.

**Run list.** It is not a separate page. It is block 3 of the thesis and, collapsed to one row per thesis, the home. A flat list of every run would invite ranking across theses.

**Run detail, `/lab/runs/{id}`.** Job: decide how far to believe this run. While running: the progress stages, same address. A set opens on the set view (today's dot strip and grid, kept, plus the chance line and "27 of 57 trials"); choosing a variant shows the eight blocks below it. Absent blocks stay in place as a dashed mark with the reason.

| # | Block | Holds | Checks shown here |
|---|---|---|---|
| 1 | Claim and assumptions | Sentence, universe, period used against asked, benchmark, costs, timing, snapshot, **the check strip** as an index | Summary of all families |
| 2 | Outcome | Equity (net, gross, benchmark, same-exposure line), underwater, exposure, one time axis | An inline PromptPanel warning when a guard fails |
| 3 | How sure | Point and whisker, outcome-range strip, trial ledger, hold-out bar, in- and out-of-sample fold pairs | **Claim** checks |
| 4 | When | Calendar years, regimes, episodes | **Stress**: sub-periods |
| 5 | Why | Contributions, drivers with ranges, prediction skill, calibration, staircase | Prediction-layer claim and stress |
| 6 | Tradability | Gross, cost and net per year; break-even cost; delay slope; turnover | **Stress**: costs ×2, one day late |
| 7 | Data | Coverage, entries and exits, dropped rows, timing per input | **Guards** |
| 8 | Receipt | Config hash, snapshot, engine versions, seeds, lineage, cost quote | Provenance guards |

Depths: Guided sees blocks 1 to 3 and the headline of 6. Advanced adds 4, 5 and 6. Full adds fold tables, timing, receipt detail and export. The trial count shows at every depth.
- Data: variants, series, benchmark completeness, quote **S**; snapshot, contributions, ordering **C**; gross and cost series, exposure, intervals, folds, ledger, checks **G**.

**Compare runs, `/lab/compare`.** Job: is A better than B. Reached by selecting runs or variants; never a nav item.
1. Four comparability facts as marks: same period, snapshot, benchmark, costs.
2. When all four match: overlaid lines, the difference series with its band, paired year bars, the config difference.
3. When any differs: charts side by side, no difference figure, the mismatched fact named.
4. Check rows side by side, aligned by check id; a check one side lacks shows "does not apply".
- Data: series **S**; facts, paired difference, config difference **G**.

**Model card, `/lab/models/{id}`.** Job: the durable identity of a kept variant.
What it predicts · intended use and limits · training window and snapshot · out-of-sample evidence (block 3 in small) · weak periods (block 4) · drivers (block 5) · the trial history behind it · version lineage · registry stage · the triggers on it · the panels it sits in. It carries no score. The Models list shows one row per model with the same strip as the home.
- Data: library list **S**; nearly all card fields **G** or derived from the run.

**Candidate review, `/lab/review/{candidateId}`.** Job: give a reviewer what they need to challenge the selection.
1. Required checks, one row each: guards, the claim on the hold-out, provenance completeness.
2. The ledger for the whole thesis and the hold-out access log.
3. Stress rows and break-even cost.
4. Paired difference against the active model.
5. Lifecycle strip and the backoffice decision (waiting, approved, declined), reported only.
- Data: candidates list **S**; candidate checks **C** (a label and a state, no number); the rest **G**. **A:** a candidate is keyed by thesis today (`thesis_id`); it should name the model.

**Panel, `/lab/panels/{id}`.** One page: Flags today → Members and rule → the replay run's blocks (kind: panel) → Schedule and triggers.

## 3. Checks rethought

### 3.1 What a check is

A check is **a named question with a criterion fixed before the run, evaluated by the backend on one variant.** It returns a number, a threshold, the sample it rests on, a state, and a pointer to its evidence. It is never a verdict on the thesis and never a forecast.

Four families, each answering one plain question:

| Family | Question | Examples | Who sets it | Required | If it does not hold |
|---|---|---|---|---|---|
| **Guard** | Is the number admissible? | Inputs known before use; purge and embargo; execution after the signal; same dates across variants; benchmark priced every day; hold-out untouched | The platform. Not editable, not optional, never a paid extra | Yes, all that apply | The result shows, marked "not admissible". The variant cannot be kept or put forward |
| **Claim** | Did what the sentence says happen? | Ahead of the benchmark after costs; rank order lines up with later returns; skill above the base rate | Generated from the sentence. Thresholds editable before the run only | At least one. A run with none is a "scout" and still counts as trials | Shown as it is. It is the finding |
| **Stress** | Does it survive a push? | Each sub-period; neighbouring settings; costs ×2; one day late; other seeds; without the top five days; against the baseline | Platform defaults per kind. "How careful" picks how many run. Advanced can tighten | No | Shown beside its chart. Blocks nothing |
| **Trigger** | Is it still true on new data? | Recent period against the tested range; input drift; freshness; live against tested | The user picks which raise alerts. Freshness is always on | No | An alert that names the check |

### 3.2 States

| State | Rule | Mark | Counted as |
|---|---|---|---|
| Holds | The whole interval is on the passing side of the threshold | Solid disc | Holds |
| Unclear | The interval straddles the threshold. This replaces "Partly" with a definition | Half disc | Does not hold |
| Does not hold | The whole interval is on the failing side | Ring | Does not hold |
| Not evaluated | It applies, but the engine or data cannot answer yet | Dashed ring with its reason (the FV-19 mark) | Never a pass. Named in the count |
| Does not apply | The run has no such layer | Not drawn. One line: "6 checks do not apply: no positions were simulated" | Outside the scale |

Where a check has a point value and no interval, it is judged on the point and carries "no interval" beside the state. Marks are ink shapes; no green and no red, so nothing reads as advice.

### 3.3 How a check is shown

- **Check row**, the unit: the plain question · the value on a track that includes the threshold, with the threshold as a tick and the interval as a whisker · n · the state word · where it was judged (test periods, hold-out, live) · a link to its evidence. One line of "why" on demand.
- **A row sits under the chart that proves it.** "Costs ×2" sits under the break-even axis with its threshold drawn on that axis. There is no card of five tiles.
- **Check strip**, the summary: one mark per check, grouped by family. It is an index: a mark jumps to its row.
- **Counts never cross families:** "Guards 6 of 6 · Claim 0 of 2, 2 unclear · Stress 2 of 5, 1 not evaluated". Never "8 of 13".
- **A failed guard** is an inline PromptPanel warning above the outcome, and the headline figures carry the "not admissible" mark.
- **Alerts name the check:** "Costs ×2 no longer holds", never "2 → 1".

### 3.4 Typology by layer and operator

A run's check set is assembled: the checks of every layer it exercised, plus those of its operator, plus the claim checks its sentence generates. Kinds are the frame's K1 to K9. (g) guard, (c) claim, (s) stress, (t) trigger.

| Layer or operator | Applies to | Checks |
|---|---|---|
| **Data** | Every run | (g) Every input known before it was used. (g) Universe as it stood on each date, dead companies included. (g) Period used matches period asked. (g) Benchmark priced every day. (g) Snapshot identified by content hash |
| **Signal** | K1, and K3 built on a signal | (g) Sample counted in independent windows, not overlapping days. (g) Effect not implausibly large (the old "IC above 0.3" guard). (c) Rank order lines up with later returns. (c) Top bucket ahead of bottom bucket. (s) Same sign in each sub-period. (s) Survives sector and size neutralising. (s) Not carried by the smallest names. (s) Neighbouring horizons agree |
| **Prediction** | K2, and K3 with a trained model | (g) Purge and embargo at every boundary. (g) Preprocessing fitted on training rows only. (g) Shuffled labels score at chance. (g) A planted future input is caught. (c) Skill above the base rate. (c) Calibrated. (s) Skill positive per fold. (s) Train-to-test gap. (s) Other seeds agree. (s) Drivers keep their sign |
| **Portfolio** | K3, K6, K9 | (g) Traded after the signal. (g) Costs charged. (g) No price filled forward. (g) Delisted names given a final return. (c) Ahead of the benchmark after costs. (c) Ahead of the benchmark at the same average exposure. (c) Sentence-specific: "falls less than", "gain before loss". (s) Each calendar year. (s) Costs ×2. (s) One day late. (s) Without the top five days. (s) Ahead of the baseline, paired |
| **Set** | K5 | (g) All variants on the same dates and snapshot. (g) Failed variants recorded. (s) Kept variant's neighbours also ahead. (c) Ahead of what the best of N reaches by chance |
| **Walk-forward, hold-out** | K4 | (g) Enough folds. (g) Hold-out untouched before this look. (s) Out-of-sample keeps a set share of in-sample. (s) Not carried by two folds. (c) The claim, judged again on the hold-out |
| **Conditioned** | K6 | (g) Market state known that day. (g) Enough days and separate spells; otherwise "not evaluated: too rare" |
| **Compare** | K7 | (g) The four comparability facts. (c) The paired difference excludes zero |
| **Panel** | K9 | (g) Members chosen before the replay period. (g) Replay used data as of each day. (s) Members are not near-copies. (c) Ahead of the average member. (s) Each member adds |
| **Live** | K8 | (g) Same bundle as the tested one. (t) Inputs fresh. (t) Input drift. (t) Score drift. (t) Live inside the tested range. (t) Recent period against the full period |

Where today's pieces go:

| Today | Becomes |
|---|---|
| Still ahead after costs | Portfolio claim, with an interval |
| Works in different periods | Portfolio stress: each sub-period |
| Survives small changes | Set stress: neighbours |
| Still working recently | Live trigger. It is not a run check |
| Better than the obvious rule | Portfolio stress against the baseline. Does not apply when no model was trained |
| "What this test can support" (Known, Partly, Not established) | Guards (holds, unclear, not evaluated) |
| Composer "Look-ahead check" | A guard, always on |
| Composer "Robustness checks" | Stress, set by "How careful" |
| Composer "Report if the model is fading" | A trigger |
| Composer "Scout the signals first" | A run kind (signal test). It is not a check |
| "Before you run" findings | The same guards, judged before the run on the draft, by the same ids |
| Candidate checks | The required set on the review page |

### 3.5 The trial ledger and the hold-out

1. **Every variant computed is a trial.** The ledger belongs to the thesis and survives versions. Choosing a market-state rule or a panel's members also adds trials.
2. **Claim hurdles rise with the ledger.** Each claim row draws two ticks: the plain threshold, and the level the best of N trials reaches by chance. The state is judged against the second. The same value can move from Holds to Unclear as trials grow, and the row says why.
3. **Thresholds are fixed at quote time** and enter the config hash. Changing one after results makes a new thesis version; the old result stays, marked "criteria changed after results".
4. **Claims are judged twice.** First on the test periods, labelled so. Then once on the hold-out, by the action "Open hold-out", offered on the kept variant only. The opening is logged and final for that thesis version.
5. **After an opening,** the guard "Hold-out untouched" does not hold for later runs on that version, and the page says so.
6. **Keeping a variant** needs every applicable guard to hold. **Putting a model forward** also needs the claim judged on the hold-out.
7. **Stress checks never gate. Triggers never add trials,** because a re-test with unchanged settings makes no choice.
8. **With no hold-out built** (today: `hold_out.applied: false`), each claim row carries "judged on test periods; no hold-out was kept". The hold-out guard reads "not evaluated: not built". It never reads as a pass.

### 3.6 Three worked examples

All figures are illustrative. Example C borrows the values visible in the set capture.

**A. Factor test (K1; layers: data, signal; single).** "Cheap, profitable companies among US stocks outperform the market over 20 days." No model, no portfolio.

| Family | Check | Value against threshold | State |
|---|---|---|---|
| Guard | Inputs known before use | 0 of 4,020 recomputed values differ; needs 0 | Holds |
| Guard | Universe as it stood on each date | The source has no dead companies | Not evaluated: needs data |
| Guard | Sample in independent windows | 2,349 days → 117 windows of 20 days | Holds |
| Guard | Benchmark priced every day | 2,349 of 2,349 | Holds |
| Claim | Rank order lines up with later returns | Rank IC 0.031, interval 0.004 to 0.058, n 117; hurdle at trial 3: above 0.002 | Holds |
| Claim | Top bucket ahead of bottom | +38 bps a month, −12 to +88 | Unclear |
| Stress | Same sign in each third | 2 of 3; needs 3 | Does not hold |
| Stress | Survives sector neutralising | 0.019, −0.006 to 0.044 | Unclear |
| Stress | Not carried by the smallest fifth | 61% of the spread; limit 40% | Does not hold |
| Stress | Neighbouring horizons agree | 10, 20, 40 days: same sign, 3 of 3 | Holds |

Reads: Guards 3 of 4, 1 not evaluated · Claim 1 of 2, 1 unclear · Stress 1 of 4. Does not apply (9): every portfolio and prediction check, "no positions were simulated, no model was trained". Of today's five checks, one applies. The evidence picture is the ten-bar staircase.

**B. ML classifier (K2; layers: data, prediction; walk-forward, 8 folds).** "Gradient boosting predicts which of my 18 stocks reach +5% before −3% within 10 days."

| Family | Check | Value against threshold | State |
|---|---|---|---|
| Guard | Purge and embargo at every boundary | 8 of 8 boundaries; label window 10 days, embargo 10 | Holds |
| Guard | Preprocessing fitted on training rows only | 8 of 8 folds | Holds |
| Guard | Shuffled labels score at chance | AUC 0.503; limit 0.52 | Holds |
| Guard | Planted future input caught | Caught | Holds |
| Guard | Enough folds | 8; needs 5 | Holds |
| Claim | Skill above the base rate (38%) | Brier 0.228 against 0.240; skill +5.0%, +1.1 to +8.9; about 1,420 independent labels | Holds |
| Claim | Calibrated | Mean gap 2.1 points; limit 3 | Holds, no interval |
| Stress | Skill positive per fold | 6 of 8; needs 6 | Holds |
| Stress | Train-to-test gap | 44% lost; limit 30% | Does not hold |
| Stress | Other seeds agree | 5 seeds, +2.8 to +6.1, all above 0 | Holds |
| Stress | Drivers keep their sign | 7 of 10; needs 8 | Does not hold |

Reads: Guards 5 of 5 · Claim 2 of 2 · Stress 2 of 4. Does not apply: every cost, delay and return check. The page offers one next step: "Run a strategy backtest from this model". The page says the model has some skill. It says nothing about returns, because nothing measured them.

**C. Strategy backtest (K3 on a trained model; all four layers; set of 27).** "Recent strong performers among my quality stocks keep outperforming over two weeks." Kept: gradient boosting, 50%, 5 days, at +2.7 points.

| Family | Check | Value against threshold | State |
|---|---|---|---|
| Guard | Traded after the signal | Next close, 251 of 251 days | Holds |
| Guard | Costs charged | 5 bps and 2 bps slippage | Holds |
| Guard | All variants on the same dates and snapshot | 27 of 27 | Holds |
| Guard | Failed variants recorded | 27 completed, 0 failed | Holds |
| Guard | Benchmark priced every day | 251 of 251 | Holds |
| Guard | Hold-out untouched | Reserved, opened 0 times | Holds |
| Claim | Ahead of the benchmark after costs | +2.7 points, −4.1 to +9.5, n 251; best of 57 by chance reaches +3.9 | Unclear |
| Claim | Ahead at the same average exposure (62%) | +1.1, −3.0 to +5.2 | Unclear |
| Stress | Neighbours also ahead | 2 of 2 (+1.1, +2.4); the set's median is +2.2 | Holds, no interval |
| Stress | Costs ×2 | +1.4 points; needs above 0 | Holds, no interval |
| Stress | One day late | −0.6 points | Does not hold |
| Stress | Each calendar year | One year of data | Not evaluated: period too short |
| Stress | Without the top five days | They carry 71%; limit 50% | Does not hold |
| Stress | Ahead of the baseline, paired | +0.1, −2.2 to +2.4 | Unclear |

Reads: Guards 6 of 6 · Claim 0 of 2, 2 unclear · Stress 2 of 6, 1 not evaluated · trials 27 of 57 on this thesis · hold-out kept, not opened. Today the same thesis reads "1/5", with a +11.6% headline and no word on the 57 tries.

## 4. Migration

| Today | Action | Becomes |
|---|---|---|
| `LabNav` items Theses, Panels, Alerts, New test, Admin | Rename, delete two | Theses · Models · Panels · Review; "New thesis" is a button |
| `DepthSwitch` "Lab" | Rename | "Full" |
| `/models` home, `ThesisList`, `AlertsFeed` | Keep, re-encode rows | `/lab`; the feed becomes the "Changed" strip linking to `/alerts` |
| `/models/theses/[id]` with `Tabs` | Merge into one page; delete the tab row and `?tab=` | `/lab/theses/[id]` |
| `thesis/EvidenceTab` | Split | Checks card deleted for `CheckStrip` and `CheckRow`. Performance → run block 2. Contributions and ordering → block 5. Limits → guards in block 7. "What would change it" → header actions |
| `thesis/TestsTab` | Keep its counts and bars; rename | Runs block: add kind, period bar, variant dots, trial numbers |
| `thesis/WatchingTab` | Rename; lift for panels too | `ScheduleAndTriggers` block. The history chart becomes check × re-test marks |
| `thesis/NotesTab` | Keep as a block | Versions also divide the run ledger |
| `thesis/LineageTab`, `PipelineSteps` | Move | Receipt block (8) at Full depth |
| `/models/runs/[id]` and `/models/tests/[id]` | Merge | `/lab/runs/[id]`. `RunProgress`, `SetResults` and `ResultStates` on one page |
| `SetResults` | Keep (dot strip, grid, lines) | Set view; add the chance line and the ledger line; "Model" dimension → "Method" |
| `Composer` "Extra checks", "How careful" | Delete the first; rewrite the second | A "Checks" section: guards listed and fixed, claim thresholds editable, stress per level. Add the run kind at Advanced |
| `/models/compare` | Rewrite | `/lab/compare?runs=`. Delete the re-aligned overlay, the "compare shapes" caption and the hard-coded hex colours |
| `/models/panels/[id]` tabs; `panel/AlertsTab`; `EmptyState` on the list | Merge into one page; rename; replace | Flags · Members and rule · replay blocks · Schedule and triggers; PromptPanel |
| `/models/alerts`, `AlertsInbox` | Move, keep the design | `/alerts`; update `header-menus.ts` and its comment |
| `/models/admin` tabs | Merge, rename | `/lab/review` as one list with a filter; "Shared theses"; a new candidate page |
| `Glossary` | Keep; make it the one source of terms | Add Run, Variant, Trial, Kept, the check families, Trigger, Hold-out |
| Contract: `CheckKey`, `CheckState`, `EvidenceCheck`, `LimitRow`, `CandidateCheck`, `PreflightFinding`, `Draft.diagnostics` | Merge | One `Check`: id, family, layer, state, value, threshold, interval, n, judged-on, trials at evaluation, evidence, reason |
| Contract: `TestSummary`, `Run`; `ThesisStatus` 'watching' | Merge; split | One run; status keeps draft and tested, the schedule is its own field |
| New | Add | `/lab/models`, `/lab/models/[id]`, `/lab/review/[id]`; `CheckStrip`, `CheckRow`, the path component, the contents rail |

Order of work:
1. **Navigation and names.** Frontoffice only, no backend: the single tab row, Alerts moved, the renames, thesis as one page. It answers verdicts 1 and 2 on its own.
2. **The merged run page,** with blocks 1, 2 and 8 from what is served.
3. **The check contract with the backend,** then the check components. Until it is served, rows read "not evaluated: not built"; fixtures must not show checks the backend cannot source (frame principle 12).
4. **Models, model card, review.**

Backend asks, all **A** until the survey reports: a check list per variant with the fields above; the trial ledger and the kept variant; one id for a run and its results; kind and layers on each run; a candidate keyed by model; the hold-out with an access log.

## 5. Critic lesson

Why the critics passed it: each critic judged one unit, before against after, on the same screen. Both versions had the two rows, so nothing lost to its before. No brief asked for the chrome above the unit or for the account menu, and the calibration set held no IA rule.

Items to add to `vesconte-ui-critic` (I did not read the skill; place them where its passes are listed):

1. **Count the navigation rows.** On each capture, list every row of navigation between the site header and the first content: tabs, link bars, segmented switches that change the page. Two rows of the same control style, or three rows of any style, is a severity 3 finding. For each row, name the object it belongs to using the capture alone. If you cannot, that is a finding too.
2. **Sweep every label across the whole site.** List each nav label, tab, page title and status word on the changed screens. Search the site's navigation sources (`components/header-menu/header-menus.ts`, every nav component, every `Tabs` item list, page titles, the footer) for the word and its stem: alert, watch, today, model, test. One word names one object and leads to one route. The same label pointing at two places, or at two kinds of content, is severity 3. Put the table in the report.
3. **One object, one home.** For each object on the screen (an alert, a run, a check), list every place in the site that lists or configures it. A second list is a finding unless it is a filtered link into the first.
4. **Walk the path, not the screen.** Review the captures in order from the account menu, opened, to the section home, the object and its child. A unit handed over without its parent chrome and the open menu is "Not verified" for IA, never "fine".
5. **One thing, one name, one mark.** Along that path, flag any object with two names (test, run, results, set) and any mark with two meanings (the dashed ring was "Partly" on one tab and "Cancelled" on the next). Severity 2, or 3 when it sits in navigation.

For the brief template: one line, "Site map delta: the labels and routes this unit adds, renames or removes, checked against the site-wide list."

## Effort

About 14 tool calls. Roughly 1.5M tokens processed, counting cache re-reads; about 25k of output.
