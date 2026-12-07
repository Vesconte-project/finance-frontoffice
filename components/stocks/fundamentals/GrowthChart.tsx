'use client'

/**
 * Quarterly exploration, rounds 6-10 (`?qv=7`): the Growth block. PROTOTYPE.
 *
 * One chart on one axis. Bars are the subject: growth on the same period a year earlier,
 * as reported. Round 10 (founder): no trend line; inflation is a dark grey dashed line with a
 * thin halo, drawn over the bars and visible end to end, in the reporting currency's own
 * index (years only; Quarters shows bars alone). Two light gridlines give the heights a scale.
 *
 * No legend row and no read-out row: with one extra series, the inflation line is named by
 * one direct label beside it, in free space (never over a bar). Values appear only in the
 * Revenue chart's label above the hovered or tapped column: the period and growth in bold,
 * inflation under it; a period with no bar says why there. Only a clipped bar keeps its true
 * value on the plot.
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
  first: 'First year on record',
  currency: 'Reporting currency changed',
  'negative-base': 'Year before below zero',
  transition: 'Short fiscal year',
  'after-transition': 'Year before was short',
  missing: 'Not reported',
}

type Box = { x0: number; x1: number; y0: number; y1: number }
const hits = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
/** Does the polyline through these points cross the box? (sampled along each segment) */
function crosses(points: Array<{ x: number; y: number }>, b: Box) {
  for (let i = 1; i < points.length; i += 1) {
    const p = points[i - 1]
    const q = points[i]
    for (let t = 0; t <= 1; t += 0.1) {
      const x = p.x + (q.x - p.x) * t
      const y = p.y + (q.y - p.y) * t
      if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) return true
    }
  }
  return false
}

function periodName(p: GrowthPeriod, quarters: boolean) {
  return quarters ? `${p.quarter} FY${p.year}` : `FY${p.year}`
}

function niceStep(span: number): number {
  for (const step of [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2]) if (span / step <= 2.4) return step
  return 5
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

function Plot({ rows, box, compact, quarters, activeKey, setActive, breaks, latestKey, clip, scale }: {
  rows: GrowthPeriod[]; box: PlotBox; compact: boolean; quarters: boolean; activeKey: string | null
  setActive: (key: string | null) => void; breaks: CurrencyBreak[]; latestKey: string; clip: number | null
  /** CSS pixels per plot unit, to size the direct labels. */
  scale: number
}) {
  const bars = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const shownBar = (v: number) => (clip === null ? v : Math.max(-clip, Math.min(clip, v)))
  const lineValues = rows.flatMap((r) => (r.inflation === null ? [] : [r.inflation]))
  const all = [...bars.map(shownBar), ...lineValues]
  const high = Math.max(0.02, ...all) * 1.06
  const low = Math.min(0, ...all) * 1.06
  const left = 30
  const top = 30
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
  const inflationRuns = quarters ? [] : runs(rows, (r) => r.inflation)
  // Axis labels: at most 9 (wide) or 5 (compact), always the last; quarters name each fiscal year's Q1.
  const every = Math.max(1, Math.ceil(rows.length / (compact ? 5 : 9)))
  const axis = (r: GrowthPeriod, i: number) => {
    if (quarters) return i === last ? `${r.quarter} ${yy(r.year)}` : r.quarter === 'Q1' && last - i > 2 && (compact && rows.length > 12 ? r.year % 2 === 0 : true) ? yy(r.year) : null
    return (last - i) % every === 0 ? (compact || rows.length > 12 ? yy(r.year) : String(r.year)) : null
  }
  const shownBreaks = breaks.flatMap((b) => {
    const i = rows.findIndex((r) => r.key === b.key)
    return i > 0 ? [{ ...b, i }] : []
  })
  // The direct label: the inflation line named once, in free space next to one of its points,
  // scanning from the left; never over a bar, a clipped value, a break tag or the line.
  const barBoxes: Box[] = rows.flatMap((r, i) => {
    if (r.growth === null) return []
    const v = shownBar(r.growth)
    return [{ x0: cx(i) - width / 2 - 2, x1: cx(i) + width / 2 + 2, y0: Math.min(y(0), y(v)) - (clip !== null && Math.abs(r.growth) > clip ? 16 : 2), y1: Math.max(y(0), y(v)) + 2 }]
  })
  const breakBoxes: Box[] = shownBreaks.map((b) => ({ x0: left + slot * b.i - 2, x1: left + slot * b.i + (compact ? 70 : 120), y0: 0, y1: top }))
  const gutterBoxes: Box[] = [0, ...grid].map((g) => ({ x0: 0, x1: left - 2, y0: y(g) - 9 / scale, y1: y(g) + 9 / scale }))
  const pts = (rs: Array<Array<{ index: number; value: number }>>) => rs.map((run) => run.map((p) => ({ x: cx(p.index), y: y(p.value) })))
  const inflationPts = pts(inflationRuns)
  const placed: Array<{ series: 'inflation'; text: string; box: Box }> = []
  const place = (series: 'inflation', text: string, own: Array<Array<{ x: number; y: number }>>) => {
    const w = (text.length * 6.2 + 4) / scale
    const h = 14 / scale
    const gap = 3 / scale
    // Above the line first (any point, nearest offset first), then below it.
    const sides = [-1, 1]
    for (const side of sides) {
      for (const d of [gap, gap * 3]) {
        for (const run of own) {
          for (const p of run) {
            const y0 = side < 0 ? p.y - d - h : p.y + d
            const options: Box[] = [
              { x0: p.x - w / 2, x1: p.x + w / 2, y0, y1: y0 + h },
              { x0: p.x + gap, x1: p.x + gap + w, y0, y1: y0 + h },
              { x0: p.x - gap - w, x1: p.x - gap, y0, y1: y0 + h },
            ]
            for (const b of options) {
              if (b.x0 < 4 || b.x1 > box.width || b.y0 < 2 || b.y1 > bottom) continue
              if ([...barBoxes, ...breakBoxes, ...gutterBoxes].some((o) => hits(o, b)) || placed.some((o) => hits(o.box, b))) continue
              if (own.some((line) => crosses(line, b))) continue
              placed.push({ series, text, box: b })
              return
            }
          }
        }
      }
    }
  }
  if (inflationPts.length) place('inflation', 'Inflation', inflationPts)
  // Round 10: the line now runs over the bars, so on a narrow chart there may be no free spot
  // beside it. Then the label sits just above the bars it spans, close over the line (within
  // 36 px), from the right end leftwards.
  if (inflationPts.length && !placed.length) {
    const w = ('Inflation'.length * 6.2 + 4) / scale
    const h = 14 / scale
    const gap = 3 / scale
    const all = inflationPts.flat()
    for (const p of [...all].reverse()) {
      for (const x0 of [p.x - w / 2, p.x - w + gap, p.x - gap]) {
        const spanTop = Math.min(p.y, ...barBoxes.filter((o) => o.x0 < x0 + w && x0 < o.x1).map((o) => o.y0))
        const b = { x0, x1: x0 + w, y0: spanTop - gap - h, y1: spanTop - gap }
        if (p.y - b.y1 > 36 / scale || b.x0 < 4 || b.x1 > box.width || b.y0 < 2) continue
        if ([...barBoxes, ...breakBoxes, ...gutterBoxes].some((o) => hits(o, b)) || inflationPts.some((line) => crosses(line, b))) continue
        placed.push({ series: 'inflation', text: 'Inflation', box: b })
        break
      }
      if (placed.length) break
    }
  }
  // Hover/tap: the Revenue chart's label, above the column (its bar and the inflation point).
  const active = activeIndex >= 0 ? rows[activeIndex] : null
  // The hover label's rough box (it is sized by its text), so the direct label steps aside.
  const tagBox: Box | null = active ? (() => {
    const tops = [y(0), ...(active.growth !== null ? [y(shownBar(active.growth))] : []), ...(active.inflation !== null ? [y(active.inflation)] : [])]
    const w = 210 / scale
    const x = cx(activeIndex)
    return { x0: x - w, x1: x + w, y0: Math.min(...tops) - 6 - 56 / scale, y1: Math.min(...tops) - 6 }
  })() : null
  const tag = active ? (() => {
    const tops = [y(0), ...(active.growth !== null ? [y(shownBar(active.growth))] : []), ...(active.inflation !== null ? [y(active.inflation)] : [])]
    const edge = activeIndex <= 1 ? 'start' : activeIndex >= rows.length - 2 ? 'end' : 'middle'
    const x = edge === 'start' ? cx(activeIndex) - width / 2 : edge === 'end' ? cx(activeIndex) + width / 2 : cx(activeIndex)
    const reason = active.growth === null ? (active.reason === 'transition' && active.months ? `${active.months}-month fiscal year` : REASONS[active.reason ?? 'missing']) : null
    return (
      <span className={styles.pointerTag} data-stack="" data-pointer-tag="" style={labelPosition(box, x, Math.min(...tops) - 6, edge, 'end')}>
        <span className={styles.tagHead}>
          <strong>{periodName(active, quarters)}</strong>
          {reason ? <em>{reason}</em> : <span className={styles.tagValue} data-negative={(active.growth as number) < 0 ? 'true' : undefined}>{signed(active.growth as number)}</span>}
        </span>
        {active.inflation !== null ? <span className={styles.tagLine} data-series="inflation">{`Inflation ${formatFraction(active.inflation)}`}</span> : null}
      </span>
    )
  })() : null
  return (
    <ChartPlot box={box} variant={compact ? 'compact' : 'wide'} labels={(
      <>
        {grid.map((g) => <ChartLabel key={`g-${g}`} box={box} x={left - 6} y={y(g)} anchor="end" tone="muted">{formatFraction(g)}</ChartLabel>)}
        <ChartLabel box={box} x={left - 6} y={y(0)} anchor="end" tone="muted">0</ChartLabel>
        {rows.map((r, i) => {
          const text = axis(r, i)
          return text ? <ChartLabel key={`a-${r.key}`} box={box} x={cx(i)} y={box.height - 6} tone={i === activeIndex ? undefined : 'muted'} strong={i === activeIndex}>{text}</ChartLabel> : null
        })}
        {rows.map((r, i) => (r.growth !== null && clip !== null && Math.abs(r.growth) > clip ? (
          r.growth > 0
            ? <ChartLabel key={`c-${r.key}`} box={box} x={cx(i)} y={y(clip) - 6} baseline="end" strong>{signed(r.growth)}</ChartLabel>
            : <ChartLabel key={`c-${r.key}`} box={box} x={cx(i) + width / 2 + 4} y={y(-clip) - 2} anchor="start" baseline="end" strong tone="down">{signed(r.growth)}</ChartLabel>
        ) : null))}
        {placed.filter((p) => !tagBox || !hits(p.box, tagBox)).map((p) => (
          <span key={p.series} className={styles.lineName} data-series={p.series} style={labelPosition(box, p.box.x0, p.box.y1, 'start', 'end')}>{p.text}</span>
        ))}
        {tag}
        {shownBreaks.map((b) => (
          <span key={`br-${b.key}`} className={styles.breakTag} style={labelPosition(box, left + slot * b.i + 3, top - 14, 'start', 'middle')}>{compact ? `${b.to} from ${yy(b.year)}` : `Reports in ${b.to} from ${b.year}`}</span>
        ))}
      </>
    )}>
      {grid.map((g) => <line key={`gl-${g}`} className={styles.gridLine} x1={left} x2={box.width} y1={y(g)} y2={y(g)} />)}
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
            <rect className={styles.growthBar} data-negative={r.growth < 0 ? 'true' : undefined} data-latest={r.key === latestKey ? 'true' : undefined} data-state={activeIndex < 0 ? undefined : i === activeIndex ? 'lit' : 'dim'}
              x={cx(i) - width / 2} y={yTop} width={width} height={h} rx={1.5} />
            {clipped ? (() => {
              const yb = r.growth > 0 ? yTop + 9 : yTop + h - 9
              return <path className={styles.clipMark} d={`M${cx(i) - width / 2 - 2},${yb + 2} L${cx(i) + width / 2 + 2},${yb - 3} M${cx(i) - width / 2 - 2},${yb + 6} L${cx(i) + width / 2 + 2},${yb + 1}`} />
            })() : null}
          </g>
        )
      })}
      <line className={styles.zero} x1={left} x2={box.width} y1={y(0)} y2={y(0)} />
      {/* Round 10: inflation is drawn over the bars, with a thin halo, visible end to end. */}
      {inflationRuns.map((run, i) => {
        const d = run.length > 1 ? path(run) : `M${cx(run[0].index) - width / 2},${y(run[0].value)} L${cx(run[0].index) + width / 2},${y(run[0].value)}`
        return (
          <g key={`inf-${i}`}>
            <path className={styles.inflationHalo} d={d} />
            <path className={styles.inflationLine} d={d} />
          </g>
        )
      })}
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
  // Round 8: the strip clips by the same rule as the plot.
  const values = rows.flatMap((r) => (r.growth === null ? [] : [r.growth]))
  const cap = clipLimit(values) ?? Math.max(0.01, ...values.map(Math.abs))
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
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<string | null>(null)
  const span = Math.min(rows.length, quarters ? (wide ? 20 : 8) : (wide ? 18 : 9))
  const [end, setEnd] = useState(rows.length - 1)
  const clamp = (v: number) => Math.min(rows.length - 1, Math.max(span - 1, v))
  const shownEnd = clamp(end)
  const start = shownEnd - span + 1
  useEffect(() => {
    const node = root.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => { setWide(entry.contentRect.width >= 520); setWidth(entry.contentRect.width) })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const latest = rows.at(-1)
  // Clipping is decided on the shown bars.
  const shown = rows.slice(start, shownEnd + 1)
  const clip = clipLimit(shown.flatMap((r) => (r.growth === null ? [] : [r.growth])))
  if (!latest) return null
  const box: PlotBox = wide ? { width: 600, height: 220 } : { width: 320, height: 220 }
  return (
    <div className={styles.growthChart} ref={root} data-growth-chart="" onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null) }}>
      <ChartFrame ariaLabel={`${quarters ? 'Revenue growth on the same quarter a year earlier' : 'Revenue growth on the year before'}, ${periodName(shown[0], quarters)} to ${periodName(shown.at(-1)!, quarters)}${quarters ? '' : ', with inflation'}`} className={styles.frame}>
        <Plot key={wide ? 'wide' : 'compact'} rows={shown} box={box} compact={!wide} quarters={quarters} activeKey={active} setActive={setActive} breaks={breaks} latestKey={latest.key} clip={clip} scale={width > 0 ? width / box.width : 1} />
      </ChartFrame>
      {rows.length > span ? <Strip rows={rows} start={start} end={shownEnd} onMove={(v) => setEnd(clamp(v))} wide={wide} quarters={quarters} /> : null}
    </div>
  )
}
