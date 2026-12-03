import type { DetailCostScenario, DetailEpisode, DetailFold, DetailFoldMetric, DetailImportance, DetailMonth, DetailSignalAction, DetailTrainingRows, DetailYear } from '@/lib/model-lab/contract'
import MissingValue from '@/components/ui/MissingValue'
import { formatFullDay, formatMonth, formatDayRange } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { signed } from '../ui'

/*
 * The run page's small charts. Each draws served rows only (finance-backend
 * `app/model_lab_detail.py`): position and length for quantities, red only for a
 * loss and always with its sign, ink for everything else. Nothing is recomputed;
 * a scale is the largest served value, never a derived figure.
 */

const pct = (x: number) => `${signed(x)}%`
const pts = (x: number) => `${signed(x)} pts`
const tone = (x: number) => (x < 0 ? 'text-[var(--down)]' : 'text-content-primary')
const span = (values: readonly (number | null)[]) => Math.max(0.0001, ...values.filter((v): v is number => v !== null).map(Math.abs))

/** A signed bar from a centre line: right for a gain, left for a loss. `tick` marks a second value on the same scale. */
function Diverging({ value, top, tick, label, outline }: { value: number; top: number; tick?: number | null; label: string; outline?: number | null }) {
  const w = (v: number) => `${(Math.abs(v) / top) * 50}%`
  return (
    <span className="relative block h-3" role="img" aria-label={label}>
      <span aria-hidden="true" className="absolute inset-y-[-3px] left-1/2 border-l border-[var(--line-strong)]" />
      {outline !== undefined && outline !== null ? (
        <i aria-hidden="true" className="absolute inset-y-0 block rounded-[1px] border border-[var(--text-muted)]" style={{ [outline >= 0 ? 'left' : 'right']: '50%', width: w(outline) }} />
      ) : null}
      <i aria-hidden="true" className="absolute inset-y-[3px] block rounded-[1px]" style={{ [value >= 0 ? 'left' : 'right']: '50%', width: w(value), background: value >= 0 ? 'var(--text)' : 'var(--down)' }} />
      {tick !== undefined && tick !== null ? (
        <i aria-hidden="true" className="absolute inset-y-[-4px] block w-0 border-l-2 border-[var(--text-muted)]" style={{ left: `${50 + (tick / top) * 50}%` }} />
      ) : null}
    </span>
  )
}

export function Legend({ items }: { items: readonly (readonly [React.ReactNode, string])[] }) {
  return (
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted">
      {items.map(([mark, text]) => <span key={text} className="inline-flex items-center gap-1.5">{mark}{text}</span>)}
    </p>
  )
}

export const INK_BAR = <span aria-hidden="true" className="inline-block h-2 w-3 rounded-[1px] bg-[var(--text)]" />
export const TICK = <span aria-hidden="true" className="inline-block h-3 border-l-2 border-[var(--text-muted)]" />
export const OUTLINE_BAR = <span aria-hidden="true" className="inline-block h-2.5 w-3 rounded-[1px] border border-[var(--text-muted)]" />

/** S1: each calendar year after costs, with the benchmark's year as a tick; the gap is the points ahead. */
export function YearBars({ years, benchmark }: { years: readonly DetailYear[]; benchmark: string }) {
  const top = span(years.flatMap((y) => [y.netReturn, y.benchmarkReturn]))
  return (
    <figure data-year-bars="">
      <ul className="space-y-2">
        {years.map((y) => (
          <li key={y.year} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[3rem_minmax(0,1fr)_12rem]">
            <span className="font-mono text-caption text-content-primary">{y.year}</span>
            <Diverging value={y.netReturn} top={top} tick={y.benchmarkReturn} label={`${y.year}: ${pct(y.netReturn)} after costs${y.benchmarkReturn === null ? '' : `, ${benchmark} ${pct(y.benchmarkReturn)}`}`} />
            <span className="flex flex-wrap justify-end gap-x-3 text-right font-mono text-caption tabular-nums">
              <span className={tone(y.netReturn)}>{pct(y.netReturn)}</span>
              {y.excessPoints === null ? <MissingValue reason={MISSING_REASON.notReported} subject={`${y.year} points ahead`} /> : <span className="text-content-muted">{pts(y.excessPoints)}</span>}
              <span className="basis-full text-content-muted">{y.days} days</span>
            </span>
          </li>
        ))}
      </ul>
      <Legend items={[[INK_BAR, 'After costs'], [TICK, benchmark], [<span key="p" aria-hidden="true" className="font-mono">pts</span>, `ahead of ${benchmark}`]]} />
    </figure>
  )
}

/** D3: every month after costs as a dot, stacked by size; the benchmark's months hang below the line. */
export function MonthDots({ months, benchmark }: { months: readonly DetailMonth[]; benchmark: string }) {
  const values = months.flatMap((m) => [m.netReturn, m.benchmarkReturn]).filter((v): v is number => v !== null)
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const raw = (hi - lo) / 10
  const width = [0.5, 1, 2, 2.5, 5, 10, 20].find((s) => s >= raw) ?? 20
  const first = Math.floor(lo / width)
  const count = Math.max(1, Math.ceil(hi / width) - first + (hi % width === 0 ? 1 : 0))
  const bin = (v: number) => Math.min(count - 1, Math.floor(v / width) - first)
  const up = Array.from({ length: count }, () => [] as DetailMonth[])
  const down = Array.from({ length: count }, () => [] as DetailMonth[])
  for (const m of months) {
    up[bin(m.netReturn)].push(m)
    if (m.benchmarkReturn !== null) down[bin(m.benchmarkReturn)].push(m)
  }
  const worst = months.reduce((a, b) => (b.netReturn < a.netReturn ? b : a), months[0])
  const best = months.reduce((a, b) => (b.netReturn > a.netReturn ? b : a), months[0])
  const zeroAt = -first
  return (
    <figure data-month-dots="">
      <div className="overflow-x-auto">
        <div className="grid min-w-[18rem] gap-x-px" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
          {up.map((col, k) => (
            <div key={`u${k}`} className={cn('flex min-h-[4.5rem] flex-col-reverse items-center gap-0.5 pb-1', k === zeroAt && 'border-l border-dashed border-[var(--text-muted)]')}>
              {col.map((m) => <i key={m.month} title={`${formatMonth(m.month) ?? m.month}: ${pct(m.netReturn)}`} className="block h-2 w-2 rounded-full" style={{ background: m.netReturn < 0 ? 'var(--down)' : 'var(--text)' }} />)}
            </div>
          ))}
          {Array.from({ length: count }, (_, k) => <div key={`a${k}`} className={cn('h-px bg-[var(--line-strong)]', k === zeroAt && 'border-l border-dashed border-[var(--text-muted)]')} />)}
          {down.map((col, k) => (
            <div key={`d${k}`} className={cn('flex min-h-[3rem] flex-col items-center gap-0.5 pt-1', k === zeroAt && 'border-l border-dashed border-[var(--text-muted)]')}>
              {col.map((m) => <i key={m.month} title={`${formatMonth(m.month) ?? m.month}, ${benchmark}: ${pct(m.benchmarkReturn!)}`} className="block h-2 w-2 rounded-full border border-[var(--text-muted)]" />)}
            </div>
          ))}
          {Array.from({ length: count }, (_, k) => (
            <span key={`t${k}`} className="pt-1 text-center font-mono text-[10px] text-content-muted">{k % 2 === 0 || count <= 8 ? `${signed((first + k) * width, width < 1 ? 1 : 0)}%` : ''}</span>
          ))}
        </div>
      </div>
      <p className="sr-only">{months.map((m) => `${formatMonth(m.month) ?? m.month} ${pct(m.netReturn)}`).join(', ')}</p>
      <Legend
        items={[
          [<i key="n" aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-[var(--text)]" />, 'A month after costs'],
          [<i key="b" aria-hidden="true" className="inline-block h-2 w-2 rounded-full border border-[var(--text-muted)]" />, `A month of ${benchmark}`],
          [<span key="w" aria-hidden="true" className="font-mono">%</span>, `bins of ${width}%`],
        ]}
      />
      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-caption">
        <div><dt className="text-content-muted">Worst month</dt><dd className="font-mono tabular-nums"><span className={tone(worst.netReturn)}>{pct(worst.netReturn)}</span> <span className="text-content-muted">{formatMonth(worst.month)}</span></dd></div>
        <div><dt className="text-content-muted">Best month</dt><dd className="font-mono tabular-nums"><span className={tone(best.netReturn)}>{pct(best.netReturn)}</span> <span className="text-content-muted">{formatMonth(best.month)}</span></dd></div>
        <div><dt className="text-content-muted">Months</dt><dd className="font-mono tabular-nums">{months.length}</dd></div>
      </dl>
    </figure>
  )
}

/** D1: the deepest falls, each with how deep, how long down and how long back, as bars. */
export function Episodes({ rows, count }: { rows: readonly DetailEpisode[]; count: number | null }) {
  const deepest = span(rows.map((r) => r.depth))
  const longest = Math.max(1, ...rows.map((r) => r.daysDown + (r.daysToRecover ?? 0)))
  return (
    <figure data-episodes="">
      <div aria-hidden="true" className="mb-1 hidden grid-cols-[minmax(0,9rem)_minmax(0,1fr)_minmax(0,1.4fr)] gap-x-4 text-caption text-content-muted sm:grid">
        <span>From the high</span>
        <span>Depth</span>
        <span>Days down, then days back</span>
      </div>
      <ul className="divide-y divide-[var(--line-soft,var(--line))]">
        {rows.map((r) => (
          <li key={r.peakDate} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_minmax(0,1.4fr)]">
            <span className="font-mono text-caption text-content-primary">{formatFullDay(r.peakDate)}</span>
            <span className="flex items-center gap-2 sm:order-none">
              <span aria-hidden="true" className="relative block h-2 flex-1 rounded-[1px] bg-[var(--surface-soft)]">
                <i className="absolute inset-y-0 right-0 block rounded-[1px] bg-[var(--down)]" style={{ width: `${(Math.abs(r.depth) / deepest) * 100}%` }} />
              </span>
              <span className="w-14 text-right font-mono text-caption tabular-nums text-[var(--down)]">{pct(r.depth)}</span>
            </span>
            <span className="col-span-2 flex items-center gap-2 sm:col-span-1">
              <span aria-hidden="true" className="flex h-2 flex-1 overflow-hidden rounded-[1px] bg-[var(--surface-soft)]">
                <i className="block h-full bg-[var(--text-muted)]" style={{ width: `${(r.daysDown / longest) * 100}%` }} />
                {r.daysToRecover !== null ? <i className="block h-full border-l border-[var(--surface)] bg-[var(--text)]" style={{ width: `${(r.daysToRecover / longest) * 100}%` }} /> : null}
              </span>
              <span className="min-w-[7.5rem] text-right font-mono text-caption tabular-nums text-content-primary">
                {r.daysDown} · {r.daysToRecover === null ? <MissingValue reason="Not back yet" subject="Days back" /> : r.daysToRecover}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <Legend
        items={[
          [<i key="d" aria-hidden="true" className="inline-block h-2 w-3 rounded-[1px] bg-[var(--text-muted)]" />, 'Days down'],
          [INK_BAR, 'Days back to the high'],
          [<span key="c" aria-hidden="true" className="font-mono">{count ?? rows.length}</span>, count !== null && count > rows.length ? `falls in all, deepest ${rows.length} shown` : 'falls in all'],
        ]}
      />
    </figure>
  )
}

/** P3/C1: each year before costs as an outline, after costs as ink; the gap is what costs took. */
export function CostYears({ years }: { years: readonly DetailYear[] }) {
  const top = span(years.flatMap((y) => [y.netReturn, y.grossReturn]))
  return (
    <figure data-cost-years="">
      <ul className="space-y-2">
        {years.map((y) => (
          <li key={y.year} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:grid-cols-[3rem_minmax(0,1fr)_15rem]">
            <span className="font-mono text-caption text-content-primary">{y.year}</span>
            <Diverging value={y.netReturn} top={top} outline={y.grossReturn} label={`${y.year}: ${y.grossReturn === null ? '' : `${pct(y.grossReturn)} before costs, `}${pct(y.netReturn)} after`} />
            <span className="col-start-2 flex flex-wrap gap-x-3 font-mono text-caption tabular-nums sm:col-start-auto sm:justify-end">
              {y.grossReturn === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject={`${y.year} before costs`} /> : <span className="text-content-muted">{pct(y.grossReturn)}</span>}
              {y.costDragPoints === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject={`${y.year} cost`} /> : <span className="text-content-muted">{pts(-Math.abs(y.costDragPoints))}</span>}
              <span className={tone(y.netReturn)}>{pct(y.netReturn)}</span>
            </span>
          </li>
        ))}
      </ul>
      <Legend items={[[OUTLINE_BAR, 'Before costs'], [INK_BAR, 'After costs'], [<span key="p" aria-hidden="true" className="font-mono">pts</span>, 'cost drag']]} />
    </figure>
  )
}

const METRIC_NAMES: Readonly<Record<string, string>> = { roc_auc: 'AUC', accuracy: 'Accuracy', balanced_accuracy: 'Balanced accuracy', log_loss: 'Log loss', brier_score: 'Brier score', correlation: 'Correlation', directional_accuracy: 'Direction right' }

/** S4/K4: each fold's training and test windows on one date axis, and its score on each, joined. */
export function FoldPairs({ folds, metrics }: { folds: readonly DetailFold[]; metrics: readonly DetailFoldMetric[] | null }) {
  const names = [...new Set((metrics ?? []).filter((m) => m.split === 'test' && m.metricValue !== null).map((m) => m.metricName))]
  const metric = names.includes('roc_auc') ? 'roc_auc' : names.find((n) => n !== 'base_rate') ?? null
  const value = (fold: number, split: string) => metrics?.find((m) => m.foldIndex === fold && m.split === split && m.metricName === metric && m.entityId === null)?.metricValue ?? null
  const starts = folds.map((f) => Date.parse(f.trainStart))
  const ends = folds.map((f) => Date.parse(f.testEnd))
  const t0 = Math.min(...starts)
  const t1 = Math.max(...ends)
  const at = (iso: string) => ((Date.parse(iso) - t0) / Math.max(1, t1 - t0)) * 100
  const scored = metric ? folds.flatMap((f) => [value(f.foldIndex, 'train'), value(f.foldIndex, 'test')]).filter((v): v is number => v !== null) : []
  const lo = metric === 'roc_auc' ? Math.min(0.4, ...scored) : Math.min(...scored)
  const hi = metric === 'roc_auc' ? Math.max(0.7, ...scored) : Math.max(...scored)
  const pos = (v: number) => ((v - lo) / Math.max(1e-9, hi - lo)) * 100
  return (
    <figure data-fold-pairs="">
      <div aria-hidden="true" className="mb-1 hidden grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 text-caption text-content-muted sm:grid">
        <span>Fold</span>
        <span>In sample, then out of sample</span>
        <span>{metric ? `${METRIC_NAMES[metric] ?? metric}, in and out of sample` : 'Score'}</span>
      </div>
      <ul className="space-y-2">
        {folds.map((f) => {
          const train = metric ? value(f.foldIndex, 'train') : null
          const test = metric ? value(f.foldIndex, 'test') : null
          return (
            <li key={f.foldIndex} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)]">
              <span className="font-mono text-caption text-content-primary">{f.foldIndex + 1}</span>
              <span className="relative block h-2.5" role="img" aria-label={`Fold ${f.foldIndex + 1}: in sample ${formatDayRange(f.trainStart, f.trainEnd)}, out of sample ${formatDayRange(f.testStart, f.testEnd)}`}>
                <i aria-hidden="true" className="absolute inset-y-0.5 block rounded-[1px] border border-[var(--text-muted)]" style={{ left: `${at(f.trainStart)}%`, width: `${at(f.trainEnd) - at(f.trainStart)}%` }} />
                <i aria-hidden="true" className="absolute inset-y-0 block rounded-[1px] bg-[var(--text)]" style={{ left: `${at(f.testStart)}%`, width: `${Math.max(0.8, at(f.testEnd) - at(f.testStart))}%` }} />
              </span>
              <span className="col-start-2 sm:col-start-auto">
                {train === null || test === null ? (
                  <MissingValue variant="label" reason={MISSING_REASON.notRecorded} subject={`Fold ${f.foldIndex + 1} score`} />
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="relative block h-3 flex-1 border-b border-[var(--line-strong)]" role="img" aria-label={`Fold ${f.foldIndex + 1}: ${train.toFixed(3)} in sample, ${test.toFixed(3)} out of sample`}>
                      {metric === 'roc_auc' ? <i aria-hidden="true" className="absolute -top-0.5 bottom-0 border-l border-dashed border-[var(--text-muted)]" style={{ left: `${pos(0.5)}%` }} /> : null}
                      <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text-muted)]" style={{ left: `${Math.min(pos(train), pos(test))}%`, width: `${Math.abs(pos(train) - pos(test))}%` }} />
                      <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--text-muted)] bg-[var(--surface)]" style={{ left: `${pos(train)}%` }} />
                      <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${pos(test)}%` }} />
                    </span>
                    <span className="w-24 text-right font-mono text-caption tabular-nums text-content-primary">{train.toFixed(2)} → {test.toFixed(2)}</span>
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <Legend
        items={[
          [OUTLINE_BAR, 'In sample (learned from)'],
          [INK_BAR, 'Out of sample'],
          [<i key="h" aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--text-muted)]" />, 'Score in sample'],
          [<i key="s" aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--text)]" />, 'Score out of sample'],
          ...(metric === 'roc_auc' ? [[<span key="c" aria-hidden="true" className="inline-block h-3 border-l border-dashed border-[var(--text-muted)]" />, '0.5, a coin toss'] as const] : []),
        ]}
      />
    </figure>
  )
}

/** A2: each input's weight in every fold, as dots on one row; a wide spread means it is not stable. */
export function Drivers({ rows }: { rows: readonly DetailImportance[] }) {
  const byFeature = new Map<string, number[]>()
  for (const r of rows) byFeature.set(r.feature, [...(byFeature.get(r.feature) ?? []), r.importance])
  const features = [...byFeature.entries()].sort((a, b) => Math.max(...b[1]) - Math.max(...a[1])).slice(0, 8)
  const top = Math.max(0.0001, ...rows.map((r) => r.importance))
  return (
    <figure data-drivers="">
      <ul className="space-y-2">
        {features.map(([feature, values]) => (
          <li key={feature} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-x-4">
            <span className="truncate font-mono text-caption text-content-primary" title={feature}>{feature}</span>
            <span className="relative block h-3 border-b border-[var(--line-strong)]" role="img" aria-label={`${feature}: ${values.map((v) => v.toFixed(3)).join(', ')} across ${values.length} folds`}>
              <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text-muted)]" style={{ left: `${(Math.min(...values) / top) * 100}%`, width: `${((Math.max(...values) - Math.min(...values)) / top) * 100}%` }} />
              {values.map((v, k) => <i key={k} aria-hidden="true" className="absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${(v / top) * 100}%` }} />)}
            </span>
          </li>
        ))}
      </ul>
      <Legend items={[[<i key="d" aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-[var(--text)]" />, 'Weight in one fold'], [<span key="l" aria-hidden="true" className="inline-block h-px w-3 bg-[var(--text-muted)]" />, 'Spread across folds']]} />
    </figure>
  )
}

/** C3: the return at each cost level the robustness report tried, with the run's own costs marked. */
export function CostGrid({ rows, assumed }: { rows: readonly DetailCostScenario[]; assumed: { cost: number | null; slip: number | null } }) {
  const sorted = [...rows].sort((a, b) => a.transactionCostBps + a.slippageBps - (b.transactionCostBps + b.slippageBps))
  const top = span(sorted.map((r) => r.totalReturn))
  return (
    <figure data-cost-grid="">
      <ul className="space-y-2">
        {sorted.map((r) => {
          const mine = r.transactionCostBps === assumed.cost && r.slippageBps === assumed.slip
          return (
            <li key={`${r.transactionCostBps}:${r.slippageBps}`} className="grid grid-cols-[7.5rem_minmax(0,1fr)_4.5rem] items-center gap-x-3">
              <span className={cn('font-mono text-caption', mine ? 'text-content-primary' : 'text-content-muted')}>{r.transactionCostBps} + {r.slippageBps} bps{mine ? ' ●' : ''}</span>
              {r.totalReturn === null ? <MissingValue variant="label" reason={MISSING_REASON.notCalculated} subject="Return" /> : <Diverging value={r.totalReturn} top={top} label={`${r.transactionCostBps} bps costs and ${r.slippageBps} bps slippage: ${pct(r.totalReturn)}`} />}
              <span className={cn('text-right font-mono text-caption tabular-nums', r.totalReturn === null ? '' : tone(r.totalReturn))}>{r.totalReturn === null ? '' : pct(r.totalReturn)}</span>
            </li>
          )
        })}
      </ul>
      <Legend items={[[<span key="b" aria-hidden="true" className="font-mono">bps</span>, 'costs + slippage per trade'], [<span key="m" aria-hidden="true">●</span>, 'this run’s costs'], [INK_BAR, 'Return over the run']]} />
    </figure>
  )
}

const ROW_STEPS: readonly (readonly [keyof DetailTrainingRows, string])[] = [
  ['rawRows', 'Read'],
  ['rowsAfterFeatureSelection', 'After choosing inputs'],
  ['rowsAfterLabelCreation', 'With an outcome'],
  ['rowsAfterLagging', 'After the lag'],
  ['rowsAfterDropna', 'Complete rows'],
  ['trainRows', 'In sample'],
  ['testRows', 'Out of sample'],
]

/** Q2: rows left after each step of preparing the training data. */
export function RowSteps({ rows }: { rows: DetailTrainingRows }) {
  const top = Math.max(1, ...ROW_STEPS.map(([k]) => rows[k] ?? 0))
  return (
    <ul className="space-y-1.5" data-row-steps="">
      {ROW_STEPS.map(([key, name]) => (
        <li key={key} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_5rem] items-center gap-x-3">
          <span className="text-caption text-content-muted">{name}</span>
          {rows[key] === null ? <MissingValue variant="label" reason={MISSING_REASON.notRecorded} subject={name} /> : (
            <span aria-hidden="true" className="block h-2 rounded-[1px] bg-[var(--surface-soft)]"><i className="block h-full rounded-[1px] bg-[var(--text-muted)]" style={{ width: `${(rows[key]! / top) * 100}%` }} /></span>
          )}
          <span className="text-right font-mono text-caption tabular-nums text-content-primary">{rows[key]?.toLocaleString('en-US') ?? ''}</span>
        </li>
      ))}
    </ul>
  )
}

const ACTION_COLUMNS: Readonly<Record<string, string>> = { regime_action: 'Market rule' }
const ACTION_VALUES: Readonly<Record<string, string>> = { keep: 'Kept', reduce: 'Cut', suppress: 'Switched off' }

/** Signal rows per value of each gate column, as the strategy wrote them; unknown names stay as written. */
export function SignalActions({ rows }: { rows: readonly DetailSignalAction[] }) {
  const columns = [...new Set(rows.map((r) => r.column))]
  const top = Math.max(1, ...rows.map((r) => r.rows))
  return (
    <div className="space-y-3" data-signal-actions="">
      {columns.map((column) => (
        <div key={column}>
          <p className="mb-1 text-caption text-content-secondary">{ACTION_COLUMNS[column] ?? column}</p>
          <ul className="space-y-1.5">
            {rows.filter((r) => r.column === column).map((r) => (
              <li key={`${column}:${r.value}`} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_5rem] items-center gap-x-3">
                <span className="text-caption text-content-muted">{r.value === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject="Value" /> : ACTION_VALUES[r.value] ?? r.value}</span>
                <span aria-hidden="true" className="block h-2 rounded-[1px] bg-[var(--surface-soft)]"><i className="block h-full rounded-[1px] bg-[var(--text-muted)]" style={{ width: `${(r.rows / top) * 100}%` }} /></span>
                <span className="text-right font-mono text-caption tabular-nums text-content-primary">{r.rows.toLocaleString('en-US')}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
