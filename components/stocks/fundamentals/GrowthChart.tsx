'use client'

/**
 * Quarterly exploration, round 6 (`?qv=6`): the Growth block, no table. PROTOTYPE.
 *
 * The round 5 table of horizons was rejected (founder, 2026-12-07): "since 1990" is not a
 * horizon, a currency change breaks every rate across it, and a table under a chart does
 * not help. One chart instead, on one axis:
 * - bars: growth on the year before, as reported (`revenue_growth_yoy`, served);
 * - a solid line: the 5-year trend, the compound rate of the five growth years ending
 *   there (fixed horizon; absent until five years exist, and across a currency break);
 * - a dashed line (`gi=line`): consumer-price inflation that year, in the reporting
 *   currency's own index, so a bar above it is real growth. `gi=toggle` instead switches
 *   the bars to after inflation.
 * A change of reporting currency is a break: no growth bar, no trend and no inflation line
 * across it, and a mark on the axis. Long histories use a window over a strip of every year.
 *
 * In production the trend, the inflation series and the break come from the pipeline; here
 * the trend is worked out from the served growth rows and CPI is a fixture.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import { formatFraction } from '@/lib/statement-reading'
import styles from './PeriodCharts.module.css'
import { realOf, type CurrencyBreak, type GrowthYear } from './growth-trend'

const signed = (value: number) => `${value > 0 ? '+' : ''}${formatFraction(value)}`
const yy = (year: number) => `'${String(year).slice(-2)}`

/** Breaks a series into runs of consecutive non-null values in one currency. */
function runs(rows: GrowthYear[], pick: (r: GrowthYear) => number | null): Array<Array<{ index: number; value: number }>> {
  const out: Array<Array<{ index: number; value: number }>> = []
  let current: Array<{ index: number; value: number }> = []
  rows.forEach((row, index) => {
    const value = pick(row)
    const broken = index > 0 && rows[index - 1].currency !== row.currency
    if (value === null || broken) { if (current.length) out.push(current); current = [] }
    if (value !== null) current.push({ index, value })
  })
  if (current.length) out.push(current)
  return out
}

function Plot({ rows, box, compact, active, setActive, breaks, afterInflation, showInflation, latestYear }: {
  rows: GrowthYear[]; box: PlotBox; compact: boolean; active: number | null; setActive: (year: number | null) => void
  breaks: CurrencyBreak[]; afterInflation: boolean; showInflation: boolean; latestYear: number
}) {
  const bar = (r: GrowthYear) => (afterInflation ? realOf(r) : r.growth)
  const trendOf = (r: GrowthYear) => (afterInflation ? r.realTrend ?? null : r.trend)
  const values = rows.flatMap((r) => [bar(r), trendOf(r), showInflation ? r.inflation : null].filter((v): v is number => v !== null))
  const high = Math.max(0.02, ...values)
  const low = Math.min(0, ...values)
  const top = 44
  const bottom = box.height - 30 - (low < 0 ? 10 : 0)
  const y = (v: number) => top + ((high - v) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / rows.length
  const width = Math.min(compact ? 20 : 22, slot * 0.58)
  const cx = (i: number) => 4 + slot * i + slot / 2
  const last = rows.length - 1
  const activeIndex = rows.findIndex((r) => r.year === active)
  const path = (run: Array<{ index: number; value: number }>) => run.map((p, i) => `${i ? 'L' : 'M'}${cx(p.index).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const trendRuns = runs(rows, trendOf)
  const inflationRuns = showInflation ? runs(rows, (r) => r.inflation) : []
  const every = compact ? 2 : rows.length > 12 ? 2 : 1
  const shownBreaks = breaks.filter((b) => rows.some((r) => r.year === b.year))
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {rows.map((r, i) => {
          const v = bar(r)
          if (v === null || !(i === last || i === activeIndex)) return null
          return <ChartLabel key={`v-${r.year}`} box={box} x={cx(i)} y={v < 0 ? y(v) + 4 : y(Math.max(v, trendOf(r) ?? v)) - 5} baseline={v < 0 ? 'start' : 'end'} strong tone={v < 0 ? 'down' : undefined}>{signed(v)}</ChartLabel>
        })}
        {rows.map((r, i) => ((last - i) % every === 0 || i === activeIndex) ? (
          <ChartLabel key={`a-${r.year}`} box={box} x={cx(i)} y={box.height - 8} tone={i === activeIndex ? undefined : 'muted'} strong={i === activeIndex}>{compact || rows.length > 12 ? yy(r.year) : String(r.year)}</ChartLabel>
        ) : null)}
        {shownBreaks.map((b) => {
          const i = rows.findIndex((r) => r.year === b.year)
          return <span key={`br-${b.year}`} className={styles.breakTag} style={labelPosition(box, 4 + slot * i + 3, top - 18, 'start', 'middle')}>{compact ? `${b.to} from ${yy(b.year)}` : `Reports in ${b.to} from ${b.year}`}</span>
        })}
        {activeIndex >= 0 ? (() => {
          const r = rows[activeIndex]
          const edge = activeIndex <= 2 ? 'start' : activeIndex >= last - 2 ? 'end' : 'middle'
          const x = edge === 'start' ? 4 : edge === 'end' ? box.width - 4 : cx(activeIndex)
          const real = realOf(r)
          return (
            <span className={styles.pointerTag} data-growth-tag={r.year} style={labelPosition(box, x, 4, edge, 'start')}>
              <strong>{r.year}</strong>
              {r.growth === null ? <em>{breaks.some((b) => b.year === r.year) ? 'currency changed' : 'no prior year'}</em> : <span data-tone={r.growth < 0 ? 'down' : undefined}>{signed(r.growth)}</span>}
              {r.trend !== null ? <em>{`trend ${signed(r.trend)}`}</em> : null}
              {r.inflation !== null ? <em>{`inflation ${formatFraction(r.inflation)}`}</em> : null}
              {afterInflation && real !== null ? <em>{`real ${signed(real)}`}</em> : null}
            </span>
          )
        })() : null}
      </>
    )}>
      <line className={styles.zero} x1={0} x2={box.width} y1={y(0)} y2={y(0)} />
      {shownBreaks.map((b) => {
        const i = rows.findIndex((r) => r.year === b.year)
        return <line key={`bl-${b.year}`} className={styles.breakLine} x1={4 + slot * i} x2={4 + slot * i} y1={top - 10} y2={bottom + 6} />
      })}
      {rows.map((r, i) => {
        const v = bar(r)
        return (
          <g key={r.year}>
            <rect className={styles.pickSlot} x={4 + slot * i} y={0} width={slot} height={box.height}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') setActive(r.year) }} onClick={() => setActive(active === r.year ? null : r.year)} />
            {v === null ? null : (
              <rect className={styles.growthBar} data-negative={v < 0 ? 'true' : undefined} data-latest={r.year === latestYear ? 'true' : undefined} data-active={i === activeIndex ? 'true' : undefined}
                x={cx(i) - width / 2} y={Math.min(y(0), y(v))} width={width} height={Math.max(0.5, Math.abs(y(v) - y(0)))} rx={1.5} />
            )}
          </g>
        )
      })}
      {inflationRuns.map((run, i) => (run.length > 1 ? <path key={`inf-${i}`} className={styles.inflationLine} d={path(run)} /> : <line key={`inf-${i}`} className={styles.inflationLine} x1={cx(run[0].index) - width} x2={cx(run[0].index) + width} y1={y(run[0].value)} y2={y(run[0].value)} />))}
      {trendRuns.map((run, i) => (run.length > 1 ? <path key={`tr-${i}`} className={styles.trendLine} d={path(run)} /> : <circle key={`tr-${i}`} className={styles.trendDot} cx={cx(run[0].index)} cy={y(run[0].value)} r={2.5} />))}
    </ChartPlot>
  )
}

function Strip({ rows, start, end, onMove, wide }: { rows: GrowthYear[]; start: number; end: number; onMove: (end: number) => void; wide: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const box = { width: wide ? 600 : 320, height: 40 }
  const slot = (box.width - 4) / rows.length
  const high = Math.max(...rows.map((r) => Math.abs(r.growth ?? 0))) || 1
  const base = 22
  const x = (i: number) => 2 + slot * i
  const span = end - start + 1
  const move = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    onMove(Math.round(ratio * rows.length + span / 2 - 0.5))
  }
  const onKey = (event: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageUp: -5, PageDown: 5 }
    if (event.key in steps) onMove(end + steps[event.key])
    else if (event.key === 'Home') onMove(span - 1)
    else if (event.key === 'End') onMove(rows.length - 1)
    else return
    event.preventDefault()
  }
  const marks = rows.flatMap((r, i) => (r.year % (wide ? 5 : 10) === 0 ? [{ r, i }] : []))
  return (
    <div className={styles.overview} ref={ref} tabIndex={0} role="slider" aria-label="Years shown" aria-valuemin={span - 1} aria-valuemax={rows.length - 1} aria-valuenow={end}
      aria-valuetext={`${rows[start].year} to ${rows[end].year}`} onKeyDown={onKey}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }} onPointerMove={(e) => { if (e.buttons) move(e.clientX) }}>
      <ChartPlot box={box} variant="any" labels={<>{marks.map(({ r, i }) => <ChartLabel key={r.year} box={box} x={x(i)} anchor="start" y={box.height - 1} baseline="end" tone="muted">{yy(r.year)}</ChartLabel>)}</>}>
        <line className={styles.zero} x1={2} x2={box.width - 2} y1={base} y2={base} />
        {rows.map((r, i) => {
          if (r.growth === null) return null
          const h = (Math.abs(r.growth) / high) * 17
          return <rect key={r.year} className={styles.mini} data-in={i >= start && i <= end ? 'true' : undefined} data-negative={r.growth < 0 ? 'true' : undefined} x={x(i) + slot * 0.15} y={r.growth >= 0 ? base - h : base} width={slot * 0.7} height={Math.max(0.5, h)} />
        })}
        <rect className={styles.brush} x={x(start)} y={1} width={slot * span} height={base + 4} rx={3} />
      </ChartPlot>
    </div>
  )
}

export function GrowthChart({ rows, breaks, inflationLook, currencyOf }: { rows: GrowthYear[]; breaks: CurrencyBreak[]; inflationLook: 'line' | 'toggle'; currencyOf?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(true)
  const [active, setActive] = useState<number | null>(null)
  const [afterInflation, setAfterInflation] = useState(false)
  const span = Math.min(rows.length, wide ? 18 : 9)
  const [end, setEnd] = useState(rows.length - 1)
  const clamp = (v: number) => Math.min(rows.length - 1, Math.max(span - 1, v))
  const shownEnd = clamp(end)
  const start = shownEnd - span + 1
  useEffect(() => {
    const node = root.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 520))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const shown = rows.slice(start, shownEnd + 1)
  const box: PlotBox = wide ? { width: 600, height: 230 } : { width: 320, height: 230 }
  const latestYear = rows.at(-1)?.year ?? 0
  void currencyOf
  return (
    <div className={styles.growthChart} ref={root} data-growth-chart="" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }}>
      <p className={styles.growthKey} aria-hidden="true">
        <span data-key="bars">{afterInflation ? "Growth after inflation" : "Growth on the year before"}</span>
        {rows.some((r) => r.trend !== null) ? <span data-key="trend">5-year trend</span> : null}
        {inflationLook === 'line' && rows.some((r) => r.inflation !== null) ? <span data-key="inflation">Inflation</span> : null}
      </p>
      {inflationLook === 'toggle' ? (
        <div className={styles.growthToggle}>
          <SegmentedControl
            options={['As reported', 'After inflation'] as const}
            value={afterInflation ? 'After inflation' : 'As reported'}
            ariaLabel="Growth shown"
            onChange={(value) => setAfterInflation(value === 'After inflation')}
          />
        </div>
      ) : null}
      <ChartFrame ariaLabel={`Revenue growth on the year before, ${shown[0]?.year} to ${shown.at(-1)?.year}, with the 5-year trend${inflationLook === 'line' ? ' and inflation' : ''}`} className={styles.frame}>
        <Plot key={wide ? 'wide' : 'compact'} rows={shown} box={box} compact={!wide} active={active} setActive={setActive} breaks={breaks}
          afterInflation={afterInflation} showInflation={inflationLook === 'line'} latestYear={latestYear} />
      </ChartFrame>
      {rows.length > span ? <Strip rows={rows} start={start} end={shownEnd} onMove={(v) => setEnd(clamp(v))} wide={wide} /> : null}
    </div>
  )
}
