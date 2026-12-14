import MissingValue from '@/components/ui/MissingValue'
import BoardSlot from './BoardSlot'
import AvailTag from '@/components/model-lab/frame/AvailTag'
import type { Availability } from '@/lib/model-lab/availability'
import type { CheckPolicy, PolicyCheckId, Quote, Rigor } from '@/lib/model-lab/contract'
import { CLAIM_CHECKS, PLACEBO_OFFERED, RIGORS, RIGOR_WORDS, STRESS_CHECKS, stressFor, thresholdText } from '@/lib/model-lab/check-policy'
import { BOARD_CLAIM_ROWS, BOARD_STRESS_ROWS, CHECK_BOARD_WORDS } from '@/lib/model-lab/composer-board'
import { servedPayload, type ServedPayload } from '@/lib/model-lab/board-elements'
import { amountFigure } from '@/lib/model-lab/composer-view'
import { planName } from '@/lib/model-lab/frame'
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
  /** Null when no price is asked for (Free, no stocks yet): the cards show no price. */
  levels: LevelQuotes | null
  /** The served availability of each level (the `rigor` setting's options). */
  levelTag: (rigor: Rigor) => Availability | null
  /** The rows whose results the viewer's plan does not show (served `locked_plan`), with the plan that shows them; null when none. */
  locked?: LockedRows | null
}

export type LockedRows = Readonly<{ rows: ReadonlySet<string>; plan: string | null; reason: string | null }>

const LEVEL_SUB: Readonly<Record<Rigor, (stress: number) => string>> = {
  quick: () => 'Claims only',
  standard: (n) => `Adds ${n} stress tests`,
  thorough: () => 'Adds shuffled answers',
}

/**
 * Composer7 "Check depth" and its matrix: three level cards (what each adds, its served price
 * and tag), then which checks each level runs, claims first, in the board's words. Thresholds
 * are the quote's `check_policy`; they stay in each row's description. A board check the
 * quote's policy does not price is Being built in its row. Nothing has run yet: no verdicts.
 */
export default function ChecksSection({ rigor, onRigor, policy, levels, levelTag, locked = null }: Props) {
  const claims = policy?.claimChecks ?? CLAIM_CHECKS
  const priced = (id: string): id is PolicyCheckId => (claims as readonly string[]).includes(id) || (STRESS_CHECKS as readonly string[]).includes(id)
  // The checks the quote's policy prices (`check:<id>`): a row it does not price stays Being built.
  const served = servedPayload({ fields: [...[...BOARD_CLAIM_ROWS, ...BOARD_STRESS_ROWS].filter(priced), ...(PLACEBO_OFFERED ? ['placebo'] : [])].map((id) => `check:${id}`) })
  return (
    <section aria-labelledby="check-depth" className="space-y-3" data-checks="" data-check-policy={policy?.sha256}>
      <h3 id="check-depth" className="text-card-title text-content-primary">Check depth</h3>
      <div role="radiogroup" aria-label="Check depth" className="grid grid-cols-3 gap-2" data-check-levels="">
        {RIGORS.map((level) => {
          const chosen = level === rigor
          const tag = levelTag(level)
          const off = tag !== null && !tag.selectable
          const quote = levels?.[level]
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={chosen}
              disabled={off && !chosen}
              onClick={() => onRigor(level)}
              data-level={level}
              className={cn(
                'flex min-h-11 flex-col items-start gap-1 rounded-md border px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:px-4 sm:py-3',
                chosen ? 'border-[var(--accent)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)] hover:border-[var(--line-strong)]',
                off && 'cursor-not-allowed border-dashed'
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium text-content-primary">
                <span aria-hidden="true" className={cn('inline-block h-3.5 w-3.5 shrink-0 rounded-full border', chosen ? 'border-[var(--accent)] bg-[radial-gradient(var(--accent)_45%,transparent_50%)]' : 'border-[var(--line-strong)]')} />
                {RIGOR_WORDS[level].label}
              </span>
              <span className="text-caption text-content-muted">{LEVEL_SUB[level](stressFor(level, policy).length)}</span>
              {levels ? (
                <span className="font-mono text-sm tabular-nums text-content-primary" data-level-price="">
                  {quote === null || quote === undefined ? (
                    <span className={styles.pending} aria-label="Pricing" role="img" />
                  ) : quote === 'failed' ? (
                    <MissingValue reason={MISSING_REASON.notKnown} subject={`${RIGOR_WORDS[level].label} price`} />
                  ) : (
                    <>
                      {quote.total === 0 ? 'Free' : amountFigure(quote.total)}
                      {quote.total === 0 ? null : <span className="ml-1 font-sans text-caption text-content-muted">{quote.unit.many}</span>}
                    </>
                  )}
                </span>
              ) : null}
              {tag ? <span className="mt-auto pt-1"><AvailTag tag={tag.tag} reason={tag.reason} /></span> : null}
            </button>
          )
        })}
      </div>

      <table className={styles.matrix} data-stress-matrix="">
        <caption className="sr-only">Which checks each level runs</caption>
        <thead>
          <tr>
            <th scope="col">Check</th>
            {RIGORS.map((level) => (
              <th key={level} scope="col" data-chosen={level === rigor ? '' : undefined}>{RIGOR_WORDS[level].label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <GroupRow label="Claims" />
          {BOARD_CLAIM_ROWS.map((id) =>
            priced(id) ? <CheckRow key={id} id={id} rigor={rigor} policy={policy} runs={() => true} locked={locked?.rows.has(id) ?? false} /> : <PendingRow key={id} id={id} served={served} />
          )}
          <GroupRow label="Stress tests" />
          {BOARD_STRESS_ROWS.map((id) =>
            priced(id) ? <CheckRow key={id} id={id} rigor={rigor} policy={policy} runs={(level) => stressFor(level, policy).includes(id as never)} locked={locked?.rows.has(id) ?? false} /> : <PendingRow key={id} id={id} served={served} />
          )}
          {PLACEBO_OFFERED ? <CheckRow id="placebo" rigor={rigor} policy={policy} runs={(level) => level === 'thorough'} locked={locked?.rows.has('placebo') ?? false} /> : <PendingRow id="placebo" served={served} />}
        </tbody>
      </table>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted" data-check-legend="">
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className={styles.mark} data-runs="" />Runs</span>
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className={styles.mark} />Not run</span>
        <span>Shuffled answers: one variant only</span>
        {/* Composer7: served `locked_plan` rows still run; their results show on that plan only. */}
        {locked ? (
          <span className="flex flex-wrap items-center gap-1.5" data-check-locked="">
            <span aria-hidden="true" className={styles.mark} data-runs="" data-locked="" />
            <AvailTag tag="Locked · plan" reason={locked.reason} />
            <span>{`Statistics results show on ${lockedPlan(locked.plan)} only.`}</span>
          </span>
        ) : null}
      </p>
    </section>
  )
}

function GroupRow({ label }: { label: string }) {
  return (
    <tr data-check-group={label}>
      <th scope="colgroup" colSpan={4} className="!pt-3 font-mono text-caption uppercase tracking-wide text-content-muted">{label}</th>
    </tr>
  )
}

function CheckRow({ id, rigor, policy, runs, locked = false }: { id: string; rigor: Rigor; policy: CheckPolicy | null; runs: (level: Rigor) => boolean; locked?: boolean }) {
  const threshold = id === 'placebo' ? null : thresholdText(id as PolicyCheckId, policy) ?? thresholdText(id as PolicyCheckId, null)
  return (
    <tr data-check={id} data-check-locked-row={locked ? '' : undefined}>
      <th scope="row" title={threshold ?? undefined}>
        <span className={styles.question}>{CHECK_BOARD_WORDS[id]}</span>
        {threshold ? <span className="sr-only" data-threshold="">{`, passes at ${threshold}`}</span> : null}
      </th>
      {RIGORS.map((level) => {
        const on = runs(level)
        return (
          <td key={level} data-chosen={level === rigor ? '' : undefined}>
            <span role="img" aria-label={on ? (locked ? 'Runs; results locked to plan' : 'Runs') : 'Not run'} className={styles.mark} data-runs={on ? '' : undefined} data-locked={on && locked ? '' : undefined} />
          </td>
        )
      })}
    </tr>
  )
}

/** A board check the quote's policy does not price yet: its row stays, Being built across the levels. */
function PendingRow({ id, served }: { id: string; served: ServedPayload }) {
  return (
    <tr data-check={id} data-check-pending="">
      <th scope="row"><span className={cn(styles.question, 'text-content-muted')}>{CHECK_BOARD_WORDS[id]}</span></th>
      <td colSpan={3}><BoardSlot link={{ field: `check:${id}` }} payload={served} placeholder={{ kind: 'cell', subject: CHECK_BOARD_WORDS[id], height: 20 }}>{() => null}</BoardSlot></td>
    </tr>
  )
}

/** "the internal plan" from the served block plan; "a higher plan" when it is not known. */
function lockedPlan(plan: string | null): string {
  const name = planName(plan)
  return name ? `the ${name.toLowerCase()}` : 'a higher plan'
}
