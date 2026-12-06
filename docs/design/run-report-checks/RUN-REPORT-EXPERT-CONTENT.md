# Run report: where the leakage audit, the timing track and the expert tables live

Design evaluation for FV-39 ("É preciso fazer uma avaliação no design. Não se pode simplesmente 'tentar meter'"), 2026-12-06.
Unit: DESIGN-EVAL. No repository, branch or canvas was changed. Nothing was committed.

## 0. What this is and how far to trust it

- **Sources read:** FV-35 to FV-39 (`docs/design/founder-verdicts.md` on `claude/youthful-tesla-kitdgc` @ 9c3bf63), `docs/design/playbook.md`, `docs/design/visual-references.md`, the catalog skills `vesconte-ui-orchestrator`, `-critic`, `-writer`, `-builder` and `prior-art-before-design`, the Wave 1b report and its independent review, and the code at `/home/user/wt/wave1b` (26dad80 / 3a03a4b): `RunReport.tsx`, `RunBlocks.tsx`, `lib/model-lab/run-report.ts`, and the `beat` job's `result_blocks` in the capabilities fixture.
- **Round-3 canvas:** read through the claude-artifacts MCP (`list_files`, `read_file`; artifact version `1796471939-eaaf`). The boards used are 4.1 RunReport (1440×1300), 4.2 RunReport-Checks (1440×1320) and ResultBlocks (1440×1600), dark and light. The rendered board is at `ref/board-RunReport-Checks.png`. The canvas has **no phone board** for the run report. The phone reference is the app as built in Wave 1b.
- **Boards:** these are static HTML in the round-3 identity: the canvas's own colours (dark `#0F1620 / #172130 / #2A3444 / #ECE6DA`, light `#F9FAFA / #FFFFFF / #D3D8DF / #0B1220`), IBM Plex Sans and Mono from `app/fonts`, 1 px borders, and the round-3 board's glyph key, tab row and This run panel. All values are **sample values**, as the canvas's own are (FV-37 allows invented facts on boards and fixtures, never in production).
- **Lengths:** measured with Playwright as `document.documentElement.scrollHeight`, the same measure as the FV-35 test in `e2e/model-lab-run-report.spec.ts`.
  - The drawn chrome is calibrated against the Wave 1b captures. The tab row starts at 377 px on desktop against about 392 in the app, and at 370 on a phone against about 375. The footer is 262 px on desktop and 294 on a phone.
  - My Checks board with the board's eight check rows measures 1689 / 1715. The app's worst Checks state measured 1757 / 1673, with five rows and the internal-plan extras.
  - Read any margin under about **±25 px** as within calibration error.
- **Not measured in the app.** No build was run; the sizes are those of these boards. Some block sizes in the inventory are marked *est.*: they come from the Wave 1b and fix209 captures and from row counts, not from a render.
- **The critique in §5 is not independent.** It is a separate pass with the critic skill's method, but by the agent that drew the boards. Under the playbook (step 5, FV-36) it does **not** count as the critic pass. An independent critic must review these boards before the founder decides.
- Approximate cost: about 75 tool calls; peak context about 160k tokens.

## 1. Inventory: everything the run report serves (job `beat`)

The `beat` job lists 22 result blocks in capabilities `result_blocks`. The round-3 boards draw 7 of them, plus the guards that the builder added. The table also covers the parts `runParts` builds that no tab draws today (review B2), and the timing fields that are served but not shown (review N3).

Size columns:
- *Now* is the Wave 1b app.
- *Drawn* is these boards, in their worst served state.
- At 390, "closed" means the block's one phone fold is shut; "open" adds what that fold holds.

| # | Block / value | Who it is for | Question it answers | 1440 typical → worst | 390 typical → worst | Board that draws it today |
|---|---|---|---|---|---|---|
| 1 | Headline (`outcome.headline`) | everyone | Did it beat SPY after costs? | ~180 | ~260 | 4.1 RunReport |
| 2 | Return over time (`outcome.equity`) | everyone | How did it get there? | ~300 | ~260 | 4.1 |
| 3 | Overview cards (Worst fall, Trades, Checks) | everyone | What is on each tab? | ~170 | 44 (fold) | 4.1 |
| 4 | Deepest falls (`outcome.drawdowns`) | everyone | How bad did it get? | 435 (10 falls) | 579 | 4.1 tab "Worst fall" (card only) |
| 5 | Before and after costs each year; Return at other costs (`tradability.costs`) | everyone → expert | Can it be traded at real costs? | ~450 | ~520 | 4.1 tab "Trades and costs" (card only) |
| 6 | Does it hold up? (`honesty.check_families`) + base rate | everyone | Does it survive the checks? | 432 (8 rows) | 424 | 4.2 |
| 7 | Under stress (`tradability.stress`) | everyone | What if costs double, a day late, each third? | 270 | in phone fold | 4.2 |
| 8 | Could it be luck? (`honesty.chance_line`) summary | everyone (locked on Pro) | Could chance alone give this? | 241 | in phone fold | 4.2 |
| 9 | Hold-out (`honesty.hold_out`) | everyone | Was any time kept aside? | 241 | in phone fold | 4.2 |
| 10 | Guards (`honesty.checks`) | everyone | Was the test built honestly? | 173 | 267 | **none** (builder added; the thesis page links each one) |
| 11 | **Leakage audit** (`honesty.leakage_audit`), 6 tests with score, p, draw strip, rows · folds · draws · seed · null mean ± sd · 1–99% | expert; one line for everyone | Would the result survive if the data were broken on purpose? | now 680 (Wave 1b) → drawn 605 | now 1000 → drawn 769 | **none** (Wave 1b's own tab) |
| 12 | **Timing track** (`data.timing`): input groups on sessions 0 to +2, contract (8 facts), bars read, counted in, five moments | expert; one line for everyone | Was each input known before it was used? | now 622 → drawn 675 (3 groups) | closed 554; open ~1060 (Wave 1b 1059) | **none** (Wave 1b's own tab) |
| 12a | Timing values served but not shown (N3): stop `instant`, `bar.source`, clock `source`, `timing.sources` | expert | Where does each time come from? | +40 | +60 | none, and not drawn by Wave 1b |
| 13 | Fold table (`data.folds`, `foldTable`): learned / tested dates, rows, accuracy, AUC, base rate in → out, gap | expert | Did it do worse on days it never saw? | chart ~290 + table ~330 → merged 587 | merged 764 (rows part folded) | none (B2) |
| 14 | Rows at each step, rows dropped, signals by rule (`rowSteps`, `rowFilters`) | expert | How many rows survived each step? | ~350 | ~420 (est.) | none (B2) |
| 15 | Calibration + probability bins (`prediction.calibration`, `binTable`) | expert; one line for everyone | When it said 60%, did it happen 60% of the time? | chart ~320 + bins ~290 → merged 481 | merged 682 | none (B2) |
| 16 | Inputs the model leaned on + input weights (`why.importance`, `driverTable`); direction (not recorded) | expert; one line for everyone | Which inputs mattered? | 14 inputs: ~420; 50 inputs (ENG-353 catalogue): ~1400 (est.) | 14: ~360; 50: ~1200 (est.) | none (B2) |
| 17 | Which stocks drove it (`contributions`) | everyone → expert | Which stocks made the result? | 6 stocks ~230; 1,000-stock universe: unbounded | ~230 (folded); unbounded | none |
| 18 | Best by chance, both scopes incl. **"Same stocks and rule"** (B2), deflated Sharpe probability | expert (locked on Pro) | How far does chance alone get? | luck detail 529 | 602 | none (summary rows only on 4.2) |
| 19 | Range of outcomes (`honesty.intervals`) + **bootstrap** (method, resamples, mean block, seed) | expert | How wide is the result once resampled? | in 18 | in 18 | none (B2) |
| 20 | Other seeds (`honesty.seed_variance`) | expert | Does it hold with other seeds? | 1 row | 1 row | 4.2 summary row only |
| 21 | **Envelope facts** (kind, steps), ledger (trial, variants on thesis, same stocks and rule), benchmark days priced | expert | What exactly was tested? | ~180 | ~260 | none (B2) |
| 22 | **Every hash** + provenance (12 values, copyable) | expert | Can I prove which data and code ran? | ~150 | ~280 | none (B2) |
| 23 | **Every setting** (~32 values) | expert | What would "Test again" reuse? | ~440 | ~720 (est.) | none (B2); the This run panel shows 9 of them |
| 24 | Each year (`outcome.periods`) | everyone | Did it work every year? | 125 | in phone fold | none (Wave 1b Q5) |
| 25 | Market episodes (`outcome.named_episodes`) | everyone | How did it do in known sell-offs and rallies? | 125 | in phone fold | none (Q5) |
| 26 | Calm and rough markets (`context.regimes`) | everyone | Does it only work in calm markets? | 125 | in phone fold | none (Q5) |
| 27 | Other benchmarks, multiclass (`context.benchmarks`, `prediction.multiclass`) | expert | n/a here: no sample values drawn | n/a | n/a | none. **Not drawn in this evaluation**; each goes where its topic sits (27 → Worst fall, multiclass → calibration page) |

Budgets: the content below the tab row may take about **1,040 px at 1440** and about **810 px at 390**. A footer of about 260–290 px and the header, title and thesis bar use the rest.
- Every expert block from row 11 to row 23 is 480–820 px on its own.
- Any two of them together go over at 390.
- The Checks page has 27–43 px to spare (Wave 1b).

The architecture therefore needs **about one expert block per page** at phone width.

## 2. Prior art (from knowledge, not re-verified online in this session)

- **GitHub pull request "Checks":** a list of named checks, each with a status glyph. Each opens its own page with every log line. The summary stays short and the evidence sits one click away.
- **Weights & Biases run page:** Overview, Charts, Logs, Files. The run's settings and artefacts sit on their own page, not on the summary.
- **QuantConnect and Portfolio Visualizer backtest reports:** a summary, then expert tabs (statistics, orders, logs). This is the "one tab for experts" pattern.
- **Our World in Data:** a Chart / Table switch on each chart, so every value sits behind the same chart.
- **pyfolio tear sheet:** one endless page. FV-35 rejects this.

**Adopting what exists:** the run report already has two patterns that fit.
- The variants page is reached by a **link at the tab row's end**, not a tab.
- `?tab=checks&variant=v014` is a Checks page for one variant, with "Back to set".

The thesis page also links each guard to its row in Checks (`#check-…`). Option C extends these three patterns rather than adding new ones.

## 3. The three options

The same block designs are used in all three. Each is redrawn so that one encoding carries every value: chart and table merged, with no chart-plus-duplicate-table.
- **Audit:** one row per test, with the score, p, chance strip and a mono facts line.
- **Folds:** one row per fold. Each row shows the dates, rows, accuracy, AUC, base rate and gap, plus an in → out dot pair.
- **Calibration:** one row per bin, with a predicted tick, a happened dot and the counts.
- **Inputs:** one row per input, with a median dot, the low–high range and three numbers. "Each reported by 5 of 5 folds" is stated once while every input has the same count.
- **What was tested:** the envelope, every hash and every setting.

Every block starts with a title and **one line** for a beginner, then every served value for an expert.

### Option A: two new tabs, "Leakage" and "Timing"

- **Tab row:** Overview · Worst fall · Trades and costs · Checks · Leakage · Timing · [27 variants].
  - At 1440 it fits.
  - At 390 it needs 419 px of 358, so it scrolls sideways with a fade. The active tab is scrolled into view (the N1 fix), but "Overview" or "Timing" is then off screen.
- **Placement:**
  - Leakage tab: the audit, each test a fold, then "Folds and rows".
  - Timing tab: the timing track, then "Inputs the model leaned on".
  - Checks: rows such as "Calibrated" open in place to show their evidence. Luck gains the "Same stocks and rule" line and the bootstrap line.
  - Worst fall gains each year, calm and rough markets, market episodes and the stocks.
  - The This run panel gains a fold, "Every setting and hash".
  - The guard "Inputs known before use" links to Timing and Leakage.
- **Novice:** one line per block, and the tests show only name, strip and score until opened.
- **Expert:** two blocks per tab, with values behind many small folds.

### Option B: one "Evidence" tab with a segmented switch (the caller's "Proof")

- **Label:** "Proof" was rejected under the writer rules: it reads as "proven", and overconfidence about markets is banned. The tab is labelled **Evidence**.
- **Tab row:** Overview · Worst fall · Trades and costs · Checks · Evidence.
  - At 390 it needs 368 px of 358, so **"Evidence" is cut by 10 px**.
  - A 14 px gap or a 5-letter label would fit.
- **Evidence tab:** the shared `SegmentedControl` with Leakage · Timing · Inputs · What was tested. Each holds one block in full.
- **Placement:** folds and calibration open in place under their Checks rows, as in A. The guard links to the Evidence tab. Worst fall is as in A, without the stocks.
- **Novice:** one line per block. The Evidence tab is one place an expert can work through.
- **Expert:** one switch, four views.

### Option C (recommended): no new tab; every check leads to its evidence

- **Tab row:** exactly the round-3 board's row: Overview · Worst fall · Trades and costs · Checks · [27 variants]. At 390 it needs 358 of 358 px; nothing is clipped.
- **Checks** stays the 4.2 board. The only change is a "›" on every row of Does it hold up?, Could it be luck? and Guards. A row opens **the evidence page for its claim**, inside Checks (`?tab=checks&evidence=leakage`). This copies the existing `&variant=` pattern.
- **Evidence page frame:**
  - "‹ All checks", and "Evidence n of 7" with ‹ › to step through all seven.
  - An **"Evidence for"** chip row naming the check rows it supports. Each chip links back to that row, which closes N4 in both directions.
  - One block in full.
  - "Next: …" on desktop.
- **Seven evidence pages, one per served block:**

| Page | Opened from |
|---|---|
| Placebo and leakage | Placebo, One day late, Inputs known before use |
| When data was known | Inputs known before use, Traded after the signal |
| Folds and rows | Each step ahead, Beats base rate |
| Predicted against actual | Calibrated, Beats base rate |
| Could it be luck? | The luck rows; locked on Pro with its shape |
| What drove it | This run "Features 14 ›" and "Stocks ›"; the tab row stays on Overview |
| What was tested | Snapshot identified by content hash, Period used matches period asked, Benchmark priced every day; This run "All settings and hashes ›" |

- **Worst fall** gains each year, calm and rough markets and market episodes. On a phone they fold behind one line, the report's existing Fold-from-md pattern.
- **This run panel:** gains its three links.
- **Growth (FV-34):** a new block the backend serves becomes a new evidence page linked from the check it supports, with no new tab.
- **Novice:** reads Checks as the board draws it, one line per check, and never has to leave.
- **Expert:** follows the check they doubt to every value behind it, or walks all seven pages with ‹ ›.

### Page lengths, worst served state (measured on these boards)

Lengths in px, with the margin to the limit in brackets.

| Board | 1440 (limit 1800) | 390 (limit 1700) | Tab row at 390 (needed / available px) |
|---|---|---|---|
| A-checks | 1749 (−51) | 1734 (+34) OVER | 419 / 358 |
| A-checks-open (Calibrated open) | 2279 (+479) OVER | 2408 (+708) OVER | 419 / 358 |
| A-leakage | 1831 (+31) OVER | 2009 (+309) OVER | 419 / 358 |
| A-leakage-open (every test open) | 1962 (+162) OVER | 2411 (+711) OVER | 419 / 358 |
| A-timing | 2029 (+229) OVER | 2000 (+300) OVER | 419 / 358 |
| A-falls | 2310 (+510) OVER | 1499 (−201) | 420 / 358 |
| A-receipt-open (panel fold open) | 2844 (+1044) OVER | 1734 (+34) OVER | 419 / 358 |
| B-checks | 1749 (−51) | 1734 (+34) OVER | 368 / 358 |
| B-checks-open (Each step ahead open) | 2102 (+302) OVER | 2417 (+717) OVER | 368 / 358 |
| B-ev-leak | 1413 (−387) | 1682 (−18) | 368 / 358 |
| B-ev-timing | 1482 (−318) | 1467 (−233) | 368 / 358 |
| B-ev-inputs | 1632 (−168) | 1536 (−164) | 368 / 358 |
| B-ev-tested | 1610 (−190) | 1633 (−67) | 368 / 358 |
| B-falls | 1471 (−329) | 1499 (−201) | 369 / 358 |
| **C-checks** | 1689 (−111) | 1715 (+15) ≈ calibration | 358 / 358 |
| **C-leak** | 1466 (−334) | 1722 (+22) ≈ calibration | 358 / 358 |
| **C-timing** | 1535 (−265) | 1507 (−193) | 358 / 358 |
| **C-folds** | 1447 (−353) | 1694 (−6) | 358 / 358 |
| **C-calib** | 1342 (−458) | 1611 (−89) | 358 / 358 |
| **C-luck** | 1390 (−410) | 1555 (−145) | 358 / 358 |
| **C-drivers** | 1685 (−115) | 1552 (−148) | 358 / 358 |
| **C-tested** | 1663 (−137) | 1695 (−5) | 358 / 358 |
| **C-falls** | 1471 (−329) | 1499 (−201) | 358 / 358 |

**Phone folds on C pages.** Each phone page holds at most one fold:
- Timing: "How the times were set".
- Folds: "Rows at each step · Rows dropped · Signals by rule".
- What drove it: "Which stocks drove it · 6".
- What was tested: "Every setting · 32".
- Worst fall: "Each year · Calm and rough · Market episodes".

At 1440 everything is open. In A and B, an open row on Checks always breaks the limit, because Checks has no room.

**Thin margins.** C-folds and C-tested at 390 (−6 and −5) and C-leak (+22) are thin; a real fixture can tip them.
- **Fix, if it holds in code:** a single-line "Evidence for" chip row on a phone (−22).
- **Rule for long lists:** inputs and stocks past 15 rows page with "Show all n". This is decision 4: at 50 inputs or a 1,000-stock universe, no option fits without it.

## 4. Copy (vesconte-ui-writer)

| Place | Text | Words | Budget |
|---|---|---|---|
| Audit title / line | Placebo and leakage / Each test breaks the data on purpose. A real result should fall apart under it. | 3 / 15 | ≤4 / ≤20 ✓ |
| Timing | When data was known / When each input was measured, used and traded. An input used before it was known would be a leak. | 4 / 19 | ✓ |
| Folds | Folds and rows / How the model did on the days it learned from, then on days it never saw. | 3 / 16 | ✓ |
| Calibration | Predicted against actual / When the model said 60%, did it happen about 60% of the time? | 3 / 12 | ✓ |
| Luck | Could it be luck? / The best of many tries can look good by chance. Each line asks how far chance alone gets. | 4 / 18 | ✓ |
| Drivers | What drove it / Which inputs the model leaned on, and which stocks made the result. | 3 / 12 | ✓ |
| Receipt | What was tested / Everything needed to run it again and get the same result. | 3 / 11 | ✓ |
| Evidence frame | ‹ All checks · Evidence 1 of 7 · Evidence for [chips] · Next: When data was known › | labels | ✓ |
| B tab | Evidence (not "Proof": reads as "proven", which is banned) | 1 | ✓ |
| A tabs | Leakage, Timing | 1 each | ✓ budget; ✗ one term per thing (see A-F3) |

- **Prose per screen:** one sentence per page, under 40 words.
- **Titles:** every block title is the one `REPORT_BLOCKS` already uses, so the same thing has the same name in code and on screen.
- **Not done:** the copy lint (`tests/site-copy-lint.test.ts`) was not run, because these are boards, not code. The writer check above was done by hand.

## 5. Critique (vesconte-ui-critic method; same agent, NOT the independent pass)

Severity is rated 0–4; 3 and 4 block.

**Information inventory: all three options place every row of §1.** Nothing is lost against Wave 1b or the round-3 boards. A and B hide more of it behind in-place folds.

### Option A

- **A-F1 (sev 3, IA H.1 / FV-35):**
  - Finding: six tabs need 419 px at 390; the row scrolls, so one or two tabs are always off screen.
  - Standard → gap: the round-3 board has four tabs plus a link.
  - Fix: none without renaming the board's tabs.
- **A-F2 (sev 3, FV-35):**
  - Finding: three of A's pages go over even closed: Leakage 1831 / 2009, Timing 2029 / 2000 and Worst fall at 1440 (2310). Opening one Checks row adds 300–700 px.
  - Cause: two blocks per tab is too much at any width.
- **A-F3 (sev 2, writer "one term per thing", critic H.5):**
  - Finding: the tab "Leakage" holds the block "Placebo and leakage", and "Timing" holds "When data was known". Each object has two names.
  - Changing the tab names to the block names makes the tab row worse (A-F1).
- **A-F4 (sev 2, H.6 / FV-29):**
  - Finding: the receipt sits in a fold inside the This run panel, so a control that changes content lives in the rail. At 1440 opening it makes the page 2844 px.
- **A-F5 (sev 2, H4):**
  - Finding: three fold styles on one report: the Checks row fold, the per-test fold and the md fold. Each looks and behaves differently.
- **Removal test:** removing the Timing tab and moving its block to Checks fails, because Checks has no room. The tab exists only to make room. That is the "tentar meter" FV-39 rejects.

### Option B

- **B-F1 (sev 3, IA H.1 and H.6, FV-38):**
  - Finding: one tab holding "everything for experts" under a switch. This is the Full depth mode again, as a tab. FV-38 removed it: "é estupido existir o que é para pessoas mais advanced". The beginner has a reason never to open it, and nothing on Checks says which segment holds which proof.
- **B-F2 (sev 2, label truncated):**
  - Finding: "Evidence" is cut by 10 px at 390.
  - Fix: a 14 px tab gap.
- **B-F3 (sev 3, FV-35):**
  - Finding: folds and calibration still have to open in place on Checks, which takes the page to 2102 / 2417 px.
- **B-F4 (sev 2, H.1):** tab row plus segmented switch are two navigation rows of different styles. This is allowed, but it is the second level the 2026-12-02 calibration warns about.
- **B gains over A:**
  - Every Evidence view fits: worst 1682 at 390.
  - The tab row nearly fits.

### Option C

- **C-F1 (sev 2, H6 recognition):**
  - Finding: the only sign that a row opens evidence is "›". A first-time reader may not know that rows are links.
  - Fix: on Checks, the glyph key line could carry "› Evidence" as a fifth key item. This adds no height.
  - Test this with the founder's eyes.
- **C-F2 (sev 2, IA H.3, one object one home):**
  - Finding: "Placebo" is a row in Could it be luck? (locked on Pro) and also a test inside Placebo and leakage.
  - Decision needed: is the audit locked with the luck block on Pro, or open (decision 3)? Until then, a Pro reader following "Placebo" meets a lock that the audit itself may not have.
- **C-F3 (sev 2, H.4):**
  - Finding: Worst fall at 390 folds its three new cards behind one line. This copies the Overview and Checks pattern. It is acceptable but undrawn on any board.
- **C-F4 (sev 2):**
  - Finding: What drove it is opened from the This run panel and keeps Overview active in the tab row. That is a page reached by a link, like the variants page, but the reader may expect it under a tab.
- **C-F5 (sev 1, measurement):**
  - Finding: Checks and Placebo and leakage are +15 / +22 px at 390, within calibration error. C-folds and C-tested are −6 / −5.
  - Re-measure in code. The single-line chip row is the planned fix.
- **Fast-read tests:**
  - **5-second test:** each evidence page says what it is (title and one line) and how to get back (‹ All checks).
  - **Headings only:** All checks › Placebo and leakage › Link to the outcome broken on purpose / Inputs moved in time / Rank correlation. The gist survives.
  - **Blank screen:** every question in §1 has a visual: a strip, a track, dot pairs, a dot-and-range, bars.
- **Removal test:** the "Next: …" link duplicates the ‹ › pager. Remove it if the founder finds it noisy; it is desktop-only.

## 6. Recommendation: Option C

1. **It keeps the round-3 board exactly.** The tab row, the Checks page and the Overview are unchanged. FV-39's rule ("a builder never invents information architecture") is met by extending patterns the report already has: links at the row end, the `&variant=` Checks sub-page, and the thesis-page guard deep links. It adds no tab.
2. **It is the only option where every page fits closed** at both widths, within calibration. It is also the only one where opening something never pushes a page over the limit, because each evidence page holds one block. A and B break the limit as soon as a Checks row is opened.
3. **One reading for everyone (FV-38).**
   - The beginner reads the board's Checks, one line per check.
   - The expert works where the doubt starts: the check row leads to every served value behind it, and ‹ › walks all seven pages.
   - No tab is "for experts", so the depth mode does not return as a tab (B-F1).
4. **Guards and evidence link both ways** (N4). The guard row opens the timing and leakage pages; each page's "Evidence for" chips lead back to the rows.
5. **It grows (FV-34).** A new served block is a new evidence page tied to the check it supports, with no new tab and no redesign.

**What would change this:**
- If the founder wants all of the expert content on one surface to work through in order, B is the better fit, with the tab-gap fix and decision 2.
- If he reads "fold" in FV-35 as "at most one disclosure per page", C still holds: each phone page has at most one.

## 7. Decisions for the founder

1. **The IA.**
   - **C**: evidence pages under Checks, no new tab (recommended).
   - **B**: one Evidence tab with a switch.
   - **A**: two new tabs.
   Whichever is chosen becomes a round-3 board before code (FV-39).
2. **What FV-35's "plus at most one fold" means.**
   - (a) One more screen of scroll: the 1800 / 1700 test as built, with pages measured closed. Recommended.
   - (b) At most one disclosure per page.
   C satisfies both readings. A does not satisfy either.
3. **Plan gate for the audit and timing on Pro.**
   - FV-37 locks only the luck block on Pro.
   - Recommended: the audit and timing stay open on Pro, and the "Placebo" row in the luck card links to the open audit page.
   - Alternatively, the founder may decide that both follow the luck lock.
4. **Long lists.**
   - 50 inputs once the catalogue grows (ENG-353), or a 1,000-stock universe in "Which stocks drove it".
   - Recommended: show 15 rows, then "Show all n" with search (FV-35 "scale to hundreds").
   - This also needs the backend to say how contributions are ordered. That ordering is a [Gap] if it is not served; record it in Linear.
5. **Placement of the outcome blocks** that no board draws: each year, market episodes, calm and rough markets, other benchmarks.
   - Recommended: on the Worst fall tab, folded on phones.
   - Alternatively, as evidence pages reached from the Overview.

## 8. Images

PNGs: deviceScaleFactor 2, full page, sample values. Every board exists in dark and light at 1440 and 390:
`/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/<board>-<dark|light>-<1440|390>.png`

### Recommended option C, overview sheets

Pages side by side, with the measured length and the FV-35 limit line:
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C-1440-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C-1440-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C-390-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C-390-light.png`

### Option C, single pages

Each in `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/`:
- `C-checks-*` (Checks, rows lead to evidence)
- `C-leak-*` (Placebo and leakage)
- `C-timing-*` (When data was known)
- `C-folds-*` (Folds and rows)
- `C-calib-*` (Predicted against actual)
- `C-luck-*` (Could it be luck?)
- `C-drivers-*` (What drove it)
- `C-tested-*` (What was tested)
- `C-falls-*` (Worst fall with each year, regimes and episodes)

### Options A and B, overview sheets

- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/A-1440-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/A-1440-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/A-390-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/A-390-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/B-1440-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/B-1440-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/B-390-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/B-390-light.png`

### References

- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/ref/board-RunReport-Checks.png`: the round-3 board, rendered.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/ref/w1b-1440.png` and `/tmp/claude-0/s/804574487318/scratchpad/design-eval/ref/w1b-390.png`: Wave 1b, Checks next to the "Leakage and timing" tab.

### Sources and data

- Board HTML: `/tmp/claude-0/s/804574487318/scratchpad/design-eval/boards/*.html`
- Generator: `/tmp/claude-0/s/804574487318/scratchpad/design-eval/gen.py`
- Renderer: `/tmp/claude-0/s/804574487318/scratchpad/design-eval/render.js`
- Measurements: `/tmp/claude-0/s/804574487318/scratchpad/design-eval/measure.json` and `/tmp/claude-0/s/804574487318/scratchpad/design-eval/blocks.json`

---

## 9. C2: option C revised after the independent critique

**Source:** `/tmp/claude-0/s/804574487318/scratchpad/design-eval/CRITIQUE-INDEPENDENT.md`. It ranks C > B > A and endorses C with changes.

**Scope:**
- A, B and C stay as they were drawn. C2 boards sit beside them.
- C2 has had one critic pass ("C2 pass" in the critique file): yes, with changes. Those changes are made in place on the C2 boards (see "Fixes after the critic's C2 pass" below). Rows of the tables in this section that the fixes replace say so.

### What the backend serves for the audit (checked before drawing the verdicts)

- **The audit is data, not checks.**
  - `finance-backend` `app/model_lab_detail.py` `leakage_audit()` is documented as "Data only: they become checks with states in the check contract v2".
  - `docs/model-lab-api.md` says the same: "Dados, não checks: os estados ficam para o contrato de checks v2 (B2.5)".
  - `app/model_lab_checks.py` reserves `check_families.placebo`, which is null with `unavailable.placebo = not_built`.
  - So **no per-test or overall verdict is served today**. Variant (a) below is drawn as if the placebo family were served; it is a **[Gap]**.
  - FV-38 says such a gap is built in the shared check contract, not as a new route made for one page.
- **What each test row does serve:**
  - `observed`, `baseline`, `chance`, `p_value`, `null` (mean, std, q01–q99, up to 200 draws), `n_rows`, `n_folds`, `n_draws`, `seed`, `shift_days`, `status`, `reason`.
  - `skill_retained`, on input-delay rows only, and only when the permutation p ≤ 0.05 (`SKILL_P_VALUE`).
  - `caught` (bool).
  - There are at most 8 rows.
- **`caught` is not a leak finding.**
  - `finance-ml-lab` `ml_lab/research/placebo_suite.py` defines `caught` as "whether the audit's correlation pattern flags" the planted future column. It is "a power check of the guard, not of the model".
  - So the old "0.912 found" is replaced by **"Caught by the guard"** (`caught: true`).
  - At horizons of 10 or more the module documents that `caught` is false by construction. This run's horizon is 10 days, so the C2a-leak and C2b-leak boards now draw `caught: false`, the state this run serves. `caught: true` is kept as a second example (C2a-leak-caught).
- **Timing:** `app/model_lab_timing.py` serves no verdict either. On the page, timing borrows the guard "Inputs known before use · Holds", which is served (`honesty.checks`).


### Fixes after the critic's C2 pass

**What a sound result is, per test, from the code.** Sources: the `finance-ml-lab` `ml_lab/research/placebo_suite.py` docstring and code, and `finance-backend` `app/model_lab_detail.py` (`leakage_audit`, `_skill_retained`, `SKILL_P_VALUE = 0.05`).

- `p_value` is **one-sided**: the share of null draws (a synchronized date-block permutation of the targets) that score at least as high as `observed`.
- The same p therefore reads in opposite directions for different tests.

| Test (served key) | What it does | Sound result | p | On the row (C2) |
|---|---|---|---|---|
| `permutation` | The run's own out-of-sample score against shuffled targets. Nothing is refitted. | Score **above** chance: ring right of the band. | **Small** is good (real skill). | "Sound: right of the band, small p" |
| `shuffled_labels` | Refitted on labels shuffled in blocks within each entity, scored on those labels. | Score **at** chance: ring inside the band. Above chance means test labels reach the fit. | **Large** is good. | "Sound: inside the band, large p" |
| `label_shift` | Refitted to predict the label `k` sessions later (`k` = horizon). | Score **at** chance: the inputs cannot know that label. | **Large** is good. | "Sound: inside the band, large p" |
| `input_delay` | Refitted with every input `d` sessions late (default delays: 1 and the horizon). No null and no p. `skill_retained` = (observed − chance)/(baseline − chance), only when the permutation p ≤ 0.05. | A trailing input **keeps part** of its skill. An input that reads the future keeps almost none. No threshold is served. | None. | Group line "Sound: keeps some skill. Reading the future: almost none" |
| `planted_future_input` | A column built from the label plus noise goes through the run's lead-lag guard. `observed` is its rank correlation with the label. | `caught: true`: the guard flags it. It tests the guard, not the model. At horizon ≥ 10 the guard is blind by construction and `caught` is false. | None. | Group line "Tests the guard, not the model. Sound: the guard flags it" |

**What changed on the boards:**
- **One legend, one rule per row (S3-1).**
  - The legend sits once, above the first group: ○ "Under the test", | "As run, 0.534", band "Chance, middle 90%".
  - Each chance-group row carries its own rule under the name. Each of the two other groups carries one rule line.
  - The lede is now "Each test breaks the data on purpose. Each row says what a sound run shows." It no longer says that a real result should fall apart, which was wrong for the permutation test.
  - The gloss is "p: share of shuffled draws as high or higher. Kept: skill above chance left after the delay." It states only the definition; the direction is on each row.
  - Every ✓ in (a) agrees with its row's rule:
    - permutation 0.534, right of the band, p 0.008 ✓;
    - label shift 0.503, inside the band, p 0.41 ✓;
    - shuffled labels ○ Not run.
  - Input delay gets **one** verdict, on the horizon row ("10 sessions late · horizon", keeps 26%), because no served threshold exists for the other delays. The proposed rule is "keeps some skill once delayed by the horizon". The founder sets it (decision 7).
  - Names are in reader words: "The run against shuffled outcomes", "Refitted on shuffled outcomes", "Refitted on the outcome 10 days on", "1 session late" and so on, "Outcome as an input".
- **The state this run serves (S3-2).** The planted row reads "Outcome as an input · Not seen by the guard · 0.912", with the reason "Out of the guard's reach at a 10-day horizon; the 10-session delay covers it."
  - In (a) it is drawn ○, named "Not seen at this horizon" (decision B).
  - In (b) it is raw, under its group rule.
  - (a)'s status is "3 of 5 tests hold · 1 not run · 1 not seen at this horizon". It counts tests, not rows: the four delay rows are one test.
  - C2a-leak-caught is the second example: "Caught by the guard", ✓, "4 of 5 tests hold · 1 not run".
- **Copy (S3-3, S2-2 to S2-5).**
  - "Each verdict is the platform's…" is removed. (a) carries no extra line; the rigor is named on Checks.
  - (b)'s first-viewport prose is the 13-word lede plus "No verdict is given for these tests.", 20 words in all, against 46 before.
  - "Backs:" is replaced with "Checks: …" on the index. What drove it reads "Opened from This run".
  - The direction pill on Drivers reads "Not known".
  - The locked luck panel now sits above the ghost rows instead of over them, so no label is cut.
  - The Being built line uses the new lede.
- **Checks (S2-1).** The nested links are gone. The audit has its own row at the end of the Guards card, one line and one target: "✓ Placebo and leakage · 3 of 5 hold ›" in (a), "Placebo and leakage · 5 tests · no verdict ›" in (b).
  - Timing gets no row of its own. The guard row "Inputs known before use ›" itself opens When data was known, its evidence page, so a second row would add a duplicate target and about 36 px on a phone.
    - *Superseded by FV-40 (06/12):* the timing track is on Worst fall, so the guard row opens Worst fall `#timing`. If the run has no Worst fall tab, it falls back to the evidence page. The evidence index and the pager still open When data was known inside the 7-page sequence.

### What changed, per critic finding (first pass; rows C-F1, C-F2 and C-F8 are superseded by the fixes above)

| Finding | Change in C2 |
|---|---|
| C-F1 no verdict on the audit | Two variants, so the founder can decide who judges. **(a)** A verdict per test in the ✓ − ✕ ○ language, plus an overall "4 of 8 hold · 3 unclear · 1 not run" and the line "Each verdict is the platform's, from the rules at standard rigor." This is **[Gap] check contract v2, placebo family.** **(b)** Raw results under an explicit "**No verdict is given for these tests.** Broken data should score at chance: the ring inside the band. An input that reads the future keeps almost no skill once delayed." |
| C-F2 audit and timing not named on Checks | **"All evidence ›"** sits on the "5 of 8 hold at standard rigor" line, with no added height. The guard row "Inputs known before use" carries the two named links "When data was known · Placebo and leakage" (and "4 of 8 hold" in (a), desktop only). At 390 they sit outside the luck fold, so a Pro reader still sees them while the luck card is locked (C2-checks-pro). |
| C-F3 three navigation rows | One evidence row only: "‹ All evidence" and "n of 7" with ‹ ›. The "Evidence for" chips and "Next:" are gone. The checks each page backs are listed on the **All evidence** index (title, one-line status, "Backs: …" per row). |
| C-F4 length unproven | Re-measured with bigger samples (table below). Long lists page at 15 rows (inputs) and 5 rows on a phone (folds). |
| C-F5 Drivers' tab context | **Decided on the boards:** all seven pages sit under Checks (the Checks tab is active, "‹ All evidence", n of 7). What drove it is reached from All evidence and from This run "Features 14 ›". The founder can reverse this (decision 8). |
| C-F6 states | Drawn: the luck page locked on Pro (full size, shape only, `aria-hidden` and `inert`, no values, "Locked · plan" panel); the block not served ("Being built" at final size); loading (skeleton at final size, `aria-busy`); error (inline "Error · When data was known didn't load · Try again"); 50 inputs paged; 10 folds; 6 timing groups; 8 audit tests; Checks on Pro. |
| C-F7 touch and accessibility | Pager buttons are 34×34 and "‹ All evidence" is 36 px tall. Index rows are at least 48 px. Each hash has a copy icon with a name instead of an empty square. The spec is below. |
| C-F8 copy | Two absence words on these pages: **"Not run"** for a test or check that did not run (the Checks key's ○) and **"Not known"** for a missing value. "Too costly to run", "Not recorded", "Not tested" and "Not judged yet" are gone. "found" becomes "Caught by the guard". A gloss line reads "p: share of shuffled draws that scored as high. Kept: share of the skill above chance left after the delay." The input-delay rows are a one-line "Skill kept" bar with AUC and %. |
| C-F9 Checks hosts non-checks | Decision 8 below; on the boards Checks keeps its name. |
| Removal test | The duplicate "Same stocks and rule" is removed from What was tested; it stays on Could it be luck?. Facts shared by a group ("133 rows · 5 folds · 120 draws each") are stated once in the group heading. Timing sources are a labelled list (Prices, Calendar, Filings, Clock), no longer one mono string. |

### Lengths, worst served samples (re-measured after the C2-pass fixes)

The samples are 8 audit rows (the backend's maximum), 6 timing groups (19 inputs), 10 folds, and 14 and 50 inputs. All lengths are measured `scrollHeight` on these boards, with calibration about ±25 px.

| C2 board | 1440 (limit 1800) | 390 (limit 1700) | Phone fold on the page (at most one) |
|---|---|---|---|
| C2a-checks / C2b-checks / C2-checks-pro | 1753 / 1753 / 1753 | **1748 (+48) OVER** | existing "Under stress · Could it be luck? · Hold-out" |
| C2a-index / C2b-index (All evidence) | 1312 | 1646 (−54) | none |
| C2a-leak (verdicts, horizon 10, as served) | 1563 | 1698 (−2) | none |
| C2b-leak (no verdict, horizon 10, as served) | 1586 | 1691 (−9) | none |
| C2a-leak-caught (second example) | 1542 | 1630 (−70) | none |
| C2-leak-notserved (Being built) | 1506 | 1614 | none |
| C2-timing (6 groups) | 1658 | 1672 (−28) | "How the times were set" |
| C2-folds (10 folds) | 1584 | 1620 (−80) | "Rows at each step · …", plus "Show all 10 folds" after 5 on a phone |
| C2-calib | 1288 | 1595 | none |
| C2-luck (internal) / C2-luck-locked (Pro) | 1335 / 1359 | 1516 / 1499 | none |
| C2-drivers (14) | 1631 | 1502 | "Which stocks drove it" |
| C2-drivers-50 (paged at 15, find an input) | 1752 (−48) | 1647 (−53) | "Which stocks drove it"; "Show all 50 inputs" |
| C2-tested | 1579 | 1648 (−52) | "Every setting · 32" |
| C2-loading / C2-error | 1406 | 1514 | n/a |

Tab row at 390: 358 of 358 px on every C2 board. It fits with **zero slack**, a risk inherited from the round-3 row. No board overflows horizontally.

**Pages within 25 px of the limit, so failing until measured in code:**
- C2a-leak (−2) and C2b-leak (−9). The per-row rules cost height. They fit only because the delay rows were renamed to one line, the rule lines were shortened, and the planted row was put on one line on a phone.
- If code runs longer, the first cut is the seed and band line under each chance row on a phone. The band stays drawn; its numbers move to the strip's accessible name.

**Pages over:**
- **Checks at 390 (+48).** Of this, +15 is the board's own eight rows: my drawing of the round-3 Checks was already about 1715. The other +33 is the audit's own row in the Guards card.
- Checks at 1440 is 1753, under its limit.
- This is decision 6.

**Where a disclosure is needed:**
- With every value open, these pages do not fit on a phone: What was tested (settings), Timing (contract and clocks), Folds (rows, and folds 6–10), What drove it (stocks, and inputs past 15) and Checks (stress, luck, hold-out).
- Each has exactly one disclosure on a phone. "Show all n" is a second control on Folds and on Drivers-50 only.
- Under the reading "at most one disclosure per page" (decision 2b), those two need paging by link instead.

### Spec: focus, history, ARIA, chart text (for the builder)

- **Addresses:**
  - Index: `?tab=checks&evidence=all`. Pages: `&evidence=leak|timing|folds|calib|luck|drivers|tested`. `&variant=` is kept when present.
  - Switching run in the rail keeps the same evidence page when the new run serves its block; otherwise it shows that page's "Being built" state, never a silent jump.
  - The Checks tab link always returns to the check list.
- **History:**
  - Every evidence page is a real history entry.
  - From a check row, the browser Back button returns to Checks with `#check-<id>` and **focus on that row's link**.
  - "‹ All evidence" goes to the index, with focus on the row of the page you left.
- **Focus on arrival:** move to the page's h2 (the block title), `tabindex=-1`. The document title is "Placebo and leakage · Dec 4 run · Model Lab".
- **Headings:** the tab panel heading is h2; groups ("Chance", "Inputs moved later") are h3.
- **Navigation landmarks:**
  - The pager is `<nav aria-label="Evidence">`.
  - "n of 7" is plain text.
  - The ‹ › buttons are links named "Previous: When data was known" and "Next: Folds and rows".
  - The active tab carries `aria-current="page"`.
- **Glyphs:** every glyph (✓ − ✕ ○ ●) has a text name equal to the key ("Holds", "Unclear", "Does not hold", "Not run", "Holds" for guards). A row's accessible name is "Placebo: Holds, p 0.008", and so on.
- **Charts:** each strip, track, dot-pair and bar is `role="img"` with an accessible name holding the same numbers the mark draws, for example:
  - "Scores shuffled across days: 0.534; chance band 0.476 to 0.528; 120 draws; p 0.008".
  - "Inputs 5 sessions late: keeps 53% of its skill, AUC 0.519".
  - "momentum_20d: median 0.290, lowest 0.223, highest 0.344".
  - "Fold 3: AUC 0.641 in sample, 0.521 out".
  - Individual draw dots are `aria-hidden`.
- **Locked luck page:**
  - The shape is `aria-hidden` and `inert`, and the gated values are never requested (FV-37, the canary test applies to the evidence page too).
  - The panel is a PromptPanel `overlay` with words from `lib/state-copy.ts`. The board's panel is a stand-in, not the constellation.
- **Copy controls:** a button named "Copy data snapshot hash", and so on. The full value is in its title and is selectable text. A polite live region says "Copied".
- **Touch:** pager 34 px; back link and index rows at least 36 / 48 px; check rows stay at about 30 px as on the round-3 board.
  - The whole row is the link, and it is at least 24 px. On a phone it must reach 32 px; the builder must check this.
- **Reduced motion:** nothing animates on these pages.

### Founder decisions (replaces §7)

1. **IA:** C2, with B as the alternative. Decide by looking at the C2 sheets.
2. **What "plus at most one fold" in FV-35 means:**
   - (a) one more screen, with pages measured closed (recommended);
   - (b) at most one disclosure per page. Folds and Drivers-50 then page by link.
3. **The audit and timing on Pro:**
   - Recommended: both open. C2-checks-pro shows them still named and reachable while the luck card is locked.
   - Otherwise they follow the luck lock.
4. **Long lists:** 15 inputs plus "Show all n" and find; 5 folds on a phone plus "Show all". How contributions are ordered is a backend [Gap].
5. **Outcome blocks** (each year, episodes, calm and rough, other benchmarks): on the Worst fall tab, folded on phones (unchanged).
6. **Checks on a phone:** one row longer for the audit, about 40 px past the 1700 limit (measured +48). Accept, or drop the audit row on phones? Recommended: accept, because FV-38 asks that the audit be found by name.
7. **Who judges the audit.**
   - **The deciding fact:** the backend serves **no** verdict today (`check_families.placebo` is null, `not_built`). Verdicts need per-test rules that do not exist yet, so someone must set them.
   - (a) Verdicts per test. The placebo family in check contract v2 is a [Gap] for finance-backend, in the shared check model. The rules drawn in C2a are a proposal:
     - permutation holds at p ≤ 0.05;
     - shuffled labels and label shift hold at p > 0.05;
     - input delay holds if it keeps some skill once delayed by the horizon (how much is open);
     - planted input holds if caught.
   - (b) No verdict: the raw results with the explicit "No verdict is given for these tests." line and the per-row rules.
   - **Sub-question (from the horizon-10 state):** a run with a horizon of 10 days or more cannot catch the planted input. What does (a) show then? See decision B. Look at C2a-leak, which is the real horizon-10 row.
   - Recommendation: (a) as the target, with (b) shipped until the [Gap] lands, because (b) uses only served values.
8. **What "Checks" means once it holds evidence that is not a check (critic):** keep the label "Checks" (recommended: the board's word, and every page is reached from a check or All evidence), or rename the tab "Checks and evidence", which costs width on the 358-px phone row.
9. **Whether the audit and timing count in the headline "n of m" (critic):**
   - Recommended: no, until (7a) is served.
   - The audit has its own row instead: "Placebo and leakage · 3 of 5 hold ›". That row does not count in "5 of 8".
10. **Is "All evidence ›" in words on the tally line enough, or must each check row say it opens evidence?** Judge on C2a-checks at 1440.
11. **(A) One rule per test, on one legend.** A ring inside the band is good for a broken-data test (shuffled labels, label shift). For the real-skill test (permutation), a score right of the band is good. C2 draws one legend and writes the rule on each row. Settled on the boards unless the founder prefers a different drawing. The rules themselves are decision 7.
12. **(B) A planted input not caught at horizon ≥ 10 (the usual run):** ○ "Not seen at this horizon", which is drawn and recommended because it is a limit of the guard, not a finding about the model; or ✕. ✕ would make most runs read as a failed audit even when the horizon-delay test holds.

### C2 images

**Sheets (all pages side by side, with measured length and limit line):**
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-1440-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-1440-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-390-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-390-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-states-1440-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-states-1440-light.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-states-390-dark.png`
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/C2-states-390-light.png`

**For the founder, the most telling (after the C2-pass fixes):**
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/C2a-leak-light-1440.png`: the audit with verdicts, as this horizon-10 run serves it.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/C2b-leak-dark-390.png`: the audit with no verdict, on a phone.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/C2a-checks-light-1440.png`: Checks, with the audit's own row and "All evidence ›".
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/C2a-checks-dark-390.png`: Checks on a phone (+48).
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/C2a-index-dark-390.png`: the All evidence index.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/C2a-leak-caught-light-1440.png`: the second example, caught.

**Single pages (deviceScaleFactor 2):**
- Every board is in `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/` as `C2*-{dark,light}-{1440,390}.png`.
- Boards: C2a-checks, C2b-checks, C2-checks-pro, C2a-index, C2b-index, C2a-leak, C2b-leak, C2a-leak-caught, C2-leak-notserved, C2-timing, C2-folds, C2-calib, C2-luck, C2-luck-locked, C2-drivers, C2-drivers-50, C2-tested, C2-loading, C2-error.

**Generator:** `/tmp/claude-0/s/804574487318/scratchpad/design-eval/gen2.py`, which imports `gen.py`.

## 10. Phone layouts (FV-40)

**The rule (FV-40, 2026-12-06):** a phone layout may differ from desktop (order, stacking, disclosure, paging, a sideways row, a different chart form). It carries the same information. A length limit is met by re-laying content, never by dropping it.

**Scope of these boards:**
- Every P board renders the unchanged C2 desktop at 1440 and a phone layout at 390. The heights at 1440 match C2 exactly.
- The audit verdict rows are not final: B4.1 `checks.placebo` is being built. Variant (a) stays the target shape.
- The planted-input state at horizon ≥ 10 is untouched pending the guard fix at its source.
- FV-40 puts the timing track on Worst fall. These boards still draw When data was known as an evidence page under Checks; only its phone form is being judged here.

### How the length is counted

- `scrollHeight` at 390×844 with every disclosure closed, as the FV-35 spec measures it.
- A closed disclosure, a segment that is not selected, or a card further along a sideways row counts as on the page, one tap or swipe away.
- The shared "Runs · Beat a benchmark · This run" fold is page chrome. It is on every tab in round 3 and is not counted as the page's one fold.
- Each P1 page keeps at most one fold of its own. P2 and P3 replace the Checks fold with segments or a sideways row.

### Checks at 390: three options

| Option | What changes on a phone | 390 | 375 / 360 / 320 |
|---|---|---|---|
| C2 (before) | Squeezed desktop: rows, one fold, Guards list plus the audit row | 1748 (+48) | n/a |
| **P1 Re-laid** | "Does it hold up?" becomes 2×4 tiles (glyph, name, value, ›). Base rate in two lines. One fold "Under stress · Could it be luck? · Hold-out". Guards stay a list with the audit row. | 1679 (−21) | 1679 / 1799 / 1974 |
| **P2 Segments** | The shared SegmentedControl (sliding bubble) under the tally: Hold up · Stress · Luck · Hold-out · Guards, one card at a time. No fold. | 1456 (Hold up), 1333 (Guards) | 1456 / 1507 / 1608 |
| **P3 Sideways row** | The five cards in a swipe row with snap, the next card peeking at the right edge, dots "1 of 5", and a "Next:" line naming the rest. No fold. | 1484 | 1502 / 1535 / 1674 |

**Critique (mine; single builder view, not the independent pass):**
- **P1** keeps every verdict of "Does it hold up?" and Guards in one scroll.
  - It fits only by 21 px, and runs over at 360 and 320.
  - Tiles read left to right, then down; the round-3 desktop list reads straight down.
  - The fold still hides three cards.
- **P2** has the largest margin and fits even at 320.
  - It uses an existing primitive (AGENTS.md: segmented single choice uses `SegmentedControl`).
  - Every card is one tap away, and the tally "5 of 8" and "All evidence ›" stay above it.
  - Cost: Guards and the audit row are behind a tap. The reader sees one card's verdicts at a time.
- **P3** looks native.
  - But a sideways row inside a vertically scrolled page needs Lenis to let horizontal swipes through, and bidirectional-scroll QA.
  - A card behind the edge is easy to miss, so the "Next:" line is load-bearing.
  - Card heights follow the tallest card.

**Recommendation for Checks: P2.**
- It meets FV-35 by re-laying, with room at every phone width.
- It needs no new pattern.
- It keeps the round-3 cards whole instead of squeezing them.
- P1 is the alternative if the founder wants every verdict in one scroll on a phone.

### Evidence pages at 390: phone forms (the P1 principle applied)

These pages are single long cards, so segments add nothing. Each is re-laid in a phone form instead:

| Page | Phone form | 390 before → after | 375 / 360 / 320 |
|---|---|---|---|
| Placebo and leakage (a) | The four "Inputs moved later" rows become **one column chart**: skill kept per delay, % above each bar, sessions and AUC below, the verdict on the horizon bar. The p gloss moves beside the Chance group; "Kept" becomes the chart's axis label. That frees the height the copy cuts had bought, and the full delay rule and the full "guard cannot see it" sentence return. | 1698 → 1694 | 1728 / 1789 / 2002 |
| Placebo and leakage (b) | The same layout, without verdicts. | 1691 → 1686 | 1705 / 1766 / 1958 |
| When data was known | All six groups share one order (measured 0, used +1, traded +2). It is drawn **once** as a labelled track. The groups become a table of name, count, source and published session. "How the times were set" stays the one fold. | 1672 → 1598 | 1649 / 1649 / 1740 |
| Folds and rows | All 10 folds as **small multiples**, one in → out dumbbell per fold with its values. Then **every value in a sideways table** with the fold number pinned. "Show all 10 folds" is gone, and the rows fold stays. | 1620 (5 of 10 shown) → 1692 (all 10) | 1710 / 1710 / 1765 |
| All evidence | Already a single-column list on a phone; unchanged. | 1646 | 1646 / 1646 / 1737 |

- No P board overflows horizontally at 320–390. Only the swipe row and the folds table scroll sideways, by design.
- The folds table is a focusable `region` named "Folds table, scrolls sideways", with a right-edge fade and "Scroll sideways ›".
- The delay chart, the shared track and each fold dumbbell carry an accessible name holding the same numbers they draw.

**Risk:**
- The audit pages and Folds fit at 390 by only 6–14 px.
- At 375 and below they run over. The spec limit is measured at 390.
- If the coded pages run longer, the next re-lay is on the audit: the three Chance tests drawn on one shared strip axis, which removes two tick rows. The fallback on Folds: the sideways table behind the page's one fold.

### Independent critic

**Not run.** This unit has no tool to start a fresh agent. The options above carry my own critique only. The coordinator should run a fresh `vesconte-ui-critic` pass on the P sheets before the founder sees them.

### Phone images

**Sheets:**
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/P-checks-390-{dark,light}.png`: C2 before, then P1, P2 (Hold up), P2 (Guards) and P3.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/P-pages-390-{dark,light}.png`: audit (a) and (b), timing, folds and index.

**Single pages:** `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/P*-{dark,light}-{390,1440}.png`.

**Generator:** `/tmp/claude-0/s/804574487318/scratchpad/design-eval/gen3.py`, which imports `gen.py` and `gen2.py`.

### Fixes after the phone critique (CRITIQUE-PHONE.md)

**The founder sentence on length:** a page is measured with its folds closed and on its first segment; content behind a closed fold or another segment still counts as on the page, because it is one tap away.

**What the boards now show:**
- The independent critic agreed with P2. P2 is now the recommendation, drawn on every segment.
- P3 stays in this report as considered, but it is out of the founder sheet.
- The audit follows the B4.1 decision (`FABLE-DECISION.md`, Decision 2):
  - five checks;
  - input delay at the horizon keeps 26%, below the 0.5 bar, so it reads − Unclear;
  - the planted input is caught at every horizon, so its row is ✓ "Caught by the guard";
  - the "○ Not seen at this horizon" state is gone;
  - the status line reads "3 of 5 hold · 1 unclear · 1 not run".

**The tally did not reconcile, and the round-3 tally is itself wrong.**
- "5 of 8 hold at standard rigor" matches none of the counts the backend serves.
- `finance-backend` `app/model_lab_checks.py` serves the claim family and the stress family, each with its own `counts`, which "never cross families". The guards are `checks` v1. At standard rigor:
  - **claims** are 5: Ahead after costs, Beats base rate, Calibrated, Sharpe above chance, Deflated Sharpe. In the sample, 3 hold.
  - **stress** checks are 5: Costs ×2, One day late, Break-even cost, Each third ahead, Each step ahead. In the sample, 1 holds. Other seeds is thorough only.
  - **guards** are 6, and 6 hold.
- No sum of these gives 5 of 8.
- **Fixed on desktop and on the phone:** the tally is three served counts: "3 of 5 claims hold · 1 of 5 stress checks hold · 6 of 6 guards hold". A line under it says "Standard rigor · each family counted apart".
- The cards keep their round-3 grouping, which is by question. Each card says how its rows split, and a heavier rule separates the groups:
  - "Does it hold up?" says "3 claims, then 5 stress checks";
  - "Could it be luck?" says "2 claims, then 3 outside the counts".
- Placebo is now its own family, with its own row "Placebo and leakage · 3 of 5 hold". It is not added to any total.
- The desktop Checks page is 1763 px (limit 1800).

**P2 segments carry a second line.** Each segment is 44 px tall.
- The second line is not a count when the card mixes families, because such a count would add claims to stress checks. In those cards it shows the states present, worst first, with ✕ in the "Does not hold" colour as well as its glyph:
  - Hold up: ✕ − ✓;
  - Luck: − ○ ✓;
  - Luck on Pro: "Locked".
- Where the card is one family or no verdicts, it shows the served value:
  - Guards: "6 of 6";
  - Stress: "6 cases";
  - Hold-out: "Not used".
- The accessible names are the full card titles.

**Smaller fixes:**
- **Touch targets are 44 px:** segments, pager, back link, "All evidence ›" and "27 variants". The tab row fits at 320 because its gap is 12 px there.
- **Guards use ✓**, the key's mark for Holds, instead of ●.
- **"Sound:" becomes "Good run:"** on desktop and on the phone.
- **Phone prose uses the desktop wording.** The planted reason sentence is gone with the state.
- **AUC is glossed once,** as a legend key "AUC 0.50, a coin toss".
- **Audit on a phone:**
  - **Shared strip axis:** the three Chance tests are drawn as three strips under one set of ticks, numbered 1–3. Each test then has one text row: name and score, its rule, then p, seed and band.
  - **"seed 1706" is visible again.** The planted input became the page's one fold, with its verdict on the label: "✓ Planted input · caught by the guard". The planted seed and score are inside that fold.
  - The delay chart's verdict sits on the horizon bar, next to its percentage.
  - The chart's axis label is "Skill above chance kept".
- **Timing:**
  - The single shared track is drawn only when every group has the same moments (board P1-timing-same: three groups, published Not known for all).
  - When groups differ, which is the real sample (P1-timing), each group gets a mini track. Published is a dashed halo on the track, so "+1 session" is no longer written twice.
  - "Not known" is written where published is missing.
  - "How the times were set" is drawn open once (P1-timing-open). Open, it runs to 2255 px at 390, which is expected; it is a disclosure.
- **Folds:**
  - The values are in two columns, "Out ●" and "In ○", in the dots' left-to-right order, with no arrow.
  - The ticks are centred and include 0.50.
  - The table headers read "Learned to, 2026" and "Tested, 2026", so the next column ("Accuracy") peeks at the right edge.
- **Not changed** (the coordinator's list says nothing else): the "27 variants" row and the index.

### Lengths after the fixes

Height in px; the limit is 1800 at 1440 and 1700 below.

| Board | 1440 | 390 | 375 | 360 | 320 |
|---|---|---|---|---|---|
| P2 · Hold up (longest segment) | 1763 | 1540 | 1540 | 1558 | **1726** |
| P2 · Under stress | 1763 | 1379 | 1379 | 1379 | 1500 |
| P2 · Luck | 1763 | 1350 | 1379 | 1379 | 1519 |
| P2 · Luck on Pro, locked | 1764 | 1350 | 1350 | 1350 | 1471 |
| P2 · Hold-out | 1763 | 1281 | 1281 | 1281 | 1402 |
| P2 · Guards | 1763 | 1418 | 1418 | 1436 | 1614 |
| P1 · Checks, re-laid (alternative) | 1763 | **1809** | **1809** | **1880** | **2154** |
| Placebo and leakage (a) | 1550 | 1667 | 1667 | 1684 | **1859** |
| Placebo and leakage (b) | 1574 | 1658 | 1658 | 1676 | **1866** |
| When data was known (groups differ) | 1666 | 1625 | 1658 | 1675 | **1749** |
| When data was known (one order) | 1666 | 1460 | 1460 | 1460 | 1535 |
| When data was known, fold open | 1666 | 2255 | 2304 | 2321 | 2480 |
| Folds and rows | 1592 | 1678 | 1696 | 1696 | **1769** |
| All evidence | 1320 | 1679 | 1679 | 1679 | **1770** |

**Read honestly:**
- P2 fits at 390, 375 and 360 on every segment. At 320 it is over only on Hold up (+26).
- P1 now fails at every phone width. The family split under "Does it hold up?" and the three-number tally cost about 130 px. It stays the alternative only for a founder who wants every verdict in one scroll and accepts the length.
- The evidence pages fit at 390 to 360. The audit fits by 16 px at 360 and Folds by 4 px.
- At 320 every evidence page is over by 49 to 166 px. The next re-lay at 320 would put the audit's Chance tests and the timing groups behind the page's segments. I have not drawn it.
- The pager and back link grew to 44 px, which added about 10 px to every evidence page.
- No board overflows horizontally at any width.

**Generators:**
- `gen2.py` now carries the new wording (Good run, Decision 2, ✓ Guards).
- `gen2.pre-phonefix.py` is the snapshot that drew the C2 boards. Re-running `gen2.py` would redraw C2 with the new wording.

### Phone images (current)

- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/P-checks-390-{dark,light}.png`: P2 on all five segments, plus Luck locked on Pro, then P1.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/P-pages-390-{dark,light}.png`: audit (a) and (b), timing in both states, timing open, folds and index.
- `/tmp/claude-0/s/804574487318/scratchpad/design-eval/sheets/P-widths-{dark,light}.png`: P2 Hold up, P2 Guards and audit (a) at 390, 375, 360 and 320.
- Single pages: `/tmp/claude-0/s/804574487318/scratchpad/design-eval/png/P*-{dark,light}-{1440,390,375,360,320}.png`.

### Fixes after the second phone critique (CRITIQUE-PHONE-2.md)

The critic gave GO for P2, with conditions. These fixes make the boards the build spec.

- **N1 — planted input, drawn open.** A new board, `P1-leak-open`, shows the fold open: "Outcome as an input 0.912", "Caught by the guard. Tests the guard, not the model. Good run: the guard flags it", "rank correlation · 133 rows · seed 1706", and one sentence saying what was planted. The fold label reads "✓ Planted input · caught at every horizon".
- **N2 — segment names.** Each segment's accessible name includes its states or its count (spec below).
- **N3 — Placebo's worst state.** Placebo shows − (1 unclear), not ✓. This applies in the Luck card and to the "Placebo and leakage" row under Guards (`aria-label="Worst: unclear"`), on phone and desktop (P1, P2 and P3 boards).
- **N4 — Stress segment.** The second line reads "1 of 5 hold". The card still lists the as-run line plus the five stress checks. The five checks are also the stress rows inside "Does it hold up?".
- **N5 — tally caption.** It now reads "Standard rigor · each group counted on its own". The three stats use the card titles' words: "3 of 5 claims hold", "1 of 5 stress checks hold", "6 of 6 guards hold".
- **N6 — audit at 320.**
  - Each test is now one row:
    - the name;
    - then the rule, with the score at the right;
    - then one mono line, "p · seed · band".
  - The ≤340 px compaction now applies. It was placed before the base rules, which overrode it; it now comes last. In it, padding is 12, the rule is 10.5 px and the mono line is 9.5 px.
  - Result: the audit is 1773 px at 320 (was 1854), 73 px over the 1700 limit. What remains comes from line wraps that only happen at 320: the legend takes 2 rows, the Chance and "Inputs moved later" headings take 2 lines each, the rule takes 2 lines, and the "horizon, below half" label takes 3. At 390, 375 and 360 the page fits.
- **Severity 1.**
  - Segment glyphs are 12 px SVGs, aligned to the text baseline.
  - The 10-session delay bar carries "horizon, below half" under its label, beside the − glyph on 26%. The label row grew to 42 px; to keep the length, the bars went from 44 to 30 px.
  - The AUC gloss moved onto the Chance heading: "Chance · AUC, 0.50 is a coin toss · 133 rows · 5 folds · 120 draws". The legend item and the duplicate in the closing note were removed.
- **P1 is off the founder sheet.** It stays in this report (§10, "Checks at 390") and as `png/P1-checks-*`.

#### Segment accessible names (spec)

The segments are tabs (`role="tab"`, `aria-selected`) in a `tablist` named "Checks", as on the boards. Each `aria-label` replaces the visible two lines, so the glyphs and values are not announced twice:

| Segment | aria-label |
|---|---|
| Hold up | "Does it hold up? Has checks that do not hold, unclear checks and checks that hold" |
| Stress | "Under stress. Stress checks: 1 of 5 hold" |
| Luck | "Could it be luck? Has unclear checks, checks not run and checks that hold" |
| Luck (Pro, locked) | "Could it be luck? Locked on your plan" |
| Hold-out | "Hold-out. Not used in this run" |
| Guards | "Guards. 6 of 6 hold" |

The builder fills the names from served states: the states present, worst first, for mixed-family cards; the served count or value for single-family cards.

#### Lengths after the second critique (scrollHeight, px; limit 1800 at 1440, 1700 at phone widths)

| Board | 1440 | 390 | 375 | 360 | 320 |
|---|---|---|---|---|---|
| P2 Hold up | 1763 | 1540 | 1540 | 1575 | 1722 |
| P2 Stress | 1763 | 1379 | 1379 | 1397 | 1496 |
| P2 Luck | 1763 | 1350 | 1379 | 1397 | 1515 |
| P2 Luck, locked | 1764 | 1350 | 1350 | 1367 | 1467 |
| P2 Hold-out | 1763 | 1281 | 1281 | 1299 | 1398 |
| P2 Guards | 1763 | 1418 | 1418 | 1454 | 1572 |
| P3 | 1763 | 1551 | 1568 | 1585 | 1704 |
| P1 checks (report only) | 1763 | 1809 | 1809 | 1897 | 2092 |
| Placebo and leakage (a) | 1550 | 1656 | 1656 | 1700 | 1773 |
| Placebo and leakage, planted open | 1550 | 1790 | 1806 | 1866 | 1926 |
| Placebo and leakage (b) | 1574 | 1648 | 1648 | 1691 | 1785 |
| Timing | 1666 | 1625 | 1658 | 1675 | 1739 |
| Timing, groups agree | 1666 | 1460 | 1460 | 1460 | 1531 |
| Timing, contract open | 1666 | 2255 | 2304 | 2321 | 2454 |
| Folds | 1592 | 1678 | 1696 | 1696 | 1765 |
| Index | 1320 | 1679 | 1679 | 1679 | 1730 |

No board overflows sideways at any width.

Correction (FV-41 review): not every P2 board fits. At 320, P2 Hold up is 1722, 22 px over the limit, and P3 is 1704, 4 px over. The other P2 boards fit at every width.

The closed-fold pages (leak a and b, timing, timing groups agree) fit at 390–360. At 320 they are 30–85 px over, and folds and index are over by the same kind of margin.

Open-state boards (planted fold open, timing contract open) show an opened fold, which the FV-35 counting rule does not measure. They are over by design.

#### Founder sheets (current)

- `sheets/P-checks-390-{dark,light}.png`: the six P2 boards (Hold up, Stress, Luck, Luck locked, Hold-out, Guards). P1 is removed.
- `sheets/P-pages-390-{dark,light}.png`: leak a, leak open, leak b, timing, timing same, timing open, folds, index.
- `sheets/P-widths-{dark,light}.png`: Hold up, Guards and leak a at 390, 375, 360 and 320.

## 11. Checks after FV-41

FV-41: the founder asked for an investigation instead of choosing. Fable's decision is in `FABLE-CHECKS.md`:
- **Tally:** three served family counts (Claims, Stress tests, Guards), each with its states that do not hold. No number across families and no overall verdict. The data comes from a new served `check_summary` block.
- **Phone:** P1, P2 and P3 are all out. The five cards become five lines that open (`PhoneLine`), all closed by default. Each line keeps its summary while open.

This section is the board spec for that decision. P1–P3 stay in §10 as options that were considered. The generator is `gen4.py`.

### Boards

| Board | What it shows |
|---|---|
| `C2a-checks` | Desktop C2 grid with the new tally; phone: tally plus five lines, all closed. Replaces the round-3 "5 of 8" board. The old PNGs are kept in `png/pre-fv41/`. |
| `C2b-checks` | The same, for an audit served without verdicts. |
| `C2-checks-pro` | Pro: two luck claims locked; the Luck line reads "Locked · plan". |
| `C2-checks-capped` | Variant 14, picked after results (D6): claims capped, with the line under the tally. |
| `C2-tally-states` | The tally in every state listed below. |
| `P4-open-{holdup,stress,luck,holdout,guards}` | One line open each. |
| `P4-pro-luck-open` | Pro, Luck open: the locked rows, the plan prompt and the placebo row. |
| `P4-arrive-guard` | Arrival from a link to the guard "Costs charged": its line is open and the row is marked. |

### The twelve board changes, done

1. **Tally.**
   - Three stats in page order. Each gives the served count, the label ("Claims hold", "Stress tests hold", "Guards hold") and a second line with the states that do not hold, worst first, as glyph and number. ✕ also carries its colour. The second line is absent when everything holds.
   - Caption: "Standard rigor · each group counted on its own".
   - Each stat is a link to its first row.
   - "5 of 8" is gone from desktop and phone.
2. **"Stress tests"** replaces "stress checks" in the tally, the card sub-line ("3 claims, then 5 stress tests") and the accessible names.
3. **Sample consistency (D6).**
   - The main sample is now the base variant: the header reads "Variant 1 of 27 kept" and the side panel "27 · v1 kept". Its claims may hold.
   - The capped state is drawn once, in `C2-checks-capped` on variant 14. The tally reads "0 of 5 · − 5". The line "Picked after results: can hold only on the hold-out." sits under the tally and replaces the card's "judged on" line.
   - With this board's rows the capped count is "− 5", not Fable's "− 4 ✕ 1". Fable's example had a claim that does not hold; these rows have none.
   - Assumption: the base is `v001`, as in the frontoffice fixture (`withHonestSet`).
4. **Guards card.** It gets the sub-line "6 guards, then the leakage audit" and the heavier rule above the audit row. The tally's 6 now matches the six guard rows.
5. **One Placebo value.**
   - "Could it be luck?" and Guards both show "Placebo and leakage · 3 of 5 hold" with the worst-state glyph −. Both open the same page.
   - With the audit served without verdicts, both read "5 tests · no verdict".
   - On Pro, the locked Luck card no longer greys out Placebo; the row shows the same value as in Guards.
6. **Tally states** (`C2-tally-states`):
   - **Pro:** "2 of 3 · − 1 · 2 locked".
   - **A guard that does not hold:** the existing inline warning ("Warning · A guard does not hold · Costs charged." with "See the guard") above the tally, and the stat "5 of 6 · ✕ 1".
   - **Quick rigor:** "None · Stress tests asked for".
   - **Thorough rigor:** "2 of 6"; Other seeds is counted as a stress test, and the Luck card sub-line becomes "2 claims, 1 stress test, then 2 outside the counts".
   - **A check not run:** "2 of 5 · − 2 ○ 1".
   - **An older run with no families served:** "Not recorded" in place of the claims and stress-tests stats, guards "6 of 6", and the caption "Rigor not recorded".
   - **Picked after results:** as in item 3.
7. **New phone boards (P4)**, at 390, 375, 360 and 320, light and dark:
   - all lines closed;
   - each line open;
   - Luck locked, closed and open;
   - arrival from a check link.
8. **Lengths** below: closed boards against 1700, and the longest open line beside them.
9. **No stat wraps.**
   - From 380 px up the tally is three columns. Below 380 (375, 360, 320) it becomes three rows, label left, count and states right.
   - A Playwright check of every stat's number, label and second line found no wrap and no overflow at 1440, 390, 375, 360 or 320. It covered C2a, Pro, capped and all eight tally states.
10. **Rows inside an open line are 44 px tall.**
11. **P2 boards are off the founder sheet.** P1, P2 and P3 stay in §10. The wrong sentence there ("all P2 segment boards fit at every width") is corrected: P2 Hold up is 1722 and P3 is 1704 at 320.
12. **Accessible names** are written out below.

### Phone lines: the spec

- Below 768 px, each card is one line that opens; from 768 up the C2 grid is unchanged.
- A line has the title on the first line, then the summary under it, and a chevron. It is at least 44 px tall.
  - The summary stays visible while the line is open.
  - It wraps instead of truncating. At 390, four lines take one summary line and Luck takes two; at 320, Hold up and Guards also take two and Luck takes three.
- **Summaries:**
  - One fragment per family, as glyph and number, worst first, with holds last. No number adds two families.
  - Rows outside the families show their name and one glyph.
  - Under stress: "Stress tests 1 of 5 hold". Hold-out: "Not used in this run". Luck on Pro: "Locked · plan" plus the placebo fragment.
- **Opening:**
  - Any number of lines may be open at once, and opening one does not scroll the page.
  - A link to a check opens that check's line and marks the row (outline plus background on `P4-arrive-guard`). The scroll position cannot be shown on a static board.
- **Build:**
  - `PhoneLine` gains one option that keeps the summary instead of "Hide", plus a two-line header. Other callers keep today's behaviour.
  - Each line carries an analytics id (`checks-line-<key>`).
  - The boards draw the header as `h3 > a[role=button]`; the build uses a real `button` with `aria-expanded` and `aria-controls`.
- On Pro, the plan prompt ("See how far chance alone gets, on the internal plan." with "See plans") sits inside the open Luck line. Desktop keeps the round-3 locked card, because the prompt pushed `C2-checks-pro` to 1819 at 1440.

### Accessible names (sample run; filled from `check_summary` and the served states)

Tally stats:
- "Claims: 3 of 5 hold, 2 unclear."
- "Stress tests: 1 of 5 hold, 3 do not hold, 1 unclear."
- "Guards: 6 of 6 hold."
- Pro: "Claims: 2 of 3 hold, 1 unclear. 2 more are locked on your plan."
- Capped: "Claims: 0 of 5 hold, 5 unclear."

Lines (button name; the visible glyphs are `aria-hidden`):
- "Does it hold up? Claims: 2 hold, 1 unclear. Stress tests: 1 holds, 3 do not hold, 1 unclear."
- "Under stress. Stress tests: 1 of 5 hold."
- "Could it be luck? Claims: 1 holds, 1 unclear. Fluke chance: not run. Other seeds: not run. Placebo and leakage: worst unclear."
- Pro: "Could it be luck? Four rows locked on your plan. Placebo and leakage: no verdict."
- "Hold-out. Not used in this run."
- "Guards. 6 of 6 hold. Placebo and leakage: 3 of 5 hold, worst unclear."

### Lengths (rendered scrollHeight, px; limits 1800 at 1440 and 1700 at phone widths)

Closed, the default the FV-35 rule counts:

| Board | 1440 | 390 | 375 | 360 | 320 |
|---|---|---|---|---|---|
| C2a checks | 1765 | 1370 | 1445 | 1462 | 1605 |
| C2b checks | 1765 | 1370 | 1463 | 1500 | 1605 |
| Pro, Luck locked | 1765 | 1351 | 1445 | 1462 | 1586 |
| Capped (variant 14) | 1794 | 1395 | 1469 | 1487 | 1648 |

Every closed board fits at every width. The jump from 390 to 375 (about 75 px) comes from the tally turning into three rows below 380. Fable estimated about 1350 at 390 and about 1500 at 320; the rendered numbers are 1370 and 1605.

One line open (reported beside the closed numbers, not counted against the limit; the desktop column is unchanged):

| Line open | 390 | 375 | 360 | 320 |
|---|---|---|---|---|
| Does it hold up? (the longest) | 1864 | 1939 | 1974 | 2134 |
| Guards (and arrival from a guard link) | 1731 | 1806 | 1826 | 1976 |
| Could it be luck? | 1643 | 1718 | 1735 | 1883 |
| Under stress | 1595 | 1670 | 1687 | 1830 |
| Hold-out | 1498 | 1572 | 1590 | 1732 |
| Luck on Pro, locked | 1653 | 1748 | 1766 | 1921 |

`C2-tally-states` is a spec sheet of eight tallies stacked, so its height is not a page length.

No board overflows sideways at any width.

### Not done, or open

- **Critic pass:** no independent critic has seen these boards yet. This session cannot start one; the coordinator runs it.
- **Guard warning:** a failed guard is drawn only in the tally-states board. There is no full page with the ✕ row in the Guards card and the headline "not admissible" mark.
- **Sample header:** the evidence-page boards (C2 timing, folds and the rest) still say "Variant 14 of 27 kept" in their header; only the Checks boards were redrawn.
- **Placebo on Pro:** whether placebo and leakage stays visible on Pro is taken from the round-3 board ("audit and timing still named"). The plan gate was not re-read.
- **Thorough sample:** the thorough state draws Other seeds as holding. That is a sample value; no served run was read for it.
- **Not drawn:** the first line open by default, which Fable rules out.

### Founder sheets (current)

- `sheets/F-phone-390-{dark,light}.png`: all closed; each of the five lines open; Pro closed and Luck open; arrival from a guard link; capped.
- `sheets/F-desk-1440-{dark,light}.png`: C2a, C2b, Pro, capped and the tally states.
- `sheets/F-widths-{dark,light}.png`: all closed and Hold up open, at 390, 375, 360 and 320.
- The P-checks sheet (P2) is retired. The P-pages and P-widths sheets still hold the evidence pages.

### Fixes after the FV-41 critique (CRITIQUE-FV41.md)

The critic gave NO-GO until F1 and F2 were fixed. Everything below is redrawn and measured. Where this subsection disagrees with the earlier parts of §11, this subsection holds.

**F1 · The sample now matches what the backend serves.**
- Backend, read-only (finance-backend 7187a19):
  - `model_lab_checks._skill_hurdle` gives `skill_above_base_rate` the best-of-N hurdle once the thesis has at least 2 completed trials. `_estimate_check` then sets `hurdle_source: best_of_n_by_chance`.
  - `model_lab_plan_gate.is_luck_row` treats that row as a luck row.
  - `withhold_luck_checks` removes luck rows below the internal plan and counts each family over what it serves.
  - At standard rigor the stress family is `costs_x2, one_day_late, break_even_cost, each_sub_period, skill_positive_per_fold`. `other_seeds_agree` is thorough only.
- Sample, a set of 27:
  - "Does it hold up?" has 2 claims (Ahead after costs, Calibrated), then 5 stress tests.
  - "Could it be luck?" has 3 claims (Sharpe above chance, Deflated Sharpe, Beats base rate), then 3 not counted.
- Tallies:
  - Internal plan: "3 of 5 · − 2", unchanged.
  - Pro: "2 of 2 · 3 locked".
  - Capped: "0 of 5 · − 5".
- Tally states added:
  - "Pro · set of 27: the ledger raised the base-rate bar": "2 of 2 · 3 locked".
  - "Pro · a single run": "2 of 3 · − 1 · 2 locked"; Beats base rate stays in Hold up.
  - "Free": below.
- The not-run state is redrawn on the new rows: "2 of 5 · − 2 ○ 1".

**F2 · The worst case is drawn and measured.**
- New boards:
  - `C2-checks-guardfail`: Costs charged ✕ in the Guards card, tally "5 of 6 · ✕ 1", warning above, and the Guards line reading "5 of 6 hold ✕1".
  - `C2-checks-guardfail-capped`: the same on variant 14, picked after results.
  - Both at 1440, 390, 375, 360 and 320, light and dark.
- Savings, on every board:
  - The warning, the tally and the caption row form one block, so the page's 16 px gaps fall between fewer children.
  - On desktop the glyph key sits on the tally row, and the capped line, the caption and "All evidence ›" share one row.
  - On phones "All evidence ›" is on the caption row and the key is on one row (11 px; no "Not run" left alone on a line).
  - On desktop the warning is one line (label, guard name, "See the guard"), and the stat number is 23 px.
- Below 380 px only, the capped line becomes "· Picked after results" on the Claims row of the tally. The full sentence stays in the Hold up card. That saved 40 px at 320. The warning keeps its PromptPanel copy unchanged.

**F4.** On desktop the Pro Luck card carries "Locked · plan" and "See plans" in its header row, in place of the sub-line. Its height is unchanged (1760 at 1440). On phones the prompt row is inside the open line.

**F5.** The evidence boards are regenerated with "Variant 1 of 27 kept" and "27 · v1 kept". Only the two capped boards say variant 14. Values checked against the Checks rows:
- **All evidence:** Placebo and leakage is now − "3 of 5 hold", not ✓. The luck entry lists Beats base rate.
- **Could it be luck? (internal plan):** Placebo was "p 0.008"; it is now "Placebo and leakage · 3 of 5 hold". A fact "Beats base rate · AUC 0.53 · unclear · bar raised by 27 tries" is added.
- **Locked luck page (Pro):** a locked Beats base rate row, and the Placebo and leakage value "3 of 5 hold".
- **Placebo and leakage page:** "3 of 5 hold · 1 unclear · 1 not run", with the "Good run:" wording.
- **Unchanged and matching:** Calibrated gap 2.1 pp, base rate 53.0%, Sharpe 0.78 against 0.46, Deflated Sharpe 0.61.

**F6.** The "Under stress" line summarises what its card draws: "As run +1.1 pts · Worst: One day late −1.5 pts". The stress-test count stays in the Hold up line and the tally.

**F7 · Phone behaviour.**
- **Arrival from a check link:**
  - The page opens that row's line.
  - Focus goes to the row's link, and `scroll-margin-top` clears the sticky header.
  - The line's button keeps `aria-expanded="true"`.
  - Nothing else is announced; the row's name is read when it takes focus.
- **Tally stats:** a stat links to the first row of its family (Claims and Stress tests into "Does it hold up?", Guards into "Guards"), and on phones opening the link opens that line.
- **Targets:** "All evidence ›", "See plans" and "27 variants" have 44 px targets on phones; a check over the drawn boards found none under 44.
- **Line names:** build them as button text, with the glyph words in visually hidden text, rather than an aria-label that replaces the visible summary. The boards still use aria-label; the words are the same.
- **Locked rows** have their own names, e.g. "Sharpe above chance: locked on your plan". The Luck line on Pro reads "Could it be luck? 5 rows locked on your plan. Placebo and leakage: no verdict."

**Placebo by plan.**
- Pro: "Placebo and leakage" stays visible in the Luck and Guards cards, with the same value in both. It becomes an explicit Pro rule in the backend; that change is being built.
- Free: the audit row is locked too. `C2-checks-free` draws Free with:
  - the tally as "Locked" three times, captioned "Shown on the Pro plan and above." with "See plans";
  - claim, stress-test, luck, guard and audit rows as locked rows;
  - the Under stress chart and the Hold-out card as served.
- The backend nulls intervals, the chance line and `check_families` below Pro. Guards need the `checks` block, which is Pro. The stress block is still served.

**Notes.**
- The Luck sub-line now reads "3 claims, then 3 not counted".
- Hold-out reads "Sealed 12 months · not opened" on the line and "Not opened in this run" in the card.

**Lengths (rendered scrollHeight, px; limits 1800 at 1440 and 1700 at phone widths).**

All lines closed, as FV-35 counts:

| Board | 1440 | 390 | 375 | 360 | 320 |
|---|---|---|---|---|---|
| C2a checks | 1749 | 1370 | 1445 | 1445 | 1575 |
| C2b checks | 1749 | 1370 | 1464 | 1483 | 1575 |
| Pro | 1760 | 1351 | 1445 | 1445 | 1556 |
| Free | 1758 | 1337 | 1407 | 1407 | 1481 |
| Capped | 1751 | 1395 | 1445 | 1445 | 1575 |
| Failed guard | 1795 | 1446 | 1542 | 1561 | 1672 |
| Failed guard + capped | 1797 | 1471 | 1542 | 1561 | 1672 |

Every board fits at every width. The worst case has 3 px to spare at 1440 and 28 px at 320.

One line open, reported beside the closed numbers and not counted:

| Line open | 390 | 375 | 360 | 320 |
|---|---|---|---|---|
| Does it hold up? (longest) | 1821 | 1895 | 1913 | 2061 |
| Guards (and arrival) | 1732 | 1806 | 1809 | 1946 |
| Could it be luck? | 1688 | 1762 | 1762 | 1898 |
| Under stress | 1596 | 1671 | 1671 | 1801 |
| Hold-out | 1498 | 1573 | 1573 | 1703 |
| Luck on Pro | 1697 | 1793 | 1793 | 1936 |

**Checks run.**
- A Playwright pass over C2a, Pro, Free, capped, failed guard plus capped, and the tally states, at all five widths, found:
  - no tally stat wraps or overflows;
  - the key stays on one row;
  - no phone target under 44 px.
- No board overflows sideways.

**Not done.**
- The headline "not admissible" mark for a failed guard (IA §3.3) belongs on the Overview figures, not on this tab, and is not drawn.
- The P2 and P3 board files were regenerated with the v1 header but not re-rendered. They are retired.
- Free's Hold-out card and base-rate line are drawn as served. Their plan gating was not checked.

**Founder sheets (current).**
- `sheets/F-phone-390-{dark,light}.png`: all closed; each line open; Pro and Pro Luck open; arrival; capped; failed guard; failed guard plus capped; Free.
- `sheets/F-desk-1440-{dark,light}.png`: C2a, Pro, Free, capped, failed guard, failed guard plus capped, and the tally states.
- `sheets/F-widths-{dark,light}.png`: C2a, failed guard plus capped, and Hold up open, at 390, 375, 360 and 320.
- `sheets/F-evidence-1440-{dark,light}.png`: the index, Placebo and leakage, luck, locked luck and calibration evidence pages with the v1 header.

### Fixes after the second FV-41 critique (CRITIQUE-FV41-2.md): the build spec

The second critic gave GO. The four fixes it asked for are drawn here. This subsection, with the two before it, is the build spec for Checks.

**N1 · Pro uses the verdict sample.**
- Pro is served `leakage_audit` in full (backend branch c2fe0fa).
- So `C2-checks-pro` and every Pro phone board show "Placebo and leakage · 3 of 5 hold" with − in the Luck and Guards cards, and in the Luck and Guards lines. This matches the Pro evidence pages.
- "No verdict" survives only as a tally state: "Audit served without verdicts". There the tally is unchanged and the audit row reads "5 tests · no verdict".
- The `C2b-checks` board is retired and removed.

**N2 · Hold-out matches the sample.**
- The sample keeps no hold-out (`hold_out_kept: false`; the Hold up card says "no hold-out was kept").
- The Hold-out card now reads "No hold-out in this run", with the Being-built "Test with hold-out" button. The seal bar and "Tested · Sealed 12 months" are gone until a hold-out is opened.
- The Hold-out line reads "No hold-out in this run".

**N3 · The served guard state is drawn.**
- New board `C2-checks-guards-served` follows `check-summary-served.json`:
  - Traded after the signal and Costs charged are not run;
  - Period used matches period asked does not hold;
  - three guards hold.
- The tally reads "3 of 6 · ✕ 1 ○ 2", and the Guards line "3 of 6 hold ✕ 1 ○ 2".
- The Guards card rows read "Not run" and "Does not hold".
- **Warning for several blocking guards** (all of `guards_blocking`, worst first): "Warning · A guard does not hold · Period used matches period asked and 2 more." with "See the guards".
  - The title and the button reuse `lab.run.guard-fails` and `lab.run.guards-fail`.
  - The "{first} and {n} more" description is new copy for `state-copy.ts`. Guards that were not run also block a keep (`guard_not_evaluated`); the existing copy counts only guards that do not hold.
- Below 380 px the warning drops its button and ends its sentence with an inline "See the guards ›" link with a 44 px target. That saved 77 px at 320.
- Measured: 1484 at 390 and 1668 at 320 (1795 at 1440). The tally's second line "✕ 1 ○ 2" fits the three-column tally at 390 and the row tally at 320 with no wrap.

**N4 · The Pro evidence index is drawn.**
- `C2-index-pro`:
  - the Could it be luck? entry carries "Locked · plan" and lists Beats base rate among its checks;
  - Beats base rate is marked "(locked)" where Folds and rows and Predicted against actual list it.
- The phone index rows are tighter (6 px padding, 11 px back-links, 44 px minimum). The index now fits at every width: Pro 1559 / 1559 / 1589 / 1669, internal 1560 / 1560 / 1590 / 1655 (390 / 375 / 360 / 320). Before, the internal index was 1747 at 320.

**`prediction.luck` gated below internal.** Every luck value on the Pro and Free boards is locked:
- the Luck card and line, with Sharpe above chance, Deflated Sharpe, Beats base rate, Fluke chance and Other seeds as locked rows;
- the luck evidence page;
- Beats base rate wherever the index lists it.

The values still drawn on Pro are served outside the luck block:
- the claim rows Ahead after costs and Calibrated (`check_families`, not luck rows);
- the stress rows, including Each step ahead (`skill_positive_per_fold`, a stress row);
- the base-rate line (`prediction` folds);
- the Under stress chart;
- the guards and the leakage audit.

Free draws all of them locked except the Under stress chart, the base-rate line and the Hold-out card, which every plan is served (checked by the second critic). Assumption to confirm at build: the Calibrated and Each step ahead row values on Pro come from `check_families`, so they stay served after the `prediction.luck` gate.

**Lengths (rendered scrollHeight, px; limits 1800 at 1440, 1700 at phone widths). All lines closed:**

| Board | 1440 | 390 | 375 | 360 | 320 |
|---|---|---|---|---|---|
| C2a checks | 1749 | 1370 | 1445 | 1445 | 1575 |
| Pro | 1760 | 1351 | 1426 | 1426 | 1538 |
| Free | 1758 | 1337 | 1407 | 1407 | 1481 |
| Capped | 1751 | 1395 | 1445 | 1445 | 1575 |
| Failed guard | 1795 | 1446 | 1538 | 1538 | 1649 |
| Failed guard + capped | 1797 | 1471 | 1538 | 1538 | 1649 |
| Served guards (✕ 1 ○ 2) | 1795 | 1484 | 1557 | 1557 | 1668 |
| All evidence, Pro | 1320 | 1559 | 1559 | 1589 | 1669 |

All fit. The tightest are 3 px at 1440 (failed guard plus capped) and 32 px at 320 (served guards). Treat 1800 and 1700 as targets the build re-measures; a longer guard name can move them.

One line open, not counted against the limit, at 390 / 375 / 360 / 320:

| Line open | 390 | 375 | 360 | 320 |
|---|---|---|---|---|
| Does it hold up? (longest) | 1821 | 1895 | 1913 | 2061 |
| Guards (and arrival) | 1732 | 1806 | 1809 | 1946 |
| Could it be luck? | 1688 | 1762 | 1762 | 1898 |
| Under stress | 1596 | 1671 | 1671 | 1801 |
| Hold-out | 1459 | 1533 | 1533 | 1664 |
| Luck on Pro | 1697 | 1772 | 1772 | 1898 |

**Build-time conditions (from the critic).**
- Browser tests for:
  - arrival focus and `scroll-margin-top`;
  - `aria-expanded`;
  - the tally stat opening its line;
  - 44 px targets.
- Below 380 px, the Claims stat's accessible name carries the full "Picked after results: can hold only on the hold-out." sentence.
- Merge c2fe0fa together with the frontoffice change.
- Decide the `prediction.luck` gate in the backend; that change is being built.

**Founder sheets (current).**
- `sheets/F-phone-390-{dark,light}.png`: all closed; each line open; Pro and Pro Luck open; arrival; capped; failed guard; failed guard plus capped; served guards; Free.
- `sheets/F-desk-1440-{dark,light}.png`: C2a, Pro, Free, capped, failed guard, failed guard plus capped, served guards, and the tally states.
- `sheets/F-widths-{dark,light}.png`: C2a, failed guard plus capped, served guards and Hold up open, at 390, 375, 360 and 320.
- `sheets/F-evidence-1440-{dark,light}.png`: the evidence index (internal and Pro), Placebo and leakage, luck, locked luck, and calibration.
