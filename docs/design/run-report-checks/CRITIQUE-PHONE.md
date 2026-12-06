# Critique: phone layouts for Checks and evidence pages (C2, FV-40)

Critic: separate pass, read-only, fresh context, single critic, first pass. Method: vesconte-ui-critic (info inventory, chart legibility, measurements, IA, contract truth). Source: boards and PNGs in this folder, `gen3.py`, `measure.json`, and my own re-measurement (Playwright, `/tmp/claude-0/s/804574487318/scratchpad/crit/m.js`) at 390/375/360/320, light. Nothing was edited. All values are the boards' sample values. Cost: about 14 tool calls, about 90k tokens.

Governing rule: FV-40 (phone may differ, must carry the same information; a limit is met by re-laying, never by dropping).

## Verdict per option

| Option | Verdict | One line |
|---|---|---|
| P1 Re-laid tiles + one fold | PASS with changes, but fails the length limit below 390 | Only option where every Hold-up and Guards verdict is in one scroll. Measured 1679 / 1679 / 1799 / 1974 at 390 / 375 / 360 / 320 (limit 1700), so it breaks FV-35 on most real phones. |
| **P2 Segments** | **PASS with changes (recommended)** | Fits at every width (re-measured 1456 / 1456 / 1507 / 1608; Guards 1333 / 1333 / 1385 / 1526). Needs per-segment counts, bigger targets, and the three undrawn segments drawn. |
| P3 Sideways row | BLOCK-lean (rank last) | Hidden cards, a low-contrast pager, and a vertical-scroll conflict. It saves less than P2. |

Evidence pages (P1 forms): audit (a/b) PASS with a sev-3 fix; timing PASS with a sev-2 data-dependence fix; folds PASS with sev-2 fixes; index unchanged, PASS.

## Item-by-item inventory vs the 1440 boards

Checks (C2a-checks 1440 against P1, P2, P3):
- Tally "5 of 8", glyph key, "All evidence ›": kept in all three.
- Does it hold up? (8 rows with values, base rate, per-step rates, "Claims judged on the test periods"): kept in all three. P1 tiles keep name, value and ›; the base-rate lines are kept.
- Under stress (bars, scale -2 to +2), Could it be luck? (5 rows), Hold-out (sealed bar, "Test with hold-out"): P1 in a fold (undrawn open). P2 in segments **Stress, Luck, Hold-out, which have no board**; only Hold up and Guards are drawn. P3 in cards 2 to 4, seen only as a cut-off peek. So the "no information dropped" claim for these three cards is **unverified, not shown to be false** (sev 2).
- Guards (6 rows plus "Placebo and leakage 3 of 5 hold"): kept in P1, P2-Guards, P3.

Placebo and leakage (C2a-leak 1440 against P1-leak-a/b 390):
- Kept: status line, lede, legend (three keys), group headings with rows/folds/draws, p gloss, axis ticks, three strips with score, p, seed and band, "Not run" pill, every rule line, delay AUC and Kept %, horizon verdict, planted-row name, state, 0.912 and reason, "no p".
- **Dropped: "seed 1706" on the planted-input row.** `gen3.py`/board CSS has `.test2.pl .facts{display:none}` inside the phone media query. It is in the DOM but invisible (verified in the PNG and HTML). This is sev 3 under FV-40.
- Changed form: four delay bars become a column chart with the same values (AUC, %, sessions, horizon). The "Skill kept, 0 to 100%" axis caption becomes "Skill above chance kept". No value is lost.

When data was known (P1-timing 1440 against 390):
- Kept in the table: the six groups, counts, sources, Published values.
- Re-formed: six identical per-group tracks become one shared track (see T-1).
- Everything else (8 contract facts, "Bars read", "Counted in", five moments, Sources list, "Published" legend mark) is behind "How the times were set", **which is never drawn open**. Not shown, so not verified (sev 2).

Folds and rows: all 10 folds' in and out AUC are in the dumbbells; learned, tested, rows in/out, accuracy, base rate in → out and the AUC gap are in the sideways table. Kept. "Show all 10 folds" is gone, which is good.

All evidence index: unchanged.

## Ranked issues

| # | Sev | Where | Finding | Concrete fix |
|---|---|---|---|---|
| 1 | 3 | P1-leak-a/b, planted row | "seed 1706" is hidden on the phone only (`.test2.pl .facts{display:none}`). FV-40 says content is never dropped. It is the one row the seed-reproducibility facts skip. | Remove the rule and show "seed 1706" on its own line (+~16 px; the page has 6 px at 390, so see #4: trim elsewhere, for example by merging the reason line, not by hiding data). |
| 2 | 2 | P2 (all) | **Where a "Does not hold" sits is not findable.** The tally "5 of 8" is the only cross-segment signal. It does not tell the reader which of the four hidden segments hold a ✕ or ○. A failed Guard (the most serious verdict) is invisible while the default segment is Hold up. | Give each segment a second line with its count, and a ✕ mark when it holds one. Two-line segment of about 48 px (label 12 px, count 11 px mono). Fits at 320 (segments are 56 px wide, "3 of 8" is about 38 px). See "Counts" below. |
| 3 | 2 | Checks tally, all three options | "5 of 8 hold" does not reconcile with the page. The Hold-up card alone shows 3 ✓, 2 −, 3 ✕ (8 rows); the whole page has 13 verdict rows with 5 ✓. P2 puts the "5 of 8" directly above an 8-row card showing 3 ✓. Inherited from the round-3 board, but P2 makes it prominent. | Define the denominator (for example "5 of 13 hold, 3 do not, 3 unclear, 2 not run") in the data and make the board's sample consistent. In the build, compute it from the same rows. |
| 4 | 2 | P1 pages, 375 and below | The audit-a page re-measures 1728 at 375 (+28), 1789 at 360, 2002 at 320. Folds 1710 at 375 (+10). The author states 390 is the spec, but 375 is common. P1-checks is 1799 at 360. The margin at 390 is only 6 to 14 px. | Use the author's own fallback now: draw the three Chance tests on one shared strip axis. Move seed/band under one group line. Folds: keep the chart, move "Rows at each step" fold to a link. |
| 5 | 2 | P2 | Segment hit area is 32 px high (pill 40 px), pager 34 px, back link 36 px, check rows about 32 px, "All evidence ›" and "27 variants" text links about 18 px. Under the 44 px target requested; at or above the 24 px WCAG 2.2 floor except the two text links. | Segments min-height 40 (two-line 48), pager 44, back 44, text links padded to 44 vertical. P2 has 244 px spare. |
| 6 | 2 | P2 | Stress, Luck, Hold-out segments are undrawn; no measurement for the longest segment. "Fits at every width" is shown for two of five. Luck on Pro (locked panel) is also undrawn on the phone. | Draw and measure all five, plus Luck-locked. |
| 7 | 2 | P2, IA (critic H.1) | On a phone the page now has three control rows above the content: tab row, "27 variants" link row, then the segmented control. By the rule (three rows of any style), that is sev 3 literally; I rate 2 because the segments change the content right beneath them, as H.6 asks, and "27 variants" is a link, not tabs. | Move "27 variants" into the tab row's end or under the tally; or keep and accept. Founder judges. |
| 8 | 2 | T-1, timing phone | One shared track "All 19 inputs: measured 0, used +1, traded +2" assumes every group has the same moments. The desktop draws a track per group, which is the only way to show a group that differs (for example a filing published late). The sample has six identical groups, so the phone form is correct for the sample, but nothing in the contract shows this is always so. Also the "Published" mark is not on the track, and "+1 session" (published) uses the same +1 as "Used" and is unexplained. | Draw the shared track only when all groups agree; otherwise per-group mini tracks. Add a published marker (dashed) to the shared track and the key "Published, session after measured". |
| 9 | 2 | Phone copy vs desktop | The phone restores longer rule sentences ("a trailing input keeps some skill; an input that reads the future keeps almost none", the 23-word planted reason). Phone leak-a carries about 90 words of prose; the report's own rule is under 40 per page, and the planted reason alone exceeds the 20-word line budget. A page may differ in layout but should not carry more words than the budgeted desktop. | Use the desktop wording on the phone (14 and 15 words). The freed height also helps #1 and #4. |
| 10 | 2 | P3 | Inactive pager dots use `--line` (light #D3D8DF on #F9FAFA about 1.3:1; dark #2A3444 on #0F1620 about 1.4:1): fail 3:1. Cards 2 to 5 are a cut-off peek; text such as "Under…", "Points a…" is truncated. Horizontal swipe inside Lenis needs QA. Heights follow the tallest card (empty space). | Do not choose P3. If kept: dots in `--muted`, and snap with a 2-card-high estimate. |
| 11 | 1 | Folds chart | Legend: In sample = hollow, Out = filled. On the chart the hollow ring (in) sits on the right, filled (out) on the left. The values read "0.614 → 0.516" (in → out) but the dots run right to left. Correct, but the arrow contradicts the picture. Tick labels (0.48, 0.57, 0.66) are not centred on their ticks. | Title: "AUC on each fold: in (○) and out (●)", or flip the axis. Centre ticks; add a tick at 0.50. |
| 12 | 1 | Folds table | Sideways table: pinned fold column and a "Scroll sideways ›" caption are there (good), but the Tested column ends flush at the right edge, so no next column peeks; the fade is the only cue and it never goes away at the end of the scroll. Header "Learned from Dec 4, 2025" with "to Feb 3, 2026" cells reads oddly. | Narrow the Tested column so the next column's first characters peek; show the fade only while more content remains; header "Learned: from Dec 4, 2025 to". |
| 13 | 1 | Delay chart | Categorical x (1, 5, 10, 20) with equal spacing: fine, but unsaid. The ✓ sits by the "10" label, so it reads as "10 passed". No y ticks (bars carry %: ok). | Put "✓ keeps some skill" under the horizon column; add "(not to scale)". |
| 14 | 1 | Wording | "Sound:" reads as audio or "fine" to a beginner; "AUC", "Hold-out", "Unclear", "hold at standard rigor", "Rank correlation" are never glossed on the phone. P2 segment names (Hold up, Luck) differ from card titles (Does it hold up?, Could it be luck?): two names for one thing. Guards use ● for Holds while the key says ✓ (inherited from the board). | "Sound" to "A good run shows:". Add one gloss on first use of AUC ("AUC 0.5 is a coin toss"). Segment label = card title's first words (Hold up, Luck stays; show title inside card). Use ✓ in Guards. |
| 15 | 1 | Tab row at 320 | The 320 tab row needs 299 and has 288, so it scrolls with the active tab ("Checks", last) partly clipped by 11 px (measured; the report says no overflow, which is true for the page, not for the row). | Reduce the tab gap to 12 px at 320 (the report's own B-F2 fix). |

## Q2: which Checks option, and the P2 tally

- **Best for skimming verdicts:** P1, because the Hold-up and Guards verdicts (14 rows) are in one scroll. **Best for working with evidence:** P2 or P1 equally (every row links to its page). P1 fails the length limit on 360 and 320 phones, and P1 keeps a fold that hides three verdict cards.
- **The author's P2 recommendation is right** only if the reader can tell where a ✕ is. As drawn, "5 of 8 hold" plus five labels is not enough: Stress, Luck and Hold-out give no sign. The default (Hold up) hides the Guards ✕ case.
- **Counts fit.** At 320 each segment is 56 px wide. Proposed second line (11 px mono):
  - Hold up: `3 of 8`
  - Stress: `6 cases` (no verdict glyphs in this card)
  - Luck: `2 of 5`
  - Hold-out: `Not run` (or `Sealed 12 mo`)
  - Guards: `6 of 6` (and `✕ 1` when a guard fails)
  - Add a ✕ before the count when the segment holds any "Does not hold" (never colour alone).
  - Segment height 48 px, which also solves the touch target. Cost about 16 px; P2 has 244 px spare.

## Q3: evidence pages

- **Delay column chart.** Readable at 390 light and dark. Correct: bars are 0 to 100% in a box, with % above and AUC below. Verdict mark only on the horizon column. Colour: ink only. Fine, see #13.
- **Timing.** The shared track is readable and clean. Contrast is fine (dark muted #A9B0BB on #172130 about 7:1; light muted #566173 on white about 6.4:1). See #8.
- **Folds small multiples.** Correct (I checked 0.516 at 0.48 + 0.036 scale position; 0.614 likewise; 0.50 dashed line right). Rows are 20 px, not interactive. See #11, #12. The table region is focusable with `aria-label` (good).
- **Identity:** no new hues; ink and the family mark only. OK.

## Q4: length claims

- I reproduced every length (see table). 390 numbers are exact; the 375/360/320 numbers in §10 match my run (the boards have no saved measurement for them: add them to `measure.json`).
- Counting: unselected segments, closed folds and off-screen cards "count as on the page" is the FV-35 spec's reading (closed). It is defensible, but it flatters P2 and P3: P2's total content (all five cards) is far over 1700. The founder should be told the rule once. The "Runs · Beat a benchmark · This run" fold is excluded as chrome; that is consistent with round 3.
- "At most one disclosure per page": P2 and P3 have zero folds on Checks but add a switch; P1 has one fold plus the chrome fold.

## Q5: wording and contradictions

See #3 (tally), #9 (phone prose over budget), #14 (jargon, two names). No contradiction between the phone and desktop pages beyond those; the timing phone lede matches desktop.

## Recommendation

1. **Choose P2**, with: per-segment two-line counts and ✕ marks (#2), the five segments drawn and measured (#6), 44 px targets (#5), the tally reconciled (#3).
2. Evidence pages: unhide the planted-row seed (#1), restore desktop wording on the phone (#9), and use the shared-axis audit fallback to recover height (#4); make the shared timing track conditional (#8).
3. Not decided by me: "27 variants" row placement (#7), P1 as the alternative for a founder who wants all verdicts in one scroll.

Single removal that most improves the page: the P3 option (a sideways row on a page that already has a segmented switch available).

Open sev-3 count: 1 (#1). Everything else is sev 2 or lower. Not independent of the boards' author's data (sample values).
