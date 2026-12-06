# Critique: Checks after FV-41 (boards from gen4.py, section 11)

Single critic, first pass. Not the builder of these boards. Read-only. Captures read: sheets F-phone/desk/widths, C2a/C2b/pro/capped/tally-states at 1440, P4-open-holdup, P4-pro-luck-open, P4-arrive-guard at 320/390, plus rendered heights in measure.json. Backend read: finance-backend 7187a19 (`model_lab_checks.py`, `model_lab_plan_gate.py`, `model_lab_detail.py`, `model_lab_api.py` 1215-1330). Frontoffice `results-view.ts` (wave1b) for `isLuckRow`.
Not verified: dark 375/360 pixels beyond the sheets; real focus behaviour (static boards); the 1440 dark boards.

## Verdict: NO-GO until F1 and F2 are fixed on the boards. Everything else is buildable as drawn, with the specs below.

## Verification of the twelve "Board changes before build"

| # | Item | Result |
|---|---|---|
| 1 | Tally: three stats, second line, caption, "5 of 8" gone | Done. Counts reconcile with rows (see below). |
| 2 | "Stress tests" wording | Done (tally, card sub-line, names). |
| 3 | Sample consistency / capped state | Done for Checks boards: v1 kept in header and side panel; capped drawn on v14 with the line. Base = first variant name (`names[0]`) matches backend `picked_after_results(base=names[0])`. Evidence boards still say v14 (F5). |
| 4 | Guards sub-line and rule above audit | Done. |
| 5 | Placebo one value in two places | Done: "3 of 5 hold" with the unclear glyph in Luck and Guards. |
| 6 | Tally states | Drawn, but the guard-fails state exists only as a tally strip (F2, F6). |
| 7 | P4 boards, four widths, light/dark | Done (all closed, five open, Pro open, arrival). |
| 8 | Lengths | Done and they reconcile with measure.json and PNG heights (1370/1445/1462/1605 etc.). Worst realistic state not measured (F2). |
| 9 | No stat wraps | Done: three columns at 390, three rows at 375/360/320. Cost: about 75 px. |
| 10 | 44 px rows in open lines | Done (CSS `min-height:44px`; visible in P4 boards). |
| 11 | P2 boards off the sheet, sentence corrected | Done. |
| 12 | Accessible names | Written, with two gaps (F7). |

Tally reconciliation (counted from the rows drawn):
- Claims: hold-up card ✓ − ✓, luck card ✓ −: 3 hold, 2 unclear, 5 total. Matches "3 of 5 · − 2".
- Stress tests: ✕ ✕ ✓ ✕ −: 1 hold, 3 do not hold, 1 unclear. Matches "1 of 5 · ✕3 − 1". Five checks is the right count for standard rigor in the backend (`RIGOR_STRESS['standard']` = costs_x2, one_day_late, break_even_cost, each_sub_period, skill_positive_per_fold).
- Guards: six rows, all ✓. Matches "6 of 6". The audit row is outside the count, as designed.
- Capped: five claims, all unclear, "0 of 5 · − 5". Correct under `cap_picked_after_results`.
- Pro: see F1. Quick, thorough, not-run and older-run states reconcile with their own rows.

## Findings (3 blocks building)

**F1 · severity 3 · Pro tally and Pro cards do not match what the backend serves for this sample.**
Where: C2-checks-pro at 1440 and 390 (tally "2 of 3 · − 1 · 2 locked"; hold-up card still draws "Beats base rate"). Also C2a at every width (the card lists 3 claims).
Gap: `skill_above_base_rate` gets a hurdle from the trial count (`_skill_hurdle`: trials >= 2 gives `hurdle_source: best_of_n_by_chance`). `is_luck_row` treats that as a luck row, and `withhold_luck_checks` removes it below the internal plan. The sample is "Set of 27", so its trial count is far above 1. On Pro the claim family would therefore be 2 checks (Ahead after costs, Calibrated), not 3, with three withheld. Frontoffice `holdUpLines` also moves such a row out of "Does it hold up?" and into "Could it be luck?" on the internal plan too. Fable's own text says "2 when the ledger raised the bar" but the board draws the 3-claim case on a 27-variant set.
Fix: either (a) make the sample honest: Pro tally "2 of 2 · 3 locked", hold-up card sub-line "2 claims, then 5 stress tests", Beats base rate moved to the Luck card (locked on Pro, with its served value shown as a locked row), and on the internal board the hold-up card "2 claims", Luck card three claims; or (b) keep the current rows and state in the board that the sample run has a single trial. Option (a) is better because the 27-variant sample is the common case. In both cases add one tally state "ledger raised the bar" so the moving denominator is drawn once.

**F2 · severity 3 · The worst realistic state is not measured and likely breaks FV-35 at 320.**
Where: C2-tally-states, warning case at 320 (the warning box is about 80 px tall plus a 12 px margin). Reads against measure.json: C2a closed at 320 = 1605, capped = 1648.
Gap: a failed guard adds the warning (about 90 to 100 px at 320) and a second line under Guards. That gives about 1700 to 1710 for the sample and about 1750 when capped and failed. These are my estimates, not renders. The author reports "every closed board fits" but only for states without the guard warning, which is the state a reader most needs. The report also lists the full failed-guard page as not done.
Fix: draw one full page with a failed guard (✕ in the Guards card, 5 of 6 · ✕1, the line "Guards" showing "5 of 6 hold ✕ 1" closed), light and dark, at the four widths, and report scrollHeight. To make room: put "All evidence ›" on the caption row (it takes its own row at 320 today) and let the glyph key sit on one row (it wraps with "Not run" orphaned at 390 and 320). That is about 50 px. If still over, make the warning one line below 380 with the guard name in the link ("See Costs charged ›").

## Findings (2, fix before the founder sheet)

**F3 · severity 2 · Placebo on Pro: the author's open point resolves in favour of the board, but the rule is accidental.**
Answer: `leakage_audit` (the placebo, permutation, delay and planted-input tests) is built in `model_lab_detail.variant_detail` and is not in `MINIMUM_PLAN`. No block gates it. For Pro (`statistics_allowed` true) it is served in full, including the p value. So "Placebo and leakage" visible on Pro is correct today. `check_families.placebo` is null (`not_built`), and `withhold_luck_checks` only loops claim and stress, so a future placebo family would also reach Pro, but nothing says that is intended. Two follow-ups: (1) the gate's docstring says the luck block is internal while a permutation test of luck sits open beside a "Locked · plan" card; the founder should see that once. (2) For a Free viewer, the `not statistics_allowed` branch nulls intervals, chance line and check families but leaves `leakage_audit` in the body: real values reach a plan the page locks (skill section 1, locked previews). Backend, not a board change.
Fix: add `leakage_audit` and the future placebo family to `plan_gate.MINIMUM_PLAN` explicitly (Pro, per this board), null `leakage_audit` for Free, and add a test. Write the Pro decision in the board spec.

**F4 · severity 2 · Desktop Pro drops content the phone has.**
Where: C2-checks-pro 1440 (Luck card) against P4-pro-luck-open 390.
Gap: phone shows "Locked · plan. See how far chance alone gets, on the internal plan." with "See plans"; desktop omits it to stay under 1800 (1819 otherwise). FV-40 allows different layouts but not less on the larger screen, and FV-37 wants the locked card at full size with its prompt.
Fix: put the pill and "See plans" in the card header row (replacing the "2 claims, then ..." sub-line, which is wrong on Pro anyway) so the height does not change.

**F5 · severity 2 · Evidence boards contradict the Checks tab.**
The evidence boards say "Variant 14 of 27 kept" while Checks now says v1. A reader who opens "Placebo and leakage" from a v1 Checks row lands on a page labelled v14. It is a real inconsistency, not cosmetic: the same run, two kept variants, and the numbers on the evidence page are v14's. Fix: regenerate all C2 evidence boards with the same header, and check their values against the rows on Checks (placebo 3 of 5, the claim values). If v14 values are kept, they must read as the capped page, and the arrival link from Checks v1 must not lead to them.

**F6 · severity 2 · Under stress line summary claims a count the card does not draw.**
Where: "Under stress / Stress tests 1 of 5 hold" (all P4 boards), against the open card, which draws six scenarios (As run, Costs x2, One day late, three thirds) with no hold glyphs. The five stress checks live in "Does it hold up?". The summary points a reader at the wrong card. Fix: summary of Under stress = what the card draws ("Worst: One day late -1.5 pts" or "5 of 6 below the benchmark"), and let the count stay in the hold-up line; or add a link "Stress tests: 1 of 5 hold" to the hold-up line. Keep "one object, one home".

**F7 · severity 2 · Phone behaviour specs missing.**
- Arrival: the spec says the line opens and the row is marked, but not where focus goes, how the row scrolls into view under the sticky header, or what is announced. Fix: focus moves to the row link, `scroll-margin-top` clears the header, the line button keeps `aria-expanded=true`.
- The tally stats link to "the first row": on phone that is inside the closed Hold up line (claims, stress) or the Guards line. The spec should say the link opens that line.
- Accessible names: the line name is an aria-label that overrides the visible summary. Visible text starts with the title, so label-in-name holds, but build it as button text with the words for the glyphs rather than a replacement label where possible. Locked rows on Pro need "locked on your plan" in their names (the Luck line says it; the rows do not).
- "All evidence ›" and "27 variants" are text links well under 44 px. Give them a 44 px target (padding) on phones.

## Findings (1, notes)

- F8 · "Outside the counts" (Luck sub-line) is internal language. Use "then 3 not counted".
- F9 · The Hold-out closed summary "Not used in this run" and the open card "Tested · Sealed 12 months" read as a contradiction (pre-existing wording). Use "Sealed, not opened" for the line.
- F10 · At 390 the Claims stat's second line is "− 2" with no word; a beginner needs the key, which is on screen. Acceptable.
- Colour: red only on ✕ and the warning edge, amber only on the picked-after line and the Kept ring. Consistent with FV-35. Copy budgets: line summaries are short; no breach seen (no counting tool run).

## Phone lines, checked

- Readable closed and open: yes. Summaries stay visible while open (P4-open-holdup, arrive-guard). Summary wraps rather than truncates.
- 44 px: lines and rows yes.
- Semantics: boards draw `h3 > a[role=button]`; the spec requires a real `button` with `aria-expanded` and `aria-controls`. Fine as a spec, must be a build test.
- No content dropped: every desktop row, base-rate lines and the Hold-out action are inside the lines; Pro plan prompt only on phone (F4).
- Lengths closed: 1370/1445/1462/1605 (C2a), capped 1395/1469/1487/1648, Pro 1351/1445/1462/1586: all under 1700. With a failed guard unmeasured (F2).

## Fixes in order

1. F1 and F2 (blocking). 2. F5, F3, F4, F6, F7 together in one redraw. 3. Notes.

GO / NO-GO: **NO-GO** for building the Checks tab from these boards until F1 and F2 are corrected. The tally design, the phone lines and the Placebo-on-Pro choice are sound; the remaining problems are small and mostly in the sample data and one unmeasured state. Approximate token use: about 90k.
