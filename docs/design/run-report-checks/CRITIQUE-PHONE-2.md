# Critique 2: phone layouts after fixes (P2 Checks, evidence pages)

Single critic, second pass, read-only, fresh context. Method: vesconte-ui-critic. Evidence: the sheets and single PNGs named in the brief (light and dark, 390 and the widths sheet), `gen3.py`, `FABLE-DECISION.md`, `finance-backend/app/model_lab_checks.py` and `model_lab_envelope.py`. I did not re-measure heights; I used the author's figures, which agree with the width sheet labels. Governing: FV-35, FV-40.

## A. First-critique issues (sev 3 and 2)

| # | First sev | Status | Evidence |
|---|---|---|---|
| 1 (seed 1706 hidden) | 3 | **Fixed in intent, not verifiable.** | The `display:none` is gone. But the planted input is now a closed fold, and `gen3.py` (lines 258-263) replaces the whole planted group with a `foldline` that has no body. No board draws it open, so "the planted seed and score are inside that fold" is unshown. Draw it open (see N1). |
| 2 (where a failure sits) | 2 | **Fixed for Hold up and Luck, with a new a11y gap.** | Second line is drawn on every segment and reads at 390 in both themes. See N2 for the accessible name and size. |
| 3 (tally does not reconcile) | 2 | **Fixed.** | Verified against the backend (see B). |
| 4 (length below 390) | 2 | **Partly fixed.** | The audit page is 1667 at 390, 375 (limit 1700), 1684 at 360. At 320 it is 1859. See N6. P1-checks is now 1809 at 390 and is over limit. |
| 5 (touch targets) | 2 | **Fixed** per the author (44 px). I saw the larger pager, back link and segment pill. Not measured by me. |
| 6 (three segments undrawn) | 2 | **Fixed.** Stress, Luck, Luck-locked, Hold-out and Guards are all drawn, 1281 to 1540 at 390. |
| 7 ("27 variants" row, three control rows) | 2 | **Not fixed, declared unchanged.** Tabs, "27 variants" link row and the segmented control still stack. Founder's call, as before. |
| 8 (shared timing track assumed) | 2 | **Fixed.** Per-group mini tracks when groups differ, shared track only when all agree (board timing-same). Published is a dashed halo. "Not known" is written. |
| 9 (phone prose over budget) | 2 | **Fixed** for the audit (desktop wording, planted sentence gone). Leak-a still has a legend line and gloss, acceptable. |
| 10 (P3 pager contrast) | 2 | **Moot.** P3 is out of the founder sheet. |
| 11-15 (sev 1) | 1 | Folds: Out/In columns and centred ticks seen, fixed. "Sound" fixed (see E). Guards use ✓, fixed. Tab row at 320 fixed per author. |

## B. Tally "3 of 5 claims hold · 1 of 5 stress checks hold · 6 of 6 guards hold" (new change 1)

**Correct against the backend.**
- `CLAIM_CHECKS` = 3 v1 claims + `skill_above_base_rate` + `calibrated` = 5.
- `RIGOR_STRESS['standard']` = costs_x2, one_day_late, break_even_cost, each_sub_period + `skill_positive_per_fold` = 5. `other_seeds_agree` is thorough only, so it is outside the count.
- `guard_checks` lists 6 guards.
- The docstring says counts never cross families. Placebo is its own family and is not summed.
- I checked the sample: claims ✓ Ahead, Calibrated, Sharpe = 3 of 5. Stress ✓ Break-even = 1 of 5. Both match the rows drawn.

**Readable for a beginner: partly.**
- The numbers are legible and the family split is honest.
- "Claims", "stress checks", "guards" and "family" are unglossed internal terms. "Each family counted apart" is internal language (H2).
- Copy budgets: three stat tiles of 3 words, one line of 6 words. Within budget.
- Sev 2 fix: "Each group counted on its own". Keep "claims / stress checks / guards" only if the card titles use the same words (they say "Does it hold up?", "Under stress", "Could it be luck?", so there are two names for one thing).

## C. State glyphs in segments "✕ − ✓" (new change 2)

Order and idea are right: worst first, never a cross-family sum. Problems:
1. **Accessible name drops the states (sev 2).** `gen3.py` sets `aria-label="Does it hold up?"`, which replaces the segment's content. A screen reader hears the title and none of the glyphs, so the signal "something here does not hold" is sighted-only. Fix: `aria-label="Hold up: includes a check that does not hold, one unclear, one holds"`, built from the glyph set, with no numbers across families.
2. **Glyph size (sev 1-2).** The glyphs are about 10 px, and in the 390 crop − and ○ are near-invisible beside ✕. Only ✕ takes colour; it also has a distinct shape, so it is not colour-only. Fix: 13 px, 6 px gap, and align the second line (Luck's label sits 2 px higher than its neighbours).
3. **A glyph with no source (sev 2).** Luck shows "− ○ ✓". The ✓ comes from the Placebo row, which is outside the counts, and which on its own page is "3 of 5 hold · 1 unclear · 1 not run". A ✓ for a family with an unclear and a not-run is optimistic. The same ✓ marks the Guards row "Placebo and leakage · 3 of 5 hold". Fix: mark that row with its worst state (−), or no mark, and drop that glyph from the Luck set.
4. **"6 cases" on Stress against "1 of 5 stress checks hold" in the tally (sev 2).** Two different numbers for one thing (the six cases include "As run", which is not a check). Fix: the Stress sub-line "1 of 5 hold" (single family, so a count is allowed), and keep "As run" as a bar label.

## D. Audit page (new changes 3 and 4)

**Planted input as the page's one fold (new change 3).** It hides no verdict: the label carries "✓ Planted input · caught by the guard", and the status line counts it. It hides the evidence (score 0.912, seed, reason, per-horizon detail), and the fold body is not drawn (N1). Desktop shows the planted row open, so phone differs by disclosure only, which FV-40 allows if the body exists. Also: the fold label does not say at which horizons. Decision 2 says "caught at every horizon", so the label should say it.

**Verdicts vs FABLE-DECISION Decision 2 (new change 4).**
- Five checks: permutation ✓ (test 1), shuffled labels not run ○ (test 2), shifted label ✓ (test 3), input delay −, planted ✓. Status "3 of 5 hold · 1 unclear · 1 not run" matches.
- Delay: 26% at the horizon (10), below 0.5, shows "−" Unclear on the bar. Correct; the decision says it is never Does not hold. The 83/53/26/12 bars are consistent.
- Planted: ✓ caught. Matches "caught at every horizon after the guard fix".
- Wording gap (sev 1): the page shows "−" but never says why (the decision's reason `skill_lost_under_delay`). Add "Below half, unclear" next to the bar. The "Not run" for test 2 is stated, no reason; the decision lists engine reasons, so add the reason if served.
- Test 1 and 3 numbering vs the chance strips: test 1 shows the "As run" bar hidden behind the circle, which is hard to read at 390. Sev 1.

## E. Wording (new change 5)

- "Good run:" is better than "Sound:". It is used as a lead-in to the criterion ("Good run: right of the band, small p"). Fine for a beginner. "p", "band" and "small p" are still unglossed (the footer "p: share of shuffled draws as high or higher" helps).
- "AUC 0.50, a coin toss" works and is the right gloss, but it sits as a legend key with a dashed mark, wrapped alone on a second line, so it reads as an orphan. Put it on the Chance group heading line: "AUC 0.50 is a coin toss". Sev 1.

## F. Widths below 390 (new change 6)

Measured by the author, confirmed against the width sheet labels:
- Over 1700 at 320 only: Hold up 1726 (+26), audit-a 1859 (+159), audit-b 1866, folds 1769, index 1770, timing 1749.
- At 360 all are within limit. 375 and 390 are within limit.
- No horizontal overflow is shown, and nothing is dropped (wrapping only).

Verdict: not a blocker. 320 is a floor, and the cause is wrapping, not content. FV-35's limit is "about one screen plus one fold" so a +26 is within spirit. **But the audit page at 320 (+159, about 9%) is sev 2**, because it is the page where the heaviest content sits. Fix after N1: let the three Chance rows share one line "name, score" and put p, seed and band in a single mono line (saves about 90 px at 320). Report the 320 numbers to the founder in the sheet, once. Also: P1-checks is now over the limit at 390 (1809), so drop it from the founder sheet; the author already calls it an alternative.

## New issues

| # | Sev | Where | Issue | Fix |
|---|---|---|---|---|
| N1 | 2 | Audit, planted fold | Fold body never drawn (and not generated). Cannot verify seed, score 0.912, reason, per-horizon rows survive on the phone. | Draw the fold open as P1-leak-open at 390 and report its height (a disclosure is exempt from the limit). |
| N2 | 2 | P2 segments | Accessible name drops the states (C1). | Build the name from the glyph set. |
| N3 | 2 | Checks, Luck segment and Guards row | ✓ on Placebo where the family has an unclear and a not-run (C3). | Worst-state mark. |
| N4 | 2 | Stress segment vs tally | "6 cases" against "1 of 5" (C4). | "1 of 5 hold". |
| N5 | 2 | Tally copy | "family" and "claims/stress/guards" unglossed; two names against the card titles (B). | "Each group counted on its own". |
| N6 | 2 | Audit at 320 | +159 px (F). | Compact test rows as above. |
| N7 | 1 | Segment glyphs | 10 px, misaligned (C2). | 13 px, aligned. |
| N8 | 1 | Delay bar | "−" has no reason text. | "Below half: unclear". |
| N9 | 1 | Hold up card | Stress checks appear in two cards (Hold up and Under stress). One object, two homes. Already accepted in round 3 as grouping by question; the stress card should link to rather than restate them. | Founder's call. |

## Go / no-go

**GO, with conditions.** No sev-3 remains. Before the founder sees it: (1) draw the planted fold open (N1), (2) fix the segment accessible name and the Placebo ✓ (N2, N3), and (3) either fix N4 and N5 or list them on the sheet. N6 and the 320 overruns go on the sheet as a stated limit. Not a blocker for showing P2 on the 390 sheets; it is a blocker for building from it until N1 to N3 are done.

Cost: about 16 tool calls, about 110k tokens. Single critic, second pass, not independent of the boards' sample data.
