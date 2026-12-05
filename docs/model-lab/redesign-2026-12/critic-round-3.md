# Model Lab redesign, round 3: independent critic

- Date: 2026-12-05. Single critic, first pass, fresh context, read-only. No repository touched, nothing published.
- Skills applied: `vesconte-ui-critic`, `vesconte-ui-writer`, `independent-review-of-agent-work` (finance-adaptive-agents `team-skills/skills/`).
- Object reviewed: the 50 boards in `r3/project/` as they were on disk at 03:57 UTC (25 boards, dark and light). Every builder render in `r3/shots/` was **older** than its board, so I used none of them. I rendered all 50 myself into `r3/critic-shots/` (1440 px; HomePhone 390 px) and dumped each board's rendered text to `r3/critic-txt/`. Contact sheets: `r3/critic-shots/_sheet_dark.png`, `_sheet_light.png`.
- Read first: FV-29 to FV-35, playbook, BRIEF-r3, shared.py, CRITIC-r2, U1–U5 notes, analysis/r4 M-universe-jobs and O-impl-map.
- I did not repeat the gate (`check_boards.py`): copy budgets, hue counts and heights were taken as passing.

## Verdict: **OFFICIAL-after-fixes**

The round-1 page system is back. Every board fits one screen plus a fold. Colour now reads as marks, not a theme: rings, chart lines and the ochre or blue accent. No board reads as a clown show in either theme, and the light theme is close to monochrome (see R3-17). The universe is open: there are 8 universe tiles with honest tags, and the Runs board shows lists of 1, 8, 11, 12, 15, 25 and 40. Compare has a real same-job guard, and panels have an eligibility rule. All five round-2 blockers on data consistency hold (see "Round-2 findings" below).

Two blockers remain. Both have mechanical fixes that need no new design round:
- **R3-01:** some unbuilt parts are still drawn as working.
- **R3-02:** two lists on Home still put different jobs in one column of points.

Fix these and the majors, rerun the gate, then do a spot critic pass on the touched boards.

| Unit | Verdict | Open findings |
|---|---|---|
| Home and runs | OFFICIAL-after-fixes | R3-01, R3-02, R3-03, R3-11, R3-15 |
| Composer | OFFICIAL-after-fixes | R3-04, R3-05, R3-06, R3-08, R3-13 |
| Feature Lab | OFFICIAL-after-fixes | R3-07, R3-09, R3-10, R3-18 |
| Results | OFFICIAL-after-fixes | R3-01, R3-04, R3-12, R3-16 |
| Models | OFFICIAL-after-fixes | R3-01, R3-03, R3-09, R3-14, R3-19 |

## Round-2 findings, re-checked by id

| id | Status | Evidence |
|---|---|---|
| R2-01 · run data disagreed | ✓ fixed | Dec 4 shows 6.4 coins on Home rows, Runs, RunReport and RunSet. The test period is Jan 3, 2022 – Nov 11, 2026 everywhere. All runs show 14 features. Home's tray reads A Dec 2 / B Dec 4. "Could be luck −14.2 to +21.6" matches on Home and Compare. Yearly gaps sum to +3.7. |
| R2-02 · kept models and panel disagreed | ✓ fixed, one new gap | There are 3 kept models everywhere, each kept on the date of the run that made it. The panel is a draft everywhere. New gap: m3 is measured two ways (R3-02). |
| R2-03 · untagged working objects | ◐ partly | The panel, PanelToday and RatingsVsModels are now tagged. New cases are listed under R3-01. |
| R2-04 · hold-out and embargo tagged wrongly | ✓ | Both are "Available" (RunReport-Checks, Composer5, Composer0). |
| R2-05 · no plan lock state | ✓ | "Locked · plan" exists and is used. |
| R2-06 · "Coming soon" | ✓ | 0 occurrences. The tags are ink shapes. |
| R2-07 · term drift | ✓ mostly | inputs, experiment and sessions are gone. What remains is in R3-12. |
| R2-10 · Feature Lab lens with one option | ✓ | The lens has real choices. |
| R2-11 · the sentence edited nothing | ✓ | A phrase opens in place (Composer0 d, Composer3, Composer6). |
| R2-13 · repeated tab row | ✓ | Each run page has one tab row. |
| R2-21 · IA in two places | ◐ | HomeMap and Models now agree, but both break the "tab row lists only collections with a backend" call (R3-09). |
| Known suspect · 24/47/29 vs 54/15/31 | ✓ resolved | 24/47/29 is on no current board. Only Models shows m3's 54/15/31. |
| Known suspect · 149 vs 140 | ✗ open | R3-07. |
| Known suspect · "52% base rate, illustrative" | ✗ open, and worse | It conflicts with the Dossier's 50.2% (R3-06). |

## Findings

### Blockers

**R3-01 · blocker · ResultBlocks, Models, Home, HomeMap, Composer3 · unbuilt parts are drawn as working (FV-34, brief rule "never pretend")**
- **ResultBlocks** (rows "Gain before loss" and "How much it moves"). Wins and losses, Time to outcome, Predicted vs actual and Error by size are drawn as solid "Block served" cards. O-impl-map §5 says otherwise: "Run · barrier 'Wins and losses', 'Time to outcome' | BE | Prediction is binary only", and "size … needs a results profile per task".
- **Models.** m3's "Wins and losses" (54% gain first · 15% neither · 31% loss first) is the same unserved block, and it carries no tag. Every kept model also has an enabled "Run daily" button, while Paper, Live and Today are all "Not yet" on the same board.
- **HomeMap.** It tags `/lab/runs` "Available". O §5 says: "No `GET /runs` list … BE".
- **Home and HomeMap.** "Recent runs · Available". O §5 says: "Home · recent runs across theses | BE | No runs list; per-thesis reads would fan out, which is forbidden".
- **Composer3.** "Past hit rate" (a pre-run base-rate histogram) has no tag, only "illustrative". No served pre-run computation exists.
- **Fix:**
  - On ResultBlocks, draw those four blocks dashed, "Not yet" (they need the results profile per task). The jobs stay "Available" because the run itself works.
  - On Models, tag the Wins and losses column "Not yet". Turn "Run daily" into a disabled control with "Not yet", like "Switch on" on PanelBuild.
  - On HomeMap, tag Runs "Not yet" (it needs a runs list). On Home and HomeMap, tag Recent runs "Not yet".
  - On Composer3, give Past hit rate the "Not yet" tag.

**R3-02 · blocker · Home, HomePhone, Runs · jobs are mixed in lists (FV-35 "batatas com maçãs")**
- **Home theses list.** The column header "Points ahead, after costs" covers every group. Volume spikes (job Gain before loss) is plotted on the same −15…+15 SPY axis as "+1.1 · vs SPY". Models states the opposite: barrier models are measured "only by Wins and losses … no vs-SPY figure".
- **Home side lists.** "Kept models" and "Recent runs" are flat lists. They put Beat-a-benchmark and Gain-before-loss items in one column of +pts (Volume spikes +1.1 sits between +5.5 and +1.2). HomePhone repeats this.
- **Runs.** An "All jobs 486" chip offers a list of every run, and the brief says nothing lists "all runs".
- **Fix:**
  - On Home, move the "Points ahead" header and axis inside each job group. The Gain before loss group shows its own measure, the wins and losses bar used on Models.
  - Split Kept models and Recent runs by job (a job label as a sub-heading), or show only the job name and date with no number.
  - On Runs, replace "All jobs 486" with job chips only, defaulting to the largest job. A job-less view shows per-job counts, not runs.
  - Remove `pts` from m3 in shared.KEPT, or mark it as not that job's measure.

### Majors

**R3-03 · major · Home, Runs, Models, PanelBuild vs Composer2 · a kept model breaks the run-size cap the design itself draws**
- t2 (Calm stocks, m2) is "Large US · 100 stocks", learns from 5 years and is tested from Jan 2022 to Nov 2026.
- Composer2 draws the cap: "100 × 10 yrs = 1000", with the cap at about 660 symbol-years. That cap is in M §1.2.
- So the model on Models ("38 in, of 100") could not have run.
- **Fix:** in shared.THESIS_R3, change t2 to a list that fits, for example "My list · 40 stocks" (40 × 10 = 400). Update Models' "38 in, of 100" to match.

**R3-04 · major · Home, RunReport, RunReport-Checks, RunSet, Compare, Models · thesis 1's sentence states a different job**
- t1 is job **beat**.
- Its title, "Recent winners among my stocks keep rising over two weeks", and the model name "Recent winners keep rising" describe the **Go up** job.
- The composer for the same thesis writes "Will my 8 stocks beat SPY over 10 trading days?".
- This is the exact FV-32 complaint: the sentence and the settings disagree.
- **Fix:** in shared.THESES, t1 becomes "Recent winners among my stocks beat SPY over two weeks", and the KEPT m1 name becomes "Recent winners beat SPY".

**R3-05 · major · Composer1/3/5/7 vs Home, Runs, RunReport · coins do not add up**
- Composer5 prices logistic regression at 0.17 a variant. Yet every "Single · Logistic" run costs 1.0 coin, and "Set of 4 · Logistic" costs 2.6 (Runs, Home, shared.RUNS).
- In Composer7, "Quick · 1.40 coins" is less than the training line alone (4 × 0.48 = 1.92) in the same bill.
- **Fix:** put one price table in shared (per model per variant, plus fixed parts) and derive both the history costs and the composer quote from it. Quick must be at least training + rules + sealed year, so 2.36 or more.

**R3-06 · major · Composer3 vs FeaturesDossier · two base rates for the same question**
- Composer3 says "Beats SPY 52%", labelled "illustrative" and computed over "Nov 2023 to Nov 11, 2026".
- The Dossier says "all days 50.2%" for beat SPY over 2 weeks on the same 8 stocks.
- RunReport-Checks says "Beats base rate" with no value.
- **Fix:** add `BASE_RATE_T1` to shared over TEST_PERIOD and use it on all three boards. Drop "illustrative" and carry the "Not yet" tag from R3-01 instead.

**R3-07 · major · FeaturesCatalogue, FeaturesDossier, FeaturesSets, Composer4 · Feature Lab numbers disagree**
- The Catalogue header says "140 features", but its pager says "1–12 of 149". The 149 includes the 9 price extras, which are "Not in the store yet".
- The "Models" column gives dist_sma200, ret_10d and vol_60d 2 models each and sma200_slope 0. In shared.RUNS, all three kept models read the same 14 runnable features, and the Dossier ranks ret_20d in all three. So every Available feature has 3 models.
- The Technical tile says only "Not yet", while Composer4 says "14 available · 31 not yet".
- The Dossier's "1st of 131" has no base on screen.
- Sets says "B is A plus 8: 2 Momentum…", but daily_return and log_return are "Always in" on Composer4, not Momentum.
- **Fix:**
  - Default the Source filter to the 3 sources in the store, so the pager reads "of 140" with 12 pages.
  - Derive the Models column from shared.KEPT.
  - Write the Technical tile as "14 available · 31 not yet".
  - Write "1st of 131 scored".
  - Write "2 always-in returns" in place of "2 Momentum".

**R3-08 · major · Composer3, Composer5, Composer6 (Composer0 contradicts) · unbuilt options drawn as selectable segments (FV-29, FV-34)**
- Composer3 draws "2 classes | 3 classes" with 3 classes tagged "Not yet". Composer0's own state table calls the same case "Off for this setup · Only with gain before loss · Available". O §5 lists barrier 3-class as existing.
- Composer6 draws "Long only | Long and short" and "Every signal | Best few" as normal, enabled segments, each block tagged "Available", with "Short: not yet" and "Best few: not yet" only as small notes. Composer5's "Rolling | Growing" is the same case.
- **Fix:**
  - Composer3 uses the "Off for this setup" look from Composer0: a dashed 3 classes with the reason "Only with Gain before loss", not "Not yet".
  - Where only one option runs, draw the value as text with the dashed unbuilt option beside it, not a working segmented control. The block tag follows what can actually be picked.

**R3-09 · major · Models, PanelBuild, PanelToday, RatingsVsModels, HomeMap, Feature Lab boards · tab rows offer collections with no backend**
- The Models tab row is "Models · Panels · Ratings vs models". Panels is "Not yet" (no backend routes, O §1.1 says "Keep hidden"), and Ratings vs models is "Needs data". That leaves one real option, which breaks FV-29 and the 2026-12-02 call that "the tab row lists only collections with a backend".
- The Feature Lab tab row has a "Not in version one" tab. That puts roadmap wording in reader navigation, which the writer skill bans ("explaining an absence or promising").
- **Fix:**
  - v1 Models has no tab row. Panels and Ratings vs models are tagged sections or links that become tabs when they have a backend.
  - FeaturesLater stays a canvas board for the founder, not a route. The tab row becomes "Catalogue · Sets".

**R3-10 · major · FeaturesCatalogue, FeaturesDossier, FeaturesSets · "family" names two things**
- The legend and filter use the named families: Momentum, Volatility, Volume.
- The table column "Family" holds correlation clusters ("Leads 10", "With ret_20d", "Family 01 · cut 0.70"). Sets' "Families covered 2 | 6" mixes the two as well.
- **Fix:** keep "family" for the named groups and call the clusters "look-alikes" (column "Look-alikes", "Leads 10 look-alikes", "33 look-alike groups at 0.70").

**R3-11 · major · Runs vs Home · the scale fixture reuses the founder's theses**
- The "Example · heavier account" shows "Recent winners · My list · 8 stocks · 38 runs · 2 kept" with the same Dec 4 / Dec 2 / Nov 29 rows, and "Calm stocks · 27 runs".
- Home shows the same theses with 4 and 2 runs, and 1 kept each.
- A first-time reader sees one thesis with two histories.
- **Fix:** give the heavy account its own thesis names (shared.RUN_INDEX already holds 31 theses), or draw the founder's account with pages on.

### Minors

- **R3-12 · Runs, Compare, RunReport-Checks · terms drift.**
  - Runs uses "10 days" and "20 days" 24 times; use "trading days" (or "Horizon, trading days" in the header).
  - Compare's picker says "Best of 4"; everywhere else it is "Set of 4".
  - Checks says "Each fold ahead 4 of 5", while Composer5 and Composer7 say "steps" (15). Use one word and count.
- **R3-13 · Composer3, Composer6 · the phrase popover hides the step.** It covers the "Trading days ahead" heading and its "Available" tag on Composer3, and the chart legend on Composer6. On Composer3 the same control shows twice in one view. Move the popover demo to Composer0 (already drawn there), or place it where it covers nothing.
- **R3-14 · RatingsVsModels · disagreements counted twice differently.** The quadrant gives 38 + 38 = 76 disagreements. "Recent winners was right 45 of 76" fits, but "Long term was right 44 of 68" does not. Use 76, or say which horizon gives 68.
- **R3-15 · Home, RunReport, RunSet · links called "All runs" ("All runs · 7").** The label contradicts the rule. Rename them "Runs · 7" and "This thesis's runs".
- **R3-16 · ResultBlocks, Composer0 · system boards look like routes.**
  - ResultBlocks' crumb "Model Lab / Results" implies a page that HomeMap does not list. Use "Model Lab / System", as on Composer0.
  - Composer0's "One payload: capabilities" stamp has no tag, but the endpoint does not exist (O §5). Tag it "Not yet".
- **R3-17 · all light boards · hue almost disappears.** On the light contact sheet, the family rings and spark lines barely register, and the boards read grey. FV-14 rejected "boring". Check the light ring stroke and weight (for example 1.5 px with full-strength hue). Do not put colour back on titles.
- **R3-18 · FeaturesCatalogue, FeaturesDossier, FeaturesLater · small contradictions.**
  - The lens offers "Against: Nothing" while the Job is Beat a benchmark. Disable it for beat.
  - FeaturesLater says "Nothing here runs yet" but lists "Two sets side by side · Locked · plan", which runs for the internal plan.
- **R3-19 · Models · plan ladder.** "Free 1 · Pro 3 · Premium 5" slots are not in shared.py (PLAN has only Pro, 3). Promote them to shared with a source, or show only the reader's plan.

The single removal that would help most is the "Not in version one" tab (R3-09). It removes roadmap wording from reader navigation, and the board stays available to the founder on the canvas.

## FV-35 intent, judged on the renders

- **Colour: passes.** No board reads as many colours at once. Hue sits on rings, chart lines, the 2px lit edge and A/B. Green and red appear only on signed points. Light theme: see R3-17.
- **One screen plus a fold: passes.** Steps, tabs, "Show all N", paging and disclosures replace stacked pages.
- **Open universe: passes.** The 8 universe tiles carry correct tags against M §5. The heavy account mixes 1-stock, ETF and list theses. The only conflict is the impossible 100-stock model (R3-03).
- **Jobs never mixed: fails in two places (R3-02).** Compare and panels are correct: the guard state, PANEL_R3's refusals and the "Who can join" table are exemplary.
- **No "all runs": fails narrowly.** See the Runs chip (R3-02) and the link labels (R3-15).
- **FV-34, no speculative ideas:** none found. FeaturesLater's Map and Builder come from finance-main and are tagged.

## Implementability (O-impl-map §1)

Each board maps to a route and to existing primitives:

| Board | Route and parts |
|---|---|
| Home | `/lab`, replacing ThesisList |
| Runs | new `/lab/runs`, on DataTable and FilterChip |
| Composer | the `/lab/new` stepper, reusing StockPicker, ValueTrack, ParamEditor, ModelSettings and TestQuote |
| RunReport | `Tabs.tsx` with the existing block components |
| Compare | CompareView, reordered |
| Models | `/lab/models`, regrouped |

What blocks implementation is the backend, not the design: a runs list, a stored `job` field, a capabilities route and Feature Lab routes. Tags must say so (R3-01).

I found no board that is hard to build for no reader benefit. Two items need care:
- the phrase popover, a new interaction (keep it a Dialog anchored to the phrase);
- the dot-matrix source tiles on the Catalogue (fine as static SVG).

## Decisions for the founder (recommendation first)

1. **Family hues are a colour-role change.** design-system.md allows only the accent and up/down colours (O §1.5). (a) Recommended: record a scoped exception, "Lab family hues on rings, dots and chart lines only", in design-system.md before any code. (b) Draw the families as ink glyphs only.
2. **Panels and Ratings vs models in v1.** (a) Recommended: no Models tab row; both appear as tagged links until they have a backend. (b) Keep the tab row with two non-working tabs, which breaks FV-29 and the 2026-12-02 call.
3. **Luck statistics** (round-2 D5, still open). (a) Recommended: keep them "Locked · plan", drawn for the internal plan, until counsel clears them. (b) Leave them out of the reader's report.

## Not verified

- Phone widths other than 390, and phone layouts for the Composer, Results, Feature Lab and Models (not drawn).
- Keyboard, focus and reduced motion (static boards).
- The real canvas viewer: my renders are a local static render with Plex fonts.
- The live symbol count (686 comes from a doc), and whether ml-lab can serve barrier time-to-outcome.
