# Independent critique: run report evidence options (A / B / C)

Critic: separate pass, did not draw the boards. Method: vesconte-ui-critic (inventory, H pass, fast-read tests, measurements), vesconte-ui-writer (budgets, one term per reason), FV-35..FV-39. Read-only. Sources viewed: RUN-REPORT-EXPERT-CONTENT.md, sheets C-1440-dark, C-390-dark, single pages C-checks (1440 light, 390 light), C-leak (1440 light), C-timing (1440 light), C-tested (1440 dark), plus the board CSS and measure.json. I did NOT open every A and B page, the light 390 pages, or the round-3 canvas; A and B are judged from the report, the sheet numbers and structure. I did not re-measure page lengths. Single critic, first pass.

## Verdict

Ranking: **C > B > A**. Endorse C: **yes-with-changes**. The changes are boards to draw and decisions to take, none changes C's architecture. C should not go to the founder as drawn: it has two severity-3 findings (no verdict on the audit; the audit is not findable by its name from Checks) and three undrawn states that FV-37/FV-36 require.

## 1. Does C cover every served value?

Checked against the WAVE1B list on the boards I could see:

| Value | Where on C | Result |
|---|---|---|
| Bootstrap (method, resamples, mean block, seed) | C-luck, "Range of outcomes" | present (390 sheet) |
| Folds, rows, acc, AUC, base rate, gap | C-folds, one row per fold | present |
| Drivers + input weights | C-drivers (14 inputs) | present; 50 inputs not drawn |
| Bins | C-calib | present |
| Rows at each step, rows dropped, signals by rule | fold on C-folds at 390 | present, folded on phone |
| Every hash | C-tested, 12 values | present but truncated on screen (sha256:3f9a…c21e); full value only via the copy control |
| Envelope facts | C-tested top block | present |
| Every setting (32) | C-tested | present |
| "Same stocks and rule" | C-luck, C-tested ("41 completed") | present, but drawn twice in two places with near-identical wording ("Variants on this thesis 41 completed · 2 failed" next to "Same stocks and rule 41 completed") |
| timing instant, bar.source, clock source, timing.sources | C-timing ("Decided 00:00 America/New_York", "Source: exchange bars", "Clock: exchange calendar", "Sources:" line) | present. The Sources line is a mono string with mixed separators ("prices · daily bars, official close · calendar · exchange sessions · filings · filing date"); the groups cannot be told apart |
| Leakage audit | C-leak | present, but no verdict (see C-F1) |
| Timing track | C-timing | present |

Coverage is genuine for the sample fixture. The gaps are not about missing fields but about:
- **Scale.** Counts are sample values: 5 folds (a setting), 3 timing groups, 6 audit tests, 14 inputs. "Every served value" at 8-10 folds or 50 inputs relies on "Show all n", which is decision 4 and is not drawn. Until it is drawn, 'one reading for everyone, every value reachable' is unproven past the fixture.
- **States.** Not drawn for any evidence page: loading, block not served (older runs with no audit), partial, malformed, unauthorized. A check row's "›" leading to a page with no data is the failure mode. FV-37 says "Being built" at final size in place; none of this is shown.
- **Pro.** C-luck is drawn entitled (values visible) with a "Locked · plan" tag. The locked view (full size, no values, FV-37) is not drawn, and the critic skill's locked-preview rule (no canary data in DOM) applies to the evidence page, not only to the Checks card. Also the audit's main entry, the "Placebo" row, sits inside the luck card, which is locked on Pro; on Pro the audit then loses its entry row (author's own decision 3, but the effect on discoverability is not drawn).

## 2. One reading for everyone, or a depth mode in disguise?

Mostly one reading, with one real leak.
- Good: no tab or switch is "for experts"; the beginner never has to enter. Each page has a title and one line.
- Risk: the seven pages ARE a second depth. "Evidence 1 of 7" with a pager, a "Next:" link and an "Evidence for" chip row is an expert tour. A beginner meets a bare "›" with no word for it (author's C-F1). The label "Evidence" appears only after you click.
- The beginner can read the pages only partly. See C-F1: the audit shows score and p per test but no per-test verdict glyph, while Checks uses ✓ − ✕ ○ everywhere. The one reading breaks exactly where FV-38 says beginners must be able to read.

## 3. Discoverability of the audit and timing (FV-38: they are content)

- On Checks (1440 and 390) the words "leakage", "timing" and "audit" never appear. The routes are the "Placebo" row (inside the luck card), "One day late", and the guards "Inputs known before use" / "Traded after the signal". The founder's own words were "auditoria de fuga de dados (leakage audit) e a linha temporal de timing". He will not find those by name.
- At 390 the luck card, stress and hold-out collapse into one fold ("Under stress · Could it be luck? · Hold-out"), so the Placebo row is behind a fold on a phone. The visible routes there are only "One day late" and the guards.
- "What drove it" has no route from the Checks page at all: it comes from "Features 14 ›" and "Stocks ›" in the This run panel, which at 390 is itself inside a fold (rail and side are hidden under 768 px). It is reachable at 390 only by the walk or by opening the fold.
- "5 of 8" does not count the audit or timing; the audit has no status on the Checks page.

## 4. Length vs FV-35 (1800 at 1440, 1700 at 390)

- Measurement method is credible in kind (same scrollHeight as the e2e test, chrome calibrated to Wave 1b, ±25 px stated). I did not re-measure; I checked measure.json shows the same numbers as the report and the boards visibly end with ~180 px of blank page after the footer text, which the author states is the calibrated footer height; the app should be checked for that.
- At 1440 all C pages pass with margin (worst C-checks 1689, C-drivers 1685).
- At 390 the picture is much tighter than the headline "all pages fit". C-checks 1715 and C-leak 1722 are OVER the limit as drawn; C-folds (-6) and C-tested (-5) pass by less than the stated error. Four of nine pages at the limit is not "fits", it is "inconclusive". The report's own sheet marks two as OVER.
- Samples understate real pages: more folds, more timing groups (ENG-353 gives 50 inputs), more tests. Each added fold row is ~120-150 px at 390, which tips C-folds immediately. The mitigation (single-line chips, -22 px) is not drawn. Pages at risk: Folds, What was tested, Placebo and leakage, What drove it (50 inputs), Checks itself.
- C's real merit holds: opening something never lengthens Checks, because evidence is a separate page. Under FV-35's own wording ("about one screen plus at most one fold") C is the only option where the budget is structurally respected, but the 390 margins are not yet evidence.

## 5. Navigation, accessibility, touch

H.1 row count (critic skill): between the header and content on an evidence page there are the tab row, the "‹ All checks / Evidence n of 7 ‹ ›" row and the "Evidence for" chip row. Three navigation rows of different styles. The skill says three rows of any style is severity 3. The chips are also the old N4 fix; consider whether the same job can be done with the pager row alone.

- **Tab context breaks in the walk.** C-drivers keeps "Overview" active and shows "‹ Overview" and "Opened from Features 14 / Stocks 6" while still saying "Evidence 6 of 7" with ‹ ›. Stepping 5 → 6 → 7 therefore flips the active tab Checks → Overview → Checks. One page is not part of one place.
- **Touch targets at 390.** The pager buttons are 24 × 24 (WCAG 2.5.8 minimum, below the 44 pt mobile standard); the chips are 11 px text with 0 vertical padding, around 17-18 px tall, below 24. The critic skill rates targets under 24 as 2. Fix: 32-36 px pager, chips as one single-line scroll row or a list with real row height.
- **Tab row at 390 is exactly 358 / 358.** Any font fallback or the localised label tips it into clipping. That is "fits" with zero slack; it is the round-3 row, so the risk is inherited, but report it as zero slack, not as "nothing is clipped".
- **Deep links and history.** `?tab=checks&evidence=leakage` plus `&variant=v014` and the selected run in the rail is a three-parameter state. Undefined: does switching a run in the rail keep the same evidence page; does the browser Back go to the check row you came from (and where does focus land: the row, not the page top); does the tab link "Checks" while on an evidence page go back to the list; what is the page title and heading level.
- **Focus order and screen readers.** Boards are static (the pager is `<b>`, no `aria-current` on tabs), so nothing here can be judged. A spec is needed: focus moves to the page heading on arrival; ‹ › announce "Evidence 2 of 7, When data was known"; the "Evidence for" chips need a group label; the glyph-only status (✓ − ✕ ○ ●) needs text names; the strips (null band, dots, ticks) need a text alternative equal to the numbers they draw (score, p, null range), and the dot-pair, dot-and-range charts the same.
- **Hash copy controls** render as empty squares that read as unchecked checkboxes. Use a copy icon with a name ("Copy data snapshot hash").
- **Walk affordances.** "Next: …" repeats the pager. Remove it (the author suggested this); also remove "Evidence for" if the pager row survives, or the reverse.

## 6. Identity fidelity and contrast

- Tokens match round 3 (Plex, #0F1620/#172130/#2A3444/#ECE6DA dark; #F9FAFA/#FFFFFF/#D3D8DF/#0B1220 light, 1 px borders). The Checks board matches the round-3 board in layout. Good.
- Contrast I computed from the board tokens: muted on card 7.4:1 dark / 6.3:1 light; accent 7.3:1 dark / 5.8:1 light. Pass in both. The 11-12 px mono lines at 390 (facts lines, chips) are the real readability risk, not contrast.
- The audit strip (null band, one dot per shuffled draw, score ring, tick for score as run, dashed chance line) and the timing track are new encodings that no round-3 board has; identity fidelity there is unverifiable by comparison and needs the founder's eye. A legend of five glyphs is longer than the 4-glyph key used elsewhere. Dot-and-range, dot-pair and tick charts reuse the identity colours and read fine on dark and light.
- Colour: one family hue plus the existing green/red on stress; no extra hue. Fine for FV-35.

## 7. Copy (writer rules)

- Titles/ledes within budget (3-4 words, ≤20-word sentences). Sentence on timing (19 words) is borderline.
- **One term per reason is broken.** The same absence is "Not recorded" (timing row), "Not known" (moment row), "Not run" (checks), "Not tested" (audit), "Not judged yet" (audit status), "Did not run". The writer rule lists one term per reason ("Not scored", "Not reported", "Not calculated", "Not known").
- **"Too costly to run"** beside "Not tested" explains an absence internally; the writer bans explaining absence.
- **"found"** on "A future input planted 0.912 found" is the detector working (good). A beginner reads "a leak was found". Misread of the one result that matters; severity 3 under chart legibility (D). Rewrite as a verdict in the same ✓ language.
- "keeps 83%" and "p 0.008" have no gloss. A beginner cannot read them; either a one-clause key line or a verdict glyph is needed.
- "Placebo" appears as a luck-card row and as a test inside "Placebo and leakage"; one term, two places (author's C-F2).
- The copy lint was not run (board stage). Not verified.

## 8. Findings (rated 0-4; 3-4 block)

- **C-F1 (sev 3, FV-38 reading, beginner).** C-leak, 1440 and 390: no per-test or overall verdict on the audit. Each test shows score and p, and the pill says "Not judged yet", while the Checks page grades eight checks with glyphs. A beginner cannot say whether the audit passed. Standard: one reading for everyone. Fix: a ✓ − ✕ ○ verdict per test in the existing glyph language, and a title-line count ("4 of 5 hold"); if the backend does not judge, "Not judged yet" must be a Linear [Gap] and the glyph is ○, not blank.
- **C-F2 (sev 3, FV-38 content, discoverability).** Checks, 1440 and 390: "leakage" and "timing" are never named; at 390 the Placebo route is behind a fold. Fix: add one named row for each in Checks without extra height, e.g. replace the Guard row "Inputs known before use" with the audit and timing titles as rows ("Placebo and leakage · 5 of 6 hold ›", "When data was known · Holds ›"), or add an "Evidence" index link in the "5 of 8" line (see Better below).
- **C-F3 (sev 3, H.1 / critic H pass).** Evidence page: three navigation rows (tabs, back-and-pager, chips). Fix: merge back, pager and the chip row into one row, or drop the chips and make each check's back-link carry the same info.
- **C-F4 (sev 3, FV-35 evidence).** 390 pages: C-checks 1715 and C-leak 1722 are over; C-folds -6 and C-tested -5 are inside the error. The "all fit" claim is not supported; sample counts understate real fixtures. Fix: draw the real-count and 50-input states, or state the limit as a rule ("Show 8 folds, then 'All 12 folds'").
- **C-F5 (sev 2, walk context).** C-drivers breaks the tab context (Overview active, "‹ Overview") while counting as "Evidence 6 of 7". Fix: decide: (a) all seven sit in Checks, "What drove it" gets a Checks route and an active Checks tab, or (b) the walk has five pages and Drivers and What was tested are reached only from This run.
- **C-F6 (sev 2, states / Pro).** No board for the locked luck page, no loading/unavailable/not-served page. FV-36/37 require the final-size state and no data behind a lock.
- **C-F7 (sev 2, touch/AX).** Chips < 24 px, pager 24 px, 11 px text at 390; hash copy squares read as checkboxes; no text alternatives for the new charts yet.
- **C-F8 (sev 2, writer).** Five words for "absent"; "Too costly to run"; "found" misread.
- **C-F9 (sev 2, one object one home).** The "Checks" tab now hosts evidence that is not a check ("What was tested", "What drove it", folds, calibration). Label and home do not match; the tab name "Checks" promises a verdict list.

Removal test: delete "Next: …" and the second copy of "Same stocks and rule 41 completed" (C-tested duplicates it). Nothing is lost.

## 9. A and B in one paragraph each

- **A** (two new tabs) fails FV-35 closed at 390 on three pages, needs 419 px for the tab row, and is "tentar meter" under FV-39: the tab exists to make room. Rank 3.
- **B** (Evidence tab with switch) fits its own pages and nearly fits the tab row, but is a depth mode with a new label: the reader who is not an expert has a reason never to open it, which FV-38 forbids by name. Its only advantage is that one place holds everything for working in order. It also forces in-place folds on Checks (2102 / 2417). Rank 2.

## 10. Anything better than all three?

Yes, a variant of C, not a new family: **C with a named Evidence index.**
- Add one link on Checks, in the line "5 of 8 hold at standard rigor … Evidence ›" (no height), opening "All evidence": a list of the seven pages, each row with its title, a one-line verdict and the checks it supports (what the chips do now). The pager "n of 7" then has a visible home, Drivers and What was tested get a Checks route, the audit and timing appear by name, and the chip row can go (C-F3).
- Rows with "›" stay as the in-context path. This keeps the round-3 board, adds no tab and no height to Checks.
- Cost: one more page, but a list at about one screen at 1440 and 390 and it is the same pattern as the thesis page's guard links.

## 11. Changes needed before it becomes a board

1. Verdicts on the audit (C-F1) and status on Checks for both audit and timing; decide who judges (founder decision below).
2. Name "Placebo and leakage" and "When data was known" on Checks (C-F2), and show the fold state at 390.
3. Add the evidence index or equivalent (section 10); drop "Next:" and either chips or pager.
4. Resolve Drivers' tab context (C-F5).
5. Draw: locked luck page, not-served evidence page, loading/error, 50-input paging, 10-fold Folds at 390, Pro audit.
6. One absence word; replace "Too costly to run" and "found"; gloss "p" and "keeps".
7. Touch: pager and chips ≥ 32-36 px, chips as one row, copy icon on hashes; give written spec for focus, history, aria, alt text for charts.
8. Re-measure in real code with real fixtures (≥ 8 folds, 6 timing groups) and put a number on every 390 page; the three within ±25 px of the limit are failing until proven otherwise.
9. Run the copy lint on the final strings.

## 12. Founder decisions the author missed

1. **Who judges the audit.** Today it says "Not judged yet". If the backend does not grade it, either it grades (Linear [Gap], shared data model per FV-38) or the page states the raw test result with an explicit "no verdict". Without this, beginners cannot read it.
2. **Does the audit and timing count in "5 of 8"?** The headline score is the Checks page's main claim; leaving the audit out means the headline is silent on leakage.
3. **What does the "Checks" tab mean** once it also holds evidence that is not a check (settings, drivers). Keep the name, or say "Checks and evidence".
4. **Does the evidence list belong to a page of its own** (the index in section 10) or is the "›" glyph enough? He should judge it by looking.
5. Author's own decisions 1-5 stand; decision 3 (Pro) matters more than stated, since the audit's only named entry sits in the locked card.

---

# C2 pass (second pass, same critic, fresh look at the C2 boards)

Viewed: C2a-checks (1440 light, 390 dark), C2a-leak (1440 light), C2b-leak (390 light), C2a-index (390 dark), C2-luck-locked (1440 light), the C2-states 390 dark sheet (b-checks, b-index, checks-pro, luck-locked, leak-notserved, loading, error, drivers-50), plus board source for strings. Not opened: C2 folds, calib, tested, timing, luck pages (judged from the report and sheets). Lengths not re-measured. Still a single critic.

## Verdict: endorse C2 for the founder, **yes-with-changes**

C2 fixes the structural problems (navigation rows, discoverability, states, touch). What remains is one cluster of severity-3 issues, all on the audit page's reading rules, and they need a founder decision before verdicts are drawn, not more layout work.

## Status of the earlier findings

| Finding | Status | Evidence |
|---|---|---|
| C-F1 no verdict on the audit | **Partly** | The backend check was done well (no verdict is served; placebo family is a [Gap]). Two variants is the right move. But the verdict rule drawn in (a) is inconsistent with its own rows, and (b)'s help text contradicts its drawing (S3-1). The caught state is the wrong one for this run (S3-2). |
| C-F2 audit and timing not named on Checks | **Mostly fixed** | "All evidence ›" in words on the tally line, and the two names under the guard row, at 1440 and at 390, outside the luck fold, and still present on Pro (checks-pro). The execution has problems (below, S2-1). |
| C-F3 three navigation rows | **Fixed** | Tabs plus one row ("‹ All evidence", "n of 7", ‹ ›). Chips and "Next:" gone. The index carries "Backs:" per row. |
| C-F4 length unproven | **Partly** | See "Lengths". Credible now because samples are at the backend maximum (8 tests, 6 groups, 10 folds) and long lists page. |
| C-F5 Drivers' tab context | **Fixed** | All seven pages under Checks, "‹ All evidence". Decision 8 still open and worth keeping. |
| C-F6 states | **Fixed, with two nits** | Locked luck page, not served (Being built at final size), loading, error with "Try again", 50-input paging are drawn. Nits: the locked panel on 1440 sits on top of content and cuts the label "Placebo" to "lacebo" and hides "Deflated Sharpe probability" values' labels half-way (cosmetic; sev 1-2). The error state shows the pager but only "‹ All evidence" and a panel, which is right. |
| C-F7 touch / a11y | **Mostly fixed** | Pager 34 px, back link 36 px, index rows ≥ 48 px, copy icons. Still sev 2: the two inline links on the guard row are 13 px text, adjacent, at 390, inside a row that is itself a link (nested links are invalid HTML and a poor target; S2-1). The spec text is good; the boards cannot prove it. |
| C-F8 copy | **Partly** | "Not run" and "Not known" replace five terms on most pages, but "Not recorded" survives on both Drivers boards (direction of each input). "Too costly to run" and "found" are gone; "Caught by the guard" is clear on its own but see S3-2. Two new problems below (S3-3, S2-3). |
| C-F9 Checks hosts non-checks | **Not fixed, now a decision** | Decision 8 in the report. Fine as drawn. |
| Removal test | **Fixed** | Duplicate stat gone; shared facts in group headings. |

## Remaining severity-3 findings

- **S3-1 (audit reading rule contradicts itself, both variants).** C2a-leak and C2b-leak, 1440 and 390.
  - Row "Scores shuffled across days": ring at 0.534, outside the chance band 0.476-0.528, p 0.008, verdict ✓.
  - Row "Outcome moved 10 sessions": ring at 0.503, inside the band, p 0.41, verdict ✓.
  - The same glyph (ring, "Under the test") and the same ✓ therefore mean "outside chance" in one row and "at chance" in the next. The gloss "p: share of shuffled draws that scored as high" cannot serve both directions.
  - Variant (b) says in its callout "Broken data should score at chance: the ring inside the band". Its first row draws the ring outside the band, one screen up. A reader following the instruction marks the first test as failed.
  - The lede says "A real result should fall apart under it", which is a third reading.
  - Fix: state per test which direction is good, or draw one ring meaning (score under the broken data) and put "as run" as the tick on every strip; the first row then must be re-checked against what the backend `observed` and `baseline` mean (I could not verify from here). Verdict rules are the founder's decision 7a; list them in the decision, not in the builder.
- **S3-2 (the sample state cannot occur for this run).** This run's horizon is 10 days (This run panel; "Outcome moved 10 sessions"). The report itself says `caught` is false by construction at horizons of 10 or more, and that state is not drawn. So the drawn "Caught by the guard ✓" is the state this run would not show, and the one it would show (not caught) is undrawn. In (a) that row would become ✕ or ○ by rule and the overall line would read as a failed audit; in (b) the beginner reads "not caught" as a leak. Fix: draw the horizon ≥ 10 state, with a one-line reason in reader terms ("Needs a horizon under 10 days"), and decide whether it is ○ Not run. Founder-visible: this changes what a typical run's audit looks like.
- **S3-3 (banned term).** C2a-leak: "Each verdict is the platform's, from the rules at standard rigor." The writer skill bans "platform" and self-reference as internal language; a breach of a banned term blocks. Replace with a reader fact ("Verdicts use standard rigor") or drop it; the "Standard rigor" the page names is already on Checks.

## Severity-2 findings

- **S2-1 (guard row at 390 and 1440).** The named links sit inside the "Inputs known before use" row, which is a link with "›". At 1440 the line wraps as "When data was known · Placebo and leakage · 4 / of 8 hold" with "Holds" aligned to the middle of a three-line block, so "Holds" and "4 of 8 hold" read as two verdicts for one row. At 390 the second link wraps. Better: give the audit its own row ("Placebo and leakage · 4 of 8 hold ›", one line, one target) and keep the guard row as it was; the height cost at 390 is about the same (+36-40 px), but there is no nested link and no wrap.
- **S2-2 (index copy).** "Backs:" is jargon. The "What drove it" row says "Backs: Opened from Features and Stocks in This run", which backs nothing. Use "Checks:" or "For:"; for Drivers write "Opened from This run". The status lines mix glyph families (✓ − and ●) because guards use ●; that is the round-3 mark and acceptable.
- **S2-3 (prose budget).** (b) callout is 31 words plus the 15-word lede in the first viewport = 46 words of prose against ≤40 per screen; (a) is 11 + 15. The glossary line at the bottom (21 words) falls in a later viewport at 1440 but not at 390's scale of one screen per ~850 px. Cut the callout to one sentence: "No verdict is given for these tests." and let the ring and band gloss live in the legend.
- **S2-4 (Not recorded).** Two Drivers boards still say "Not recorded" for the missing direction. Use "Not known" (the report says one word per reason).
- **S2-5 (state nits).** Locked panel overlays and cuts labels (see C-F6). Error state is fine.

## The new copy under vesconte-ui-writer

- "Caught by the guard": clear, same word as the Guards card; fine once S3-2 is solved. Avoid "Not caught by the guard" as a status.
- "Not run" / "Not known": correct and consistent, except S2-4.
- Glosses "p: share of shuffled draws that scored as high. Kept: share of the skill above chance left after the delay." Each ≤ 20 words and are the reader's words; but "p" gloss is wrong for the row with p 0.41 (S3-1).
- "Skill kept, 0 to 100%" label with the bar: good, replaces "keeps 83%".
- Titles/ledes unchanged and in budget. Lint not run (boards).

## Touch targets

Pager 34 px and back link 36 px are acceptable (above 24, below 44; the whole row is the target at 390 on the index at ≥ 48). Check rows ~30 px as on the round-3 board, with the report's own condition "must reach 32 px on a phone; builder must check". Not drawn at 390 with a 44 px minimum; leave as decision for the founder only if he reads FV rules that way (no founder rule on touch size found).

## The All evidence index

Works: one screen at 1440 and at 390 (1646, −54), every page named, status line, "Backs:" (S2-2), 48 px rows. It gives "n of 7" a home and names the audit and timing. The status line shows one check, not the page's own state (When data was known shows the guard "Holds"). Acceptable, but say in the row what the status is ("Guard: Holds"). One more wrinkle: the index is reached from Checks, but there is no link from the index to the individual run's This run settings; fine.

## Lengths

- **Checks at 390, +51.** Of this, +15 is the drawn round-3 Checks (the app's own worst was measured 1673) and +36 is the two-line guard row. The honest reading is "about 1.5% over the founder's own rule", but the founder set the limit; it is his call (decision 6). With S2-1 (own row) the cost stays near +40, so option (i) stands; option (iii) (names in the fold label) is the one to avoid, since it hides the names behind a fold on a phone, which is what C-F2 was about.
- **Four pages inside the ±25 px error** (leak (a) −3, leak (b) −19, timing −20, drivers-50 −19). The samples are at the backend maximum, so these are credible upper bounds, not the lucky case. They still count as "unproven" until code. Drivers-50 and the 1,000-stock "Which stocks" are bounded only by the paging rule.
- Everything else at 390 has ≥ 50 px of margin, and 1440 passes everywhere.

## Founder decisions in §9: what I would rephrase or add

- **7 (who judges the audit):** keep, but add the fact that decides it: the backend serves **no** verdict today and the platform must set per-test rules; and add the new sub-question from S3-2 (a run with a horizon of 10 days or more cannot catch the planted input). The founder cannot decide 7a without seeing a real row of (a) for the horizon-10 case.
- **6:** rephrase as "Checks on a phone: one row longer for the audit, about 40 px past the 1700 limit. Accept, or drop the audit row on phones?" Drop options (ii)/(iii) unless he prefers; they hide the names.
- **8:** keep.
- **9:** keep; the example "Placebo and leakage · 4 of 8 hold" already shows the right form.
- **10:** rephrase: "Is 'All evidence ›' in words on the tally line enough, or must each check row say it opens evidence?" It is a question to answer by looking at C2a-checks 1440, where it reads clearly.
- **New decision A:** what the audit's rings and bands mean when the test result is "good" for each test (ring inside the band is good for a broken-data test; for the real-skill test the real score outside the band is good). One rule per test, set by the founder or the check contract, and drawn on one legend.
- **New decision B:** whether a **not-caught planted input at horizon ≥ 10** (the usual run) counts as ○ Not run or as ✕. It changes what most runs show.

## Summary for the founder sheet

Ranking unchanged: C2 > B > A. C2 is ready to show the founder once S3-1, S3-2 and S3-3 are redrawn (they are about three boards: leak (a), leak (b) and the horizon-10 state), S2-1's separate audit row is tried on Checks, and the two copy nits are fixed. No other severity-3 remains.
