import { Equal, EqualNot, Minus } from 'lucide-react'
import EquityChart, { type ChartItem } from '@/components/model-lab/EquityChart'
import MissingValue from '@/components/ui/MissingValue'
import type { CompareFact, CompareFactState, ConfigDifference, DifferenceYear, IntervalEstimate, PairedDifference, RunComparison, VariantDetail } from '@/lib/model-lab/contract'
import { type JobGuard, FACT_LABEL, STATE_LABEL, factRows, factsClaim, jobName } from '@/lib/model-lab/compare'
import { changedEngines, enginesNote } from '@/lib/model-lab/engine-words'
import { changedInputs, inputName } from '@/lib/model-lab/input-words'
import { basisLabel, benchmarkName, reasonText, reasonWord } from '@/lib/model-lab/results'
import { formatDayRange, formatFullDay, formatMonthYearTick } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { Section, signed } from '../ui'

/*
 * Compare two runs (round-3 Compare board, IA 2.6). What changed comes first, then the
 * facts, then the difference and the charts, and only for two runs of the same job
 * (`JobGuard`). The difference figure only when every fact is the same, as the platform serves it. When
 * they differ, each run keeps its own chart and axis: never re-based to look alike.
 * Ink only: a fact's state is a shape, a loss is red with its sign, nothing is coloured
 * by size, and no word judges which run is better.
 */

export type CompareSideView = Readonly<{
  /** "A" or "B". */
  tag: 'A' | 'B'
  /** "Run of Nov 28", with the variant for a set. */
  name: string
  statement: string
  /** The side's job as the comparison serves it, in the reader's words; null when not recorded. */
  job: string | null
  href: string
  detail: VariantDetail | null
}>

const pts = (x: number) => `${signed(x)} pts`
const pct = (x: number) => `${signed(x)}%`

/* ---------- 1. the four facts ---------- */

const MARK: Readonly<Record<CompareFactState, { Icon: typeof Equal; look: string }>> = {
  same: { Icon: Equal, look: 'border-[var(--line-strong)] text-content-secondary' },
  differs: { Icon: EqualNot, look: 'border-[var(--text)] bg-[var(--text)] text-[var(--surface)]' },
  unknown: { Icon: Minus, look: 'border-dashed border-[var(--text-muted)] text-content-muted' },
}

function StateMark({ state }: { state: CompareFactState }) {
  const { Icon, look } = MARK[state]
  return (
    <span role="img" aria-label={STATE_LABEL[state]} className={cn('inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px]', look)}>
      <Icon aria-hidden="true" strokeWidth={2.5} className="h-3 w-3" />
    </span>
  )
}

/** One side's recorded value of a fact, in the reader's words; null where it was not recorded. */
function factText(row: CompareFact, side: 'a' | 'b'): string | null {
  if (row.fact === 'period') {
    const v = row[side]
    return v.start && v.end ? formatDayRange(v.start, v.end) : null
  }
  if (row.fact === 'snapshot') {
    // Head and tail: two hashes can share a long prefix, so the head alone could read as the same.
    const sha = row[side].datasetSha256
    return sha ? (sha.length > 16 ? `${sha.slice(0, 8)}…${sha.slice(-6)}` : sha) : null
  }
  if (row.fact === 'benchmark') {
    const v = row[side]
    if (v.type === 'cash') return 'Cash'
    if (!v.symbol || !v.returnBasis) return null
    return `${v.symbol} · ${basisLabel(v.returnBasis)}`
  }
  if (row.fact === 'job') {
    const job = row[side].job
    return job ? jobName(job) : null
  }
  const v = row[side]
  if (v.costsEnabled === false) return 'Off'
  if (v.costsEnabled === null || v.transactionCostBps === null || v.slippageBps === null) return null
  return `${v.transactionCostBps} + ${v.slippageBps} bps`
}

function FactValue({ row, side }: { row: CompareFact; side: 'a' | 'b' }) {
  const text = factText(row, side)
  const tag = side.toUpperCase()
  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <span className="w-3 shrink-0 font-mono text-caption text-content-muted">{tag}</span>
      {text === null ? (
        <MissingValue reason={MISSING_REASON.notRecorded} subject={`${tag}, ${FACT_LABEL[row.fact].toLowerCase()}`} variant="label" />
      ) : (
        <span className={cn('min-w-0 break-words text-body-sm text-content-primary', row.fact === 'snapshot' || row.fact === 'costs' ? 'font-mono tabular-nums' : null)} title={text}>{text}</span>
      )}
    </span>
  )
}

export function Facts({ comparison }: { comparison: RunComparison }) {
  if (!comparison.facts) {
    const why = comparison.unavailable.facts
    return (
      <Section title="Comparable?">
        <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject="Comparability" />
      </Section>
    )
  }
  const rows = factRows(comparison) ?? comparison.facts
  return (
    <Section title="Comparable?" aside={factsClaim(comparison)}>
      <ul className={cn('grid gap-x-6 gap-y-5 sm:grid-cols-2', rows.length === 5 ? 'lg:grid-cols-3 2xl:grid-cols-5' : 'xl:grid-cols-4')} aria-label="Comparability facts" data-facts="">
        {rows.map((row) => (
          <li key={row.fact} className="min-w-0 space-y-2" data-fact={row.fact} data-state={row.state}>
            <p className="flex items-center gap-2">
              <StateMark state={row.state} />
              <span className="text-label-sm font-medium text-content-primary">{FACT_LABEL[row.fact]}</span>
              <span className="text-caption text-content-muted">{STATE_LABEL[row.state]}</span>
            </p>
            <div className="space-y-1 pl-[30px]">
              <FactValue row={row} side="a" />
              <FactValue row={row} side="b" />
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

/* ---------- 2. lines ---------- */

const sameDates = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((d, i) => d === b[i])

function sideLines(side: CompareSideView): { dates: readonly string[]; items: ChartItem[] } | null {
  const d = side.detail
  if (!d?.dates || !d.series?.netEquity) return null
  const items: ChartItem[] = [{ name: `${side.tag} · after costs`, series: d.series.netEquity, color: 'var(--text)', tag: side.tag }]
  if (d.series.benchmarkEquity) items.push({ name: benchmarkName(d.benchmarkSymbol), series: d.series.benchmarkEquity, color: 'var(--text-muted)', dash: '4 3' })
  return { dates: d.dates, items }
}

function NoLine({ side }: { side: CompareSideView }) {
  const why = side.detail === null ? 'detail_unread' : side.detail.unavailable.series ?? side.detail.unavailable.netEquity
  return <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject={`${side.tag}, growth of 1`} />
}

/** Both runs on one axis: only when they cover the same dates. */
export function Overlay({ a, b }: { a: CompareSideView; b: CompareSideView }) {
  const la = sideLines(a)
  const lb = sideLines(b)
  if (!la || !lb || !sameDates(la.dates, lb.dates)) return <SideBySide a={a} b={b} />
  const items: ChartItem[] = [
    { name: `${a.tag} · after costs`, series: la.items[0].series, color: 'var(--text)', tag: 'A' },
    { name: `${b.tag} · after costs`, series: lb.items[0].series, color: 'var(--text-muted)', tag: 'B' },
  ]
  return (
    <Section title="Growth of 1">
      <div data-overlay="">
        <EquityChart dates={la.dates} items={items} label="A and B after costs, growth of 1, same dates" />
      </div>
    </Section>
  )
}

/** Each run with its own axis and benchmark, side by side. */
export function SideBySide({ a, b }: { a: CompareSideView; b: CompareSideView }) {
  return (
    <Section title="Growth of 1" aside="Each on its own dates">
      <div className="grid gap-6 lg:grid-cols-2" data-side-by-side="">
        {[a, b].map((side) => {
          const lines = sideLines(side)
          return (
            <figure key={side.tag} className="min-w-0 space-y-2" data-side={side.tag}>
              <figcaption className="text-label-sm font-medium text-content-primary"><span className="font-mono">{side.tag}</span> · {side.name}</figcaption>
              {lines ? <EquityChart dates={lines.dates} items={lines.items} label={`${side.tag}, growth of 1`} height={220} /> : <NoLine side={side} />}
            </figure>
          )
        })}
      </div>
    </Section>
  )
}

/* ---------- 3. the difference ---------- */

/** A point and its 90% range on a scale that always holds zero. */
function RangeRow({ label, estimate }: { label: string; estimate: IntervalEstimate }) {
  if (estimate.point === null) {
    const why = estimate.pointUnavailable ?? undefined
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2">
        <span className="text-body-sm text-content-primary">{label}</span>
        <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject={label} />
      </div>
    )
  }
  const range = estimate.interval90
  const lo = Math.min(0, estimate.point, ...(range ?? []))
  const hi = Math.max(0, estimate.point, ...(range ?? []))
  const pad = (hi - lo || 1) * 0.08
  const at = (x: number) => `${((x - (lo - pad)) / (hi - lo + 2 * pad)) * 100}%`
  return (
    <div className="grid grid-cols-1 items-center gap-x-6 gap-y-1.5 py-2 sm:grid-cols-[12rem_minmax(0,1fr)_11rem]" data-range-row="">
      <span className="text-body-sm text-content-primary">{label}</span>
      <span
        className="relative block h-5"
        role="img"
        aria-label={`${label} ${pts(estimate.point)}${range ? `, 90% range ${pts(range[0])} to ${pts(range[1])}` : ''}, zero marked`}
      >
        <span aria-hidden="true" className="absolute inset-y-[-4px] border-l border-dotted border-[var(--text-muted)]" style={{ left: at(0) }} data-zero="" />
        {range ? (
          <i aria-hidden="true" className="absolute top-1/2 block h-3 -translate-y-1/2 border-x-[1.5px] border-[var(--text-muted)]" style={{ left: at(range[0]), width: `calc(${at(range[1])} - ${at(range[0])})` }} data-range="">
            <span className="absolute inset-x-0 top-1/2 block h-[1.5px] -translate-y-1/2 bg-[var(--text-muted)]" />
          </i>
        ) : null}
        <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: at(estimate.point) }} />
      </span>
      <span className="flex flex-wrap items-baseline gap-x-3 font-mono text-caption tabular-nums sm:justify-end">
        <span className={cn('text-body-sm', estimate.point < 0 ? 'text-[var(--down)]' : 'text-content-primary')}>{pts(estimate.point)}</span>
        {range ? (
          <span className="text-content-muted"><span className="font-sans">90%</span> {signed(range[0])} to {signed(range[1])}</span>
        ) : (
          <MissingValue variant="label" reason={reasonWord(estimate.intervalUnavailable ?? undefined)} detail={reasonText(estimate.intervalUnavailable ?? undefined)} subject={`${label}, 90% range`} />
        )}
      </span>
    </div>
  )
}

/**
 * The served daily A − B, summed day by day in points, on the shared dates. The band
 * around zero is the total's 90% range moved to zero: how far the sum can wander when
 * the two runs are alike. Its own scale, never the runs' growth axis.
 */
function DifferenceChart({ difference }: { difference: PairedDifference }) {
  const { dates, daily, totalPoints } = difference
  const n = dates.length
  if (n < 2) return null
  const sum: number[] = []
  daily.reduce((acc, x, i) => (sum[i] = acc + x * 100), 0)
  const band = totalPoints.point !== null && totalPoints.interval90 ? [totalPoints.interval90[0] - totalPoints.point, totalPoints.interval90[1] - totalPoints.point] as const : null
  const values = [0, ...sum, ...(band ?? [])]
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo || 1) * 0.08
  const W = 1100
  const H = 220
  const L = 52
  const R = 84
  const T = 10
  const B = 24
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - T - B)
  const end = sum[n - 1]
  const ticks = [0, Math.round((n - 1) / 2), n - 1]
  return (
    <figure className="space-y-2" data-difference-chart="">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Daily A − B summed over ${n} shared days: ends at ${pts(end)}${band ? `. 90% band around zero ${pts(band[0])} to ${pts(band[1])}` : ''}`}>
        {band ? <rect x={L} width={W - L - R} y={y(band[1])} height={Math.max(1, y(band[0]) - y(band[1]))} fill="var(--surface-soft)" stroke="var(--line)" data-band="" /> : null}
        <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" />
        <text x={L - 6} y={y(0) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-xs">0</text>
        <path d={sum.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--text)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(n - 1)} cy={y(end)} r="3.5" fill="var(--text)" stroke="var(--surface)" strokeWidth="2" />
        <text x={x(n - 1) + 8} y={y(end) + 4} className={cn('font-mono text-xs', end < 0 ? 'fill-[var(--down)]' : 'fill-[var(--text)]')}>{pts(end)}</text>
        {ticks.map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="fill-[var(--text-muted)] text-xs">{formatMonthYearTick(dates[i]) ?? ''}</text>
        ))}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-0.5 w-4 bg-[var(--text)]" />Daily A − B, summed</span>
        {band ? <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-4 border border-[var(--line)] bg-[var(--surface-soft)]" />90% band around zero</span> : null}
      </figcaption>
    </figure>
  )
}

/** A null year figure in words: its served reason (ENG-373), else "not known". */
const yearMissing = (y: DifferenceYear, key: 'aReturn' | 'bReturn'): string => {
  const why = y.unavailable?.[key]
  return why ? reasonWord(why).toLowerCase() : 'not known'
}

/** A per year as an ink bar, B as an outline on the same scale; the gap in points beside them. */
function PairedYears({ years }: { years: readonly DifferenceYear[] }) {
  const top = Math.max(0.0001, ...years.flatMap((y) => [y.aReturn, y.bReturn]).filter((v): v is number => v !== null).map(Math.abs))
  const w = (v: number) => `${(Math.abs(v) / top) * 50}%`
  return (
    <figure data-paired-years="">
      <ul className="space-y-2.5">
        {years.map((y) => (
          <li key={y.year} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:grid-cols-[3rem_minmax(0,1fr)_14rem]">
            <span className="font-mono text-caption text-content-primary">{y.year}</span>
            <span className="relative block h-4" role="img" aria-label={`${y.year}: A ${y.aReturn === null ? yearMissing(y, 'aReturn') : pct(y.aReturn)}, B ${y.bReturn === null ? yearMissing(y, 'bReturn') : pct(y.bReturn)}`}>
              <span aria-hidden="true" className="absolute inset-y-[-3px] left-1/2 border-l border-[var(--line-strong)]" />
              {y.bReturn !== null ? <i aria-hidden="true" className="absolute inset-y-0 block rounded-[1px] border border-[var(--text-muted)]" style={{ [y.bReturn >= 0 ? 'left' : 'right']: '50%', width: w(y.bReturn) }} /> : null}
              {y.aReturn !== null ? <i aria-hidden="true" className="absolute inset-y-[4px] block rounded-[1px]" style={{ [y.aReturn >= 0 ? 'left' : 'right']: '50%', width: w(y.aReturn), background: y.aReturn >= 0 ? 'var(--text)' : 'var(--down)' }} /> : null}
            </span>
            <span className="col-start-2 flex flex-wrap gap-x-3 font-mono text-caption tabular-nums sm:col-start-auto sm:justify-end">
              {y.differencePoints === null ? (
                <MissingValue reason={y.unavailable?.differencePoints ? reasonWord(y.unavailable.differencePoints) : MISSING_REASON.notCalculated} detail={y.unavailable?.differencePoints ? reasonText(y.unavailable.differencePoints) : undefined} subject={`${y.year} A − B`} />
              ) : (
                <span className={y.differencePoints < 0 ? 'text-[var(--down)]' : 'text-content-primary'}>{pts(y.differencePoints)}</span>
              )}
              <span className="text-content-muted">{y.days} days</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2 w-3 rounded-[1px] bg-[var(--text)]" />A</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-3 rounded-[1px] border border-[var(--text-muted)]" />B</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="font-mono">pts</span>A − B</span>
      </p>
    </figure>
  )
}

export function Difference({ comparison }: { comparison: RunComparison }) {
  const d = comparison.difference
  if (!d) {
    const why = comparison.unavailable.difference
    // Name the facts that differ, or were not recorded, so the reason is concrete.
    const differs = comparison.factsDiffer.map((f) => FACT_LABEL[f].toLowerCase())
    const unknown = comparison.factsUnknown.map((f) => FACT_LABEL[f].toLowerCase())
    const named = differs.length ? `Differs on ${differs.join(', ')}.` : unknown.length ? `Not recorded: ${unknown.join(', ')}.` : null
    return (
      <Section title="A − B">
        <div className="space-y-2" data-no-difference={why ?? ''}>
          <MissingValue variant="label" reason={reasonWord(why)} detail={reasonText(why)} subject="Difference" />
          {named ? <p className="text-body-sm text-content-secondary">{named}</p> : null}
        </div>
      </Section>
    )
  }
  const first = formatFullDay(d.dates[0])
  const last = formatFullDay(d.dates[d.dates.length - 1])
  return (
    <Section title="A − B" aside={`${d.sharedDays} shared days${first && last ? ` · ${first} to ${last}` : ''}`}>
      <div className="space-y-6" data-difference="">
        <div className="divide-y divide-[var(--line-soft,var(--line))]">
          <RangeRow label="Total, after costs" estimate={d.totalPoints} />
          <RangeRow label="Mean a year" estimate={d.annualizedMeanPoints} />
        </div>
        <DifferenceChart difference={d} />
        {d.calendarYears.length ? (
          <div className="space-y-3">
            <h3 className="text-label-sm font-medium text-content-primary">By calendar year</h3>
            <PairedYears years={d.calendarYears} />
          </div>
        ) : null}
        {d.aOnlyDays || d.bOnlyDays ? (
          <p className="text-caption text-content-muted">{`Left out: ${d.aOnlyDays} days only in A, ${d.bOnlyDays} only in B.`}</p>
        ) : null}
      </div>
    </Section>
  )
}

/* ---------- 4. settings that differ ---------- */

/** A side's value as served; the inputs only that run has, one to a line in plain words. */
function DiffValue({ row, value, side }: { row: ConfigDifference; value: string; side: 'A' | 'B' }) {
  const engines = changedEngines(row.key, value)
  if (engines) {
    return (
      <ul className="space-y-1.5" data-changed-engines="">
        {engines.map(({ id, name, version }) => (
          <li key={id} data-engine={id}>
            {name} <span className="block text-caption text-content-muted">
              {version ? <>version <span className="font-mono">{version}</span></> : <MissingValue reason={MISSING_REASON.notRecorded} subject={`${side}, ${name}`} variant="label" />}
            </span>
          </li>
        ))}
      </ul>
    )
  }
  const inputs = changedInputs(row.key, value)
  if (!inputs) return value
  return (
    <ul className="space-y-1.5" data-changed-inputs="">
      {inputs.map((id) => <li key={id} data-input={id}>{inputName(id)}</li>)}
    </ul>
  )
}

const DIFF_ROW = 'max-sm:grid max-sm:grid-cols-2'

export function ConfigDiff({ rows, reason }: { rows: readonly ConfigDifference[] | null; reason: string | undefined }) {
  return (
    <Section title="What changed" aside={rows ? `${rows.length}` : null}>
      <div data-what-changed="">
      {rows === null ? (
        <MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject="Settings" />
      ) : rows.length === 0 ? (
        <p className="text-body-sm text-content-secondary">None.</p>
      ) : (
        // On a phone a setting's name has a line of its own over its two values: beside them, no width holds
        // both the longest word of a name and the words of an input. The roles keep the table for a screen reader.
        <table role="table" className="w-full table-fixed text-left max-sm:block" data-config-diff="">
          <thead role="rowgroup" className="max-sm:block">
            <tr role="row" className={cn(DIFF_ROW, 'text-caption text-content-muted')}>
              <th role="columnheader" scope="col" className="pb-2 font-normal max-sm:sr-only sm:w-[40%]">Setting</th>
              <th role="columnheader" scope="col" className="pb-2 font-normal"><span className="font-mono">A</span></th>
              <th role="columnheader" scope="col" className="pb-2 font-normal"><span className="font-mono">B</span></th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="divide-y divide-[var(--line-soft,var(--line))] max-sm:block">
            {rows.map((row) => (
              <tr key={row.key} role="row" className={cn(DIFF_ROW, 'align-top max-sm:py-2')}>
                <th role="rowheader" scope="row" className="pr-3 text-body-sm font-normal text-content-primary max-sm:col-span-2 max-sm:text-content-secondary sm:py-2">
                  {row.label}
                  {enginesNote(row.key) ? <span className="block text-caption text-content-muted" data-engines-note="">{enginesNote(row.key)}</span> : null}
                </th>
                {[row.a, row.b].map((value, i) => (
                  <td key={i} role="cell" className="min-w-0 break-words pr-3 text-body-sm text-content-primary max-sm:pt-0.5 sm:py-2">
                    {value === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject={`${i ? 'B' : 'A'}, ${row.label}`} variant="label" /> : <DiffValue row={row} value={value} side={i ? 'B' : 'A'} />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      </div>
    </Section>
  )
}

/* ---------- the job guard ---------- */

/** The one honest line when the jobs differ or are not recorded; the page shows no difference then. */
export function JobGuardLine({ guard }: { guard: JobGuard }) {
  if (!guard.line) return null
  return (
    <p role="status" className="border-l-2 border-[var(--text)] py-1 pl-4 text-body-md text-content-primary" data-job-guard={guard.state}>
      <span className="font-medium">{guard.line.lead}</span> <span className="text-content-secondary">{guard.line.reason}</span>
    </p>
  )
}
