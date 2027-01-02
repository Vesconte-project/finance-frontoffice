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
  rows of the block whose evidence answers it; its action jumps to the row. On the Checks
  tab a guard that does not hold also shows its numbers under the row: what it counted and
  what it needs.
- **The period check in numbers and words** (`guardNumbers`, `guardWhy`): it
  serves every trading day inside the test periods that can have a return (`sample_size`: the
  last one or two days of the prices have none yet), the days that the way the run was tested
  left to use (`threshold`) and the days used (`value`). So it says two counts apart, each only
  when it is not 0: the days left out (`sample_size` − `threshold`) and the
  days asked for and missing (`threshold` − `value`). Only the second makes it fail. A run that
  holds and left days out shows its numbers and its words too, on the Checks tab and on the
  model card, with no warning, and it can be kept.
- What the missing days lacked is said only under the `evidence` that says it, and from
  definition 4 when no day was left out: earlier definitions send the same evidence for other
  causes. The check counts a day without a prediction and one without a price alike, so the words
  do not say which. That the run held cash on a day without a prediction is said only of a run
  whose detail has `dated_by: return_end`: an older one has no row for such a day. A check stored
  under an earlier definition keeps its numbers as they were stored.

## §4 What the composer sends

The composer's "Checks" section shows guards as always on, claim checks as always
judged, and the stress checks of the chosen level (`rigor`): Quick runs none, Standard
runs costs ×2, one day late, break-even cost and each third, Thorough adds other seeds
agree. The quote's `check_policy` carries the thresholds and their scales; they
are fixed at quote time and kept at admission. The old "Extra checks" toggles are fixed
in the draft: the look-ahead check is a guard, always on; robustness is the stress
level; fading is a trigger; scouting is a run kind, not a check.

The Model step draws how the run is tested (`walkSchedule`). Learning window and test length
are calendar days, 365 a year, and the gap is trading days taken from the end of the learning
window, so it moves no test. The number of tests is "about": the prices on file and the real
dates can change it. When the quote keeps no months apart though some were asked for (its
`holdout` is null, or an older backend prices no line for it), the last months are drawn with
the rest and the chart says that they are not kept apart.

The price of a run does not hold the hold-out. Under the price, two lines say which months are
kept apart, and what their hold-out would cost later, only if it is asked for (`holdOutLater`).
On a plan that does not open a hold-out the second line says so. On a phone the price is folded
and the two lines are not. An older backend still prices it inside the run, on a line of its own,
and then the two lines are not drawn.

## §5 Trials and the hold-out

- Every variant computed is a trial. A claim's hurdle can rise with the number of
  trials; the row then says "The bar rose from X to Y with N trials". A variant picked
  after a set's results reads "Picked after results: can hold only on the hold-out."
- A run can keep a hold-out (`holdout: {months}`, 12, 24 or 36). The run page draws the
  period bar with the reserved stretch hatched and a mark for each opening, and each opening
  is logged. Once opened, each claim is judged a second time on the hold-out's numbers, beside
  its public row. The numbers are of one variant: the others of a set say whose they are, with
  the way to its page, and are not judged on them. The numbers also say how many of the hold-out's own periods
  were scored and why the others were left out ("Hold-out periods"), and which days they
  count ("Days counted", `lib/model-lab/counted-days.ts`): how many of how many, why the rest
  is left out, and the rule of the run. A run made under the earlier rule keeps its own words;
  one that did not record why says so, and without the block there is only the count.
  Every figure shows its unit, and one that the worker sends twice (in percent and as a fraction)
  shows once (`sealedMetricRows`). A name the page does not know stays as it was sent, with "unit
  not known".
- The hold-out is a step of its own (`lib/model-lab/holdout-step.ts`): the main test never
  runs it, and it runs only when the owner asks for it, on the kept variant. The button names
  the price; a dialog says the price, the time, the months, that the numbers show when it ends,
  how many times they were opened, that it uses the newest program, that no numbers cost nothing,
  and until when the data of the test is kept. A time over the limit of a job is said beside the limit, in hours or minutes, and
  the button stays. The request carries the price the reader saw: when it is not the price any
  more, nothing starts, and the dialog shows the new one.
- What stops an ask stays in the dialog until the reader closes it; the page is read again then.
  An answer that is lost does not say whether the hold-out started. The page reads it every two
  seconds and says what it found: it started, and the page shows it; or nothing started so far.
  The dialog can be closed meanwhile, and the same sentence stays beside the button.
  Once the button is gone the focus is on the words that say where the hold-out stands or why it
  cannot be asked for, and on the state in their place when the results of the run are gone.
- From then on the block says one of these, and each says what it costs and what comes next:
  waiting to start, running, being cancelled, gave no numbers (with the reason), cancelled, or
  opened. The page reads the hold-out alone every two seconds while it waits or runs, and is read
  whole again when it stands elsewhere. It can be cancelled, free. Without numbers nothing is
  charged. With numbers it is opened and charged in the same moment, and the sentence has the first
  two at once: the return after costs, and the points ahead of the benchmark or behind it.
- The page stops reading when the session ended (the second 401 in a row) or when the run is no
  longer this account's to read (403, 404), and says so with the way to sign in and back
  (`pollStop` in `lib/model-lab/run-poll.ts`). The progress of a run does the same. A cancel
  refused for the same reason says that nothing was cancelled, and does not offer to try again;
  an opening of stored numbers says that nothing was opened.
- Each variant of each run can open its own hold-out, on the same months. Where it is offered, the
  page and the dialog say how many times these months were opened, in any run (`looksLine`). It is a
  warning and stops nothing; it stands in the place of "Seen before".
- The page of a variant shows that variant's own numbers when it has opened them (`ofVariant`). The
  record lists every opening of the run; those of the other variants have their first two figures
  and the way to their page. Another variant that is kept can ask for its own, and the numbers stay.
- "Seen before" is said on the page before the ask, and again in the dialog. It says that the owner
  has already seen results on some of these dates, which is true of every kind the backend counts:
  the period of another run, an opening, the evidence of a feature. The record under the
  bar (openings, claims, numbers) is drawn only once something was opened, so that the block with
  its button and its two sentences keeps the page inside its length (FV-35).
- What stops the ask is said in the place of the button, one sentence for each reason the
  backend sends (`ask_unavailable`). A code this page does not know, or a part it cannot read,
  offers no button and says so.
- Keeping another variant leaves a hold-out that runs with its own: a line beside "Keep this
  variant" says it. The page of a run whose results expired still shows a hold-out that runs,
  with Cancel, and the numbers of one that was opened.
- Numbers that an older run stored inside its main test open free, by "Open hold-out" and its
  own dialog. An opening with no numbers to show is refused before anything is revealed.
- A variant whose run paid for a hold-out inside its main test and got no numbers (`not_scored`)
  reads "No hold-out numbers" and why; its main results stand. "Still charged" is said only when
  the receipt of the run has a `holdout` line (`paidInRun`): `not_scored` alone does not say who
  paid, and a backend from before the step answers it for the runs made with the step too.
- A backend that does not run the hold-out as a step sends none of its fields (`servesStep`), and
  the block then offers only the opening: on the kept variant, and not on one without numbers,
  which can never be opened there and so draws no record of openings.
- With no hold-out kept, the dashed mark says why (not built, not asked for, too short);
  it never reads as a pass.
