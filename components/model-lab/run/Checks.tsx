import MissingValue from '@/components/ui/MissingValue'
import type { GuardCheck, GuardState } from '@/lib/model-lab/contract'
import { GUARD_STATE_WORD, GUARD_WORDS, guardAnchor, guardCount, guardSample, guardThreshold, guardValue } from '@/lib/model-lab/guards'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'

/*
 * Checks as ia-and-checks §3.3 draws them. The row is the unit and sits in the
 * block whose evidence answers it; the strip is an index of marks, grouped by
 * family, each jumping to its row. Ink shapes only, never green or red: a solid
 * disc holds, a ring does not hold, a dashed ring was not evaluated (with its reason).
 */

export function StateMark({ state, className }: { state: GuardState; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-check-mark={state}
      className={cn(
        'inline-block h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] border-[var(--text)]',
        state === 'holds' && 'bg-[var(--text)]',
        state === 'not_evaluated' && 'border-dashed border-[var(--text-muted)]',
        className
      )}
    />
  )
}

/** The value on a track from 0 that includes the threshold (a tick); nothing is drawn for a value not evaluated. */
function Track({ g }: { g: GuardCheck }) {
  const top = Math.max(g.sampleSize ?? 0, g.value ?? 0, g.threshold, 1)
  const at = (x: number) => `${(x / top) * 100}%`
  return (
    <span aria-hidden="true" className="relative block h-3 w-20 shrink-0" data-check-track="">
      <span className={cn('absolute inset-x-0 top-1/2 border-t', g.value === null ? 'border-dashed border-[var(--line-strong)]' : 'border-[var(--line-strong)]')} />
      <span className="absolute inset-y-0 border-l-[1.5px] border-[var(--text-muted)]" style={{ left: at(g.threshold) }} data-check-threshold="" />
      {g.value !== null ? (
        <i
          className={cn('absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--text)]', g.state === 'holds' && 'bg-[var(--text)]', g.state === 'does_not_hold' && 'bg-[var(--surface)]')}
          style={{ left: at(g.value) }}
        />
      ) : null}
    </span>
  )
}

export function CheckRow({ g, source }: { g: GuardCheck; source: boolean }) {
  const w = GUARD_WORDS[g.id]
  const value = guardValue(g)
  const sample = guardSample(g)
  return (
    <li id={guardAnchor(g.id)} className="scroll-mt-24 border-t border-[var(--line)] py-2.5 first:border-t-0" data-check-row={g.id} data-check-state={g.state}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_5rem_minmax(11rem,auto)_7rem]">
        <span className="min-w-0 text-body-sm text-content-primary">
          {w.question}
          {source ? <span className="block text-caption text-content-muted">{w.source}</span> : null}
        </span>
        <span className="col-start-2 row-start-1 inline-flex items-center gap-1.5 justify-self-end text-caption text-content-primary sm:col-start-4 sm:justify-self-start">
          <StateMark state={g.state} />
          {GUARD_STATE_WORD[g.state]}
        </span>
        <span className="hidden sm:block"><Track g={g} /></span>
        <span className="col-span-2 font-mono text-caption tabular-nums text-content-muted sm:col-span-1 sm:col-start-3 sm:row-start-1">
          {value ? <span className="text-content-primary">{value}</span> : <span>{reasonText(g.reason ?? undefined)}</span>}
          {value && sample ? ` ${sample}` : null}
          {` · ${guardThreshold(g)}`}
        </span>
      </div>
    </li>
  )
}

/** The guards whose evidence is in one block, under that evidence. */
export function CheckRows({ guards, source }: { guards: readonly GuardCheck[]; source: boolean }) {
  if (!guards.length) return null
  return (
    <div className="space-y-1" data-checks="">
      <h3 className="text-caption text-content-muted">{guards.length === 1 ? 'Guard' : 'Guards'}</h3>
      <ul>{guards.map((g) => <CheckRow key={g.id} g={g} source={source} />)}</ul>
    </div>
  )
}

/**
 * The summary: one mark per check, grouped by family, counts never across families.
 * `href` prefixes each mark's jump (another page's run); `reason` explains guards not served.
 */
export function CheckStrip({ guards, reason, href = '' }: { guards: readonly GuardCheck[] | null; reason?: string; href?: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption" data-check-strip="">
      <span className="inline-flex items-center gap-2" data-check-family="guard">
        <span className="text-content-muted">Guards</span>
        {guards ? (
          <>
            <span className="inline-flex items-center gap-1">
              {guards.map((g) => (
                <a key={g.id} href={`${href}#${guardAnchor(g.id)}`} aria-label={`${GUARD_WORDS[g.id].question}: ${GUARD_STATE_WORD[g.state]}`} className="inline-flex h-6 w-4 items-center justify-center">
                  <StateMark state={g.state} />
                </a>
              ))}
            </span>
            <span className="font-mono tabular-nums text-content-primary" data-guard-count="">{guardCount(guards)}</span>
          </>
        ) : (
          <MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject="Guards" />
        )}
      </span>
      <span className="inline-flex items-center gap-2" data-check-family="claim">
        <span className="text-content-muted">Claim</span>
        <MissingValue variant="label" reason={MISSING_REASON.notBuilt} subject="Claim checks" />
      </span>
      <span className="inline-flex items-center gap-2" data-check-family="stress">
        <span className="text-content-muted">Stress</span>
        <MissingValue variant="label" reason={MISSING_REASON.notBuilt} subject="Stress checks" />
      </span>
    </span>
  )
}

/** The key to the marks, once, where the strip is read. */
export function CheckKey() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted" data-check-key="">
      {(['holds', 'does_not_hold', 'not_evaluated'] as const).map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5"><StateMark state={s} />{GUARD_STATE_WORD[s]}</span>
      ))}
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 border-l-[1.5px] border-[var(--text-muted)]" />Threshold</span>
      <span>Point values, no interval</span>
    </p>
  )
}
