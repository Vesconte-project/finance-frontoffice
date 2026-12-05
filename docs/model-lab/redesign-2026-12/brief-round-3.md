# Model Lab redesign · round 3 brief (official-design round)

Founder verdict FV-35 (verbatim in finance-frontoffice/docs/design/founder-verdicts.md, read it):
he loves the direction. Four changes, all binding:

1. **Words.** Copy budgets are hard: titles ≤4 words, sentences ≤20, buttons 1–3, ≤40 words of prose per
   900px viewport, text ≥11px (labels ≥12px). The thesis sentence is the one exception: wrap it in an
   element with class "sentence".
2. **Colour is a mark, not a theme** ("parece nao tarda nada um show de palhaços"). Titles, headings and
   prose in ink. Family hue only on small marks: a ring or dot before a name, a chart line, a 2px rule.
   Per board ≤6 text elements in a family hue and ≤3 distinct family hues (chart marks are free).
   A = ink, B = accent in compare. Green/red only for signed gains/losses.
3. **No endless scroll.** Return to the round-1 page system (lab/project/NewThesis.dc.html: left step rail,
   live sentence on top, ONE step body; and the round-1 Home). A page is one screen plus at most one fold:
   desktop 1440×≤1800, phone 390×≤1700. Long content becomes steps, tabs, a "show more" link or its own
   page. Draw one board per state when a state matters (e.g. "Run · Checks tab").
4. **Open universe, jobs, scale.** (evidence: analysis/r4/M-universe-jobs.md)
   - The universe is a choice over the platform (shared.UNIVERSES, shared.COVERAGE): one stock, my list
     (≤100), ETFs (typed by hand), watchlist, sector, country, rotation, whole platform — each with its
     honest tag. No board may assume a fixed handful of tickers; PICKS is only thesis 1's own list.
   - Every thesis, run and model has ONE job (shared.JOBS: beat, rise, barrier, size available; crash,
     risk, rank not yet; rebound, fair value need a decision; rating test needs data). Each job has its own
     result blocks (JOBS[...]['blocks']). Lists group by job. Compare only pairs runs of the same job (and
     says so when they differ). Panels only combine models with the same job, stocks and horizon
     (shared.PANEL_R3).
   - Scale: nothing lists or compares "all runs". Lists search, filter (job, stocks, kept), group by thesis
     and page (shared.RUN_INDEX: a heavier account with 486 runs, used only on the Runs index board).

Unchanged from round 2: shared.py is the single source of truth (round-3 additions at its end; import,
never edit; promote nothing yourself, list new shared facts in your notes); common.avail tags; terms
thesis / run / variant, "features", Volatility, "trading days"; both themes; FV-34 (no speculative
features; what is not built is tagged honestly).

## Gate (run before you return; must print 0 issues for your boards)
    cd r3/gen && python3 check_boards.py --only=<Board,Board,...>
Render each board: node r3/gen/shot.js r3/project/<B>.dc.html r3/shots/<B>.png <width>; look at it.

## Units and boards (each dark + -light; remove your old round-2 boards you replace, list removals)
- **U1 Home and runs:** Home (theses grouped by job; recent runs; kept count; one screen + fold),
  Runs (index at scale: 486 runs, search, filters, grouped by thesis, paging), HomePhone, HomeMap (IA:
  Lab home · Runs · New thesis · Feature Lab · Models).
- **U2 New thesis (composer):** round-1 stepper system. Steps: Job → Stocks → Target → Features → Model →
  Rules → Review. Boards: Composer0-System (how it grows, ≤1800), Composer1-Job, Composer2-Stocks
  (universe picker over 686 symbols + list builder; every universe kind tagged), Composer3-Target
  (2/3 classes inside it, no separate 3-class board unless needed), Composer4-Features, Composer5-Model,
  Composer6-Rules, Composer7-Review. Each ≤1800.
- **U3 Feature Lab:** FeaturesCatalogue, FeaturesDossier, FeaturesSets (v1), FeaturesLater (Map + Builder
  folded into one honest "not in version one" board). Each ≤1800.
- **U4 Results:** RunReport (the Dec 4 run, job beat; tab row; Overview tab ≤1800), RunReport-Checks
  (same page, Checks tab), RunSet (its 12 variants), Compare (same-job only; shows the guard when jobs
  differ), ResultBlocks (each job's own blocks with tags: how results grow by job).
- **U5 Models:** Models (grouped by job, all against their own benchmark/job measure), PanelBuild (eligibility
  rule: same job · stocks · horizon; m2 and m3 refused with reasons), PanelToday (tagged preview),
  RatingsVsModels (≤1800, tagged).
