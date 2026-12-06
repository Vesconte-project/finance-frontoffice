# Fable decision: the Checks tally and Checks on phones (FV-41)

2026-12-06. Read-only investigation. No repository, board or issue was changed.

**Decision 1, the tally.** Three counts, one per served family, in the page's order, each with its
non-holding states named: Claims, Stress tests, Guards. No number across families and no overall
verdict word. A small new served block, `check_summary`, carries the counts, the plan-locked
number and the guard rule, so the page stops re-deriving them. "5 of 8" is removed.

**Decision 2, phones.** Neither P1, P2 nor P3. The five cards become five lines that open
(the Lab's existing `PhoneLine` pattern), all closed by default, each line showing its card's
verdict summary while closed and while open. The tally stays above them. No segmented control is
used on this page.

How far to trust this: the backend and frontoffice facts were read in the code today. The usability
sources are published guidance, mostly from retail and content sites, applied here by analogy. Nobody
has tested this page with users. The heights for the new phone layout are estimates until drawn.

---

## 1. What I read

- `finance-frontoffice` `docs/design/founder-verdicts.md` (FV-32 to FV-41), `playbook.md`,
  `design-system.md` (segmented selectors, navigation, "a control sits next to what it changes"),
  `docs/model-lab/ia-and-checks.md` §1.4 and §3.
- The evaluation `RUN-REPORT-EXPERT-CONTENT.md` §9 and §10, `CRITIQUE-PHONE-2.md`, and the planted
  decision `scratchpad/planted/FABLE-DECISION.md` (placebo family, policy v3).
- Boards: `sheets/P-checks-390-light.png`, `sheets/P-widths-light.png`,
  `png/C2a-checks-light-1440.png`, `png/P1-checks-light-390.png`, `png/P3-checks-light-390.png`,
  `png/P2-checks-holdup-light-390.png` and `-320.png`.
- `finance-backend` (`claude/youthful-tesla-kitdgc` @ 61c59eb): `app/model_lab_checks.py`,
  `app/model_lab_plan_gate.py`, `app/model_lab_keep.py`, `app/model_lab_envelope.py`
  (`guard_checks`), `docs/model-lab-api.md` (lines 196 to 213, 642 to 686, 1005).
- Frontoffice code at `/home/user/wt/wave1b` (3a03a4b): `lib/model-lab/checks.ts`, `guards.ts`,
  `results-view.ts`, `components/model-lab/run/report/RunReport.tsx`, `run/KeepVariant.tsx`,
  `thesis/LatestRun.tsx`, `home/LabHome.tsx`, `composer/ChecksSection.tsx`, `PhoneFold.tsx`,
  `components/ui/SegmentedControl.tsx` and its CSS.
- Web sources, listed in §6 with how each was obtained.

---

## 2. Decision 1: the tally

### 2.1 Where "5 of 8" comes from

The design author wrote that it "matches no served count". More exactly, it is a count the
frontoffice makes itself:

- `RunReport.tsx` line 133: `holdTally = tally(holdUp)`; `results-view.ts` `tally()` counts the
  `holds` glyphs over the rows of the **"Does it hold up?" card** (`HOLD_UP_ORDER`).
- That card holds three claim checks (`excess_after_costs`, `skill_above_base_rate`, `calibrated`)
  and five stress checks. So "n of 8" adds two families.
- It leaves out the two luck claims (`sharpe_above_chance`, `deflated_sharpe`), `other_seeds_agree`
  and every guard. It is the count of one card, shown as the page's headline.
- Its denominator moves for reasons a reader cannot see: quick rigor gives 3 rows, and
  `skill_above_base_rate` leaves the card for "Could it be luck?" when the trial ledger raises its
  bar (`isLuckRow`), which gives 7.
- On the C2a board the eight rows drawn hold 3 times, not 5. The board's own number does not match
  its rows.

### 2.2 What the backend serves, and why the families are apart

| Served | Where | Count |
|---|---|---|
| Guards | `checks` v1 on the results (`guard_checks`): 6 rows, states `holds`, `does_not_hold`, `not_evaluated`, `not_applicable` | **None served.** The frontoffice counts them (`guardCount`) and repeats the keep rule (`guardsHold`, "as the backend will apply it") |
| Claim family | `check_families.claim` on the variant detail | `counts {holds, does_not_hold, unclear, not_evaluated, checks}` |
| Stress family | `check_families.stress` | the same |
| Placebo family | `check_families.placebo`, null with `not_built` today; five checks under policy v3 | the same, when served |

Rules that bear on the tally:

- **Never summed.** `CheckFamilies` docstring: "Never summed across families". API doc line 683:
  counts are "só dentro da família. Não há total entre famílias (critério de saída 3): 'Guards 6 de
  6 · Claim 1 de 3, 1 unclear · Stress 2 de 4', nunca '9 de 13'". The model card says the same
  (line 1005, "Sem score e sem total entre famílias").
- **Why.** `ia-and-checks.md` §1.4 point 5 is the diagnosis that created the families: "The count is
  a score… It adds unlike things with equal weight, the same fault as the old Production Score".
  §3.1 gives each family a different job and a different consequence:
  - a guard asks whether the number is admissible; a guard that fails blocks a keep
    (`model_lab_keep.py`: every applicable guard holds, and at least one does);
  - a claim is the finding itself;
  - a stress check "blocks nothing".
- **Rigor.** Claims run at every rigor. Stress checks are chosen by rigor (quick 0, standard 5,
  thorough 6). A cross-family total would change with what the reader paid for, not with the model.
- **Plan.** Below the internal plan the luck rows are withheld and "family counts are counted over
  the checks served" (`withhold_luck_checks`). A Pro reader's claim family is 3 checks (2 when the
  ledger raised the base-rate bar); an internal reader's is 5, for the same run.
  - `unavailable` names the withheld ids, but it also names luck checks that were never asked for
    (for example `stress.other_seeds_agree` at standard rigor). So the page cannot tell "2 judged
    checks are locked" from the served body today.
- **Picked after results (D6).** A claim on a variant that is not the base of a set reads `unclear`
  on the test periods, with `why: picked_after_results`. The claim count of such a run can show no
  holds at all.

The three-count tally is therefore not the design author's invention. It is the format the IA
document (§3.3, 2026-12-02) and the API contract already fixed. The round-3 board drifted from it.

### 2.3 What the other Lab pages show for a run

- **Lab home, Runs, compare:** the run's measure (points ahead) and "Kept". No check count.
- **Thesis page (`LatestRun.tsx`):** a strip of the latest run's guards, each mark opening its row
  on the run page. Its comment says claim and stress stay on the run page.
- **Composer (`ChecksSection.tsx`):** the matrix a reader buys from groups its rows under
  **"Claims"** and **"Stress tests"**.
- **Keep (`KeepVariant.tsx`):** "Needs every guard to hold".

So no page shows a number the run report must match. What must agree is the words (the composer's
"Claims" and "Stress tests", "Guards" on the thesis strip) and the guard rule behind Keep.

### 2.4 Prior art

| Tool or standard | How it summarises unlike checks | Bearing here |
|---|---|---|
| Lighthouse | One score per category (performance, accessibility, best practices, SEO). No total across categories. | Families stay apart. |
| SonarQube quality gate | One Passed or Failed, from a stated list of conditions; any condition failing fails the gate. | A single status is legitimate only as a stated rule over gating conditions, never as a count. Here only guards gate. |
| GitHub required checks | Merging depends on the required checks only; other checks are shown but do not gate. | Same split: guards gate, stress informs. |
| Cochrane Handbook ch. 12 | Vote counting by statistical significance has "serious limitations" and is "unacceptable" as a synthesis. | "5 of 8 hold" is vote counting over unlike tests. |
| SR 11-7 (model validation) | Three separate elements: conceptual soundness, ongoing monitoring, outcomes analysis. No score. | A validation report is read by element. |
| Model cards (Mitchell et al.) | Results broken down by group and condition. | Disaggregated reporting is the norm for model evaluation. |
| Arnott, Harvey, Markowitz, backtesting protocol | A checklist by category, with the number of trials reported. | The Lab's trial ledger and luck block already follow it. |

Weak points: the Lighthouse result did not include an official reason for having no total. The
GitHub merge-box wording could not be fetched; the required-check rule is from GitHub's docs. The
model-card and backtesting-protocol entries are from search summaries, not the papers.

### 2.5 What the first line must do

- **A beginner** needs three answers in plain order: did the claim hold, does it survive a push,
  was the test fair. Those are the three families' questions (§3.1 of the IA document).
- **An expert** needs to see at once which family carries a failure, how many checks are unclear
  rather than failed, the rigor, and whether the guards allow a keep.
- "3 of 5 claims hold" alone hides whether the other two failed or are unclear. The house format
  already names them (`familyCount`: "1 of 3 · 2 unclear · 1 not evaluated").
- A verdict word ("Passes", "Robust") is ruled out by the product's own records: a check "is never
  a verdict on the thesis" (§3.1), "no verdict words beyond the four states" (`checks.ts`).

### 2.6 The decision

**The top of Checks is three stats, in the order the cards run down the page:**

```
3 of 5            1 of 5              6 of 6
Claims hold       Stress tests hold   Guards hold
✕ 1  − 1          ✕ 3  − 1
Standard rigor · each group counted on its own          All evidence ›
```

1. **Counts are the served family counts.** Nothing is added across families, on any page.
2. **Words:** "Claims", "Stress tests", "Guards", the composer's and the thesis strip's words. The
   boards' "stress checks" becomes "stress tests" everywhere on this page.
3. **Second line per stat:** the states that are not `holds`, worst first, as glyph and number:
   ✕ does not hold, − unclear, ○ not run (`not_evaluated`). The line is absent when all hold.
4. **Order:** claims, stress tests, guards. It matches the page from top to bottom, so the tally
   works as an index. Each stat links to its first row.
5. **Guards that do not all hold** put the existing inline warning above the tally (IA §3.3), naming
   the blocking guards. The tally then reads, for example, "5 of 6 · ✕ 1".
6. **Plan:** when rows are locked, the stat says so with the served number: "2 of 3 · 2 locked".
7. **Picked after results:** when the claim family is capped, one line under the tally carries the
   existing sentence "Picked after results: can hold only on the hold-out."
8. **Placebo and leakage** stays out of the three stats. It keeps its own count on its row, as the
   planted decision set ("counted alone"). The tally has the same three stats on every run, so two
   runs can be read side by side.
9. **No overall verdict and no run score.** The only run-level status is the guard rule, which
   already exists and already gates Keep.

Why not keep "5 of 8": it contradicts the contract, it is one card's count, its denominator moves
with rigor, plan and the trial ledger, and it weighs "Costs ×2" equal to "Ahead after costs".

Why not a single backend verdict: it would need a new rule for weighing claims against stress
checks. No record supports one, and the IA document rejects it by name.

### 2.7 New served block: `check_summary` (finance-backend, built now)

**Why serve it,** when most of it can be derived:
- the guard count and the keep rule are computed twice today (backend `model_lab_keep`,
  frontoffice `guards.ts`);
- the number of locked, judged checks cannot be derived from the served body (§2.2);
- one served block gives every page the same tally if a list ever shows it.

It adds no data source, no route and no criterion.

**Where:** additive on the variant detail (`GET …/variants/{id}`), beside `check_families`. It is
built from the guards and the families **as served to that plan**, so its counts always equal the
rows on the page.

**Shape (version 1):**

```json
"check_summary": {
  "version": 1,
  "policy": {"version": 2, "rigor": "standard", "source": "admission", "sha256": "…"},
  "judged_on": "test_periods",
  "hold_out_kept": false,
  "picked_after_results": false,
  "groups": [
    {"family": "claim",  "counts": {"holds": 3, "does_not_hold": 1, "unclear": 1, "not_evaluated": 0, "checks": 5},
     "worst": "does_not_hold", "does_not_apply": 0, "not_requested": 0, "withheld": 0},
    {"family": "stress", "counts": {"holds": 1, "does_not_hold": 3, "unclear": 1, "not_evaluated": 0, "checks": 5},
     "worst": "does_not_hold", "does_not_apply": 0, "not_requested": 1, "withheld": 0},
    {"family": "guard",  "counts": {"holds": 6, "does_not_hold": 0, "unclear": 0, "not_evaluated": 0, "checks": 6},
     "worst": "holds", "does_not_apply": 0, "not_requested": 0, "withheld": 0}
  ],
  "guards_hold": true,
  "guards_reason": null,
  "guards_blocking": [],
  "unavailable": {"placebo": "not_built"}
}
```

**Rules:**

| Field | Rule |
|---|---|
| `groups` | Fixed order: claim, stress, guard, then placebo when that family is served. A family that is null is left out and named in `unavailable` with the family's own reason. |
| `counts` (claim, stress, placebo) | The family's `counts`, copied after plan gating. |
| `counts` (guard) | Over the guards whose state is not `not_applicable`. `unclear` is always 0. |
| `does_not_apply` | Guard: the number of `not_applicable` guards. Other families: the length of `does_not_apply`. |
| `not_requested` | The length of the family's `not_requested`. 0 for guards. |
| `withheld` | The number of **judged rows** removed by `withhold_luck_checks` for this plan. Not the never-asked luck checks. 0 on the internal plan and for guards. |
| `worst` | The worst state with a non-zero count, in the order `does_not_hold`, `unclear`, `not_evaluated`, `holds`. Null when `checks` is 0. |
| `guards_hold`, `guards_reason`, `guards_blocking` | The result of the existing keep rule in `model_lab_keep.py`, called, not copied: true when it returns none; else its reason (`guard_does_not_hold`, `guard_not_evaluated`, `guards_incomplete`) and blocking guards (`id`, `state`, `reason`). The plan and expiry refusals of a keep are not part of it. |
| `picked_after_results` | `check_families.claim.picked_after_results`. |
| `policy` | Version, rigor, source and sha256 from `check_families.policy`. Null when the families are null. |
| Totals | **No field holds a sum across groups.** A test asserts it. |

**Versioning and policy:**
- The summary is a count, not a criterion. It adds no threshold, so the check policy version does
  not change (v2 today, v3 when the placebo family lands). It has its own `version: 1`.
- When policy v3 serves the placebo family, the summary gains a fourth group with no version change.
  The reader must accept three or four groups from the start.

**Plan gating:** no rule of its own.
- Free: `check_summary: null`, with `unavailable.check_summary = pro_plan_required`.
- Pro and Premium: guard group in full; claim and stress groups over the served rows, with
  `withheld` set.
- Internal: everything.

**Rigor:** the counts cover what the policy asked for. At quick rigor the stress group has
`checks: 0` and `not_requested: 6`, and the page says "none asked for" (the existing words).

**Build order, readers first:**
1. Frontoffice reader, shipped to production, drawing nothing new: `lib/model-lab/check-summary.ts`
   (strict parser, version 1, three or four groups), contract types, fixtures for: internal, Pro,
   quick, a guard that fails, families unavailable, placebo served, picked after results.
2. Backend: `check_summary()` in `model_lab_checks.py`, the Pydantic models, `withheld` counted in
   `withhold_luck_checks`, the call in `model_lab_api.py` after the families are gated. Behind
   `CHECK_SUMMARY_ENABLED`, off by default, body byte-identical when off. Update
   `docs/model-lab-api.md`, `docs/openapi.json`, `docs/api-contract.json`. Tests: counts equal the
   served families; no cross-group sum; plan bodies; `guards_hold` equals the keep rule on every
   keep test vector.
3. Frontoffice page: the tally reads `check_summary`. `tally()` in `results-view.ts` and its use in
   `RunReport.tsx` are removed. `KeepVariant` takes `guards_hold` from the summary. When the block
   is absent (flag off, older backend) the page builds the same three stats from the served counts
   and writes "Locked" without a number.
4. Flag on once the reader is in production.

Not in scope, and why: putting the summary on the run index or the home rows. The families need the
detail members (intervals, chance line, stress, seeds, prediction), and no board draws a check count
on a list. Adding one would be new information architecture (FV-39).

---

## 3. Decision 2: Checks on phones

### 3.1 The task on this page

A reader does two things here: skims the verdicts across all groups to find where something fails,
then opens one check's evidence. The first task is a comparison across cards. That is the case where
tabs are advised against.

### 3.2 Evidence

| Source | What it says | Bearing |
|---|---|---|
| NN/g, "Tabs, Used Right" | Use tabs "when users don't need to simultaneously see information presented under different tabs"; otherwise they "must repeatedly switch". "The fewer tabs, the better." Labels of one or two words. Accordions "work better than tabs" on mobile. | P2 hides four of five cards from a task that compares them. |
| NN/g, "Accordions on Mobile" | Accordions let people "get the big picture before focusing on details"; headings "double as section headings". Costs: disorientation when the page jumps on opening, and a long scroll to close. Advises against opening the first one by default, because it hides the overview. | Supports lines that open, closed by default, with no scroll jump. |
| Baymard, horizontal tabs on product pages | Content behind horizontal tabs was overlooked far more often than vertically collapsed sections (27% against 8% in the search summary of their article). On mobile, tabs scroll out of view and may need sideways scrolling; collapsed sections are advised for long mobile pages; in-content tabs should stay at about 2 to 3. | Against five segments; for collapsed sections. |
| Apple HIG, segmented controls | "No more than about five segments on iPhone." Keep segment size consistent. "Prefer using either text or images — not a mix of both." Segments suit "closely related subviews". | P2 sits at the limit, mixes text with glyphs, and its contents differ in width. |
| NN/g, mobile carousels | Easy to miss; most people stop after 3 to 4 pages; a half-visible item is the best cue. | P3 puts Guards fifth in a row. |
| W3C APG tabs; WCAG 2.2 SC 2.5.8 | Tabs are `tablist`/`tab`/`tabpanel`. Targets at least 24 px; 44 px is the AAA figure and this repo's preference. | See the component findings below. |

Weak points: Baymard's numbers come from retail product pages and from a search summary; the
article fetch did not return them. NN/g's accordion points came through a summarising fetch, so the
quoted words should be checked before they are quoted to the founder. None of these studies covers
an analytic report in which verdicts must be skimmed.

### 3.3 The shared SegmentedControl, read in code

`components/ui/SegmentedControl.tsx` and its CSS:

- **Semantics:** `role="radiogroup"` with `role="radio"` buttons. It is a single-choice setting. The
  P2 spec asks for `tablist` and `tab`, which the component does not do.
- **Labels:** `optionDetails[option].label` is a string. There is no second line, no glyph and no
  per-option accessible name. The label is drawn twice: once in the button and once in the lens
  strip that the bubble magnifies.
- **Size:** 12 px text, 32 px tall, one line (`white-space: nowrap`). On touch the hit area is
  extended to 44 px without a taller track.
- **At 320 px with five equal segments:** about 53 px per segment (282 px content width, 8 px
  padding, 8 px of gaps). "Hold-out" is about 50 px. "1 of 5 hold" in 10 px mono is about 66 px.
  The P2 board at 320 shows it: "1 of 5 hold" runs into the next segment's glyphs.
- **Conclusion:** P2 as drawn is not the shared control. Building it means widening a site-wide
  primitive (rich two-line labels mirrored in the lens, tab semantics, a taller track) or drawing a
  look-alike. AGENTS.md rules out the look-alike. The invariant covers segmented single-choice
  controls; it does not ask that a page use one.

### 3.4 The three drawn options

| Option | Fits 1700 px | Where a failure sits | Other findings |
|---|---|---|---|
| **P1** one scroll, tiles | No: 1809 at 390, 2092 at 320 | Best: all verdicts visible | Fails FV-35 at every phone width. Its fold still hides three cards. |
| **P2** five segments | Yes at 390 to 360. At 320 "Hold up" is 1722, which is over; the report's sentence "all P2 segment boards fit at every width" is wrong, and the widths sheet marks it OVER. | Weak: four cards hidden. Mixed cards show states as 10 to 12 px glyphs without numbers. | Not buildable from the shared control (§3.3). Three stacked control rows (tabs, "27 variants", segments). A link to a check in a hidden segment needs new logic. |
| **P3** sideways row | Yes; 1704 at 320 | Weakest: Guards is the fifth swipe | The root scroll runtime owns the page's one Lenis instance; a sideways row needs its own handling and bidirectional QA. Ranked last by the critic. |

### 3.5 The decision: five lines that open (call it P4)

```
3 of 5          1 of 5              6 of 6
Claims hold     Stress tests hold   Guards hold
✕ 1  − 1        ✕ 3  − 1
Standard rigor · each group counted on its own     All evidence ›
✓ Holds  − Unclear  ✕ Does not hold  ○ Not run

Does it hold up?                                  ⌄
Claims − 1  ✓ 2 · Stress tests ✕ 3  − 1  ✓ 1

Under stress                                      ⌄
Stress tests 1 of 5 hold

Could it be luck?                                 ⌄
Claims − 1  ✓ 1 · Other seeds ○ · Fluke chance ○ · Placebo −

Hold-out                                          ⌄
Not used in this run

Guards                                            ⌄
6 of 6 hold · Leakage audit 3 of 5

Runs · Beat a benchmark · This run                ⌄
```

**The rules:**
1. Below `md`, each of the five cards is one line that opens. From `md` up the page is the C2
   desktop, unchanged.
2. **All five are closed when the page opens.** A link that points at a check (the thesis guard
   strip, the tally's stats, an evidence page's back link) opens that check's line. `HashTarget`
   and the fold event in `components/model-lab/results/Fold.tsx` already do this.
3. **The summary stays visible while a line is open.** It never turns into "Hide".
4. **Summary content, from served states only:**
   - a card of one family: the family count in words ("6 of 6 hold");
   - a card that mixes families: one fragment per family, each a glyph-and-number set, worst state
     first, as in the tally. No number adds two families;
   - a row outside the families (Fluke chance, Other seeds when not requested, Placebo): its name
     and its one glyph;
   - Luck on Pro: "Locked · plan". Hold-out: its served state in words.
5. Any number of lines may be open at once. Opening one does not close another and does not scroll
   the page.
6. Inside an open line the card is the C2 card: the same rows, values, base-rate lines and links.
   Rows are 44 px tall on a phone.
7. Nothing is dropped. Every row is in the DOM, as `PhoneLine` already keeps it.

**Why this one:**
- **It answers "where does a failure sit" without a tap.** The tally says which family; the five
  summaries say which card, in text at full row width instead of 10 px glyphs in a 53 px segment.
- **It meets FV-35 with room,** measured closed as the founder's sentence allows: roughly 1350 px
  at 390 and 1500 px at 320 (my estimate from the P2 board's measured parts; not rendered).
- **It is FV-40's own list:** "order, stacking, disclosure, paging". Same information, different
  layout.
- **It is the Lab's existing phone pattern.** `PhoneLine` ("a block that opens from one line… a
  short summary that stays visible while it is closed") is already used on the thesis page, the
  Feature Lab, the dossier and the hold-out record. No new primitive and no change to
  `SegmentedControl`.
- **It follows the guidance:** collapsed sections over tabs on phones, headings as the overview,
  nothing opened by default, several open at once for comparing.
- **It removes two critic findings:** the third stacked control row, and the segment names and
  glyph sizes.

**What it costs, said plainly:**
- No check row is visible until a line is opened. P2 shows eight rows of one card at once. I judge
  the five summaries worth more than one card's rows, because the task starts with finding the
  card. This is a judgement; there is no test of this page behind it.
- Opening the first line by default would add about 420 px: about 1770 at 390 and more at 320, so
  it does not fit. This is an estimate.
- An opened page is long (all five open is roughly 2600 px). That is the reader's own choice, as
  with any fold, and each line closes where it was opened.
- "Measured closed" must not become a way to hide length. The spec should also record the height
  with the longest line open, as the evaluation already does for opened folds.

**Accessibility:**
- Each line is a heading holding a `button` with `aria-expanded` and `aria-controls` (the APG
  accordion pattern, as `PhoneLine` already does).
- The button's name is the title plus the summary in words: "Does it hold up? Claims: 2 hold,
  1 unclear. Stress tests: 1 holds, 1 unclear, 3 do not hold." Glyphs are hidden from assistive
  technology and never the only carrier; ✕ also has its colour.
- Each tally stat has a full text name: "Claims: 3 of 5 hold, 1 does not hold, 1 unclear."
- Targets: 44 px for lines and rows. Focus stays on the button after opening. Nothing animates, so
  reduced motion needs no branch.
- Lenis: the page height changes when a line opens. `PhoneLine` is already in production under the
  same runtime, so this is a known case; the builder checks that the scroll limit updates.
- Each line's toggle carries an analytics id, so which lines readers open can be measured from the
  first release. That is the missing evidence.

---

## 4. What the boards must change before build

The design author redraws; the critic re-checks.

### Desktop (C2a-checks, C2b-checks, C2-checks-pro) and every phone board

1. **Tally:** the three stats of §2.6 with the second line. Words "Claims hold", "Stress tests
   hold", "Guards hold". Caption "Standard rigor · each group counted on its own". Remove "5 of 8
   hold at standard rigor" from C2a, where it is still drawn.
2. **"Stress checks" becomes "stress tests"** in the tally, the card sub-line ("3 claims, then
   5 stress tests") and the accessible names.
3. **Sample consistency (D6).** The header says "Variant 14 of 27 kept" and no hold-out was kept,
   yet three claims are drawn ✓. If variant 14 is not the set's base, the backend serves those
   claims `unclear` with "Picked after results". Either make the sample the base variant, or draw
   it capped. Draw the capped state once in any case: tally "0 of 5 · − 4 ✕ 1" and the line
   "Picked after results: can hold only on the hold-out." I did not confirm which variant is the
   base in the sample.
4. **Guards card:** the tally says 6 and the card lists 7 rows. Add the sub-line "6 guards, then
   the leakage audit" and the heavier rule above the audit row, as "Does it hold up?" has.
5. **Placebo, one value in two places.** "Could it be luck?" shows "Placebo · p 0.008" and Guards
   shows "Placebo and leakage · 3 of 5 hold". Both rows show the family count and the worst-state
   glyph, and both open the same page.
6. **States to draw for the tally:**
   - Pro ("2 of 3 · 2 locked");
   - a guard that does not hold (warning above the tally, "5 of 6 · ✕ 1");
   - quick rigor (stress tests: "none asked for");
   - thorough (6 stress tests, Other seeds counted);
   - a check not run (○ in the second line);
   - families not served on an older run (guards only; the two other stats in their place as the
     reason word).

### Phone

7. **New boards P4:** all closed (the default); each of the five lines open; Luck locked on Pro,
   closed and open; arrival from a link to a check, with that line open. At 390, 375, 360 and 320,
   light and dark.
8. **Lengths:** `scrollHeight` closed at the four widths against 1700, and the height with the
   longest line open, reported beside it.
9. **Tally at narrow widths:** on the P2 board at 320 the middle stat's label wraps and its number
   rises above the other two. No stat may wrap. Where a label would wrap, the tally becomes three
   rows (label left, count and second line right).
10. **Row height 44 px** inside open lines.
11. **Remove the P2 segment boards from the founder sheet.** Keep P1, P2 and P3 in the report as
    considered, with the reasons in §3.4. Correct the sentence that says every P2 board fits at
    every width.
12. **Accessible names** for the five lines and the three stats, written out as §3.5.

### Unchanged

The evidence pages, the "27 variants" row, the four tabs and the desktop card grid.

---

## 5. Build notes (frontoffice)

- `PhoneLine` replaces its summary with "Hide" while open. This page needs the summary kept, so the
  component gains one option for it. The other callers keep today's behaviour.
- The per-card summaries are grouped by each row's served `family` and `state`. No rule is
  invented in the browser.
- Tests: no string on Checks adds two families (unit test over the fixtures); FV-35 lengths at
  320 to 390, closed; each line opens and keeps its summary; a link to a check opens its line; no
  sideways overflow at 320; the board-elements audit lists the tally stats and the five lines.
- An observation, not part of either decision: the frontoffice repeats the backend's luck-row rule
  (`isLuckRow` against `is_luck_row`). It works today; it is a second copy of one rule.

---

## 6. Sources

Fetched and read in this session:
- NN/g, Accordions on Mobile: https://www.nngroup.com/articles/mobile-accordions/ (through a
  summarising fetch; quotes to be checked)
- NN/g, Tabs, Used Right: https://www.nngroup.com/articles/tabs-used-right/ (same)
- NN/g, Mobile Carousels: https://www.nngroup.com/articles/mobile-carousels/ (same)
- Apple HIG, Segmented controls (full text read):
  https://developer.apple.com/design/human-interface-guidelines/segmented-controls
- Baymard, Avoid Horizontal Tabs: https://baymard.com/blog/avoid-horizontal-tabs (reasons and
  mobile advice from the fetch; the 27% and 8% figures from the search summary only)

From search summaries only:
- Cochrane Handbook, chapter 12:
  https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-12
- SonarQube quality gates:
  https://docs.sonarsource.com/sonarqube-server/quality-standards-administration/managing-quality-gates/introduction-to-quality-gates
- Lighthouse scoring: https://developer.chrome.com/docs/lighthouse/performance/performance-scoring
- GitHub required status checks:
  https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
- SR 11-7: https://www.federalreserve.gov/supervisionreg/srletters/sr1107.htm (the search notes it
  has since been replaced by SR 26-2; I did not verify that)
- Model Cards for Model Reporting: https://arxiv.org/abs/1810.03993
- Arnott, Harvey, Markowitz, A Backtesting Protocol in the Era of Machine Learning:
  https://papers.ssrn.com/abstract=3275654
- WCAG 2.2 SC 2.5.8: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- W3C APG tabs pattern: https://www.w3.org/WAI/ARIA/apg/patterns/tabs/

Not obtained: Material Design guidance on tabs, and any study of mobile finance apps. I make no
claim from either.
