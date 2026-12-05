import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { Section, Tag } from '@/components/model-lab/ui'
import type { CheckPolicy, Quote, Rigor } from '@/lib/model-lab/contract'
import {
  CHECK_WORDS,
  CLAIM_CHECKS,
  GUARD_IDS,
  HOLDOUT_HISTORY_YEARS,
  HOLDOUT_MONTHS,
  HOLDOUT_OFFERED,
  PLACEBO_OFFERED,
  RIGORS,
  RIGOR_WORDS,
  STRESS_CHECKS,
  checksLine,
  guardQuestion,
  holdoutLine,
  policyStamp,
  stressFor,
  thresholdText,
} from '@/lib/model-lab/check-policy'
import { amountFigure } from '@/lib/model-lab/composer-view'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import styles from './checks.module.css'

/** Each level's quote for the same draft: a quote, null while it is priced, or 'failed'. */
export type LevelQuotes = Readonly<Record<Rigor, Quote | null | 'failed'>>

type Props = {
  rigor: Rigor
  onRigor: (rigor: Rigor) => void
  /** The current level's criteria, from its quote; null until priced or when the quote has none. */
  policy: CheckPolicy | null
  /** Null when no price is asked for (Free, no stocks yet): the price rows are left out. */
  levels: LevelQuotes | null
  holdout: number | null
  onHoldout: (months: number | null) => void
  quote: Quote | null
}

/**
 * "Checks" (plan F2.3; ia-and-checks.md §3): one row per family. Guards are always
 * on; the claim is always judged; stress is the one choice, by level, with what each
 * level adds and its served price. Thresholds are the quote's `check_policy`, as
 * numbers with their scale. No states here: nothing has run yet.
 */
export default function ChecksSection({ rigor, onRigor, policy, levels, holdout, onHoldout, quote }: Props) {
  return (
    <Section title="Checks" aside={policy ? <span className="font-mono tabular-nums" data-check-policy={policy.sha256}>{policyStamp(policy)}</span> : 'Fixed when priced'}>
      <div className={styles.families}>
        <Family name="Guards" status="Always on" id="guards">
          <ul className={styles.guards} aria-label="Guards">
            {GUARD_IDS.map((id) => (
              <li key={id}><Tag>{guardQuestion(id)}</Tag></li>
            ))}
          </ul>
        </Family>

        <Family name="Claim" status="Always judged" id="claim">
          <dl className={styles.criteria} aria-label="Claim checks">
            {(policy?.claimChecks ?? CLAIM_CHECKS).map((id) => (
              <div key={id} className={styles.criterion} data-check={id}>
                <dt>{CHECK_WORDS[id].question}</dt>
                <dd className={styles.threshold}>{thresholdText(id, policy) ?? <MissingValue reason={MISSING_REASON.notKnown} subject="Threshold" />}</dd>
                {CHECK_WORDS[id].note ? <dd className={styles.note}>{CHECK_WORDS[id].note}</dd> : null}
              </div>
            ))}
          </dl>
        </Family>

        <Family name="Stress" status={`${stressFor(rigor, policy).length} of ${STRESS_CHECKS.length}`} id="stress">
          <div className="space-y-3">
            <SegmentedControl options={RIGORS} optionDetails={RIGOR_WORDS} value={rigor} onChange={onRigor} ariaLabel="Stress checks" fill />
            <StressMatrix rigor={rigor} policy={policy} levels={levels} />
          </div>
        </Family>

        <Family name="Placebo" status={PLACEBO_OFFERED ? (rigor === 'thorough' ? 'On' : 'Thorough only') : 'Not available yet'} id="placebo" unavailable={!PLACEBO_OFFERED}>
          <p className={styles.slot}>Shuffled labels, label shift, input delay</p>
        </Family>

        <Family name="Hold-out" status={HOLDOUT_OFFERED ? (holdout ? `${holdout} months` : 'Off') : 'Not available yet'} id="holdout" unavailable={!HOLDOUT_OFFERED}>
          {HOLDOUT_OFFERED ? (
            <HoldoutChoice months={holdout} onChange={onHoldout} quote={quote} />
          ) : (
            <p className={styles.slot} data-holdout-slot="">
              {HOLDOUT_MONTHS[0]} to {HOLDOUT_MONTHS[HOLDOUT_MONTHS.length - 1]} months kept apart, opened once · {HOLDOUT_HISTORY_YEARS} years of history
            </p>
          )}
        </Family>
      </div>
    </Section>
  )
}

function Family({ name, status, id, unavailable = false, children }: { name: string; status: string; id: string; unavailable?: boolean; children: React.ReactNode }) {
  return (
    <section className={styles.family} data-check-family={id} data-unavailable={unavailable ? '' : undefined} aria-labelledby={`checks-${id}`}>
      <div className={styles.familyHead}>
        <h3 id={`checks-${id}`} className="text-label-sm font-medium text-content-primary">{name}</h3>
        <span className="text-caption text-content-muted">{status}</span>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

/** Which stress checks each level runs (ink disc) and the served price of each level. */
function StressMatrix({ rigor, policy, levels }: { rigor: Rigor; policy: CheckPolicy | null; levels: LevelQuotes | null }) {
  return (
    <table className={styles.matrix} data-stress-matrix="">
      <caption className="sr-only">Stress checks by level</caption>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">Check</span></th>
          {RIGORS.map((level) => (
            <th key={level} scope="col" data-chosen={level === rigor ? '' : undefined}>{RIGOR_WORDS[level].label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {STRESS_CHECKS.map((id) => (
          <tr key={id} data-check={id}>
            <th scope="row">
              <span className={styles.question}>{CHECK_WORDS[id].question}</span>
              <span className={styles.threshold}>{thresholdText(id, policy) ?? thresholdText(id, null)}</span>
              {CHECK_WORDS[id].note ? <span className={styles.note}>{CHECK_WORDS[id].note}</span> : null}
            </th>
            {RIGORS.map((level) => {
              const runs = stressFor(level, policy).includes(id)
              return (
                <td key={level} data-chosen={level === rigor ? '' : undefined}>
                  <span role="img" aria-label={runs ? 'Runs' : 'Not run'} className={styles.mark} data-runs={runs ? '' : undefined} />
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
      {levels ? (
        <tfoot>
          <PriceRow label="Checks" rigor={rigor} levels={levels} pick={(q) => checksLine(q)?.amount ?? null} />
          <PriceRow label="Run total" rigor={rigor} levels={levels} pick={(q) => q.total} />
        </tfoot>
      ) : null}
    </table>
  )
}

function PriceRow({ label, rigor, levels, pick }: { label: string; rigor: Rigor; levels: LevelQuotes; pick: (quote: Quote) => number | null }) {
  const unit = RIGORS.map((level) => levels[level]).find((q): q is Quote => q !== null && q !== 'failed')?.unit
  return (
    <tr data-price-row={label}>
      <th scope="row">
        <span className={styles.question}>{label}</span>
        {unit ? <span className={styles.note}>{unit.many}</span> : null}
      </th>
      {RIGORS.map((level) => {
        const q = levels[level]
        const amount = q && q !== 'failed' ? pick(q) : null
        return (
          <td key={level} data-chosen={level === rigor ? '' : undefined} className={styles.figure}>
            {q === null ? (
              <span className={styles.pending} aria-label="Pricing" role="img" />
            ) : amount === null ? (
              <MissingValue reason={MISSING_REASON.notKnown} subject={`${label}, ${RIGOR_WORDS[level].label}`} />
            ) : amount === 0 ? (
              'Free'
            ) : (
              amountFigure(amount)
            )}
          </td>
        )
      })}
    </tr>
  )
}

/** Opt-in hold-out (B3.1): months kept apart and the quote's sealed-pass line. Shown only once the platform takes it. */
function HoldoutChoice({ months, onChange, quote }: { months: number | null; onChange: (months: number | null) => void; quote: Quote | null }) {
  const line = holdoutLine(quote)
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-content-primary">
        <input
          type="checkbox"
          checked={months !== null}
          onChange={(event) => onChange(event.target.checked ? HOLDOUT_MONTHS[0] : null)}
          className="h-4 w-4 cursor-pointer accent-[var(--accent)]"
        />
        Keep a hold-out
      </label>
      {months !== null ? (
        <>
          <SegmentedControl
            options={HOLDOUT_MONTHS.map(String) as unknown as readonly ('12' | '24' | '36')[]}
            value={String(months) as '12' | '24' | '36'}
            onChange={(value) => onChange(Number(value))}
            ariaLabel="Months kept apart"
          />
          <p className={cn(styles.slot, 'font-mono tabular-nums')}>
            {HOLDOUT_HISTORY_YEARS} years of history{line ? ` · sealed pass ${line.amount === 0 ? 'free' : amountFigure(line.amount)}` : ''}
          </p>
        </>
      ) : null}
    </div>
  )
}
