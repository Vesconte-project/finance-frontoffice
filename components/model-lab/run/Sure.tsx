import MissingValue from '@/components/ui/MissingValue'
import type { ChanceLine, ChanceScope, IntervalEstimate, PerformanceIntervals } from '@/lib/model-lab/contract'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { cn } from '@/lib/utils'
import { signed } from '../ui'

/*
 * How sure (finance-backend #148): a point with its 90% range on a scale that always
 * includes zero, the level the best of N trials reaches by chance, and the deflated
 * Sharpe probability on its 0 to 1 scale. Position and length only, in ink: no colour
 * for magnitude and no verdict words. A missing value keeps its reason, never a zero.
 */

/** `pts` reads like the headline's points ahead: one decimal, no unit word (its label says points). */
export type Unit = 'pct' | 'pts' | 'ratio'

export function formatUnit(x: number, unit: Unit): string {
  if (unit === 'pct') return `${signed(x)}%`
  if (unit === 'pts') return signed(x)
  return signed(x, 2)
}

/** The domain of a scale that holds every value and zero, with a little room at each end. */
function domain(values: readonly number[]): readonly [number, number] {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const pad = (hi - lo || 1) * 0.08
  return [lo - pad, hi + pad]
}

const at = ([lo, hi]: readonly [number, number], x: number) => `${((x - lo) / (hi - lo)) * 100}%`

/** The zero line, a range bar and the point, on one track. `size` sets the height. */
function Track({ scale, range, point, extra, size = 'sm', label }: {
  scale: readonly [number, number]
  range: readonly [number, number] | null
  point: number
  extra?: React.ReactNode
  size?: 'sm' | 'md'
  label: string
}) {
  const h = size === 'md' ? 'h-5' : 'h-3'
  return (
    <span className={cn('relative block', h)} role="img" aria-label={label} data-range-track="">
      <span aria-hidden="true" className="absolute inset-y-[-4px] border-l border-dotted border-[var(--text-muted)]" style={{ left: at(scale, 0) }} data-zero="" />
      {range ? (
        // A whisker: the 90% range as a thin line with a cap at each end.
        <i
          aria-hidden="true"
          className={cn('absolute top-1/2 block -translate-y-1/2 border-x-[1.5px] border-[var(--text-muted)]', size === 'md' ? 'h-3' : 'h-2.5')}
          style={{ left: at(scale, range[0]), width: `calc(${at(scale, range[1])} - ${at(scale, range[0])})` }}
          data-range=""
        >
          <span className="absolute inset-x-0 top-1/2 block h-[1.5px] -translate-y-1/2 bg-[var(--text-muted)]" />
        </i>
      ) : null}
      {extra}
      <i
        aria-hidden="true"
        className={cn('absolute top-1/2 block -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]', size === 'md' ? 'h-2.5 w-2.5' : 'h-2 w-2')}
        style={{ left: at(scale, point) }}
        data-point=""
      />
    </span>
  )
}

/** The whisker under a headline figure: its 90% range, zero marked. Nothing when the point itself is missing. */
export function Whisker({ estimate, unit, subject }: { estimate: IntervalEstimate | null | undefined; unit: Unit; subject: string }) {
  if (!estimate || estimate.point === null) return null
  const range = estimate.interval90
  if (!range) {
    const why = estimate.intervalUnavailable ?? undefined
    return (
      <span className="mt-1.5 block" data-whisker="" data-absent={reasonWord(why)}>
        <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject={`${subject}, 90% range`} />
      </span>
    )
  }
  const scale = domain([range[0], range[1], estimate.point])
  return (
    <span className="mt-1.5 block w-full max-w-[9.5rem] space-y-1" data-whisker="">
      <Track scale={scale} range={range} point={estimate.point} label={`${subject} ${formatUnit(estimate.point, unit)}, 90% range ${formatUnit(range[0], unit)} to ${formatUnit(range[1], unit)}, zero marked`} />
      <span className="block font-sans text-caption leading-none text-content-muted">
        90% <span className="font-mono tabular-nums">{formatUnit(range[0], unit)} to {formatUnit(range[1], unit)}</span>
      </span>
    </span>
  )
}

/** "n = 731 days · ~73 independent 10-day windows", each count with its reason when missing. */
export function SampleLine({ intervals, reason }: { intervals: PerformanceIntervals | null; reason: string }) {
  if (!intervals) {
    return (
      <p className="text-caption text-content-muted" data-effective-n="">
        <MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject="Ranges and n" />
      </p>
    )
  }
  const n = intervals.effectiveN
  const why = (key: string) => n.unavailable[key] ?? 'not_recorded'
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-content-muted" data-effective-n="">
      <span className="font-mono tabular-nums text-content-primary">
        n = {n.tradingDays !== null ? `${n.tradingDays.toLocaleString('en-US')} days` : null}
      </span>
      {n.tradingDays === null ? <MissingValue variant="label" reason={reasonWord(why('tradingDays'))} detail={reasonText(why('tradingDays'))} subject="Days" /> : null}
      <span aria-hidden="true">{' · '}</span>
      {n.independentHorizonWindows !== null && n.labelHorizonDays !== null ? (
        <span><span className="font-mono tabular-nums text-content-primary">~{n.independentHorizonWindows.toLocaleString('en-US')}</span> independent {n.labelHorizonDays}-day windows</span>
      ) : <MissingValue variant="label" reason={reasonWord(why('independentHorizonWindows'))} detail={reasonText(why('independentHorizonWindows'))} subject="Independent windows" />}
    </p>
  )
}

/** Block 3: each figure's 90% range as a bar on its own scale with zero, the point dotted. */
export function RangeRows({ intervals, rows }: { intervals: PerformanceIntervals; rows: readonly (readonly [string, IntervalEstimate, Unit])[] }) {
  return (
    <ul className="space-y-3" data-range-rows="">
      {rows.map(([name, e, unit]) => {
        const why = e.point === null ? e.pointUnavailable : e.intervalUnavailable
        return (
          <li key={name} className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)_11rem]" data-range-row={name}>
            <span className="text-caption text-content-muted">{name}</span>
            {e.point !== null && e.interval90 ? (
              <>
                <Track size="md" scale={domain([...e.interval90, e.point])} range={e.interval90} point={e.point} label={`${name} ${formatUnit(e.point, unit)}, 90% range ${formatUnit(e.interval90[0], unit)} to ${formatUnit(e.interval90[1], unit)}, zero marked`} />
                <span className="col-start-2 font-mono text-caption tabular-nums text-content-primary sm:col-start-3 sm:text-right">
                  {formatUnit(e.interval90[0], unit)} <span className="text-content-muted">·</span> {formatUnit(e.point, unit)} <span className="text-content-muted">·</span> {formatUnit(e.interval90[1], unit)}
                </span>
              </>
            ) : (
              <span className="sm:col-span-2">
                <MissingValue variant="label" reason={reasonWord(why ?? undefined)} detail={reasonText(why ?? undefined)} subject={`${name}, 90% range`} />
              </span>
            )}
          </li>
        )
      })}
      <li className="text-caption text-content-muted" data-range-method="">
        {intervals.resamples ? (
          <>5th to 95th of <span className="font-mono tabular-nums">{intervals.resamples}</span> resampled paths, blocks of ~<span className="font-mono tabular-nums">{intervals.meanBlockLengthDays}</span> days · zero marked</>
        ) : 'Nothing resampled'}
      </li>
    </ul>
  )
}

/**
 * One scope of the chance line: this run's Sharpe (point and range) against the level
 * the best of `completedTrials` reaches by chance, on one Sharpe scale with zero.
 */
export function ChanceRow({ scope, name, sharpe, line, setsBar = false, searched = null }: { scope: ChanceScope; name: string; sharpe: IntervalEstimate | null; line: ChanceLine; setsBar?: boolean; searched?: number | null }) {
  const m = scope.completedTrials
  const chance = scope.expectedBestSharpe
  const point = sharpe?.point ?? null
  const values = [chance, point, ...(sharpe?.interval90 ?? [])].filter((x): x is number => x !== null)
  const scale = domain(values)
  const words = m === null ? null : m === 1 ? '1 trial' : `best of ${m.toLocaleString('en-US')} by chance`
  return (
    <div className="space-y-2" data-chance-row={name}>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-caption">
        <span className="text-content-muted">{name}</span>
        {/* The scope whose trials set the luck checks' bar (founder decision 2026-12-07), in the state-tag pattern of "Picked after results" (Checks.tsx, OverviewBlocks.tsx). */}
        {setsBar ? <span className="rounded-sm border border-[var(--text)] px-1 text-xs leading-4 text-content-primary" data-sets-bar="">Sets the bar</span> : null}
        {chance !== null && words ? (
          <span className="text-content-primary" data-chance-words="">
            {words} ≈ <span className="font-mono tabular-nums">{signed(chance, 2)}</span>
            {/* ENG-828: the trials "Search settings for me" tried are part of N; the ledger says how many. */}
            {searched ? <span className="text-content-muted" data-chance-searched=""> · {searched.toLocaleString('en-US')} from the search</span> : null}
            <span className="text-content-muted"> ({line.assumption})</span>
          </span>
        ) : (
          <MissingValue variant="label" reason={reasonWord(scope.reason ?? undefined)} detail={reasonText(scope.reason ?? undefined)} subject={`${name}, chance line`} />
        )}
      </p>
      {point !== null ? (
        <div className="max-w-xl">
          <Track
            size="md"
            scale={scale}
            range={sharpe?.interval90 ?? null}
            point={point}
            label={`Sharpe ${signed(point, 2)}${chance !== null ? ` against ${words} ${signed(chance, 2)}` : ''}, zero marked`}
            extra={chance !== null ? (
              <i aria-hidden="true" className="absolute inset-y-[-4px] block w-0 border-l-2 border-dashed border-[var(--text)]" style={{ left: at(scale, chance) }} data-chance-mark="" />
            ) : null}
          />
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted">
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-[var(--text)]" />This variant <span className="font-mono tabular-nums text-content-primary">{signed(point, 2)}</span></span>
            {chance !== null ? <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 border-l-2 border-dashed border-[var(--text)]" />By chance</span> : null}
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 border-l border-dotted border-[var(--text-muted)]" />Zero</span>
          </p>
        </div>
      ) : null}
    </div>
  )
}

/** The deflated Sharpe probability as a number with its 0 to 1 scale, or its reason. */
export function Probability({ scope }: { scope: ChanceScope }) {
  const p = scope.deflatedSharpeProbability
  if (p === null) {
    const why = scope.probabilityUnavailable ?? undefined
    return <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject="Deflated Sharpe probability" />
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1" data-deflated="">
      <span className="font-mono text-[1.25rem] leading-tight tabular-nums text-content-primary">{p.toFixed(2)}</span>
      <span className="inline-flex items-center gap-1.5 text-caption text-content-muted">
        <span className="font-mono">0</span>
        <span className="relative block h-3 w-24" role="img" aria-label={`${p.toFixed(2)} on a scale from 0 to 1`}>
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 block h-px -translate-y-1/2 bg-[var(--line-strong)]" />
          <i aria-hidden="true" className="absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${p * 100}%` }} />
        </span>
        <span className="font-mono">1</span>
      </span>
    </span>
  )
}
