'use client'

/**
 * Quarterly exploration, round 3 (`?qv=3`): lenses of one series. PROTOTYPE.
 *
 * One per-chart control picks how Revenue is read: the amount, its growth, its
 * pace on a log scale (a straight line is a steady rate) or against what it would
 * be had it only kept up with inflation. The choice lives in the address
 * (`?lens=`), so the control can sit in the chapter header or in the chart's
 * own header and the chart below follows it.
 *
 * Only reported values may be shown (playbook). A log axis is a display
 * transform of reported values; the guide slopes are drawn, not computed
 * figures. The 3-year average of growth and the inflation-only path ARE
 * derived figures: here the browser works them out from fixtures so the
 * founder can judge the picture; in production they come from the feature
 * store, and the CPI series is not served by the backend today.
 */
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import ReportedBars from '@/components/stocks/research/ReportedBars'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { PlotBox } from '@/lib/chart-labels'
import { formatChartMoney } from '@/lib/currency'
import { formatFraction, type ReportedPoint } from '@/lib/statement-reading'
import styles from './PeriodCharts.module.css'

export type Lens = 'amount' | 'growth' | 'pace' | 'inflation'
export const LENS_NAMES: Record<Lens, string> = { amount: '$B', growth: '% growth', pace: 'Pace', inflation: 'vs inflation' }

export function lensOf(raw: string | null | undefined, available: readonly Lens[]): Lens {
  return available.includes(raw as Lens) ? (raw as Lens) : 'amount'
}

function useLens(available: readonly Lens[]): [Lens, (next: Lens) => void] {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const lens = lensOf(search.get('lens'), available)
  const set = (next: Lens) => {
    const params = new URLSearchParams(search.toString())
    if (next === 'amount') params.delete('lens')
    else params.set('lens', next)
    router.replace(`${pathname}?${params}`, { scroll: false })
  }
  return [lens, set]
}

/** The one per-chart control: a segmented switch in the chapter header, or tabs in the chart's header. */
export function LensControl({ available, style }: { available: readonly Lens[]; style: 'switch' | 'tabs' }) {
  const [lens, setLens] = useLens(available)
  if (available.length < 2) return null
  if (style === 'switch') {
    const names = available.map((key) => LENS_NAMES[key])
    return <SegmentedControl options={names} value={LENS_NAMES[lens]} onChange={(name) => setLens(available.find((key) => LENS_NAMES[key] === name) ?? 'amount')} ariaLabel="Read revenue as" />
  }
  return (
    <div className={styles.lensTabs} role="tablist" aria-label="Read revenue as" data-lens-tabs="">
      {available.map((key) => (
        <button key={key} type="button" role="tab" aria-selected={lens === key} className={styles.lensTab} onClick={() => setLens(key)}>
          {LENS_NAMES[key]}
        </button>
      ))}
    </div>
  )
}

/** The chart for the chosen lens. Amount and growth come drawn from the page; pace and inflation are drawn here. */
export function LensChart({ available, amount, growth, pace, inflation }: {
  available: readonly Lens[]
  amount: ReactNode
  growth: ReactNode
  pace?: ReactNode
  inflation?: ReactNode
}) {
  const [lens] = useLens(available)
  return <div data-lens={lens}>{lens === 'growth' ? growth : lens === 'pace' ? pace : lens === 'inflation' ? inflation : amount}</div>
}

/* ------------------------------------------------------------- drawings */

const WIDE: PlotBox = { width: 600, height: 236 }
const COMPACT: PlotBox = { width: 320, height: 250 }

function geometry(box: PlotBox, count: number, compact: boolean) {
  const left = compact ? 30 : 46
  const right = box.width - (compact ? 8 : 86)
  const top = 18
  const bottom = box.height - 30
  const x = (index: number) => left + (index * (right - left)) / Math.max(1, count - 1)
  return { left, right, top, bottom, x }
}

const money = (value: number, currency: string) => formatChartMoney(value, currency) ?? ''

function niceTicks(lo: number, hi: number): number[] {
  const out: number[] = []
  for (let power = Math.floor(Math.log10(lo)); power <= Math.ceil(Math.log10(hi)); power += 1) {
    for (const step of [1, 2, 5]) {
      const value = step * 10 ** power
      if (value >= lo && value <= hi) out.push(value)
    }
  }
  return out
}

function linearTicks(hi: number): number[] {
  const raw = hi / 4
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= raw) ?? 10) * power
  const out: number[] = []
  for (let value = step; value < hi; value += step) out.push(value)
  return out
}

function path(points: Array<[number, number]>): string {
  return points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('')
}

/**
 * Pace: the amount on a log scale, with faint slopes for a steady 0%, 5% and 10% a year
 * from the first year. Parallel to a slope means growing at that rate; a bend is a change of pace.
 */
function PacePlot({ points, currency, box, compact }: { points: ReportedPoint[]; currency: string; box: PlotBox; compact: boolean }) {
  const shown = compact ? points.slice(-8) : points
  const g = geometry(box, shown.length, compact)
  const first = shown[0].value
  const years = shown.length - 1
  const rates = compact ? [0, 0.1] : [0, 0.05, 0.1]
  const guideEnds = rates.map((rate) => first * (1 + rate) ** years)
  const values = shown.map((p) => p.value)
  const lo = Math.min(...values, ...guideEnds) / 1.12
  const hi = Math.max(...values, ...guideEnds) * 1.08
  const y = (value: number) => g.top + ((Math.log(hi) - Math.log(value)) / (Math.log(hi) - Math.log(lo))) * (g.bottom - g.top)
  const line = shown.map((p, index): [number, number] => [g.x(index), y(p.value)])
  const last = shown.at(-1)!
  const every = compact ? 3 : 2
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {niceTicks(lo, hi).map((tick) => <ChartLabel key={tick} box={box} x={0} y={y(tick)} anchor="start" tone="muted">{money(tick, currency)}</ChartLabel>)}
        <ChartLabel box={box} x={g.left} y={2} anchor="start" baseline="start" tone="muted">{compact ? 'Log scale: straight = steady' : 'Log scale: a straight stretch is a steady rate'}</ChartLabel>
        {rates.map((rate, index) => (
          <ChartLabel key={rate} box={box} x={compact ? g.right : g.right + 6} y={y(guideEnds[index]) + (compact ? -2 : 0)} anchor={compact ? 'end' : 'start'} baseline={compact ? 'end' : 'middle'} tone="muted">
            {rate === 0 ? 'flat' : `${Math.round(rate * 100)}% a year`}
          </ChartLabel>
        ))}
        <ChartLabel box={box} x={g.x(shown.length - 1)} y={y(last.value) + 8} baseline="start" anchor={compact ? 'end' : 'middle'} strong>{money(last.value, currency)}</ChartLabel>
        {shown.map((p, index) => ((shown.length - 1 - index) % every === 0 || index === 0 ? (
          <ChartLabel key={p.year} box={box} x={g.x(index)} y={box.height - 10} tone="muted">{compact ? `'${String(p.year).slice(-2)}` : String(p.year)}</ChartLabel>
        ) : null))}
      </>
    )}>
      {niceTicks(lo, hi).map((tick) => <line key={tick} className={styles.grid} x1={g.left} x2={g.right} y1={y(tick)} y2={y(tick)} />)}
      {rates.map((rate, index) => <line key={rate} className={styles.guide} x1={g.x(0)} y1={y(first)} x2={g.right} y2={y(guideEnds[index])} />)}
      <path className={styles.paceLine} d={path(line)} />
      {line.map(([x, yy], index) => <circle key={index} className={styles.paceDot} data-last={index === line.length - 1 ? 'true' : undefined} cx={x} cy={yy} r={index === line.length - 1 ? 3.5 : 2.2} />)}
    </ChartPlot>
  )
}

export function PaceChart({ points, currency }: { points: ReportedPoint[]; currency: string }) {
  return (
    <ChartFrame ariaLabel="Revenue on a log scale: a straight stretch is a steady growth rate" className={styles.frame}>
      <PacePlot key="wide" points={points} currency={currency} box={WIDE} compact={false} />
      <PacePlot key="compact" points={points} currency={currency} box={COMPACT} compact />
    </ChartFrame>
  )
}

/**
 * Against inflation: reported revenue, and the path it would have taken had it only kept
 * up with consumer prices from the first year. DERIVED (first year × CPI ratio): a
 * feature-store series in production; here from a CPI fixture.
 */
function InflationPlot({ points, cpi, currency, box, compact }: { points: ReportedPoint[]; cpi: Record<number, number>; currency: string; box: PlotBox; compact: boolean }) {
  const shown = points.filter((p) => cpi[p.year] !== undefined)
  const g = { ...geometry(box, shown.length, true), left: compact ? 30 : 46 }
  g.x = (index: number) => g.left + (index * (g.right - g.left)) / Math.max(1, shown.length - 1)
  const base = shown[0]
  const path0 = shown.map((p) => base.value * (cpi[p.year] / cpi[base.year]))
  const hi = Math.max(...shown.map((p) => p.value)) * 1.08
  const y = (value: number) => g.top + ((hi - value) / hi) * (g.bottom - g.top)
  const reported = shown.map((p, index): [number, number] => [g.x(index), y(p.value)])
  const kept = shown.map((_, index): [number, number] => [g.x(index), y(path0[index])])
  const area = `${path(reported)}L${[...kept].reverse().map(([x, yy]) => `${x.toFixed(1)},${yy.toFixed(1)}`).join('L')}Z`
  const every = compact ? 4 : 2
  const lastIndex = shown.length - 1
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {linearTicks(hi).map((tick) => <ChartLabel key={tick} box={box} x={0} y={y(tick)} anchor="start" tone="muted">{money(tick, currency)}</ChartLabel>)}
        <ChartLabel box={box} x={g.right} y={y(shown[lastIndex].value) - 8} anchor="end" baseline="end" strong>{`${money(shown[lastIndex].value, currency)} reported`}</ChartLabel>
        <ChartLabel box={box} x={g.right} y={y(path0[lastIndex]) + 26} anchor="end" baseline="start" tone="muted">{`${money(path0[lastIndex], currency)} with inflation only`}</ChartLabel>
        {shown.map((p, index) => ((lastIndex - index) % every === 0 || index === 0 ? (
          <ChartLabel key={p.year} box={box} x={g.x(index)} y={box.height - 10} tone="muted">{compact ? `'${String(p.year).slice(-2)}` : String(p.year)}</ChartLabel>
        ) : null))}
      </>
    )}>
      {linearTicks(hi).map((tick) => <line key={tick} className={styles.grid} x1={g.left} x2={g.right} y1={y(tick)} y2={y(tick)} />)}
      <line className={styles.zero} x1={g.left} x2={g.right} y1={y(0)} y2={y(0)} />
      <path className={styles.realGap} d={area} />
      <path className={styles.inflationLine} d={path(kept)} />
      <path className={styles.paceLine} d={path(reported)} />
      <circle className={styles.paceDot} data-last="true" cx={reported[lastIndex][0]} cy={reported[lastIndex][1]} r={3.5} />
    </ChartPlot>
  )
}

export function InflationChart({ points, cpi, currency, mark = true }: { points: ReportedPoint[]; cpi: Record<number, number>; currency: string; mark?: boolean }) {
  return (
    <div className={styles.lensBody}>
      <ChartFrame ariaLabel="Reported revenue against the same first-year revenue grown only with consumer prices" className={styles.frame}>
        <InflationPlot key="wide" points={points} cpi={cpi} currency={currency} box={WIDE} compact={false} />
        <InflationPlot key="compact" points={points} cpi={cpi} currency={currency} box={COMPACT} compact />
      </ChartFrame>
      {mark ? <span className={styles.fixtureMark}>Prototype: CPI from a fixture</span> : null}
    </div>
  )
}

/** Growth as today: bars against the year before, negatives in red. */
export function GrowthBars({ points, ariaLabel }: { points: ReportedPoint[]; ariaLabel: string }) {
  return (
    <ReportedBars
      slim
      ariaLabel={ariaLabel}
      bars={points.map((point, index) => ({
        key: point.periodEnd, value: point.value, valueLabel: formatFraction(point.value),
        axisLabel: String(point.year), axisShort: `'${String(point.year).slice(-2)}`, highlighted: index === points.length - 1,
      }))}
    />
  )
}

/**
 * Growth with its 3-year average as a line over the bars: the bars keep each year's
 * dynamic, the line shows whether the pace is settling. The average is DERIVED
 * (feature store in production; worked out here for the prototype only).
 */
function TrendPlot({ points, box, compact }: { points: ReportedPoint[]; box: PlotBox; compact: boolean }) {
  const shown = compact ? points.slice(-8) : points
  const values = shown.map((p) => p.value)
  const high = Math.max(0, ...values) * 1.15
  const low = Math.min(0, ...values) * 1.25
  const top = 22
  const bottom = box.height - 28
  const y = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / shown.length
  const cx = (index: number) => 4 + slot * index + slot / 2
  const width = Math.min(compact ? 20 : 30, slot * 0.5)
  const all = points.map((p) => p.value)
  const offset = points.length - shown.length
  const average = shown.map((_, index) => {
    const at = index + offset
    return at >= 2 ? (all[at] + all[at - 1] + all[at - 2]) / 3 : null
  })
  const line = average.flatMap((value, index): Array<[number, number]> => (value === null ? [] : [[cx(index), y(value)]]))
  const firstAverage = average.findIndex((value) => value !== null)
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {shown.map((p, index) => (
          <ChartLabel key={`v-${p.year}`} box={box} x={cx(index)} y={p.value < 0 ? y(p.value) + 4 : y(p.value) - 4} baseline={p.value < 0 ? 'start' : 'end'} tone={p.value < 0 ? 'down' : 'muted'} strong={index === shown.length - 1}>
            {compact && index % 2 && index !== shown.length - 1 ? '' : formatFraction(p.value)}
          </ChartLabel>
        ))}
        {shown.map((p, index) => ((shown.length - 1 - index) % (compact ? 2 : 1) === 0 ? <ChartLabel key={`a-${p.year}`} box={box} x={cx(index)} y={box.height - 10} tone="muted">{compact ? `'${String(p.year).slice(-2)}` : String(p.year)}</ChartLabel> : null))}
        {firstAverage >= 0 && line.length ? (() => {
          // Name the line where it stands clear of the bars: its point furthest above its own bar.
          // The line's highest point after its lowest: where it clearly turns.
          const valid = average.map((value, index) => ({ value, index })).filter((p): p is { value: number; index: number } => p.value !== null)
          const low = valid.reduce((a, b) => (b.value < a.value ? b : a)).index
          const at = valid.filter((p) => p.index > low).reduce((a, b) => (b.value > a.value ? b : a), valid.at(-1)!).index
          return <ChartLabel box={box} x={cx(at) + 8} y={y(average[at]!) - 6} anchor="start" baseline="end" tone="accent">3-yr average</ChartLabel>
        })() : null}
      </>
    )}>
      <line className={styles.zero} x1={0} x2={box.width} y1={y(0)} y2={y(0)} />
      {shown.map((p, index) => (
        <rect key={p.year} className={styles.trendBar} data-negative={p.value < 0 ? 'true' : undefined} x={cx(index) - width / 2} y={Math.min(y(0), y(p.value))} width={width} height={Math.max(0.5, Math.abs(y(p.value) - y(0)))} rx={2} />
      ))}
      <path className={styles.trendLine} d={path(line)} />
    </ChartPlot>
  )
}

export function GrowthTrend({ points }: { points: ReportedPoint[] }) {
  return (
    <div className={styles.lensBody}>
      <ChartFrame ariaLabel="Revenue growth against the year before, with its three-year average" className={styles.frame}>
        <TrendPlot key="wide" points={points} box={WIDE} compact={false} />
        <TrendPlot key="compact" points={points} box={COMPACT} compact />
      </ChartFrame>
      <span className={styles.fixtureMark}>Prototype: average worked out in the browser</span>
    </div>
  )
}
