# Critique 2: Checks after the FV-41 critique fixes (gen4.py, section 11)

Single critic, second pass, fresh context, read-only. Looked at: C2a, C2-checks-pro, free, capped, guardfail, guardfail-capped (1440 light/dark, 320 light), C2-tally-states, C2a-index, C2-luck-locked, sheets F-phone-390 and F-evidence, measure.json against PNG heights (all match at 2x).
Backend read: wt/check-summary c2fe0fa (plan gate, leakage_audit Pro), 2a44e8d (check_summary, docs "Resumo dos checks"), check-summary-served.json, model_lab_api.py detail route.
Not verified: dark pixels at 390/375/360, P4 open boards at 375/360 beyond the sheet, real focus/scroll behaviour (static boards), capped Hold up line open on a phone.

## Verdict: GO for building, with 2 fixes to the boards/spec that are cheap (N1, N2) and 3 build-time conditions.

## 1. First-critique items

| Item | Result |
|---|---|
| F1 Pro numbers | FIXED. Pro tally "2 of 2 · 3 locked" (set of 27); Beats base rate moved to the Luck card and locked; hold-up card "2 claims, then 5 stress tests"; single-run Pro state "2 of 3 · − 1 · 2 locked" drawn. Matches check_summary: claim group counts over served rows, `withheld` = judged luck rows (3 here); Fluke chance and Other seeds are not_run/not_requested, so not in `withheld`, correct. No placebo group (unavailable.placebo = not_built), correct. |
| F2 worst-case length | FIXED. Guardfail and guardfail-capped drawn at five widths, light and dark; measure.json 1795/1797 at 1440, 1446/1471, 1542, 1561, 1672 at phones. All under limits. |
| F3 placebo on Pro | FIXED on the branch (c2fe0fa: leakage_audit = Pro, null for Free with pro_plan_required). Boards match the branch, not main (main still leaks it to Free). Merge order matters. |
| F4 desktop Pro Luck prompt | FIXED. "Locked · plan" and "See plans" in the card header; height unchanged. |
| F5 evidence header and values | MOSTLY FIXED. All evidence pages say v1; Placebo 3 of 5; Beats base rate present; only capped boards say v14. One remaining mismatch: N1. |
| F6 Under stress summary | FIXED. "As run +1.1 pts / Worst: One day late -1.5 pts" matches the chart (worst bar is One day late). |
| F7 phone behaviour | FIXED as spec (focus to row link, scroll-margin, stat link opens the line, 44 px targets, button text names). Static boards cannot prove it: must be a browser test at build. |
| Notes F8 | FIXED ("3 claims, then 3 not counted"). |
| Notes F9 | PARTLY. Line now "Sealed 12 months · not opened", but the card still opens with "Tested · Sealed 12 months" above "Not opened in this run". See N2. |
| Notes F10 | Accepted. |

Tally recount against rows, every board:
- Internal: claims ✓✓ + luck ✓ − − = 3 of 5, − 2. Stress ✕✕✓✕− = 1 of 5, ✕ 3, − 1. Guards 6 of 6. Correct.
- Pro (27): 2 of 2, 3 locked; stress 1 of 5 ✕3 −1 (standard rigor has no other_seeds, so none withheld); guards 6 of 6. Correct. Pro single run 2 of 3, − 1, 2 locked. Correct.
- Capped: 0 of 5, − 5 (cap_picked_after_results turns holds into unclear). Correct. Guardfail: 5 of 6, ✕ 1, line "5 of 6 hold ✕ 1". Correct. Free: Locked x3. Correct (check_summary null, pro_plan_required).
- Not-run state "2 of 5 · − 2 ○ 1": claims rows ✓ ○ + luck − − − would be 1 of 5... the state replaces Calibrated by not run: ✓(Ahead) ○(Calibrated) ✓(Sharpe) − − = 2 holds, 2 unclear, 1 not run. Correct.

## 2. Free: Hold-out card and base-rate line (the author's open point)

The Free board is right as drawn.
- Hold-out: `hold_out` is not a plan block. `_plain_hold_out` serves status, months, from, to, reason to every plan. Only the sealed numbers (`hold_out.results`, block `hold_out_results`) and the actions (`keep`, `hold_out_open`) are internal. A card with "Sealed 12 months, not opened" is served to Free. "Test with hold-out" is the Being-built button (ChecksBlocks.tsx), not `holdout/open`.
- Base-rate line (53.0%, "Beat SPY over 10 days", per-step rates): comes from `detail.prediction` (folds with base_rate_out_of_sample). The Free branch only nulls intervals, chance_line, check_families, leakage_audit. `prediction`, `stress`, `benchmarks`, `timing` remain served. So the line is served to Free.
- Backend flag (not a board change, severity 2): `prediction.luck` (the luck-or-signal block, null shares and ranges) rides in the same ungated `prediction` field, so luck values reach Free and Pro while the boards lock "Could it be luck?". Same class of leak as the old leakage_audit. Needs a decision (gate `prediction.luck` as the luck block, or say it is not luck) and a test. The Free/Pro boards are right only if the frontoffice does not render it.

## 3. Lengths (measure.json, matches PNG height / 2)

Closed boards, 1440 / 390 / 375 / 360 / 320:
- C2a 1749/1370/1445/1445/1575; Pro 1760/1351/1445/1445/1556; Free 1758/1337/1407/1407/1481; capped 1751/1395/1445/1445/1575.
- Guardfail 1795/1446/1542/1561/1672; guardfail-capped 1797/1471/1542/1561/1672.
Limits 1800 and 1700: all pass. Tightest: 3 px at 1440 (guardfail-capped) and 28 px at 320. No overflowX anywhere. Confirmed.
Risk, severity 1: 3 px spare is a sample-value margin. A longer guard name, two failing guards, or a not-run guard on the Guards stat's second line can break it (N3). Treat 1800 as a design target the build must re-measure, not as proof.

## 4. "· Picked after results" below 380 px

Acceptable under FV-40: nothing is dropped, the sentence moves behind the Hold up line (still in the card, which is only a tap away). It reads next to "0 of 5 · − 5", which is where the reader asks "why 0". Conditions: (a) the Claims stat's accessible name carries the full sentence ("can hold only on the hold-out"); (b) the Claims stat link opens the Hold up line on phones and the sentence is visible there (not drawn open on a capped phone board; Not verified); (c) 390 keeps the full line (it does, +25 px).

## 5. Checks versus evidence pages

- N1 (severity 2): the Pro Checks board (C2-checks-pro and every Pro phone board) is built from the "audit served without verdicts" variant: Luck and Guards rows read "5 tests · no verdict" and the Luck line "Placebo and leakage: no verdict". The Pro locked-luck evidence page reads "3 of 5 hold", and the report says Pro shows the same value in both places. Pro gets leakage_audit in full on the branch, so with the same sample the Pro board must read "3 of 5 hold" (unclear glyph). As drawn, one run shows two values for one check across two Pro pages. Fix: draw Pro on the verdict sample (or label the board "audit without verdicts"); keep a no-verdict Pro state only in the tally-states sheet.
- N2 (severity 2): sample contradiction on every board: Hold up card says "no hold-out was kept" (served `hold_out_kept: false`), while the Hold-out card shows "Tested · Sealed 12 months" with a seal bar. Sealed means a hold-out was reserved. Fix: either hold_out_kept true in the sample (line "A hold-out was kept and not opened") or the card reads "No hold-out in this run"; drop "Tested" from the card until it is opened.
- N3 (severity 2): the served sample (check-summary-served.json) has guards 3 hold, 1 does not hold, 2 not evaluated (traded_after_signal and costs_charged not_evaluated). The boards draw only "all hold" and "one ✕". Not drawn: Guards stat "3 of 6 · ✕ 1 ○ 2" (second line width at 390/320, and with the three-column row at 390), and the warning when `guards_blocking` has several entries (also not_evaluated blocks keep: guard_not_evaluated). Spec the warning as "Costs charged and 1 more" and measure one such board; these older runs are common.
- N4 (severity 1): the Pro evidence index is not drawn: "Folds and rows" lists Beats base rate, which is a locked luck row on Pro. Give it the locked treatment at build.
- Other evidence values match the Checks rows: Placebo 3 of 5, Calibrated gap 2.1 pp, base rate 53.0%, Sharpe 0.78 vs 0.46, Deflated 0.61, AUC 0.53, header "Variant 1 of 27 kept", "27 · v1 kept".

## Decisions

- Build now: tally, five phone lines, Pro and Free states, capped, failed guard.
- Fix on the boards before the founder sheet: N1, N2 (small; no length change expected).
- Spec/measure at build: N3, N4, F7 as browser tests (focus, aria-expanded, 44 px).
- Backend: merge c2fe0fa with the frontoffice change (Free sees null leakage_audit); decide `prediction.luck` plan gate.

GO / NO-GO: GO for building. Approximate token use: about 110k.
