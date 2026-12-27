# Model Lab checks

How the Lab reads, words and draws the checks the backend evaluates on a run. The
backend owns the evaluation and the criteria (finance-backend `app/model_lab_checks.py`
and `docs/model-lab-api.md`); this page describes what the frontoffice does with them.
Code: `lib/model-lab/guards.ts`, `lib/model-lab/checks.ts`, `lib/model-lab/check-policy.ts`,
`lib/model-lab/holdout.ts`, `components/model-lab/run/Checks.tsx`,
`components/model-lab/run/HoldOut.tsx` and `components/model-lab/composer/ChecksSection.tsx`.

## §1 What a check is

A check is a named question with a criterion fixed before the run, evaluated by the
backend on one variant. It returns a value, a threshold, the sample it rests on, a state
and a pointer to its evidence. It is never a verdict on the thesis and never a forecast.

| Family | Question | Served checks | Who sets it | If it does not hold |
|---|---|---|---|---|
| **Guard** | Is the number admissible? | Inputs known before use; traded after the signal; costs charged; benchmark priced every day; period used matches period asked; snapshot identified by content hash (`GUARD_IDS`) | The platform. Always on, never priced, never optional | A warning in the block whose evidence answers it; the variant cannot be kept |
| **Claim** | Did what the sentence says happen? | Ahead of the benchmark after costs; Sharpe above chance; deflated Sharpe; skill above the base rate; calibrated | Always judged. Thresholds come from the quote's `check_policy` | Shown as it is: it is the finding |
| **Stress** | Does it survive a push? | Costs ×2; one day late; break-even cost; each third of the period; other seeds agree; skill positive per fold | The level chosen in the composer (§4) | Shown beside its chart. Blocks nothing |
| **Placebo** | Could it be luck? | The placebo suite, served on a thorough test of one variant (`PLACEBO_OFFERED`) | The platform | Shown as one line, "Placebo N of M", under "Could it be luck?" |

Triggers (alerts that name a check on new data) are not served, and no page offers one.

## §2 States

| State | Rule | Mark | Counted as |
|---|---|---|---|
| Holds | The whole interval is on the passing side of the hurdle | Solid disc | Holds |
| Unclear | The interval straddles the hurdle (claim and stress only) | Half disc | Not a pass |
| Does not hold | The whole interval is on the failing side | Ring | Does not hold |
| Not evaluated | It applies, but the engine or data cannot answer; the reason is shown | Dashed ring | Never a pass; named in the count |
| Does not apply | The run has no such layer (guards only) | Faint ring, one quiet line ("Does not apply: no benchmark") | Outside the count |

A check with a point value and no interval is judged on the point and draws no whisker.
Marks are ink shapes: no green and no red, so nothing reads as advice.

## §3 How a check is shown

- **The row is the unit:** the plain question, the value on a track that includes the
  threshold (a tick) and the 90% interval (a whisker), the sample, the state word, and a
  link to its evidence, with one line of why when there is one.
- **A row sits in the block whose evidence answers it** (`GUARD_WORDS[id].block`,
  `FAMILY_CHECK_WORDS[id].block`), never in a card of tiles.
- **The check strip** is an index: one mark per check, grouped by family; a mark jumps to
  its row.
- **Counts never cross families:** "Guards 6 of 6 · Claim 1 of 3, 2 unclear". Never a
  total across families (`guardCount`, `familyCount`).
- **A failed guard** is an inline PromptPanel warning (`lab.run.guard-fails`) above the
  rows of the block whose evidence answers it; its action jumps to the row.

## §4 What the composer sends

The composer's "Checks" section shows guards as always on, claim checks as always
judged, and the stress checks of the chosen level (`rigor`): Quick runs none, Standard
runs costs ×2, one day late, break-even cost and each third, Thorough adds other seeds
agree. The quote's `check_policy` carries the thresholds and their scales; they
are fixed at quote time and kept at admission. The old "Extra checks" toggles are fixed
in the draft: the look-ahead check is a guard, always on; robustness is the stress
level; fading is a trigger; scouting is a run kind, not a check.

## §5 Trials and the hold-out

- Every variant computed is a trial. A claim's hurdle can rise with the number of
  trials; the row then says "The bar rose from X to Y with N trials". A variant picked
  after a set's results reads "Picked after results: can hold only on the hold-out."
- A run can keep a hold-out (`holdout: {months}`, 12, 24 or 36). The run page draws the
  period bar with the reserved stretch hatched and a mark for each opening. "Open
  hold-out" is offered on the kept variant only, to the run's owner; each opening is
  logged. Once opened, each claim is judged a second time on the sealed numbers, beside
  its public row. The sealed numbers also say how many of the hold-out's own periods
  were scored and why the others were left out ("Hold-out periods").
- An opening with no sealed numbers to show is refused before anything is revealed, and
  the hold-out stays sealed.
- A variant whose hold-out has no numbers reads "No hold-out numbers" and why, in the place
  of "Open hold-out"; its main results stand, and the hold-out was still charged. It draws no
  record of openings while there is none, because it can never be opened. The other variants
  of a set keep theirs.
- With no hold-out kept, the dashed mark says why (not built, not asked for, too short);
  it never reads as a pass.
