'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import Card from '@/components/ui/Card'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import type { ParamValue, ResultMetric, TestResults, Variant } from '@/lib/model-lab/contract'
import { benchmarkName, chartGroups, noBenchmarkAtAll, reasonText, type ChartGroup } from '@/lib/model-lab/results'
import EquityChart, { type ChartItem } from './EquityChart'
import { Note, Section } from './ui'

const METRICS: readonly { key: ResultMetric; label: string; help?: string; text: (n: number) => string }[] = [
  { key: 'excessPoints', label: 'Points vs benchmark', text: (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}` },
  { key: 'netReturn', label: 'Return after costs', text: (n) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%` },
  { key: 'sharpe', label: 'Return for the risk taken', text: (n) => n.toFixed(2) },
  {
    key: 'hitRate',
    label: 'Held days that gained',
    help: 'The share of days a stock was held on which that position added to the result. It does not measure how often the model predicted correctly.',
    text: (n) => `${(n * 100).toFixed(1)}%`,
  },
]
const MAX_PINNED = 3
const LINE_COLORS = ['var(--accent)', '#b45309', '#0f766e']
const BENCHMARK_DASHES = ['4 3', '1 3', '9 3']

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export default function SetResults({ results }: { results: TestResults }) {
  // A set with no points against the benchmark at all opens on its returns.
  const [metricKey, setMetricKey] = useState<ResultMetric>(() => (results.variants.some((v) => v.excessPoints !== null) ? 'excessPoints' : 'netReturn'))
  const [pinned, setPinned] = useState<string[]>([])
  const metric = METRICS.find((m) => m.key === metricKey) ?? METRICS[0]
  const [rowDim, colDim, ...sliceDims] = results.dimensions
  const [slice, setSlice] = useState<Record<string, ParamValue>>(() => Object.fromEntries(sliceDims.map((d) => [d.id, d.values[0]])))

  const visible = useMemo(() => results.variants.filter((v) => sliceDims.every((d) => v.values[d.id] === slice[d.id])), [results.variants, sliceDims, slice])
  // Variants without this number stay out of the shading, the middle and the outlier.
  const measured = visible.flatMap((v) => {
    const value = v[metric.key]
    return value === null ? [] : [{ variant: v, value }]
  })
  const numbers = measured.map((m) => m.value)
  const lo = numbers.length ? Math.min(...numbers) : 0
  const hi = numbers.length ? Math.max(...numbers) : 0
  const missing = reasonsFor(visible.filter((v) => v[metric.key] === null), metric.key)

  const best = measured.reduce<(typeof measured)[number] | null>((a, m) => (a === null || m.value > a.value ? m : a), null)
  const typical = numbers.length ? median(numbers) : 0
  const spread = numbers.length ? median(numbers.map((n) => Math.abs(n - typical))) : 0
  const spiky = best !== null && numbers.length >= 9 && best.value - typical > Math.max(2.5 * spread, metricKey === 'excessPoints' ? 1.5 : 0.01)

  function cell(rowValue: ParamValue | undefined, colValue: ParamValue | undefined): Variant | undefined {
    return visible.find((v) => (rowDim ? v.values[rowDim.id] === rowValue : true) && (colDim ? v.values[colDim.id] === colValue : true))
  }

  function togglePin(id: string) {
    setPinned((current) => (current.includes(id) ? current.filter((p) => p !== id) : current.length >= MAX_PINNED ? current : [...current, id]))
  }

  const rowValues = rowDim?.values ?? [undefined]
  const colValues = colDim?.values ?? [undefined]

  return (
    <div className="space-y-8">
      <Section title="How the variants compare" aside={`${results.variants.length} ${results.variants.length === 1 ? 'variant' : 'variants'}`}>
        <div role="group" aria-label="Measure" className="flex flex-wrap gap-2">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={m.key === metricKey}
              onClick={() => setMetricKey(m.key)}
              className={cn(
                'min-h-11 cursor-pointer rounded-md border px-3 text-sm text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                m.key === metricKey ? 'border-[var(--accent)] bg-[var(--surface-soft)]' : 'border-[var(--line)] bg-[var(--surface)]'
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        {metric.help ? <p className="mt-2 max-w-[70ch] text-caption text-content-muted">{metric.help}</p> : null}

        {sliceDims.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-4">
            {sliceDims.map((d) => (
              <label key={d.id} className="text-body-sm text-content-primary">
                <span className="mr-2 text-content-muted">{d.label}</span>
                <select
                  value={String(slice[d.id])}
                  onChange={(event) => setSlice((current) => ({ ...current, [d.id]: d.values.find((v) => String(v) === event.target.value) ?? d.values[0] }))}
                  className="h-11 rounded-md border border-[var(--line)] bg-[var(--surface)] px-2"
                >
                  {d.values.map((v, i) => <option key={String(v)} value={String(v)}>{d.labels[i]}</option>)}
                </select>
              </label>
            ))}
          </div>
        ) : null}

        <div className="mt-4 overflow-x-auto">
          <table className="border-collapse text-center">
            <caption className="sr-only">{metric.label} for each variant. Select a cell to draw it on the chart.</caption>
            <thead>
              <tr>
                <th scope="col" className="p-2 text-left text-caption font-normal text-content-muted">{rowDim && colDim ? `${rowDim.label} ↓  ${colDim.label} →` : rowDim?.label ?? ''}</th>
                {colDim ? colDim.labels.map((l) => <th key={l} scope="col" className="p-2 text-caption font-medium text-content-primary">{l}</th>) : <th scope="col" className="p-2 text-caption font-medium text-content-primary">Result</th>}
              </tr>
            </thead>
            <tbody>
              {rowValues.map((rv, ri) => (
                <tr key={String(rv ?? 'single')}>
                  <th scope="row" className="p-2 text-left text-caption font-medium text-content-primary">{rowDim ? rowDim.labels[ri] : 'This test'}</th>
                  {colValues.map((cv, ci) => {
                    const v = cell(rv, cv)
                    if (!v) return <td key={ci} className="p-2 text-caption text-content-muted">Not tested</td>
                    const n = v[metric.key]
                    const t = n === null || hi === lo ? 0.3 : (n - lo) / (hi - lo)
                    const on = pinned.includes(v.id)
                    return (
                      <td key={ci} className="p-0.5">
                        <button
                          type="button"
                          aria-pressed={on}
                          aria-label={`${dimsLabel(results, v)}: ${n === null ? `not available. ${reasonText(v.unavailable[metric.key], v)}` : metric.text(n)}`}
                          onClick={() => togglePin(v.id)}
                          style={{ background: n === null ? 'var(--surface)' : `color-mix(in srgb, var(--accent) ${Math.round(8 + t * 40)}%, var(--surface))` }}
                          className={cn(
                            'h-11 min-w-16 cursor-pointer rounded-sm border px-2 focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
                            n === null ? 'whitespace-nowrap text-caption text-content-muted' : 'text-sm tabular-nums text-content-primary',
                            on ? 'border-[var(--text)]' : n === null ? 'border-dashed border-[var(--line-strong)]' : 'border-transparent'
                          )}
                        >
                          {n === null ? 'Not available' : metric.text(n)}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-caption text-content-muted">{numbers.length ? 'Darker is higher on this measure. ' : ''}Select up to {MAX_PINNED} cells to draw them below.</p>
        {missing.length ? <p className="mt-1 text-body-sm text-content-secondary">{metric.label} is not available for {numbers.length ? 'some variants' : 'these variants'}. {missing.join(' ')}</p> : null}

        {spiky && best ? (
          <Note tone="warn" className="mt-4">
            One variant ({dimsLabel(results, best.variant)}) is {metric.text(best.value)}, while the middle of the set is {metric.text(typical)}. A single high cell next to ordinary ones is often luck. Check whether its neighbours agree before leaning on it.
          </Note>
        ) : null}
      </Section>

      <Drawn results={results} pinned={pinned} />

      <NotBuilt results={results} />

      <div className="flex flex-wrap gap-2">
        <Link href={`/models/theses/${results.thesisId}`} className={buttonClass({ variant: 'secondary' })}>Back to the thesis</Link>
        <Link href={`/models/panels/new`} className={buttonClass()}>Combine into a panel</Link>
      </div>
      <p className="text-caption text-content-muted">This shows what happened in past data. It is not a forecast and it is not investment advice.</p>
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
    if (!v.series || !(v.dates ?? results.dates)) return [`${name} has no daily series to draw. ${reasonText(v.unavailable.series, v)}`]
    if (!absent && !(v.benchmarkSeries ?? results.benchmarkSeries)) return [`${name} has no benchmark line. ${reasonText(v.unavailable.benchmarkSeries, v)}`]
    return []
  })
  const noShared = results.unavailable.benchmarkSeries ?? results.unavailable.dates

  return (
    <Section title={absent ? 'Drawn over time' : 'Drawn against the benchmark'}>
      <div className="space-y-3">
        {absent ? <p className="text-body-sm text-content-secondary">There is no benchmark line for this result. {absent}</p> : null}
        {groups.length > 1 ? <p className="text-body-sm text-content-secondary">These variants cover different dates, so each period has its own chart.</p> : null}
        {shown.map((group, i) => (
          <Card key={i} padding="md">
            <p className="mb-2 text-caption text-content-muted">{group.dates[0]} to {group.dates[group.dates.length - 1]}</p>
            <EquityChart dates={group.dates} items={chartItems(group, pinned)} label={group.benchmarks.length ? 'Pinned variants against the benchmark' : 'Pinned variants'} />
          </Card>
        ))}
        {gaps.map((line) => <p key={line} className="text-body-sm text-content-secondary">{line}</p>)}
        {!chosen.length ? (
          <>
            {!absent && !alone && noShared ? <p className="text-body-sm text-content-secondary">There is no single benchmark line for this set. {reasonText(noShared)}</p> : null}
            <p className="text-body-sm text-content-muted">Select a cell above to draw it here.</p>
          </>
        ) : null}
      </div>
    </Section>
  )
}

function chartItems(group: ChartGroup, pinned: readonly string[]): ChartItem[] {
  return [
    ...group.benchmarks.map((line, i) => ({ name: line.name, series: line.series, color: 'var(--text-muted)', dash: BENCHMARK_DASHES[i % BENCHMARK_DASHES.length] })),
    // A variant keeps its colour whichever chart it is drawn on.
    ...group.variants.map((line) => ({ name: line.name, series: line.series, color: LINE_COLORS[Math.max(0, pinned.indexOf(line.variantId ?? '')) % LINE_COLORS.length] })),
  ]
}

/** The parts of a result the platform says it has not built, so that nothing implies they happened. */
function NotBuilt({ results }: { results: TestResults }) {
  const { holdOut, grids } = results
  return (
    <Section title="Checks and controls on this result">
      <dl className="space-y-4">
        <div>
          <dt className="text-body-sm font-medium text-content-primary">Held-back period: {holdOut.applied ? 'applied' : 'not available yet'}</dt>
          <dd className="mt-1 max-w-[70ch] text-body-sm text-content-secondary">
            {holdOut.applied
              ? 'The platform reports a period held back from this result. This page cannot show its details yet.'
              : 'No period was held back from this result. The numbers and series use the whole tested period, so choosing the best variant here is not an independent check.'}
          </dd>
        </div>
        <div>
          <dt className="text-body-sm font-medium text-content-primary">Sliders to change settings without a new run: not available yet</dt>
          <dd className="mt-1 max-w-[70ch] text-body-sm text-content-secondary">
            {grids.status === 'not_available'
              ? 'The platform has not computed other settings for this result. To compare other values, run a new test.'
              : 'The platform reports other settings for this result. This page cannot show them yet.'}
          </dd>
        </div>
      </dl>
    </Section>
  )
}

function reasonsFor(variants: readonly Variant[], field: ResultMetric): string[] {
  return [...new Set(variants.map((v) => reasonText(v.unavailable[field], v)))]
}

function dimsLabel(results: TestResults, v: Variant): string {
  if (results.dimensions.length === 0) return 'This test'
  return results.dimensions.map((d) => `${d.label} ${d.labels[d.values.findIndex((x) => x === v.values[d.id])] ?? v.values[d.id]}`).join(', ')
}
