'use client'

/**
 * Quarterly exploration, rounds 6-7 (`?qv=7`): the Growth block. PROTOTYPE.
 *
 * One chart on one axis. Bars are the subject: growth on the same period a year earlier,
 * as reported. The trend is second: a solid line, haloed where it crosses bars (years: the
 * 5-year compound rate; quarters: rolling four-quarter growth). Inflation is quiet context:
 * a thin grey dashed line behind the bars, in the reporting currency's own index (years
 * only). Two light gridlines give the heights a scale.
 *
 * One read-out sits above the plot and doubles as the key: the period, then growth, trend
 * and inflation in that order, for the latest period at rest and for the hovered or tapped
 * one. A period with no bar keeps a small open mark on the zero line and says why in the
 * read-out (a currency change, a base below zero, a fiscal-transition year). A bar far
 * larger than the rest is clipped with a break mark and its true value.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import { formatFraction } from '@/lib/statement-reading'
import styles from './PeriodCharts.module.css'
import { clipLimit, type CurrencyBreak, type GrowthPeriod, type NoGrowth } from './growth-trend'

const signed = (value: number) => `${value > 0 ? '+' : ''}${formatFraction(value)}`
const yy = (year: number) => `'${String(year).slice(-2)}`

const REASONS: Record<NoGrowth, string> = {
  first: 'first year on record',
  currency: 'reporting currency changed',
  'negative-base': 'year before below zero',
  transition: 'short fiscal year',
  'after-transition': 'year before was short',
  missing: 'not reported',
}

function periodName(p: GrowthPeriod, quarters: boolean) {
  return quarters ? `${p.quarter} FY${p.year}` : `FY${p.year}`
}

function niceStep(span: number): number {
  for (const step of [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2]) if (span / step <= 2.4) return step
  return 5
}

/** The read-out above the plot: also the chart's key (each value beside its mark). */
function Readout({ period, quarters, active }: { period: GrowthPeriod; quarters: boolean; active: boolean }) {
  const reason = period.growth === null ? (period.reason === 'transition' && period.months ? `${period.months}-month fiscal year` : REASONS[period.reason ?? 'missing']) : null
  return (
    <p className={styles.readout} data-active={active ? 'true' : undefined} aria-live="polite">
      <strong className={styles.readoutPeriod}>{periodName(period, quarters)}</strong>
      <span className={styles.readoutItem} data-key="bars">
        <span className={styles.readoutName}>Growth</span>
        {reason ? <em>{reason}</em> : <b data-negative={(period.growth as number) < 0 ? 'true' : undefined}>{signed(period.growth as number)}</b>}
      </span>
      <span className={styles.readoutItem} data-key="trend">
        <span className={styles.readoutName}>{quarters ? '4-qtr' : '5-yr'}</span>
        <b>{period.trend === null ? '–' : signed(period.trend)}</b>
      </span>
      {quarters ? null : (
        <span className={styles.readoutItem} data-key="inflation">
          <span className={styles.readoutName}>Infl.</span>
          <b>{period.inflation === null ? '–' : formatFraction(period.inflation)}</b>
        </span>
      )}
    </p>
  )
}

function runs(rows: GrowthPeriod[], pick: (r: GrowthPeriod) => number | null) {
  const out: Array<Array<{ index: number; value: number }>> = []
  let current: Array<{ index: number; value: number }> = []
  rows.forEach((row, index) => {
    const value = pick(row)
    if (value === null || (index > 0 && rows[index - 1].currency !== row.currency)) { if (current.length) out.push(current); current = [] }
    if (value !== null) current.push({ index, value })
  })
  if (current.length) out.push(current)
  return out
}

function Plot({ rows, box, compact, quarters, activeKey, setActive, breaks, latestKey }: {
  rows: GrowthPeriod[]; box: PlotBox; compact: boolean; quarters: boolean; activeKey: string | null
  setActive: (key: string | null) => void; breaks: CurrencyBreak[]; latestKey: string
}) {
  const bars = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const clip = clipLimit(bars)
  const shownBar = (v: number) => (clip === null ? v : Math.max(-clip, Math.min(clip, v)))
  const lineValues = rows.flatMap((r) => [r.trend, r.inflation].filter((v): v is number => v !== null))
  const all = [...bars.map(shownBar), ...lineValues]
  const high = Math.max(0.02, ...all) * 1.06
  const low = Math.min(0, ...all) * 1.06
  const left = 30
  const top = 26
  const bottom = box.height - 24
  const y = (v: number) => top + ((high - v) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - left - 4) / rows.length
  const width = Math.min(compact ? 18 : 22, slot * 0.62)
  const cx = (i: number) => left + slot * i + slot / 2
  const last = rows.length - 1
  const activeIndex = rows.findIndex((r) => r.key === activeKey)
  const step = niceStep(Math.max(high, -low))
  const grid = [1, 2, -1, -2].map((k) => k * step).filter((v) => v < high && v > low)
  const path = (run: Array<{ index: number; value: number }>) => run.map((p, i) => `${i ? 'L' : 'M'}${cx(p.index).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const trendRuns = runs(rows, (r) => r.trend)
  const inflationRuns = quarters ? [] : runs(rows, (r) => r.inflation)
  const lastTrend = trendRuns.at(-1)?.at(-1)
  const latestIndex = rows.findIndex((r) => r.key === latestKey)
  const latest = rows[latestIndex]
  // Axis labels: at most 9 (wide) or 5 (compact), always the last; quarters name each fiscal year's Q1.
  const every = Math.max(1, Math.ceil(rows.length / (compact ? 5 : 9)))
  const axis = (r: GrowthPeriod, i: number) => {
    if (quarters) return i === last ? `${r.quarter} ${yy(r.year)}` : r.quarter === 'Q1' && last - i > 2 && (compact ? r.year % 2 === 0 : true) ? yy(r.year) : null
    return (last - i) % every === 0 ? (compact || rows.length > 12 ? yy(r.year) : String(r.year)) : null
  }
  const shownBreaks = breaks.flatMap((b) => {
    const i = rows.findIndex((r) => r.key === b.key)
    return i > 0 ? [{ ...b, i }] : []
  })
  const latestBarLabel = latest && latest.growth !== null ? { v: latest.growth, shown: shownBar(latest.growth) } : null
  // The trend's end label ends just left of the trend's last point and sits clear above everything
  // it spans: the trend line, the bars and the latest bar's own value label.
  const barLabelTop = latestBarLabel ? y(Math.max(0, latestBarLabel.shown)) - 18 : null
  const trendLabelY = (() => {
    if (!lastTrend) return 0
    const spanSlots = Math.ceil(86 / slot) + 1
    let highest = y(lastTrend.value)
    for (let i = Math.max(0, lastTrend.index - spanSlots); i <= lastTrend.index; i += 1) {
      const r = rows[i]
      if (r.trend !== null) highest = Math.min(highest, y(r.trend))
      if (i < lastTrend.index && r.growth !== null) highest = Math.min(highest, y(Math.max(0, shownBar(r.growth))))
    }
    if (barLabelTop !== null && Math.abs(latestIndex - lastTrend.index) <= 1) highest = Math.min(highest, barLabelTop + 4)
    return Math.max(top - 2, highest - 5)
  })()
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {grid.map((g) => <ChartLabel key={`g-${g}`} box={box} x={left - 6} y={y(g)} anchor="end" tone="muted">{formatFraction(g)}</ChartLabel>)}
        <ChartLabel box={box} x={left - 6} y={y(0)} anchor="end" tone="muted">0</ChartLabel>
        {rows.map((r, i) => {
          const text = axis(r, i)
          return text ? <ChartLabel key={`a-${r.key}`} box={box} x={cx(i)} y={box.height - 6} tone={i === activeIndex ? undefined : 'muted'} strong={i === activeIndex}>{text}</ChartLabel> : null
        })}
        {latestBarLabel && latestIndex >= 0 ? (
          <ChartLabel box={box} x={cx(latestIndex)} y={latestBarLabel.v < 0 ? y(latestBarLabel.shown) + 4 : y(latestBarLabel.shown) - 4} baseline={latestBarLabel.v < 0 ? 'start' : 'end'} strong tone={latestBarLabel.v < 0 ? 'down' : undefined}>{signed(latestBarLabel.v)}</ChartLabel>
        ) : null}
        {rows.map((r, i) => (r.growth !== null && clip !== null && Math.abs(r.growth) > clip ? (
          r.growth > 0
            ? <ChartLabel key={`c-${r.key}`} box={box} x={cx(i)} y={y(clip) - 6} baseline="end" strong>{signed(r.growth)}</ChartLabel>
            : <ChartLabel key={`c-${r.key}`} box={box} x={cx(i) + width / 2 + 4} y={y(-clip) - 2} anchor="start" baseline="end" strong tone="down">{signed(r.growth)}</ChartLabel>
        ) : null))}
        {lastTrend ? (
          <span className={styles.trendEnd} style={labelPosition(box, cx(lastTrend.index) - width / 2 - 3, trendLabelY, 'end', 'end')}>
            {`${quarters ? '4-qtr' : '5-yr'} ${signed(lastTrend.value)}`}
          </span>
        ) : null}
        {shownBreaks.map((b) => (
          <span key={`br-${b.key}`} className={styles.breakTag} style={labelPosition(box, left + slot * b.i + 3, top - 14, 'start', 'middle')}>{compact ? `${b.to} from ${yy(b.year)}` : `Reports in ${b.to} from ${b.year}`}</span>
        ))}
      </>
    )}>
      {activeIndex >= 0 ? <rect className={styles.activeSlot} x={left + slot * activeIndex} y={top - 4} width={slot} height={bottom - top + 8} /> : null}
      {grid.map((g) => <line key={`gl-${g}`} className={styles.gridLine} x1={left} x2={box.width} y1={y(g)} y2={y(g)} />)}
      {inflationRuns.map((run, i) => (run.length > 1
        ? <path key={`inf-${i}`} className={styles.inflationLine} d={path(run)} />
        : <line key={`inf-${i}`} className={styles.inflationLine} x1={cx(run[0].index) - width / 2} x2={cx(run[0].index) + width / 2} y1={y(run[0].value)} y2={y(run[0].value)} />))}
      {rows.map((r, i) => {
        if (r.growth === null) {
          return r.reason && r.reason !== 'first' ? <circle key={r.key} className={styles.noBar} cx={cx(i)} cy={y(0)} r={3} /> : null
        }
        const v = shownBar(r.growth)
        const clipped = clip !== null && Math.abs(r.growth) > clip
        const yTop = Math.min(y(0), y(v))
        const h = Math.max(0.5, Math.abs(y(v) - y(0)))
        return (
          <g key={r.key}>
            <rect className={styles.growthBar} data-negative={r.growth < 0 ? 'true' : undefined} data-latest={r.key === latestKey ? 'true' : undefined} data-active={i === activeIndex ? 'true' : undefined}
              x={cx(i) - width / 2} y={yTop} width={width} height={h} rx={1.5} />
            {clipped ? (() => {
              const yb = r.growth > 0 ? yTop + 9 : yTop + h - 9
              return <path className={styles.clipMark} d={`M${cx(i) - width / 2 - 2},${yb + 2} L${cx(i) + width / 2 + 2},${yb - 3} M${cx(i) - width / 2 - 2},${yb + 6} L${cx(i) + width / 2 + 2},${yb + 1}`} />
            })() : null}
          </g>
        )
      })}
      <line className={styles.zero} x1={left} x2={box.width} y1={y(0)} y2={y(0)} />
      {trendRuns.map((run, i) => (run.length > 1 ? (
        <g key={`tr-${i}`}>
          <path className={styles.trendHalo} d={path(run)} />
          <path className={styles.trendLine} d={path(run)} />
        </g>
      ) : <circle key={`tr-${i}`} className={styles.trendDot} cx={cx(run[0].index)} cy={y(run[0].value)} r={2.5} />))}
      {shownBreaks.map((b) => <line key={`bl-${b.key}`} className={styles.breakLine} x1={left + slot * b.i} x2={left + slot * b.i} y1={top - 6} y2={bottom + 4} />)}
      {rows.map((r, i) => (
        <rect key={`hit-${r.key}`} className={styles.pickSlot} x={left + slot * i} y={0} width={slot} height={box.height}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') setActive(r.key) }} onClick={() => setActive(activeKey === r.key ? null : r.key)} />
      ))}
    </ChartPlot>
  )
}

function Strip({ rows, start, end, onMove, wide, quarters }: { rows: GrowthPeriod[]; start: number; end: number; onMove: (end: number) => void; wide: boolean; quarters: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const box = { width: wide ? 600 : 320, height: 46 }
  const slot = (box.width - 4) / rows.length
  const sizes = rows.flatMap((r) => (r.growth === null ? [] : [Math.abs(r.growth)])).sort((a, b) => a - b)
  const cap = sizes.length ? Math.max(sizes[Math.floor(sizes.length * 0.9)] ?? sizes.at(-1)!, 0.01) : 1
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
  const marks = rows.flatMap((r, i) => ((quarters ? r.quarter === 'Q1' && r.year % (wide ? 2 : 4) === 0 : r.year % (wide ? 5 : 10) === 0) ? [{ r, i }] : []))
  const name = (r: GrowthPeriod) => (quarters ? `${r.quarter} FY${r.year}` : `FY${r.year}`)
  return (
    <div className={styles.overview} ref={ref} tabIndex={0} role="slider" aria-label={quarters ? 'Quarters shown' : 'Years shown'} aria-valuemin={span - 1} aria-valuemax={rows.length - 1} aria-valuenow={end}
      aria-valuetext={`${name(rows[start])} to ${name(rows[end])}`} onKeyDown={onKey}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e.clientX) }} onPointerMove={(e) => { if (e.buttons) move(e.clientX) }}>
      <ChartPlot box={box} variant="any" labels={<>{marks.map(({ r, i }) => <ChartLabel key={r.key} box={box} x={x(i)} anchor="start" y={box.height - 1} baseline="end" tone="muted">{yy(r.year)}</ChartLabel>)}</>}>
        <line className={styles.zero} x1={2} x2={box.width - 2} y1={base} y2={base} />
        {rows.map((r, i) => {
          if (r.growth === null) return null
          const h = Math.min(1, Math.abs(r.growth) / cap) * (r.growth >= 0 ? 17 : 8)
          return <rect key={r.key} className={styles.mini} data-in={i >= start && i <= end ? 'true' : undefined} data-negative={r.growth < 0 ? 'true' : undefined} x={x(i) + slot * 0.15} y={r.growth >= 0 ? base - h : base} width={slot * 0.7} height={Math.max(0.5, h)} />
        })}
        <rect className={styles.brush} x={x(start)} y={1} width={slot * span} height={base + 4} rx={3} />
      </ChartPlot>
    </div>
  )
}

export function GrowthChart({ rows, breaks, quarters = false }: { rows: GrowthPeriod[]; breaks: CurrencyBreak[]; quarters?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(true)
  const [active, setActive] = useState<string | null>(null)
  const span = Math.min(rows.length, quarters ? (wide ? 20 : 8) : (wide ? 18 : 9))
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
  const latest = rows.at(-1)
  if (!latest) return null
  const reading = shown.find((r) => r.key === active) ?? latest
  const box: PlotBox = wide ? { width: 600, height: 220 } : { width: 320, height: 220 }
  return (
    <div className={styles.growthChart} ref={root} data-growth-chart="" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }}>
      <Readout period={reading} quarters={quarters} active={reading !== latest} />
      <ChartFrame ariaLabel={`${quarters ? 'Revenue growth on the same quarter a year earlier' : 'Revenue growth on the year before'}, ${periodName(shown[0], quarters)} to ${periodName(shown.at(-1)!, quarters)}, with the ${quarters ? 'four-quarter' : '5-year'} trend${quarters ? '' : ' and inflation'}`} className={styles.frame}>
        <Plot key={wide ? 'wide' : 'compact'} rows={shown} box={box} compact={!wide} quarters={quarters} activeKey={active} setActive={setActive} breaks={breaks} latestKey={latest.key} />
      </ChartFrame>
      {rows.length > span ? <Strip rows={rows} start={start} end={shownEnd} onMove={(v) => setEnd(clamp(v))} wide={wide} quarters={quarters} /> : null}
    </div>
  )
}
