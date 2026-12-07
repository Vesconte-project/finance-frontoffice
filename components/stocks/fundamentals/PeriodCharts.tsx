'use client'

/**
 * Quarterly exploration, round 2 (`?qv=1`). PROTOTYPE for the founder's choice.
 *
 * - `SplitYears`: the Years view. Each year's bar is made of its four quarters,
 *   told apart by tone (Q1 lightest at the base, Q4 darkest on top) and named on
 *   one bar only, so there is no legend. Hover, focus or tap a quarter: that
 *   quarter lights in every year, the numbers on top become that quarter's, and
 *   a tip names it. Negative quarters hang below zero (a diverging stack) and a
 *   tick marks the year's reported total.
 * - `QuarterSeries`: the Quarters view at long histories, in three treatments
 *   (`window`, `focus`, `multiples`).
 */
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import { formatChartMoney } from '@/lib/currency'
import { formatFraction } from '@/lib/statement-reading'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy } from '@/lib/state-copy'
import styles from './PeriodCharts.module.css'

export type QuarterPoint = { periodEnd: string; year: number; quarter: string; value: number; derived?: string; growth?: number | null }
export type YearRow = { year: number; total: number | null; growth?: number | null; quarters: QuarterPoint[] }
export type ValueFormat = { kind: 'money' | 'percent'; currency?: string }
export type Locked = { slots: number; label: string }

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const
/** Round 3: wider tonal steps (round 2 was .32/.52/.72/.94, hard to tell apart). */
const SHADE: Record<string, number> = { Q1: 0.2, Q2: 0.46, Q3: 0.72, Q4: 1 }
/** One word on the pointer tag; the full working is in the accessible name. */
const DERIVED_WORDS: Record<string, string> = {
  annual_minus_q1_q2_q3: 'the year less Q1 to Q3',
  ytd_q2_minus_q1: 'first half less Q1',
  ytd_q3_minus_ytd_q2: 'nine months less first half',
}

function fmt(value: number, format: ValueFormat): string {
  return format.kind === 'percent' ? formatFraction(value) : formatChartMoney(value, format.currency ?? 'USD') ?? ''
}

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${formatFraction(value)}`
}

const yy = (year: number) => `'${String(year).slice(-2)}`

/** The page's period: one control, in the page bar. The choice lives in the address. */
export function PeriodControl({ quarterly, available }: { quarterly: boolean; available: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  if (!available) return <span className={styles.mark} data-period-switch="none">Reports yearly</span>
  return (
    <SegmentedControl
      options={['Years', 'Quarters'] as const}
      value={quarterly ? 'Quarters' : 'Years'}
      ariaLabel="Statement periods for the whole page"
      onChange={(next) => {
        const params = new URLSearchParams(search.toString())
        if (next === 'Quarters') params.set('period', 'quarterly')
        else params.delete('period')
        router.replace(`${pathname}?${params}`, { scroll: false })
      }}
    />
  )
}

/* ------------------------------------------------------------------ Years */

type Active = { year: number; quarter: string } | null

export type SplitLayout = 'stack' | 'side'
export type HatchLook = 'full' | 'light' | 'none'

function stackGeometry(rows: YearRow[], box: PlotBox, ghosts: number, maxBar: number, layout: SplitLayout) {
  const ups = rows.map((row) => (layout === 'side' ? Math.max(0, ...row.quarters.map((q) => q.value)) : row.quarters.reduce((acc, q) => acc + Math.max(0, q.value), 0)))
  const downs = rows.map((row) => (layout === 'side' ? Math.min(0, ...row.quarters.map((q) => q.value)) : row.quarters.reduce((acc, q) => acc + Math.min(0, q.value), 0)))
  const totals = rows.map((row) => (row.quarters.length && layout === 'side' ? 0 : row.total ?? 0))
  const high = Math.max(0, ...ups, ...totals)
  const low = Math.min(0, ...downs, ...totals)
  const top = 40
  const bottom = box.height - 40 - (low < 0 ? 16 : 0)
  const scale = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const count = rows.length + ghosts
  const slot = (box.width - 8) / Math.max(1, count)
  const width = layout === 'side' ? Math.min(maxBar * 2, slot * 0.8) : Math.min(maxBar, slot * 0.52)
  const centre = (index: number) => 4 + slot * (index + ghosts) + slot / 2
  return { scale, zeroY: scale(0), centre, width, slot, ghostHeight: scale(0) - scale(high * 0.35), axisY: box.height - 26, growthY: box.height - 10 }
}

type Segment = { point: QuarterPoint; x: number; w: number; y: number; height: number }

function SplitPlot({ rows, box, variant, format, active, setActive, locked, growthRow, patternId, layout, hatch }: {
  rows: YearRow[]
  box: PlotBox
  variant: 'wide' | 'compact'
  format: ValueFormat
  active: Active
  setActive: (next: Active) => void
  locked?: Locked
  growthRow: boolean
  patternId: string
  layout: SplitLayout
  hatch: HatchLook
}) {
  const ghosts = locked?.slots ?? 0
  const g = stackGeometry(rows, box, ghosts, variant === 'wide' ? 36 : 24, layout)
  // The bar that names its quarters: the latest one with all four, else the latest.
  const named = [...rows].reverse().find((row) => row.quarters.length === 4) ?? rows.at(-1)
  const last = rows.length - 1
  const labelEvery = variant === 'compact' ? 1 : Math.ceil(rows.length / 15)
  const segments: Segment[][] = rows.map((row, index) => {
    if (layout === 'side') {
      const step = g.width / 4
      return QUARTERS.flatMap((quarter, q) => {
        const point = row.quarters.find((p) => p.quarter === quarter)
        if (!point) return []
        const y1 = g.scale(Math.max(0, point.value))
        const y2 = g.scale(Math.min(0, point.value))
        return [{ point, x: g.centre(index) - g.width / 2 + step * q + step * 0.1, w: step * 0.8, y: y1, height: Math.max(0.5, y2 - y1) }]
      })
    }
    let up = 0
    let down = 0
    return QUARTERS.flatMap((quarter) => {
      const point = row.quarters.find((q) => q.quarter === quarter)
      if (!point) return []
      const from = point.value >= 0 ? up : down
      const to = from + point.value
      if (point.value >= 0) up = to
      else down = to
      const y1 = g.scale(Math.max(from, to))
      const y2 = g.scale(Math.min(from, to))
      return [{ point, x: g.centre(index) - g.width / 2, w: g.width, y: y1, height: Math.max(0.5, y2 - y1) }]
    })
  })
  const columnTop = (index: number) => Math.min(g.zeroY, ...segments[index].map((s) => s.y), rows[index].total !== null && layout === 'stack' ? g.scale(rows[index].total!) : g.zeroY)
  const activeIndex = active ? rows.findIndex((row) => row.year === active.year) : -1
  return (
    <ChartPlot
      box={box}
      variant={variant}
      labels={(
        <>
          {ghosts > 0 && locked ? (
            <ChartLabel box={box} x={g.centre(-ghosts) - g.width / 2} anchor="start" baseline="end" y={g.zeroY - g.ghostHeight - 6} tone="muted">{locked.label}</ChartLabel>
          ) : null}
          {rows.map((row, index) => {
            // Round 4: the hovered column carries the tag; its neighbours drop their numbers so nothing overlaps.
            if (active && Math.abs(index - activeIndex) <= 1) return null
            const lit = active ? row.quarters.find((q) => q.quarter === active.quarter) : null
            const show = variant === 'wide' || index === last || row === named || Boolean(active)
            if (!show) return null
            const text = active ? (lit ? fmt(lit.value, format) : null) : row.total !== null ? fmt(row.total, format) : `${row.quarters[0]?.quarter}–${row.quarters.at(-1)?.quarter}`
            if (!text) return null
            const litSegment = lit ? segments[index].find((s) => s.point.quarter === lit.quarter) : null
            const below = Boolean(litSegment && litSegment.point.value < 0)
            const topY = litSegment ? (below ? litSegment.y + litSegment.height + 5 : litSegment.y - 5) : columnTop(index) - (layout === 'side' && row === named && !active ? 17 : 5)
            const negativeYear = !active && row.total !== null && row.total < 0
            return (
              <ChartLabel key={`v-${row.year}`} box={box} x={g.centre(index)} y={topY} baseline={below ? 'start' : 'end'} strong={!active && index === last} tone={negativeYear ? 'down' : !active && row.total === null ? 'muted' : undefined}>
                {text}
              </ChartLabel>
            )
          })}
          {rows.map((row, index) => (index === last || (variant === 'compact' && row === named) || (last - index) % labelEvery === 0) ? (
            <ChartLabel key={`a-${row.year}`} box={box} x={g.centre(index)} y={g.axisY} tone="muted">
              {row.total === null ? (variant === 'wide' ? `${row.year} so far` : yy(row.year)) : variant === 'wide' ? String(row.year) : yy(row.year)}
            </ChartLabel>
          ) : null)}
          {growthRow ? rows.map((row, index) => (row.growth !== null && row.growth !== undefined && (index === last || (variant === 'compact' && row === named) || (last - index) % labelEvery === 0)) ? (
            <ChartLabel key={`g-${row.year}`} box={box} x={g.centre(index)} y={g.growthY} tone={row.growth < 0 ? 'down' : 'up'}>
              {signed(row.growth)}
            </ChartLabel>
          ) : null) : null}
          {/* Round 4: the tag sits above the hovered column, in the space over the data. */}
          {active && activeIndex >= 0 ? (() => {
            const seg = segments[activeIndex].find((s) => s.point.quarter === active.quarter)
            if (!seg) return null
            const growth = seg.point.growth
            const edge = activeIndex === 0 ? 'start' : activeIndex === rows.length - 1 ? 'end' : 'middle'
            const x = edge === 'start' ? g.centre(activeIndex) - g.width / 2 : edge === 'end' ? g.centre(activeIndex) + g.width / 2 : g.centre(activeIndex)
            return (
              <span className={styles.pointerTag} data-pointer-tag="" style={labelPosition(box, x, columnTop(activeIndex) - 6, edge, 'end')}>
                <strong>{seg.point.quarter}</strong>
                <span className={styles.tagValue} data-negative={seg.point.value < 0 ? 'true' : undefined}>{fmt(seg.point.value, format)}</span>
                {growth !== null && growth !== undefined ? <span data-tone={growth < 0 ? 'down' : 'up'}>{signed(growth)}</span> : null}
                {seg.point.derived ? <em>derived</em> : null}
              </span>
            )
          })() : null}
          {/* Direct labels: the quarters named once, on one column, so the chart needs no key. */}
          {!active && named ? segments[rows.indexOf(named)].map((s) => (layout === 'side' ? (
            <span key={`n-${s.point.quarter}`} className={styles.inBar} style={labelPosition(box, s.x + s.w / 2, s.point.value < 0 ? s.y + s.height + 3 : s.y - 3, 'middle', s.point.value < 0 ? 'start' : 'end')}>
              {s.point.quarter.slice(1)}
            </span>
          ) : s.height >= 13 ? (
            <span key={`n-${s.point.quarter}`} className={styles.inBar} data-dark={SHADE[s.point.quarter] > 0.6 ? 'true' : undefined} style={labelPosition(box, s.x + s.w / 2, s.y + s.height / 2)}>
              {s.point.quarter}
            </span>
          ) : null)) : null}
        </>
      )}
    >
      <defs>
        <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" className={styles.hatch} data-look={hatch} />
        </pattern>
      </defs>
      <line className={styles.zero} x1={0} x2={box.width} y1={g.zeroY} y2={g.zeroY} />
      {Array.from({ length: ghosts }, (_, index) => (
        <rect key={`ghost-${index}`} className={styles.ghost} x={g.centre(index - ghosts) - g.width / 2} y={g.zeroY - g.ghostHeight} width={g.width} height={g.ghostHeight} rx={2} />
      ))}
      {rows.map((row, index) => (
        <g key={row.year} data-split-year={row.year}>
          {segments[index].length === 0 && row.total !== null ? (
            <rect className={styles.solid} x={g.centre(index) - g.width / 2} y={Math.min(g.zeroY, g.scale(row.total))} width={g.width} height={Math.abs(g.scale(row.total) - g.zeroY)} />
          ) : null}
          {layout === 'side' && segments[index].length ? (
            <rect className={styles.slotBand} x={g.centre(index) - g.slot / 2 + 1} y={0} width={g.slot - 2} height={g.axisY - 12} />
          ) : null}
          {segments[index].map((s) => {
            const lit = active?.quarter === s.point.quarter
            const state = !active ? undefined : lit ? 'lit' : 'dim'
            return (
              <g key={s.point.quarter}>
                <rect
                  className={styles.segment}
                  data-layout={layout}
                  data-state={state}
                  data-negative={s.point.value < 0 ? 'true' : undefined}
                  data-current={active && active.year === row.year && lit ? 'true' : undefined}
                  data-quarter={s.point.quarter}
                  style={{ '--shade': SHADE[s.point.quarter] } as CSSProperties}
                  x={s.x}
                  y={s.y}
                  width={s.w}
                  height={s.height}
                  onPointerEnter={(event: PointerEvent) => { if (event.pointerType === 'mouse') setActive({ year: row.year, quarter: s.point.quarter }) }}
                  onClick={() => setActive(active && active.year === row.year && lit ? null : { year: row.year, quarter: s.point.quarter })}
                />
                {s.point.derived && hatch !== 'none' ? <rect className={styles.derived} data-state={state} x={s.x} y={s.y} width={s.w} height={s.height} fill={`url(#${patternId})`} /> : null}
              </g>
            )
          })}
          {layout === 'stack' && row.total !== null && segments[index].some((s) => s.point.value < 0) ? (
            <g className={styles.netMark} data-state={active ? 'dim' : undefined}>
              <line x1={g.centre(index) - g.width / 2 - 5} x2={g.centre(index) + g.width / 2 + 5} y1={g.scale(row.total)} y2={g.scale(row.total)} />
            </g>
          ) : null}
        </g>
      ))}
    </ChartPlot>
  )
}

function Tip({ rows, active, format }: { rows: YearRow[]; active: Active; format: ValueFormat }) {
  if (!active) return null
  const point = rows.find((row) => row.year === active.year)?.quarters.find((q) => q.quarter === active.quarter)
  if (!point) return null
  // Round 3: no visible read-out (founder, 2026-12-07); the same facts, for screen readers only.
  return (
    <p className={styles.visuallyHidden} role="status" data-quarter-tip="">
      {`${point.quarter} FY${point.year}, ${fmt(point.value, format)}`}
      {point.growth !== null && point.growth !== undefined ? `, ${signed(point.growth)} on ${point.quarter} FY${point.year - 1}` : ''}
      {point.derived ? `, worked out: ${DERIVED_WORDS[point.derived] ?? 'from reported totals'}` : ''}
    </p>
  )
}

export function SplitYears({ rows, format, ariaLabel, locked, growthRow = false, layout = 'stack', hatch = 'full' }: { rows: YearRow[]; format: ValueFormat; ariaLabel: string; locked?: Locked; growthRow?: boolean; layout?: SplitLayout; hatch?: HatchLook }) {
  const [active, setActive] = useState<Active>(null)
  const id = useId().replace(/:/g, '')
  const years = rows.map((row) => row.year)
  const onKey = (event: KeyboardEvent) => {
    const current = active ?? { year: years.at(-1)!, quarter: rows.at(-1)!.quarters.at(-1)?.quarter ?? 'Q4' }
    const yearIndex = years.indexOf(current.year)
    const quarterIndex = QUARTERS.indexOf(current.quarter as (typeof QUARTERS)[number])
    let next: Active = current
    if (event.key === 'ArrowLeft') next = { ...current, year: years[Math.max(0, yearIndex - 1)] }
    else if (event.key === 'ArrowRight') next = { ...current, year: years[Math.min(years.length - 1, yearIndex + 1)] }
    else if (event.key === 'ArrowUp') next = { ...current, quarter: QUARTERS[Math.min(3, quarterIndex + 1)] }
    else if (event.key === 'ArrowDown') next = { ...current, quarter: QUARTERS[Math.max(0, quarterIndex - 1)] }
    else if (event.key === 'Escape') next = null
    else return
    event.preventDefault()
    setActive(next)
  }
  // The full row set feeds the wide drawing; a phone keeps the latest six years.
  return (
    <div
      className={styles.split}
      data-split-years=""
      tabIndex={0}
      role="group"
      aria-label={`${ariaLabel}. Arrow keys move between years and quarters.`}
      onKeyDown={onKey}
      onFocus={() => { if (!active && rows.length) setActive({ year: years.at(-1)!, quarter: rows.at(-1)!.quarters.at(-1)?.quarter ?? 'Q4' }) }}
      onBlur={() => setActive(null)}
      onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null) }}
    >
      <ChartFrame ariaLabel={ariaLabel} className={styles.frame}>
        <SplitPlot key="wide" rows={rows} box={{ width: 600, height: 236 }} variant="wide" format={format} active={active} setActive={setActive} locked={locked} growthRow={growthRow} patternId={`h-${id}-w`} layout={layout} hatch={hatch} />
        <SplitPlot key="compact" rows={rows.slice(-6)} box={{ width: 320, height: 250 }} variant="compact" format={format} active={active} setActive={setActive} locked={locked ? { ...locked, slots: Math.min(2, locked.slots) } : undefined} growthRow={growthRow} patternId={`h-${id}-c`} layout={layout} hatch={hatch} />
      </ChartFrame>
      <Tip rows={rows} active={active} format={format} />
    </div>
  )
}

/* --------------------------------------------------------------- Quarters */

type BarItem = { key: string; value: number | null; weight: number; point?: QuarterPoint; axis?: string | null; label?: string | null; strong?: boolean; band?: number; collapsed?: boolean }

/** Bars on weighted slots: a slot of weight 0.25 is a quarter as wide (focus + context). */
function WeightedBars({ items, box, variant, format, onPick, ghostLabel, bands, domain, yearLines = false, fakeHeights }: {
  domain?: { high: number; low: number }
  /** Round 5: a light line where each fiscal year starts. */
  yearLines?: boolean
  /** Round 5, phones: made-up heights (0–1) for the locked slots, drawn blurred in the chart itself. */
  fakeHeights?: number[]
  items: BarItem[]
  box: PlotBox
  variant: 'wide' | 'compact' | 'any'
  format: ValueFormat
  onPick?: (item: BarItem) => void
  ghostLabel?: string
  bands?: Array<{ from: number; to: number; label: string; collapsed: boolean; year: number }>
}) {
  const values = items.flatMap((item) => (item.value === null ? [] : [item.value]))
  const high = domain?.high ?? Math.max(0, ...values)
  const low = domain?.low ?? Math.min(0, ...values)
  const top = 26
  const bottom = box.height - 26 - (low < 0 ? 12 : 0)
  const scale = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const total = items.reduce((acc, item) => acc + item.weight, 0)
  const unit = (box.width - 8) / Math.max(0.0001, total)
  let cursor = 4
  const placed = items.map((item) => {
    const x = cursor
    cursor += item.weight * unit
    const slot = item.weight * unit
    const width = Math.max(1, Math.min(variant === 'compact' ? 18 : 26, slot * (item.collapsed ? 0.8 : 0.56)))
    return { item, x, slot, centre: x + slot / 2, width }
  })
  const zeroY = scale(0)
  const ghostHeight = zeroY - scale(high * 0.35)
  const firstGhost = placed.find((p) => p.item.value === null && !p.item.key.startsWith('none-'))
  const hatchId = `wb-${useId().replace(/:/g, '')}`
  return (
    <ChartPlot
      box={box}
      variant={variant}
      labels={(
        <>
          {firstGhost && ghostLabel ? <ChartLabel box={box} x={firstGhost.x} anchor="start" baseline="end" y={zeroY - ghostHeight - 6} tone="muted">{ghostLabel}</ChartLabel> : null}
          {placed.map((p) => (p.item.label && p.item.value !== null ? (
            <ChartLabel key={`v-${p.item.key}`} box={box} x={p.centre} y={p.item.value < 0 ? scale(p.item.value) + 4 : scale(p.item.value) - 4} baseline={p.item.value < 0 ? 'start' : 'end'} strong={p.item.strong} tone={p.item.value < 0 ? 'down' : undefined}>{p.item.label}</ChartLabel>
          ) : null))}
          {bands ? bands.map((band) => (
            <ChartLabel key={`b-${band.year}`} box={box} x={(placed[band.from].x + placed[band.to].x + placed[band.to].slot) / 2} y={box.height - 12} tone="muted">{band.label}</ChartLabel>
          )) : placed.map((p) => (p.item.axis ? <ChartLabel key={`a-${p.item.key}`} box={box} x={p.centre} y={box.height - 12} tone="muted">{p.item.axis}</ChartLabel> : null))}
        </>
      )}
    >
      <defs>
        <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" className={styles.hatch} />
        </pattern>
        <filter id={`${hatchId}-blur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5" /></filter>
      </defs>
      {bands ? bands.map((band, index) => (
        <rect key={`band-${band.year}`} className={styles.band} data-odd={index % 2 ? 'true' : undefined} data-collapsed={band.collapsed ? 'true' : undefined}
          x={placed[band.from].x} y={0} width={placed[band.to].x + placed[band.to].slot - placed[band.from].x} height={box.height - 24}
          onClick={() => onPick?.({ key: String(band.year), value: null, weight: 0, band: band.year })} />
      )) : null}
      {yearLines ? placed.map((p, index) => (index > 0 && p.item.point?.quarter === 'Q1' ? <line key={`yl-${p.item.key}`} className={styles.yearLine} x1={p.x} x2={p.x} y1={top - 8} y2={bottom + 4} /> : null)) : null}
      {fakeHeights ? (
        <g filter={`url(#${hatchId}-blur)`} className={styles.fakeInChart} aria-hidden="true" data-locked-preview="">
          {placed.map((p, index) => (p.item.key.startsWith('none-locked') && fakeHeights[index] !== undefined ? (
            <rect key={`fk-${p.item.key}`} x={p.centre - p.width / 2} y={zeroY - fakeHeights[index] * (zeroY - top)} width={p.width} height={fakeHeights[index] * (zeroY - top)} rx={1.5} />
          ) : null))}
        </g>
      ) : null}
      <line className={styles.zero} x1={0} x2={box.width} y1={zeroY} y2={zeroY} />
      {placed.map((p) => {
        if (p.item.value === null && p.item.key.startsWith('none-')) return null
        if (p.item.value === null) return <rect key={p.item.key} className={styles.ghost} x={p.centre - p.width / 2} y={zeroY - ghostHeight} width={p.width} height={ghostHeight} rx={1.5} />
        const y = Math.min(zeroY, scale(p.item.value))
        const h = Math.max(0.5, Math.abs(scale(p.item.value) - zeroY))
        return (
          <g key={p.item.key}>
          <rect className={styles.qbar} data-derived={p.item.point?.derived ? 'true' : undefined} data-strong={p.item.strong ? 'true' : undefined} data-collapsed={p.item.collapsed ? 'true' : undefined} data-negative={p.item.value < 0 ? 'true' : undefined}
            x={p.centre - p.width / 2} y={y} width={p.width} height={Math.max(0.5, Math.abs(scale(p.item.value) - zeroY))}
            onClick={() => onPick?.(p.item)}>
            {p.item.point ? <title>{`${p.item.point.quarter} FY${p.item.point.year}: ${fmt(p.item.point.value, format)}${p.item.point.growth !== null && p.item.point.growth !== undefined ? `, ${signed(p.item.point.growth)} on a year earlier` : ''}`}</title> : null}
          </rect>
          {p.item.point?.derived ? <rect className={styles.derived} x={p.centre - p.width / 2} y={y} width={p.width} height={h} fill={`url(#${hatchId})`} /> : null}
          </g>
        )
      })}
    </ChartPlot>
  )
}

function quarterAxis(point: QuarterPoint, variant: 'wide' | 'compact', last: boolean, fromLast = 99): string | null {
  if (last) return `${point.quarter} ${yy(point.year)}`
  // Round 3: no year mark within two slots of the last quarter's name.
  if (point.quarter !== 'Q1' || fromLast <= 2) return null
  return variant === 'wide' ? `Q1 ${yy(point.year)}` : yy(point.year)
}

/** Round 3: the plan's edge in the Quarters window. `fake` slots of made-up history sit before the first real quarter. */
export type QuarterLock = { kind: 'signed-out' | 'free'; fake: number }

const subscribe = () => () => {}
function useInBrowser() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

/**
 * Made-up bars for the locked part of the window, built in the browser from a fixed seed
 * (the playbook's locked-preview rule): no value, date or count of the real history, and
 * nothing is requested for them. They carry no labels, so no invented number sits beside
 * the real ticker.
 */
function seededHeights(count: number): number[] {
  let state = 0x9e3779b9
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  return Array.from({ length: count }, () => 0.35 + next() * 0.45)
}

function FakeBars({ count }: { count: number }) {
  const inBrowser = useInBrowser()
  if (!inBrowser || count < 1) return null
  const heights = seededHeights(Math.max(count, 8))
  return (
    <svg className={styles.fakeBars} viewBox={`0 0 ${heights.length * 10} 100`} preserveAspectRatio="none" data-fake-bars="">
      {heights.map((h, i) => <rect key={i} x={i * 10 + 2.2} y={86 - h * 70} width={5.6} height={h * 70} rx={1} />)}
      <line x1={0} x2={heights.length * 10} y1={86} y2={86} />
    </svg>
  )
}

function LockPrompt({ lock, ticker }: { lock: QuarterLock; ticker: string }) {
  const back = encodeURIComponent(`/stocks/${ticker}/fundamentals?period=quarterly`)
  return (
    <StatePrompt
      id={lock.kind === 'free' ? 'statements.quarters.locked.free' : 'statements.quarters.locked.signed-out'}
      actions={(copy) => (
        <>
          <Link href={lock.kind === 'free' ? '/pricing' : `/sign-up?redirect_url=${back}`} className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>
          {copy.secondary ? <Link href={`/sign-in?redirect_url=${back}`} className={buttonClass({ variant: 'ghost', size: 'sm' })}>{copy.secondary}</Link> : null}
        </>
      )}
    />
  )
}

/**
 * Round 5, phones: the lock is a small chip on the blurred stretch of the chart; tapping it
 * opens the plan's prompt as a bottom sheet (the Dialog, docked to the bottom on a phone).
 */
function PhoneLock({ lock, ticker, share }: { lock: QuarterLock; ticker: string; share: number }) {
  const [open, setOpen] = useState(false)
  const chipRef = useRef<HTMLButtonElement>(null)
  const primaryRef = useRef<HTMLAnchorElement>(null)
  const id = useId()
  const copy = stateCopy(lock.kind === 'free' ? 'statements.quarters.locked.free' : 'statements.quarters.locked.signed-out')
  const back = encodeURIComponent(`/stocks/${ticker}/fundamentals?period=quarterly`)
  const centred = share >= 0.3
  return (
    <>
      <div className={styles.lockEdge} style={{ left: `${share * 100}%` }} aria-hidden="true" />
      <button ref={chipRef} type="button" className={styles.phoneChip} data-centred={centred ? 'true' : undefined} data-window-lock={lock.kind}
        style={{ left: `${(centred ? share / 2 : share) * 100}%` }} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
        onPointerDown={(event) => event.stopPropagation()}>
        <LockGlyph />{copy.chip ?? copy.statusLabel}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={primaryRef} returnFocusRef={chipRef} className={styles.sheet}>
        <PromptPanel
          surface="dialog"
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          titleId={`${id}-title`}
          description={copy.description}
          descriptionId={`${id}-description`}
          ticker={ticker}
          actions={(
            <>
              <Link ref={primaryRef} href={lock.kind === 'free' ? '/pricing' : `/sign-up?redirect_url=${back}`} className={buttonClass({ variant: 'primary', size: 'md' })}>{copy.primary}</Link>
              {copy.secondary ? <Link href={`/sign-in?redirect_url=${back}`} className={buttonClass({ variant: 'ghost', size: 'md' })}>{copy.secondary}</Link> : null}
            </>
          )}
        />
      </Dialog>
    </>
  )
}

function LockGlyph() {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" className={styles.lockGlyph}>
      <rect x="2" y="5.5" width="8" height="5.5" rx="1.2" />
      <path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" />
    </svg>
  )
}

/** The plan's edge inside the window: made-up bars, blurred, and the plan's prompt (or its chip while the locked part is small). */
function WindowLock({ lock, ticker, lockedCount, span, wide }: { lock: QuarterLock; ticker: string; lockedCount: number; span: number; wide: boolean }) {
  const share = lockedCount / span
  const copy = stateCopy(lock.kind === 'free' ? 'statements.quarters.locked.free' : 'statements.quarters.locked.signed-out')
  // Round 4: on a phone the prompt sits under the chart (WindowView), so the blurred bars stay in view.
  const showPanel = share >= 0.45 && wide
  return (
    <>
      <div className={styles.lockPicture} style={{ width: `${share * 100}%` }} aria-hidden="true" inert data-locked-preview="">
        <FakeBars count={lockedCount} />
      </div>
      <div className={styles.lockEdge} style={{ left: `${share * 100}%` }} aria-hidden="true" />
      {showPanel ? (
        <div className={styles.lockPanel} data-wide={wide ? 'true' : undefined} style={wide ? { left: `${(share * 100) / 2}%` } : undefined} data-window-lock={lock.kind}>
          <LockPrompt lock={lock} ticker={ticker} />
        </div>
      ) : share >= 0.45 ? null : (
        <span className={styles.lockChip} style={{ left: `${share * 100}%` }} data-window-lock={lock.kind}>{copy.statusLabel}</span>
      )}
    </>
  )
}

/**
 * (a) A window of quarters you move, over a strip of the whole history. Drag the chart,
 * drag or click the strip, scroll sideways (trackpad, or Shift + wheel), or use the
 * arrow keys on the strip. Past the reader's plan the window shows made-up bars,
 * blurred, behind the plan's prompt; the strip shows that part dimmed.
 */
function WindowView({ points, format, ariaLabel, lock, ticker = '', yearLines = false, phoneLock = false }: { points: QuarterPoint[]; format: ValueFormat; ariaLabel: string; locked?: Locked; lock?: QuarterLock; ticker?: string; yearLines?: boolean; phoneLock?: boolean }) {
  const inBrowser = useInBrowser()
  const fake = lock?.fake ?? 0
  const total = fake + points.length
  const root = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; end: number; width: number } | null>(null)
  const wheel = useRef(0)
  const [wide, setWide] = useState(true)
  const [end, setEnd] = useState(total - 1)
  const [dragging, setDragging] = useState(false)
  const span = Math.min(total, wide ? 20 : 8)
  const clamp = (value: number) => Math.min(total - 1, Math.max(span - 1, value))
  const shownEnd = clamp(end)
  const start = shownEnd - span + 1
  const lockedCount = Math.max(0, fake - start)

  useEffect(() => {
    const node = root.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setWide(entry.contentRect.width >= 520))
    observer.observe(node)
    const onWheel = (event: WheelEvent) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0
      if (!delta) return
      event.preventDefault()
      wheel.current += delta
      const steps = Math.trunc(wheel.current / 40)
      if (steps) {
        wheel.current -= steps * 40
        setEnd((value) => value + steps)
      }
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => { observer.disconnect(); node.removeEventListener('wheel', onWheel) }
  }, [])
  useEffect(() => { setEnd((value) => Math.min(total - 1, Math.max(span - 1, value))) }, [span, total])

  const box: PlotBox = wide ? { width: 600, height: 200 } : { width: 320, height: 220 }
  const items: BarItem[] = Array.from({ length: span }, (_, i) => {
    const index = start + i
    if (index < fake) return { key: `none-locked-${i}`, value: null, weight: 1 }
    const point = points[index - fake]
    const last = index === shownEnd
    return {
      key: point.periodEnd, value: point.value, weight: 1, point,
      axis: quarterAxis(point, wide ? 'wide' : 'compact', last, shownEnd - index),
      label: index === Math.max(start, fake) || last ? fmt(point.value, format) : null,
      strong: last,
    }
  })
  const moveTo = (clientX: number) => {
    const rect = strip.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    setEnd(clamp(Math.round(ratio * total + span / 2 - 0.5)))
  }
  const onKey = (event: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageUp: -4, PageDown: 4 }
    if (event.key in steps) setEnd((value) => clamp(clamp(value) + steps[event.key]))
    else if (event.key === 'Home') setEnd(span - 1)
    else if (event.key === 'End') setEnd(total - 1)
    else return
    event.preventDefault()
  }
  const firstReal = points[Math.max(0, start - fake)]
  const lastReal = points[shownEnd - fake]
  const name = (p?: QuarterPoint) => (p ? `${p.quarter} FY${p.year}` : '')
  const short = (p?: QuarterPoint) => (p ? `${p.quarter} ${yy(p.year)}` : '')
  // Round 5, phones: the locked slots are drawn in the chart itself, blurred, with the chart's own spacing.
  const inChart = phoneLock && !wide && Boolean(lock) && lockedCount > 0
  const heights = inChart && inBrowser ? seededHeights(fake) : null
  const fakeHeights = heights ? items.map((_, i) => heights[start + i]) : undefined
  return (
    <div className={styles.windowView} ref={root} data-quarters-view="window" data-dragging={dragging ? 'true' : undefined} data-locked-in-view={lockedCount > 0 ? String(lockedCount) : undefined}>
      <div
        className={styles.drag}
        onPointerDown={(event) => { drag.current = { x: event.clientX, end: shownEnd, width: event.currentTarget.getBoundingClientRect().width }; event.currentTarget.setPointerCapture(event.pointerId); setDragging(true) }}
        onPointerMove={(event) => {
          const d = drag.current
          if (!d) return
          setEnd(clamp(d.end + Math.round(((d.x - event.clientX) / d.width) * span)))
        }}
        onPointerUp={() => { drag.current = null; setDragging(false) }}
        onPointerCancel={() => { drag.current = null; setDragging(false) }}
      >
        <ChartFrame ariaLabel={`${ariaLabel}, ${name(firstReal)} to ${name(lastReal)}`} className={styles.frame}>
          <WeightedBars key={wide ? 'wide' : 'compact'} items={items} box={box} variant="any" format={format} yearLines={yearLines} fakeHeights={fakeHeights} />
        </ChartFrame>
        {lock && lockedCount > 0 ? (inChart ? <PhoneLock lock={lock} ticker={ticker} share={lockedCount / span} /> : <WindowLock lock={lock} ticker={ticker} lockedCount={lockedCount} span={span} wide={wide} />) : null}
      </div>
      {lock && !wide && !phoneLock && lockedCount / span >= 0.45 ? <div className={styles.lockBelow} data-window-lock={lock.kind}><LockPrompt lock={lock} ticker={ticker} /></div> : null}
      {phoneLock && !wide ? (
        <div className={styles.stripHead} data-one-line="">
          <span className={styles.range}>{short(firstReal)} – {short(lastReal)}</span>
        </div>
      ) : (
        <div className={styles.stripHead}>
          <span>{lockedCount > 0 ? `${name(points[0])} is the first quarter on your plan` : ''}</span>
          <span className={styles.range}>{name(firstReal)} – {name(lastReal)}</span>
        </div>
      )}
      <div className={styles.overview} ref={strip} tabIndex={0} role="slider" aria-label="Quarters shown"
        aria-valuemin={span - 1} aria-valuemax={total - 1} aria-valuenow={shownEnd} aria-valuetext={`${name(firstReal)} to ${name(lastReal)}`}
        onKeyDown={onKey}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); moveTo(event.clientX) }}
        onPointerMove={(event) => { if (event.buttons) moveTo(event.clientX) }}
        onPointerUp={() => setDragging(false)}>
        <OverviewStrip points={points} fake={fake} start={start} end={shownEnd} wide={wide} />
      </div>
    </div>
  )
}

function OverviewStrip({ points, fake, start, end, wide }: { points: QuarterPoint[]; fake: number; start: number; end: number; wide: boolean }) {
  const box = { width: wide ? 600 : 320, height: 46 }
  const count = points.length + fake
  const slot = (box.width - 4) / count
  const high = Math.max(...points.map((p) => Math.abs(p.value))) || 1
  const base = 26
  const x = (index: number) => 2 + slot * index
  // Year marks under the strip; none within 28 units of the right edge, where the range sits.
  const every = wide ? 2 : 4
  const marks = points.flatMap((p, i) => (p.quarter === 'Q1' && (points.length - 1 - i) % (4 * every) < 4 && x(i + fake) < box.width - 28 ? [{ p, i }] : []))
  return (
    <ChartPlot box={box} variant="any" labels={(
      <>
        {marks.map(({ p, i }) => <ChartLabel key={p.periodEnd} box={box} x={x(i + fake)} anchor="start" y={box.height - 1} baseline="end" tone="muted">{yy(p.year)}</ChartLabel>)}
        {fake > 0 ? <ChartLabel box={box} x={x(0) + 2} anchor="start" y={box.height - 1} baseline="end" tone="muted">locked</ChartLabel> : null}
      </>
    )}>
      {fake > 0 ? <rect className={styles.stripLocked} x={x(0)} y={4} width={slot * fake} height={base - 2} rx={2} /> : null}
      {Array.from({ length: fake }, (_, i) => <rect key={`f${i}`} className={styles.stripFake} x={x(i) + slot * 0.18} y={base - 7} width={slot * 0.64} height={7} />)}
      <line className={styles.zero} x1={x(fake)} x2={box.width - 2} y1={base} y2={base} />
      {points.map((p, i) => {
        const h = (Math.abs(p.value) / high) * 19
        const index = i + fake
        return <rect key={p.periodEnd} className={styles.mini} data-in={index >= start && index <= end ? 'true' : undefined} data-negative={p.value < 0 ? 'true' : undefined} x={x(index) + slot * 0.15} y={p.value >= 0 ? base - h : base} width={slot * 0.7} height={Math.max(0.5, h)} />
      })}
      <rect className={styles.brush} x={x(start)} y={1} width={slot * (end - start + 1)} height={base + 4} rx={3} />
      <rect className={styles.handle} x={x(start) - 2} y={base / 2 - 6} width={4} height={14} rx={2} />
      <rect className={styles.handle} x={x(end + 1) - 2} y={base / 2 - 6} width={4} height={14} rx={2} />
    </ChartPlot>
  )
}

/** (b) The latest three years in full; earlier years folded to thin quarters, opened on click. */
function FocusView({ points, format, ariaLabel, locked }: { points: QuarterPoint[]; format: ValueFormat; ariaLabel: string; locked?: Locked }) {
  const years = [...new Set(points.map((p) => p.year))]
  const recent = new Set(years.slice(-3))
  const [open, setOpen] = useState<Set<number>>(new Set())
  const build = (variant: 'wide' | 'compact') => {
    const items: BarItem[] = []
    const bands: Array<{ from: number; to: number; label: string; collapsed: boolean; year: number }> = []
    for (let i = 0; i < (locked?.slots ?? 0) / 4; i += 1) {
      const from = items.length
      for (let q = 0; q < 4; q += 1) items.push({ key: `ghost-${i}-${q}`, value: null, weight: 0.25, collapsed: true })
      bands.push({ from, to: items.length - 1, label: '', collapsed: true, year: -1 - i })
    }
    years.forEach((year, yearIndex) => {
      const own = points.filter((p) => p.year === year)
      const expanded = recent.has(year) || open.has(year)
      const from = items.length
      own.forEach((point, index) => items.push({
        key: point.periodEnd, value: point.value, weight: expanded ? 1 : 0.25, point, collapsed: !expanded,
        label: expanded && (index === own.length - 1 && year === years.at(-1)) ? fmt(point.value, format) : expanded && variant === 'wide' && point.quarter === 'Q1' && recent.has(year) && year === years.at(-3) ? fmt(point.value, format) : null,
        strong: year === years.at(-1) && index === own.length - 1,
      }))
      const every = variant === 'wide' ? 2 : 4
      const label = expanded ? (variant === 'wide' ? `FY${year}` : yy(year)) : ((years.length - 1 - yearIndex) % every === 0 ? yy(year) : '')
      bands.push({ from, to: items.length - 1, label, collapsed: !expanded, year })
    })
    return { items, bands }
  }
  const wide = build('wide')
  const compact = build('compact')
  const pick = (item: BarItem) => {
    const year = item.band ?? item.point?.year
    if (year === undefined || year < 0 || recent.has(year)) return
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(year)) next.delete(year)
      else next.add(year)
      return next
    })
  }
  return (
    <div data-quarters-view="focus">
      <ChartFrame ariaLabel={ariaLabel} className={styles.frame}>
        <WeightedBars key="wide" items={wide.items} bands={wide.bands} box={{ width: 600, height: 210 }} variant="wide" format={format} onPick={pick} ghostLabel={locked?.label} />
        <WeightedBars key="compact" items={compact.items} bands={compact.bands} box={{ width: 320, height: 220 }} variant="compact" format={format} onPick={pick} ghostLabel={locked?.label} />
      </ChartFrame>
      <div className={styles.yearButtons} aria-label="Open an earlier year">
        {years.filter((year) => !recent.has(year)).slice(-6).map((year) => (
          <button key={year} type="button" className={styles.yearButton} aria-pressed={open.has(year)} onClick={() => pick({ key: String(year), value: null, weight: 0, band: year })}>{year}</button>
        ))}
      </div>
    </div>
  )
}

/** (c) One small chart per quarter, years across, on one scale: the same quarter, year after year. */
function MultiplesView({ points, format, ariaLabel, locked }: { points: QuarterPoint[]; format: ValueFormat; ariaLabel: string; locked?: Locked }) {
  const years = [...new Set(points.map((p) => p.year))]
  const values = points.map((p) => p.value)
  const high = Math.max(0, ...values)
  const low = Math.min(0, ...values)
  const ghosts = Math.round((locked?.slots ?? 0) / 4)
  return (
    <div className={styles.multiples} data-quarters-view="multiples" role="group" aria-label={ariaLabel}>
      {QUARTERS.map((quarter) => {
        const own = years.map((year) => points.find((p) => p.year === year && p.quarter === quarter) ?? null)
        const latest = [...own].reverse().find(Boolean) ?? null
        const items: BarItem[] = [
          ...Array.from({ length: ghosts }, (_, i) => ({ key: `g-${quarter}-${i}`, value: null, weight: 1 } as BarItem)),
          ...own.map((point, index) => (point ? {
            key: point.periodEnd, value: point.value, weight: 1, point,
            axis: index === 0 || point === latest ? yy(point.year) : null,
            strong: point === latest,
          } : { key: `none-${quarter}-${index}`, value: null, weight: 1 })),
        ]
        return (
          <div key={quarter} className={styles.multiple} data-quarter-row={quarter}>
            <p className={styles.multipleHead}><strong>{quarter}</strong>{latest ? <span>{fmt(latest.value, format)} <em>FY{latest.year}</em></span> : null}</p>
            <ChartFrame ariaLabel={`${quarter} of each fiscal year`} className={styles.frame}>
              <ScaledBars items={items} high={high} low={low} format={format} />
            </ChartFrame>
          </div>
        )
      })}
    </div>
  )
}

function ScaledBars({ items, high, low, format }: { items: BarItem[]; high: number; low: number; format: ValueFormat }) {
  // One scale for the four charts, so the bars compare across quarters too.
  return <WeightedBars items={items} domain={{ high, low }} box={{ width: 300, height: 110 }} variant="any" format={format} />
}

export function QuarterSeries({ mode, points, format, ariaLabel, locked, lock, ticker, yearLines, phoneLock }: { mode: 'window' | 'focus' | 'multiples'; points: QuarterPoint[]; format: ValueFormat; ariaLabel: string; locked?: Locked; lock?: QuarterLock; ticker?: string; yearLines?: boolean; phoneLock?: boolean }) {
  if (mode === 'focus') return <FocusView points={points} format={format} ariaLabel={ariaLabel} locked={locked} />
  if (mode === 'multiples') return <MultiplesView points={points} format={format} ariaLabel={ariaLabel} locked={locked} />
  return <WindowView points={points} format={format} ariaLabel={ariaLabel} locked={locked} lock={lock} ticker={ticker} yearLines={yearLines} phoneLock={phoneLock} />
}

export function DerivedNote({ show }: { show: boolean }): ReactNode {
  return show ? <p className={styles.note}>Dashed: worked out from reported totals.</p> : null
}
