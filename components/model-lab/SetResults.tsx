'use client'

import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'
import { formatDayRange } from '@/lib/format-date'
import type { ParamValue, Quote, ResultMetric, StageCounts, TestResults, Variant } from '@/lib/model-lab/contract'
import { benchmarkName, chartGroups, noBenchmarkAtAll, readStageCounts, reasonText, reasonWord, type ChartGroup } from '@/lib/model-lab/results'
import { stageCountsText } from '@/lib/model-lab/set-honesty'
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

export default function SetResults({ results }: { results: TestResults }) {
  // A set with no points against the benchmark at all opens on its returns.
  const [metricKey, setMetricKey] = useState<ResultMetric>(() => (results.variants.some((v) => v.excessPoints !== null) ? 'excessPoints' : 'netReturn'))
  const [pinned, setPinned] = useState<string[]>([])
  const gridRef = useRef<HTMLTableElement>(null)
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0]
  const [rowDim, colDim, ...sliceDims] = results.dimensions
  const [slice, setSlice] = useState<Record<string, ParamValue>>(() => Object.fromEntries(sliceDims.map((d) => [d.id, d.values[0]])))

  const visible = useMemo(() => results.variants.filter((v) => sliceDims.every((d) => v.values[d.id] === slice[d.id])), [results.variants, sliceDims, slice])
  // Variants without this number stay out of the cell bars' reach.
  const numbers = visible.flatMap((v) => (v[metric.key] === null ? [] : [v[metric.key] as number]))

  const rowValues = rowDim?.values ?? [undefined]
  const colValues = colDim?.values ?? [undefined]
  function cell(rowValue: ParamValue | undefined, colValue: ParamValue | undefined): Variant | undefined {
    return visible.find((v) => (rowDim ? v.values[rowDim.id] === rowValue : true) && (colDim ? v.values[colDim.id] === colValue : true))
  }
  function togglePin(id: string) {
    setPinned((current) => (current.includes(id) ? current.filter((p) => p !== id) : current.length >= MAX_PINNED ? current : [...current, id]))
  }

  const reach = Math.max(...numbers.map((n) => Math.abs(n - metric.reference)), 1e-9)

  return (
    <div className="space-y-6">
      <Section title="Draw variants over time" aside={`${results.variants.length} ${results.variants.length === 1 ? 'variant' : 'variants'}`}>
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


        <p className="mt-5 text-body-sm font-medium text-content-primary" data-grid-measure=""><Term term={metric.term}>{metric.title}</Term></p>
        <div className="mt-2 overflow-x-auto">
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
                    const share = n === null ? 0 : (Math.abs(n - metric.reference) / reach) * 50
                    return (
                      <td key={ci} className="p-0.5">
                        <button
                          type="button"
                          aria-pressed={pin >= 0}
                          aria-label={`${dimsLabel(results, v)}: ${n === null ? `${reasonWord(v.unavailable[metric.key])}. ${reasonText(v.unavailable[metric.key], v)}` : metric.text(n)}${pin >= 0 ? `, line ${pin + 1}` : ''}`}
                          onClick={() => togglePin(v.id)}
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
          <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 border-l border-[var(--line-strong)]" />{metric.signed ? 'Zero' : '50%'} in each cell</span>
          <span>Select up to {MAX_PINNED} cells to draw them</span>
          {pinned.length ? <button type="button" className="min-h-6 cursor-pointer text-[var(--color-accent)] underline underline-offset-2" onClick={() => { setPinned([]); gridRef.current?.querySelector<HTMLButtonElement>('button[data-variant]')?.focus() }}>Clear lines</button> : null}
        </p>
      </Section>

      <Drawn results={results} pinned={pinned} />

      <Receipt receipt={results.receipt} reason={results.unavailable.receipt} stages={results.stageCounts ?? null} />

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

/**
 * The quote's lines as bars on one scale, keyed by their stable `key` (finance-backend
 * #160; the label is only text). Since #160 prices each variant, the total with nothing
 * reused always equals the total, so that comparison is gone.
 */
export function CostLines({ receipt }: { receipt: Quote }) {
  const top = Math.max(receipt.total, ...receipt.lines.map((l) => l.amount), 0.0001)
  return (
    <dl className="space-y-2" data-cost-lines="">
      {receipt.lines.map((line) => (
        <div key={line.key ?? line.label} className="grid grid-cols-[9rem_minmax(0,1fr)_5.5rem] items-center gap-3" data-quote-line={line.key}>
          <dt className="text-caption text-content-muted">{line.label}</dt>
          <dd aria-hidden="true" className="block h-2 rounded-[1px] bg-[var(--surface-soft)]"><i className="block h-full rounded-[1px] bg-[var(--text)]" style={{ width: `${(line.amount / top) * 100}%` }} /></dd>
          <dd className="text-right font-mono text-caption tabular-nums text-content-primary">{line.amount === 0 ? 'Free' : amount(line.amount, receipt)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What the test cost: the served total, its lines and the work it counted. */
export function Receipt({ receipt, reason, stages = null }: { receipt: Quote | null; reason: string | undefined; stages?: StageCounts | null }) {
  if (!receipt) {
    return (
      <Section title="Cost">
        <p className="flex flex-wrap items-center gap-2 text-caption text-content-muted">
          Receipt <MissingValue reason={reasonWord(reason)} subject="Receipt" variant="label" /> <span>{reasonText(reason)}</span>
        </p>
      </Section>
    )
  }
  const distinct = stages ?? readStageCounts(receipt.stageCounts)
  return (
    <Section title="Cost" aside={amount(receipt.total, receipt)}>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CostLines receipt={receipt} />
        <WorkCounts receipt={receipt} distinct={distinct} />
      </div>
    </Section>
  )
}

/**
 * The work a run made. With the stage counts (finance-backend #164) it reads as distinct work,
 * "27 variants · 3 trainings · 9 rule sets"; an older receipt keeps its four counts.
 */
export function WorkCounts({ receipt, distinct }: { receipt: Quote; distinct: StageCounts | null }) {
  if (distinct) {
    return <p className="font-mono text-body-sm tabular-nums text-content-primary" data-stage-counts="">{stageCountsText(distinct)}</p>
  }
  const counts: readonly [string, number][] = [['Variants', receipt.variants], ['Trainings', receipt.trainings], ['Rule sets', receipt.ruleSets], ['Simulations', receipt.simulations]]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
      {counts.map(([name, n]) => (
        <div key={name}>
          <dt className="text-caption text-content-muted">{name}</dt>
          <dd className="font-mono text-body-sm tabular-nums text-content-primary">{n}</dd>
        </div>
      ))}
    </dl>
  )
}

function dimsLabel(results: TestResults, v: Variant): string {
  if (results.dimensions.length === 0) return 'This run'
  return results.dimensions.map((d) => `${d.label} ${d.labels[d.values.findIndex((x) => x === v.values[d.id])] ?? v.values[d.id]}`).join(', ')
}
