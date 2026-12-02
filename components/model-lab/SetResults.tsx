'use client'

import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'
import { formatDayRange } from '@/lib/format-date'
import type { ParamValue, Quote, ResultMetric, TestResults, Variant } from '@/lib/model-lab/contract'
import { benchmarkName, chartGroups, noBenchmarkAtAll, reasonText, reasonWord, type ChartGroup } from '@/lib/model-lab/results'
import EquityChart, { type ChartItem } from './EquityChart'
import { Term } from './Glossary'
import { Section } from './ui'
import { labHref } from '@/lib/model-lab/ia'

const MINUS = '−'
const sign = (n: number) => (n > 0 ? '+' : n < 0 ? MINUS : '')

type Metric = Readonly<{ key: ResultMetric; label: string; title: string; term: string; signed: boolean; reference: number; text: (n: number) => string }>

const METRICS: readonly Metric[] = [
  { key: 'excessPoints', label: 'Points ahead', title: 'Points ahead of the benchmark', term: 'Points ahead', signed: true, reference: 0, text: (n) => `${sign(n)}${Math.abs(n).toFixed(1)}` },
  { key: 'netReturn', label: 'Return', title: 'Return after costs', term: 'Return after costs', signed: true, reference: 0, text: (n) => `${sign(n)}${Math.abs(n).toFixed(1)}%` },
  { key: 'sharpe', label: 'Sharpe', title: 'Sharpe', term: 'Sharpe', signed: true, reference: 0, text: (n) => `${sign(n)}${Math.abs(n).toFixed(2)}` },
  { key: 'hitRate', label: 'Gaining days', title: 'Gaining days', term: 'Gaining days', signed: false, reference: 0.5, text: (n) => `${(n * 100).toFixed(1)}%` },
]
const METRIC_KEYS = METRICS.map((m) => m.key)
const METRIC_LABELS = Object.fromEntries(METRICS.map((m) => [m.key, { label: m.label, title: m.title }])) as Record<ResultMetric, { label: string; title: string }>

const MAX_PINNED = 3
/*
 * Pinned lines are told apart by their number and their dash, not by colour alone:
 * the accent, then ink, then ink dash-dot. The design system has no categorical
 * series palette yet (a decision for the founder); these use existing roles only.
 */
const PIN_LINES: readonly { color: string; dash?: string }[] = [
  { color: 'var(--accent)' },
  { color: 'var(--text)' },
  { color: 'var(--text)', dash: '7 2 1.5 2' },
]
const BENCHMARK_DASHES = ['3 3', '1 3', '9 3']

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export default function SetResults({ results }: { results: TestResults }) {
  // A set with no points against the benchmark at all opens on its returns.
  const [metricKey, setMetricKey] = useState<ResultMetric>(() => (results.variants.some((v) => v.excessPoints !== null) ? 'excessPoints' : 'netReturn'))
  const [pinned, setPinned] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  const gridRef = useRef<HTMLTableElement>(null)
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0]
  const [rowDim, colDim, ...sliceDims] = results.dimensions
  const [slice, setSlice] = useState<Record<string, ParamValue>>(() => Object.fromEntries(sliceDims.map((d) => [d.id, d.values[0]])))

  const visible = useMemo(() => results.variants.filter((v) => sliceDims.every((d) => v.values[d.id] === slice[d.id])), [results.variants, sliceDims, slice])
  // Variants without this number stay out of the scale, the middle and the best.
  const measured = visible.flatMap((v) => {
    const value = v[metric.key]
    return value === null ? [] : [{ variant: v, value }]
  })
  const numbers = measured.map((m) => m.value)
  const missingCount = visible.length - measured.length
  const best = measured.reduce<(typeof measured)[number] | null>((a, m) => (a === null || m.value > a.value ? m : a), null)
  const typical = numbers.length ? median(numbers) : null
  const spread = typical === null ? 0 : median(numbers.map((n) => Math.abs(n - typical)))
  const spiky = best !== null && typical !== null && numbers.length >= 9 && best.value - typical > Math.max(2.5 * spread, metricKey === 'excessPoints' ? 1.5 : 0.01)

  const rowValues = rowDim?.values ?? [undefined]
  const colValues = colDim?.values ?? [undefined]
  function cell(rowValue: ParamValue | undefined, colValue: ParamValue | undefined): Variant | undefined {
    return visible.find((v) => (rowDim ? v.values[rowDim.id] === rowValue : true) && (colDim ? v.values[colDim.id] === colValue : true))
  }
  // The cells next to the best in the grid (same slice): do they agree with it?
  const neighbours = new Set<string>()
  if (best) {
    const ri = rowDim ? rowDim.values.indexOf(best.variant.values[rowDim.id]) : 0
    const ci = colDim ? colDim.values.indexOf(best.variant.values[colDim.id]) : 0
    for (const [r, c] of [[ri - 1, ci], [ri + 1, ci], [ri, ci - 1], [ri, ci + 1]]) {
      if (r < 0 || r >= rowValues.length || c < 0 || c >= colValues.length) continue
      const v = cell(rowValues[r], colValues[c])
      if (v && v[metric.key] !== null) neighbours.add(v.id)
    }
  }

  function togglePin(id: string) {
    setPinned((current) => (current.includes(id) ? current.filter((p) => p !== id) : current.length >= MAX_PINNED ? current : [...current, id]))
  }

  const scaleLo = Math.min(metric.reference, ...numbers)
  const scaleHi = Math.max(metric.reference, ...numbers)
  const pad = (scaleHi - scaleLo || 1) * 0.04
  const scale = { lo: scaleLo - pad, hi: scaleHi + pad }
  const at = (n: number) => ((n - scale.lo) / (scale.hi - scale.lo)) * 100
  const reach = Math.max(...numbers.map((n) => Math.abs(n - metric.reference)), 1e-9)

  return (
    <div className="space-y-6">
      <Section title="How the variants compare" aside={`${results.variants.length} ${results.variants.length === 1 ? 'variant' : 'variants'}`}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <SegmentedControl options={METRIC_KEYS} optionDetails={METRIC_LABELS} value={metricKey} onChange={setMetricKey} ariaLabel="Measure" analyticsId="model-lab-results-measure" />
          {sliceDims.map((d) => (
            <label key={d.id} className="flex items-center gap-2 text-body-sm text-content-primary">
              <span className="text-content-muted">{d.label}</span>
              <select
                value={String(slice[d.id])}
                onChange={(event) => setSlice((current) => ({ ...current, [d.id]: d.values.find((v) => String(v) === event.target.value) ?? d.values[0] }))}
                className="h-11 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              >
                {d.values.map((v, i) => <option key={String(v)} value={String(v)}>{d.labels[i]}</option>)}
              </select>
            </label>
          ))}
        </div>

        <figure className="mt-5" data-variant-strip="">
          <figcaption className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-caption text-content-muted">
            <span className="text-body-sm font-medium text-content-primary"><Term term={metric.term}>{metric.title}</Term></span>
            <span>{measured.length} of {visible.length} {visible.length === 1 ? 'variant' : 'variants'} on the scale</span>
            {spiky ? <span className="rounded-sm border border-[var(--line-strong)] px-1 text-content-primary" data-lone-best="">Best stands apart from its neighbours</span> : null}
          </figcaption>
          {numbers.length ? (
            <VariantStrip
              points={measured.map((m) => ({ id: m.variant.id, value: m.value }))}
              at={at}
              metric={metric}
              best={best?.variant.id ?? null}
              typical={typical}
              neighbours={neighbours}
              pinned={pinned}
              active={active}
              missing={missingCount}
              label={`${metric.title}: ${measured.length} variants from ${metric.text(Math.min(...numbers))} to ${metric.text(Math.max(...numbers))}, median ${typical === null ? '' : metric.text(typical)}${best ? `, best ${metric.text(best.value)} at ${dimsLabel(results, best.variant)}` : ''}`}
            />
          ) : null}
        </figure>

        <div className="mt-5 overflow-x-auto">
          <table ref={gridRef} className="border-collapse text-center">
            <caption className="sr-only">{metric.title} for each variant. Select a cell to draw it on the chart.</caption>
            <thead>
              <tr>
                <th scope="col" className="max-w-[7rem] p-2 text-left text-caption font-normal text-content-muted">{rowDim && colDim ? `${rowDim.label} ↓  ${colDim.label} →` : rowDim?.label ?? ''}</th>
                {colDim ? colDim.labels.map((l) => <th key={l} scope="col" className="p-2 text-caption font-medium text-content-primary">{l}</th>) : <th scope="col" className="p-2 text-caption font-medium text-content-primary">Result</th>}
              </tr>
            </thead>
            <tbody>
              {rowValues.map((rv, ri) => (
                <tr key={String(rv ?? 'single')}>
                  <th scope="row" className="max-w-[7rem] p-2 text-left text-caption font-medium text-content-primary">{rowDim ? rowDim.labels[ri] : 'This run'}</th>
                  {colValues.map((cv, ci) => {
                    const v = cell(rv, cv)
                    if (!v) return <td key={ci} className="p-1"><MissingValue reason={MISSING_REASON.notTested} variant="label" /></td>
                    const n = v[metric.key]
                    const pin = pinned.indexOf(v.id)
                    const isBest = best?.variant.id === v.id
                    const share = n === null ? 0 : (Math.abs(n - metric.reference) / reach) * 50
                    return (
                      <td key={ci} className="p-0.5">
                        <button
                          type="button"
                          aria-pressed={pin >= 0}
                          aria-label={`${dimsLabel(results, v)}: ${n === null ? `${reasonWord(v.unavailable[metric.key])}. ${reasonText(v.unavailable[metric.key], v)}` : metric.text(n)}${isBest ? ', best' : ''}${pin >= 0 ? `, line ${pin + 1}` : ''}`}
                          onClick={() => togglePin(v.id)}
                          onPointerEnter={() => setActive(v.id)}
                          onPointerLeave={() => setActive((a) => (a === v.id ? null : a))}
                          onFocus={() => setActive(v.id)}
                          onBlur={() => setActive((a) => (a === v.id ? null : a))}
                          data-variant={v.id}
                          className={cn(
                            'relative flex h-14 w-full min-w-[4rem] cursor-pointer sm:min-w-[5.25rem] flex-col items-center justify-center gap-1.5 rounded-sm border bg-[var(--surface)] px-2 focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                            pin >= 0 ? 'border-[var(--text)]' : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                          )}
                        >
                          {pin >= 0 ? <PinBadge n={pin + 1} className="absolute -right-1 -top-1" /> : null}
                          {n === null ? (
                            <span aria-hidden="true"><MissingValue reason={reasonWord(v.unavailable[metric.key])} variant="label" /></span>
                          ) : (
                            <>
                              <span aria-hidden="true" className="inline-flex items-center gap-1 font-mono text-[13px] tabular-nums text-content-primary">
                                {isBest ? <i className="block h-3 w-3 rounded-full border-2 border-[var(--text)]" /> : null}
                                {metric.text(n)}
                              </span>
                              <span aria-hidden="true" className="relative block h-1 w-full max-w-[4rem] bg-[var(--surface-soft)]">
                                <span className="absolute inset-y-[-2px] left-1/2 border-l border-[var(--line-strong)]" />
                                <i className="absolute inset-y-0 block bg-[var(--text-muted)]" style={{ [n >= metric.reference ? 'left' : 'right']: '50%', width: `${share}%` }} />
                              </span>
                            </>
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted">
          <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-3 w-3 rounded-full border-2 border-[var(--text)]" />Best</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 border-l border-[var(--line-strong)]" />{metric.signed ? 'Zero' : '50%'} in each cell</span>
          <span>Select up to {MAX_PINNED} cells to draw them</span>
          {pinned.length ? <button type="button" className="min-h-6 cursor-pointer text-[var(--color-accent)] underline underline-offset-2" onClick={() => { setPinned([]); gridRef.current?.querySelector<HTMLButtonElement>('button[data-variant]')?.focus() }}>Clear lines</button> : null}
        </p>
      </Section>

      <Drawn results={results} pinned={pinned} />

      <Receipt receipt={results.receipt} reason={results.unavailable.receipt} />

      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-caption text-content-muted" data-result-facts="">
        <span>{results.holdOut.applied ? 'A period was held back' : <Term term="Held back">No period held back</Term>}</span>
        {results.grids.status === 'not_available' ? <span>Other settings need a new run</span> : null}
      </p>

      <div className="flex flex-wrap gap-2">
        <Link href={labHref.newPanel()} className={buttonClass({ variant: 'secondary' })}>Build a panel</Link>
      </div>
      <p className="text-caption text-content-muted">This shows what happened in past data. It is not a forecast and it is not investment advice.</p>
    </div>
  )
}

function PinBadge({ n, className }: { n: number; className?: string }) {
  return <span aria-hidden="true" className={cn('inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] border-[var(--text)] bg-[var(--surface)] font-mono text-[10px] text-content-primary', className)}>{n}</span>
}

/**
 * Every variant on one scale of the chosen measure: where the set sits, its median,
 * its best, and whether the best's neighbours agree. Variants without the number stay
 * off the scale and are counted at its end with the missing-value mark.
 */
function VariantStrip({
  points, at, metric, best, typical, neighbours, pinned, active, missing, label,
}: {
  points: readonly { id: string; value: number }[]
  at: (n: number) => number
  metric: Metric
  best: string | null
  typical: number | null
  neighbours: ReadonlySet<string>
  pinned: readonly string[]
  active: string | null
  missing: number
  label: string
}) {
  // Close values share a lane: up to three lanes so dots never hide each other.
  const lanes = new Map<string, number>()
  const lastIn: number[] = [-100, -100, -100]
  for (const p of [...points].sort((a, b) => a.value - b.value)) {
    const x = at(p.value)
    let lane = lastIn.findIndex((l) => x - l >= 2.2)
    if (lane < 0) lane = lastIn.indexOf(Math.min(...lastIn))
    lastIn[lane] = x
    lanes.set(p.id, lane)
  }
  const lo = Math.min(...points.map((p) => p.value))
  const hi = Math.max(...points.map((p) => p.value))
  // The median is labelled above the axis; zero (or 50%) and both ends below it, where there is room.
  const ticks: { key: string; x: number; text: string }[] = []
  const place = (key: string, value: number, text: string) => {
    const x = Math.max(4, Math.min(96, at(value)))
    if (ticks.every((t) => Math.abs(t.x - x) > 14)) ticks.push({ key, x, text })
  }
  place('reference', metric.reference, metric.signed ? '0' : '50%')
  place('lo', lo, metric.text(lo))
  place('hi', hi, metric.text(hi))
  const shift = (x: number) => `translateX(${x < 12 ? -10 : x > 88 ? -90 : -50}%)`
  return (
    <div className="flex flex-wrap items-stretch gap-x-3 gap-y-2 md:flex-nowrap">
      <div role="img" aria-label={label} className="relative h-[5rem] min-w-0 flex-1">
        <span aria-hidden="true" className="absolute inset-x-0 top-[2.35rem] border-t border-[var(--line)]" />
        <span aria-hidden="true" className="absolute top-4 h-[2.75rem] border-l border-[var(--line-strong)]" style={{ left: `${at(metric.reference)}%` }} />
        {typical !== null ? (
          <>
            <span aria-hidden="true" className="absolute top-3 h-[2.4rem] -translate-x-1/2 border-l-2 border-[var(--text-muted)]" style={{ left: `${at(typical)}%` }} />
            <span aria-hidden="true" className="absolute top-0 whitespace-nowrap font-mono text-[11px] leading-none text-content-primary" style={{ left: `${Math.max(4, Math.min(96, at(typical)))}%`, transform: shift(at(typical)) }}>median {metric.text(typical)}</span>
          </>
        ) : null}
        {points.map((p) => {
          const lane = lanes.get(p.id) ?? 0
          const pin = pinned.indexOf(p.id)
          const isBest = p.id === best
          const near = neighbours.has(p.id)
          const lit = active === p.id
          return (
            <span
              key={p.id}
              aria-hidden="true"
              className={cn(
                'absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full',
                pin >= 0 ? 'h-[18px] w-[18px] border-[1.5px] border-[var(--text)] bg-[var(--surface)] font-mono text-[10px] text-content-primary' : isBest ? 'h-3.5 w-3.5 border-2 border-[var(--text)] bg-[var(--surface)]' : near ? 'h-2.5 w-2.5 border-[1.5px] border-[var(--text)] bg-[var(--surface)]' : 'h-2.5 w-2.5 bg-[var(--text-muted)]',
                lit && 'outline outline-2 outline-offset-2 outline-[var(--accent)]'
              )}
              style={{ left: `${at(p.value)}%`, top: `${2.35 + (lane - 1) * 0.85}rem` }}
            >
              {pin >= 0 ? pin + 1 : null}
            </span>
          )
        })}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-4 font-mono text-[11px] text-content-muted">
          {ticks.map((t) => (
            <span key={t.key} className="absolute whitespace-nowrap" style={{ left: `${t.x}%`, transform: shift(t.x) }}>
              {t.text}
            </span>
          ))}
        </div>
      </div>
      {missing > 0 ? (
        <div className="flex shrink-0 flex-col items-center justify-center gap-1 border-l border-dashed border-[var(--line-strong)] pl-3 text-caption text-content-muted">
          <span aria-hidden="true" className="block h-3 w-6 rounded-[3px] border border-dashed border-[var(--line-strong)] bg-[var(--surface-soft)]" />
          <span><span className="font-mono tabular-nums text-content-primary">{missing}</span> off scale</span>
        </div>
      ) : null}
      <ul aria-hidden="true" className="flex basis-full flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted md:basis-auto md:shrink-0 md:flex-col md:flex-nowrap md:justify-center">
        <li className="inline-flex items-center gap-1.5"><i className="block h-3 w-3 rounded-full border-2 border-[var(--text)]" />Best</li>
        <li className="inline-flex items-center gap-1.5"><i className="block h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--text)]" />Its neighbours</li>
        <li className="inline-flex items-center gap-1.5"><i className="block h-3 border-l-2 border-[var(--text-muted)]" />Median</li>
      </ul>
    </div>
  )
}

function Drawn({ results, pinned }: { results: TestResults; pinned: readonly string[] }) {
  const absent = noBenchmarkAtAll(results)
  const chosen = pinned.flatMap((id) => results.variants.find((v) => v.id === id) ?? [])
  const groups = chartGroups(results, chosen, (v) => dimsLabel(results, v))
  // With nothing selected the shared benchmark can be shown alone; there is none when the axes differ.
  const alone: ChartGroup | null = !chosen.length && results.dates && results.benchmarkSeries
    ? { dates: results.dates, variants: [], benchmarks: [{ name: benchmarkName(results.variants[0]?.benchmarkSymbol ?? null), series: results.benchmarkSeries, variantId: null }] }
    : null
  const shown = alone ? [alone] : groups
  const gaps = chosen.flatMap((v) => {
    const name = dimsLabel(results, v)
    const pin = pinned.indexOf(v.id) + 1
    if (!v.series || !(v.dates ?? results.dates)) return [{ pin, name, what: 'Daily series', reason: v.unavailable.series, v }]
    if (!absent && !(v.benchmarkSeries ?? results.benchmarkSeries)) return [{ pin, name, what: 'Benchmark line', reason: v.unavailable.benchmarkSeries, v }]
    return []
  })
  const noShared = results.unavailable.benchmarkSeries ?? results.unavailable.dates

  return (
    <Section title={absent ? 'Drawn over time' : 'Drawn against the benchmark'} aside={groups.length > 1 ? `${groups.length} periods, one chart each` : undefined}>
      <div className="space-y-4">
        {absent ? (
          <p className="flex flex-wrap items-center gap-2 text-caption text-content-muted">
            Benchmark line <MissingValue reason={reasonWord(results.variants[0]?.unavailable.benchmarkSeries ?? results.unavailable.benchmarkSeries)} subject="Benchmark line" variant="label" />
            <span>{absent}</span>
          </p>
        ) : null}
        {shown.map((group, i) => (
          <div key={i} className={cn(i > 0 && 'border-t border-[var(--line)] pt-4')}>
            <p className="mb-2 font-mono text-caption text-content-muted">{formatDayRange(group.dates[0], group.dates[group.dates.length - 1]) ?? ''}</p>
            <EquityChart dates={group.dates} items={chartItems(group, pinned)} label={group.benchmarks.length ? 'Pinned variants against the benchmark' : 'Pinned variants'} />
          </div>
        ))}
        {gaps.length ? (
          <ul className="space-y-1 text-caption text-content-muted">
            {gaps.map((g) => (
              <li key={`${g.pin}-${g.what}`} className="flex flex-wrap items-center gap-2">
                <PinBadge n={g.pin} />
                <span className="text-content-primary">{g.name}</span>
                <span>{g.what}</span>
                <MissingValue reason={reasonWord(g.reason)} subject={`${g.name}, ${g.what.toLowerCase()}`} variant="label" />
                <span>{reasonText(g.reason, g.v)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {!chosen.length ? (
          <>
            {!absent && !alone && noShared ? (
              <p className="flex flex-wrap items-center gap-2 text-caption text-content-muted">
                Shared benchmark line <MissingValue reason={reasonWord(noShared)} subject="Shared benchmark line" variant="label" /> <span>{reasonText(noShared)}</span>
              </p>
            ) : null}
            <p className="text-caption text-content-muted">Select cells in the grid to draw them here.</p>
          </>
        ) : null}
      </div>
    </Section>
  )
}

function chartItems(group: ChartGroup, pinned: readonly string[]): ChartItem[] {
  return [
    ...group.benchmarks.map((line, i) => ({ name: line.name, series: line.series, color: 'var(--text-muted)', dash: BENCHMARK_DASHES[i % BENCHMARK_DASHES.length] })),
    // A variant keeps its number and its line whichever chart it is drawn on.
    ...group.variants.map((line) => {
      const pin = Math.max(0, pinned.indexOf(line.variantId ?? ''))
      return { name: line.name, series: line.series, tag: String(pin + 1), ...PIN_LINES[pin % PIN_LINES.length] }
    }),
  ]
}

function amount(value: number, quote: Quote): string {
  const text = value.toFixed(1)
  return `${text} ${text === '1.0' ? quote.unit.one : quote.unit.many}`
}

/** What the test cost: the total against the same work with nothing reused, both as served. */
export function Receipt({ receipt, reason }: { receipt: Quote | null; reason: string | undefined }) {
  if (!receipt) {
    return (
      <Section title="Cost">
        <p className="flex flex-wrap items-center gap-2 text-caption text-content-muted">
          Receipt <MissingValue reason={reasonWord(reason)} subject="Receipt" variant="label" /> <span>{reasonText(reason)}</span>
        </p>
      </Section>
    )
  }
  const top = Math.max(receipt.total, receipt.naiveTotal, 0.0001)
  const counts: readonly [string, number][] = [['Variants', receipt.variants], ['Trainings', receipt.trainings], ['Rule sets', receipt.ruleSets], ['Simulations', receipt.simulations]]
  return (
    <Section title="Cost" aside={amount(receipt.total, receipt)}>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <dl className="space-y-2">
          {([['This run', receipt.total, 'var(--text)'], ['With nothing reused', receipt.naiveTotal, 'var(--line-strong)']] as const).map(([name, value, ink]) => (
            <div key={name} className="grid grid-cols-[9rem_minmax(0,1fr)_5.5rem] items-center gap-3">
              <dt className="text-caption text-content-muted">{name}</dt>
              <dd aria-hidden="true" className="block h-2 rounded-[1px] bg-[var(--surface-soft)]"><i className="block h-full rounded-[1px]" style={{ width: `${(value / top) * 100}%`, background: ink }} /></dd>
              <dd className="text-right font-mono text-caption tabular-nums text-content-primary">{amount(value, receipt)}</dd>
            </div>
          ))}
        </dl>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
          {counts.map(([name, n]) => (
            <div key={name}>
              <dt className="text-caption text-content-muted">{name}</dt>
              <dd className="font-mono text-body-sm tabular-nums text-content-primary">{n}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  )
}

function dimsLabel(results: TestResults, v: Variant): string {
  if (results.dimensions.length === 0) return 'This run'
  return results.dimensions.map((d) => `${d.label} ${d.labels[d.values.findIndex((x) => x === v.values[d.id])] ?? v.values[d.id]}`).join(', ')
}
