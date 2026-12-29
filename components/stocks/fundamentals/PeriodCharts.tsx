'use client'

/**
 * Fundamentals by year and by quarter (docs/design/quarterly-view-spec.md, sections 1–3).
 *
 * - `PeriodControl`: the page's one Years / Quarters control; the choice lives in the address.
 * - `SplitYears`: the Years view for flows that stay above zero. Each year's bar is made of its
 *   four quarters, Q1 lightest to Q4 darkest, with no key. Hover, focus or tap a quarter: that
 *   quarter lights in every year and the label above the column names it, with its amount and,
 *   for a worked-out quarter, how it was worked out.
 * - `QuarterWindow`: 20 quarters on wide charts and 8 on phones, over a strip of the whole
 *   history. Past the reader's plan the window shows made-up bars, blurred, behind the
 *   PromptPanel; the locked part of the strip is dimmed.
 */
import { useEffect, useId, useOptimistic, useRef, useState, useSyncExternalStore, useTransition, type CSSProperties, type Dispatch, type FocusEvent, type KeyboardEvent, type PointerEvent, type SetStateAction } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import ChartFrame, { ChartLabel, ChartPlot } from '@/components/stocks/research/ChartFrame'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import StatePrompt from '@/components/ui/StatePrompt'
import { labelPosition, type PlotBox } from '@/lib/chart-labels'
import { formatChartMoney } from '@/lib/currency'
import { formatGrowth } from '@/lib/revenue-growth'
import { derivedWords, lockedPreviewHeights, quarterAxis, quarterChange, quarterSlots, QUARTERS_PARAM, windowRange, type QuarterPoint, type QuarterSlot, type YearRow } from '@/lib/statement-period'
import styles from './PeriodCharts.module.css'


const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const
/** Tonal steps, Q1 lightest to Q4 darkest. */
const SHADE: Record<string, number> = { Q1: 0.2, Q2: 0.46, Q3: 0.72, Q4: 1 }

const yy = (year: number) => `'${String(year).slice(-2)}`
const money = (value: number, currency: string | null) => formatChartMoney(value, currency) ?? ''

/** "+5.2% on a year earlier", when the same quarter a year earlier is there with a positive amount. */
function changeWords(points: readonly QuarterPoint[], point: QuarterPoint): string | null {
  const change = quarterChange(points, point)
  return change === null ? null : `${formatGrowth(change)} on a year earlier`
}

/** For screen readers and the label: a quarter's amount, change on a year earlier and how it was worked out. */
function quarterFacts(points: readonly QuarterPoint[], point: QuarterPoint, currency: string | null): string {
  const change = changeWords(points, point)
  const worked = derivedWords(point.derived)
  return `${point.quarter} FY${point.year}, ${money(point.value, currency)}${change ? `, ${change}` : ''}${worked ? `, worked out: ${worked}` : ''}`
}

/** Whether the company's quarters were served: 'unknown' when a quarterly read failed. */
export type QuarterAvailability = 'yes' | 'none' | 'unknown'

/**
 * The page's period: one control, in the page bar. "Years only" when the company files no
 * quarters; nothing at all when the quarterly read failed (that is not "no quarters").
 * The control moves at once; the page follows when the server answers. The address is
 * replaced, not pushed, as the ticker page's currency choice (`?currency=`, a `<Link replace>`)
 * and the Lab's filters do: Back leaves the page rather than stepping through its views.
 */
export function PeriodControl({ quarterly, available }: { quarterly: boolean; available: QuarterAvailability }) {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams()
  const [, startTransition] = useTransition()
  const [shown, setShown] = useOptimistic(quarterly)
  if (available === 'unknown') return null
  if (available === 'none') return <span className={styles.mark} data-period-switch="none">Years only</span>
  return (
    <SegmentedControl
      options={['Years', 'Quarters'] as const}
      value={shown ? 'Quarters' : 'Years'}
      ariaLabel="Statement periods for the whole page"
      analyticsId="ticker_fundamentals_period"
      onChange={(next) => {
        const params = new URLSearchParams(search.toString())
        if (next === 'Quarters') params.set('period', QUARTERS_PARAM)
        else params.delete('period')
        const query = params.toString()
        startTransition(() => {
          setShown(next === 'Quarters')
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
        })
      }}
    />
  )
}

/** Keyboard focus only: a pointer focuses on press, and its click then chooses for itself. */
const keyboardFocus = (event: FocusEvent<HTMLElement>) => event.currentTarget.matches(':focus-visible')

/* ------------------------------------------------------------------ Years */

type Active = { year: number; quarter: string } | null

function stackGeometry(rows: YearRow[], box: PlotBox, maxBar: number) {
  const ups = rows.map((row) => row.quarters.reduce((acc, q) => acc + Math.max(0, q.value), 0))
  const totals = rows.map((row) => row.total ?? 0)
  const high = Math.max(0, ...ups, ...totals)
  const low = Math.min(0, ...totals)
  const top = 40
  const bottom = box.height - 40 - (low < 0 ? 16 : 0)
  const scale = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / Math.max(1, rows.length)
  const width = Math.min(maxBar, slot * 0.52)
  const centre = (index: number) => 4 + slot * index + slot / 2
  return { scale, zeroY: scale(0), centre, width, axisY: box.height - 26 }
}

type Segment = { point: QuarterPoint; x: number; w: number; y: number; height: number }

function SplitPlot({ rows, all, box, variant, currency, active, setActive, patternId }: {
  rows: YearRow[]
  /** Every quarter drawn, for the change on a year earlier (the compact plot shows fewer years). */
  all: QuarterPoint[]
  box: PlotBox
  variant: 'wide' | 'compact'
  currency: string | null
  active: Active
  setActive: (next: Active) => void
  patternId: string
}) {
  const g = stackGeometry(rows, box, variant === 'wide' ? 36 : 24)
  const last = rows.length - 1
  const labelEvery = variant === 'compact' ? 1 : Math.ceil(rows.length / 15)
  const segments: Segment[][] = rows.map((row, index) => {
    let up = 0
    return QUARTERS.flatMap((quarter) => {
      const point = row.quarters.find((q) => q.quarter === quarter)
      if (!point) return []
      const from = up
      up += Math.max(0, point.value)
      const y1 = g.scale(up)
      return [{ point, x: g.centre(index) - g.width / 2, w: g.width, y: y1, height: Math.max(0.5, g.scale(from) - y1) }]
    })
  })
  const columnTop = (index: number) => Math.min(g.zeroY, ...segments[index].map((s) => s.y), rows[index].total !== null ? g.scale(rows[index].total!) : g.zeroY)
  const activeIndex = active ? rows.findIndex((row) => row.year === active.year) : -1
  return (
    <ChartPlot
      box={box}
      variant={variant}
      labels={(
        <>
          {rows.map((row, index) => {
            // The hovered column carries the label; its neighbours drop their numbers so nothing overlaps.
            if (active && Math.abs(index - activeIndex) <= 1) return null
            const lit = active ? row.quarters.find((q) => q.quarter === active.quarter) : null
            if (variant === 'compact' && index !== last && !active) return null
            const text = active ? (lit ? money(lit.value, currency) : null) : row.total !== null ? money(row.total, currency) : (row.quarters.length > 1 ? `${row.quarters[0].quarter} to ${row.quarters.at(-1)!.quarter}` : row.quarters[0]?.quarter ?? null)
            if (!text) return null
            const litSegment = lit ? segments[index].find((s) => s.point.quarter === lit.quarter) : null
            return (
              <ChartLabel key={`v-${row.year}`} box={box} x={g.centre(index)} y={litSegment ? litSegment.y - 5 : columnTop(index) - 5} baseline="end" strong={!active && index === last} tone={!active && row.total === null ? 'muted' : undefined}>
                {text}
              </ChartLabel>
            )
          })}
          {rows.map((row, index) => (index === last || (last - index) % labelEvery === 0) ? (
            <ChartLabel key={`a-${row.year}`} box={box} x={g.centre(index)} y={g.axisY} tone="muted">
              {variant === 'wide' ? row.year : yy(row.year)}
              {variant === 'wide' && row.total === null ? <span className={styles.soFar} data-many={rows.length > 8 || undefined}> so far</span> : null}
            </ChartLabel>
          ) : null)}
          {active && activeIndex >= 0 ? (() => {
            const seg = segments[activeIndex].find((s) => s.point.quarter === active.quarter)
            if (!seg) return null
            const edge = activeIndex === 0 ? 'start' : activeIndex === rows.length - 1 ? 'end' : 'middle'
            const x = edge === 'start' ? g.centre(activeIndex) - g.width / 2 : edge === 'end' ? g.centre(activeIndex) + g.width / 2 : g.centre(activeIndex)
            const worked = derivedWords(seg.point.derived)
            const change = changeWords(all, seg.point)
            return (
              <span className={styles.pointerTag} data-stack="" data-pointer-tag="" style={labelPosition(box, x, columnTop(activeIndex) - 6, edge, 'end')}>
                <span className={styles.tagHead}>
                  <strong>{`${seg.point.quarter} FY${seg.point.year}`}</strong>
                  <span className={styles.tagValue}>{money(seg.point.value, currency)}</span>
                </span>
                {change ? <span className={styles.tagLine} data-change="">{change}</span> : null}
                {worked ? <em className={styles.tagLine}>{worked}</em> : null}
              </span>
            )
          })() : null}
        </>
      )}
    >
      <defs>
        <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" className={styles.hatch} />
        </pattern>
      </defs>
      <line className={styles.zero} x1={0} x2={box.width} y1={g.zeroY} y2={g.zeroY} />
      {rows.map((row, index) => (
        <g key={row.year} data-split-year={row.year}>
          {segments[index].length === 0 && row.total !== null ? (
            <rect className={styles.solid} x={g.centre(index) - g.width / 2} y={Math.min(g.zeroY, g.scale(row.total))} width={g.width} height={Math.abs(g.scale(row.total) - g.zeroY)} />
          ) : null}
          {segments[index].map((s) => {
            const lit = active?.quarter === s.point.quarter
            const state = !active ? undefined : lit ? 'lit' : 'dim'
            return (
              <g key={s.point.quarter}>
                <rect
                  className={styles.segment}
                  data-state={state}
                  data-current={active && active.year === row.year && lit ? 'true' : undefined}
                  data-quarter={s.point.quarter}
                  data-derived={s.point.derived ? 'true' : undefined}
                  style={{ '--shade': SHADE[s.point.quarter] } as CSSProperties}
                  x={s.x}
                  y={s.y}
                  width={s.w}
                  height={s.height}
                  onPointerEnter={(event: PointerEvent) => { if (event.pointerType === 'mouse') setActive({ year: row.year, quarter: s.point.quarter }) }}
                  onClick={() => setActive(active && active.year === row.year && lit ? null : { year: row.year, quarter: s.point.quarter })}
                />
                {s.point.derived ? <rect className={styles.derived} data-state={state} x={s.x} y={s.y} width={s.w} height={s.height} fill={`url(#${patternId})`} /> : null}
              </g>
            )
          })}
        </g>
      ))}
    </ChartPlot>
  )
}

/** For screen readers: the active quarter's facts, as the label above the column shows them. */
function Status({ points, point, currency }: { points: readonly QuarterPoint[]; point: QuarterPoint | undefined; currency: string | null }) {
  return (
    <p className={styles.visuallyHidden} role="status" data-quarter-tip="">
      {point ? quarterFacts(points, point, currency) : ''}
    </p>
  )
}

/** A year's bar made of its quarters; a year without its four quarters is drawn whole. */
export function SplitYears({ rows, currency, ariaLabel, figureLabel }: {
  rows: YearRow[]
  currency: string | null
  ariaLabel: string
  /** The figure's accessible name; by default the label with its range of reported years. */
  figureLabel?: string
}) {
  const reported = rows.filter((row) => row.total !== null)
  const figureName = figureLabel ?? (reported.length ? `${ariaLabel}, ${reported[0].year} to ${reported.at(-1)!.year}` : ariaLabel)
  const [active, setActive] = useState<Active>(null)
  const id = useId().replace(/:/g, '')
  const all = rows.flatMap((row) => row.quarters)
  const activePoint = active ? all.find((q) => q.year === active.year && q.quarter === active.quarter) : undefined
  const years = rows.map((row) => row.year)
  const latest = (): Active => (rows.length ? { year: years.at(-1)!, quarter: rows.at(-1)!.quarters.at(-1)?.quarter ?? 'Q4' } : null)
  const onKey = (event: KeyboardEvent) => {
    const current = active ?? latest()
    if (!current) return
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
  // The wide drawing takes every year; a phone keeps the latest six.
  return (
    <div
      className={styles.split}
      data-split-years=""
      tabIndex={0}
      role="group"
      aria-label={`${ariaLabel}, each year made of its quarters. Arrow keys move between years and quarters.`}
      onKeyDown={onKey}
      onFocus={(event) => { if (!active && keyboardFocus(event)) setActive(latest()) }}
      onBlur={() => setActive(null)}
      onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null) }}
    >
      <ChartFrame ariaLabel={figureName} className={styles.frame}>
        <SplitPlot key="wide" rows={rows} all={all} box={{ width: 600, height: 236 }} variant="wide" currency={currency} active={active} setActive={setActive} patternId={`h-${id}-w`} />
        <SplitPlot key="compact" rows={rows.slice(-6)} all={all} box={{ width: 320, height: 250 }} variant="compact" currency={currency} active={active} setActive={setActive} patternId={`h-${id}-c`} />
      </ChartFrame>
      <Status points={all} point={activePoint} currency={currency} />
    </div>
  )
}

/* --------------------------------------------------------------- Quarters */

type BarItem = { key: string; value: number | null; point?: QuarterPoint; locked?: boolean; axis?: string | null; label?: string | null; strong?: boolean }

function WindowBars({ items, box, currency, yearLines, fakeHeights, points, activeKey, onPick }: {
  items: BarItem[]
  box: PlotBox
  currency: string | null
  /** A light line where each fiscal year starts (free cash flow). */
  yearLines: boolean
  /** Phones: made-up heights (0–1) for the locked slots, drawn blurred in the chart itself. */
  fakeHeights?: number[]
  /** Every served quarter, for the change on a year earlier. */
  points: readonly QuarterPoint[]
  activeKey: string | null
  onPick: (key: string | null, toggle: boolean) => void
}) {
  const values = items.flatMap((item) => (item.value === null ? [] : [item.value]))
  // A window of only locked slots still needs a height for its made-up bars.
  const high = values.length ? Math.max(0, ...values) : 1
  const low = Math.min(0, ...values)
  // A band at the top holds the hover or tap label, so it never covers a bar.
  const top = 58
  const bottom = box.height - 26 - (low < 0 ? 12 : 0)
  const scale = (value: number) => top + ((high - value) / (high - low || 1)) * (bottom - top)
  const slot = (box.width - 8) / Math.max(1, items.length)
  const placed = items.map((item, index) => {
    const x = 4 + slot * index
    return { item, x, centre: x + slot / 2, width: Math.max(1, Math.min(26, slot * 0.56)) }
  })
  const zeroY = scale(0)
  const hatchId = `wb-${useId().replace(/:/g, '')}`
  const activeIndex = placed.findIndex((p) => p.item.key === activeKey && p.item.point)
  const active = activeIndex >= 0 ? placed[activeIndex] : null
  const tag = active?.item.point ? (() => {
    const point = active.item.point
    const edge = activeIndex <= 1 ? 'start' : activeIndex >= placed.length - 2 ? 'end' : 'middle'
    const x = edge === 'start' ? active.centre - active.width / 2 : edge === 'end' ? active.centre + active.width / 2 : active.centre
    const change = changeWords(points, point)
    const worked = derivedWords(point.derived)
    return (
      <span className={styles.pointerTag} data-stack="" data-pointer-tag="" style={labelPosition(box, x, 2, edge, 'start')}>
        <span className={styles.tagHead}>
          <strong>{`${point.quarter} FY${point.year}`}</strong>
          <span className={styles.tagValue} data-negative={point.value < 0 ? 'true' : undefined}>{money(point.value, currency)}</span>
        </span>
        {change ? <span className={styles.tagLine} data-change="">{change}</span> : null}
        {worked ? <em className={styles.tagLine}>{worked}</em> : null}
      </span>
    )
  })() : null
  return (
    <ChartPlot
      box={box}
      variant="any"
      labels={(
        <>
          {/* At rest: the first and last values; while a quarter is picked, only its label. */}
          {active ? null : placed.map((p) => (p.item.label && p.item.value !== null ? (
            <ChartLabel key={`v-${p.item.key}`} box={box} x={p.centre} y={p.item.value < 0 ? scale(p.item.value) + 4 : scale(p.item.value) - 4} baseline={p.item.value < 0 ? 'start' : 'end'} strong={p.item.strong} tone={p.item.value < 0 ? 'down' : undefined}>{p.item.label}</ChartLabel>
          ) : null))}
          {placed.map((p, index) => (p.item.axis ? <ChartLabel key={`a-${p.item.key}`} box={box} x={p.centre} y={box.height - 12} tone={index === activeIndex ? undefined : 'muted'} strong={index === activeIndex}>{p.item.axis}</ChartLabel> : null))}
          {tag}
        </>
      )}
    >
      <defs>
        <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" className={styles.hatch} />
        </pattern>
        <filter id={`${hatchId}-blur`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.5" /></filter>
      </defs>
      {yearLines ? placed.map((p, index) => (index > 0 && p.item.point?.quarter === 'Q1' ? <line key={`yl-${p.item.key}`} className={styles.yearLine} x1={p.x} x2={p.x} y1={top - 8} y2={bottom + 4} /> : null)) : null}
      {fakeHeights ? (
        <g filter={`url(#${hatchId}-blur)`} className={styles.fakeInChart} data-locked-preview="">
          {placed.map((p, index) => (p.item.locked && fakeHeights[index] !== undefined ? (
            <rect key={`fk-${p.item.key}`} x={p.centre - p.width / 2} y={zeroY - fakeHeights[index] * (zeroY - top)} width={p.width} height={fakeHeights[index] * (zeroY - top)} rx={1.5} />
          ) : null))}
        </g>
      ) : null}
      <line className={styles.zero} x1={0} x2={box.width} y1={zeroY} y2={zeroY} />
      {placed.map((p) => {
        if (p.item.value === null) return null
        const y = Math.min(zeroY, scale(p.item.value))
        const h = Math.max(0.5, Math.abs(scale(p.item.value) - zeroY))
        const point = p.item.point
        const state = activeIndex < 0 ? undefined : p === active ? 'lit' : 'dim'
        return (
          <g key={p.item.key}>
            <rect className={styles.qbar} data-state={state} data-derived={point?.derived ? 'true' : undefined} data-strong={p.item.strong ? 'true' : undefined} data-negative={p.item.value < 0 ? 'true' : undefined}
              x={p.centre - p.width / 2} y={y} width={p.width} height={h} />
            {point?.derived ? <rect className={styles.derived} data-state={state} x={p.centre - p.width / 2} y={y} width={p.width} height={h} fill={`url(#${hatchId})`} /> : null}
          </g>
        )
      })}
      {active ? <line className={styles.tagLeader} x1={active.centre} x2={active.centre} y1={top - 10} y2={Math.min(zeroY, scale(active.item.value as number)) - 3} /> : null}
      {/* Hit areas: a whole column per served quarter, so a tap lands without aiming at a thin bar. */}
      {placed.map((p) => (p.item.point ? (
        <rect key={`hit-${p.item.key}`} className={styles.pickSlot} data-pick-quarter={`${p.item.point.quarter} FY${p.item.point.year}`} x={p.x} y={0} width={slot} height={box.height}
          onPointerEnter={(event: PointerEvent) => { if (event.pointerType === 'mouse') onPick(p.item.key, false) }}
          onClick={() => onPick(p.item.key, true)} />
      ) : null))}
    </ChartPlot>
  )
}

/** The plan's edge: `fake` made-up quarters before the first real one, and whose prompt it is. */
export type QuarterLock = { kind: 'signed-out' | 'free'; fake: number }

const subscribe = () => () => {}
function useInBrowser() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

function FakeBars({ count }: { count: number }) {
  const inBrowser = useInBrowser()
  if (!inBrowser || count < 1) return null
  const heights = lockedPreviewHeights(Math.max(count, 8))
  return (
    <svg className={styles.fakeBars} viewBox={`0 0 ${heights.length * 10} 100`} preserveAspectRatio="none" aria-hidden="true" focusable="false" data-fake-bars="">
      {heights.map((h, i) => <rect key={i} x={i * 10 + 2.2} y={86 - h * 70} width={5.6} height={h * 70} rx={1} />)}
      <line x1={0} x2={heights.length * 10} y1={86} y2={86} />
    </svg>
  )
}

function LockPrompt({ lock, ticker }: { lock: QuarterLock; ticker: string }) {
  const back = encodeURIComponent(`/stocks/${ticker}/fundamentals?period=${QUARTERS_PARAM}`)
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

/** The PromptPanel's smallest width in the window (9rem, as in `.lockPanel[data-small]`). */
const LOCK_PANEL_MIN_PX = 144

/**
 * The plan's edge inside the window. A wide locked stretch (45% of the window or more) draws
 * the made-up bars and the panel at its full size; a narrower one, and every phone, puts the
 * same PromptPanel at the stretch's width, where the panel's own container rule draws its
 * small form. On a phone the made-up bars are drawn in the chart itself, with its spacing.
 */
function WindowLock({ lock, ticker, lockedCount, span, wide }: { lock: QuarterLock; ticker: string; lockedCount: number; span: number; wide: boolean }) {
  const share = lockedCount / span
  const small = !wide || share < 0.45
  return (
    <>
      {wide ? (
        <div className={styles.lockPicture} style={{ width: `${share * 100}%` }} aria-hidden="true" inert data-locked-preview="">
          <FakeBars count={lockedCount} />
        </div>
      ) : null}
      <div className={styles.lockEdge} style={{ left: `${share * 100}%` }} aria-hidden="true" />
      <div
        className={styles.lockPanel}
        data-small={small ? '' : undefined}
        data-wide={small ? undefined : 'true'}
        style={small ? ({ '--share': `${share * 100}%` } as CSSProperties) : { left: `${(share * 100) / 2}%` }}
        data-window-lock={lock.kind}
      >
        <LockPrompt lock={lock} ticker={ticker} />
      </div>
    </>
  )
}

type WindowProps = {
  points: QuarterPoint[]
  currency: string | null
  ariaLabel: string
  lock?: QuarterLock
  ticker: string
  yearLines?: boolean
}

/**
 * The Quarters view: a window you move over a strip of the whole history. Drag the chart, drag
 * or click the strip, scroll sideways (trackpad, or Shift + wheel), or use ←/→, PageUp/PageDown,
 * Home and End on the strip. Hover, tap or (with the chart focused) ←/→ pick a quarter: its
 * label names the amount, the change on a year earlier and how a worked-out quarter was derived.
 * A quarter missing from the record keeps its slot, empty.
 *
 * Both drawings are rendered, 20 quarters and 8, and the window's own width picks one with a
 * container query (as ChartFrame does for its plots), so a phone never paints the wide window
 * first. Both share the window's position.
 */
export function QuarterWindow(props: WindowProps) {
  const total = (props.lock?.fake ?? 0) + quarterSlots(props.points).length
  const [end, setEnd] = useState(total - 1)
  if (!props.points.length) return null
  return (
    <div className={styles.windowViews}>
      <WindowView {...props} wide end={end} setEnd={setEnd} />
      <WindowView {...props} wide={false} end={end} setEnd={setEnd} />
    </div>
  )
}

function WindowView({ points, currency, ariaLabel, lock, ticker, yearLines = false, wide, end, setEnd }: WindowProps & {
  wide: boolean
  end: number
  setEnd: Dispatch<SetStateAction<number>>
}) {
  const inBrowser = useInBrowser()
  const slots = quarterSlots(points)
  const fake = lock?.fake ?? 0
  const total = fake + slots.length
  const root = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; end: number; width: number; id: number; moved: boolean } | null>(null)
  const swallowClick = useRef(false)
  const wheel = useRef(0)
  const limits = useRef({ low: 0, high: Math.max(0, total - 1) })
  const [plotWidth, setPlotWidth] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [activeKey, setActiveKey] = useState<string | null>(null)
  // At the plan edge the panel never hides more than it leaves readable: at least 8 of the
  // 20 quarters stay real on a wide window, 4 of the 8 on a phone.
  const minReal = wide ? 8 : 4
  const range = (value: number) => windowRange(fake, slots.length, wide ? 20 : 8, value, minReal)
  const clamp = (value: number) => range(value).end
  const { start, end: shownEnd, span } = range(end)
  const planLocked = Math.max(0, fake - start)
  // The panel never covers a real bar: when the locked stretch is narrower than the panel's
  // smallest width, it widens to that width and the real bars start after it.
  const slotPx = plotWidth > 0 ? plotWidth / span : 0
  const panelSlots = slotPx > 0 ? Math.ceil((LOCK_PANEL_MIN_PX + 8) / slotPx) : 0
  const lockedCount = planLocked > 0 ? Math.max(planLocked, Math.min(span - Math.min(minReal, slots.length), panelSlots)) : 0

  useEffect(() => {
    const node = root.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => setPlotWidth(entry.contentRect.width))
    observer.observe(node)
    const onWheel = (event: WheelEvent) => {
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0
      if (!delta) return
      event.preventDefault()
      wheel.current += delta
      const steps = Math.trunc(wheel.current / 40)
      if (steps) {
        wheel.current -= steps * 40
        const { low, high } = limits.current
        setEnd((value) => Math.min(high, Math.max(low, Math.min(high, Math.max(low, value)) + steps)))
      }
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => { observer.disconnect(); node.removeEventListener('wheel', onWheel) }
  }, [setEnd])
  // The wheel handler is attached once; it reads the window's current bounds from here.
  useEffect(() => { limits.current = { low: clamp(0), high: total - 1 } })

  const box: PlotBox = wide ? { width: 600, height: 230 } : { width: 320, height: 250 }
  const items: BarItem[] = Array.from({ length: span }, (_, i) => {
    const index = start + i
    if (i < lockedCount || index < fake) return { key: `locked-${i}`, value: null, locked: true }
    const slot = slots[index - fake]
    const last = index === shownEnd
    const point = slot.point ?? undefined
    return {
      key: slot.periodEnd, value: point?.value ?? null, point,
      axis: quarterAxis(slot, wide, last, shownEnd - index),
      // On a phone the lock panel sits at the edge, so the first real value is not written there.
      label: point && ((index === start + lockedCount && !(!wide && lockedCount > 0)) || last) ? money(point.value, currency) : null,
      strong: last,
    }
  })
  const shownPoints = items.flatMap((item) => (item.point ? [item] : []))
  const activePoint = shownPoints.find((item) => item.key === activeKey)?.point
  const pick = (key: string | null, toggle: boolean) => setActiveKey((current) => (toggle && current === key ? null : key))
  const moveTo = (clientX: number) => {
    const rect = strip.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    setEnd(clamp(Math.round(ratio * total + span / 2 - 0.5)))
  }
  const onKey = (event: KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageUp: -4, PageDown: 4 }
    if (event.key in steps) setEnd((value) => clamp(clamp(value) + steps[event.key]))
    else if (event.key === 'Home') setEnd(clamp(0))
    else if (event.key === 'End') setEnd(total - 1)
    else return
    event.preventDefault()
  }
  // The chart itself: ←/→ move between the quarters in view, Escape lets go.
  const onChartKey = (event: KeyboardEvent) => {
    const keys = shownPoints.map((item) => item.key)
    const at = activeKey ? keys.indexOf(activeKey) : keys.length
    if (event.key === 'ArrowLeft') setActiveKey(keys[Math.max(0, at - 1)] ?? null)
    else if (event.key === 'ArrowRight') setActiveKey(keys[Math.min(keys.length - 1, at + 1)] ?? null)
    else if (event.key === 'Escape') setActiveKey(null)
    else return
    event.preventDefault()
  }
  const firstSlot = slots[Math.max(0, start + lockedCount - fake)]
  const lastSlot = slots[shownEnd - fake]
  const name = (p?: Pick<QuarterSlot, 'quarter' | 'year'>) => (p ? `${p.quarter} FY${p.year}` : '')
  const short = (p?: Pick<QuarterSlot, 'quarter' | 'year'>) => (p ? `${p.quarter} ${yy(p.year)}` : '')
  // Phones: the locked slots are drawn in the chart itself, blurred, with the chart's own spacing.
  const inChart = !wide && Boolean(lock) && lockedCount > 0
  const heights = inChart && inBrowser ? lockedPreviewHeights(fake + span) : null
  const fakeHeights = heights ? items.map((_, i) => heights[start + i]) : undefined
  if (!points.length) return null
  // A press starts a drag only once it moves: a tap reaches the bar or the lock's links underneath.
  const endDrag = () => { if (drag.current?.moved) swallowClick.current = true; drag.current = null; setDragging(false) }
  return (
    <div className={styles.windowView} ref={root} data-quarters-view="window" data-window-variant={wide ? 'wide' : 'compact'} data-dragging={dragging ? 'true' : undefined} data-locked-in-view={lockedCount > 0 ? String(lockedCount) : undefined}>
      <div
        className={styles.drag}
        tabIndex={0}
        role="group"
        aria-label={`${ariaLabel}. Arrow keys move between quarters.`}
        onKeyDown={onChartKey}
        onFocus={(event) => { if (!activeKey && keyboardFocus(event)) setActiveKey(shownPoints.at(-1)?.key ?? null) }}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActiveKey(null) }}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse' && !drag.current) setActiveKey(null) }}
        onPointerDown={(event) => {
          if ((event.target as Element).closest('[data-window-lock]')) return
          drag.current = { x: event.clientX, end: shownEnd, width: event.currentTarget.getBoundingClientRect().width, id: event.pointerId, moved: false }
        }}
        onPointerMove={(event) => {
          const d = drag.current
          if (!d) return
          if (!d.moved) {
            if (Math.abs(event.clientX - d.x) < 6) return
            d.moved = true
            event.currentTarget.setPointerCapture(d.id)
            setDragging(true)
            setActiveKey(null)
          }
          setEnd(clamp(d.end + Math.round(((d.x - event.clientX) / d.width) * span)))
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={(event) => { if (swallowClick.current) { swallowClick.current = false; event.stopPropagation(); event.preventDefault() } }}
      >
        <ChartFrame ariaLabel={`${ariaLabel}, ${name(firstSlot)} to ${name(lastSlot)}`} className={styles.frame}>
          <WindowBars key={wide ? 'wide' : 'compact'} items={items} box={box} currency={currency} yearLines={yearLines} fakeHeights={fakeHeights} points={points} activeKey={activeKey} onPick={pick} />
        </ChartFrame>
        {lock && lockedCount > 0 ? <WindowLock lock={lock} ticker={ticker} lockedCount={lockedCount} span={span} wide={wide} /> : null}
      </div>
      <p className={styles.visuallyHidden} role="status" data-quarter-tip="">{activePoint ? quarterFacts(points, activePoint, currency) : ''}</p>
      {wide ? (
        <div className={styles.stripHead}>
          <span>{lockedCount > 0 ? `${name(slots[0])} is the first quarter on your plan` : ''}</span>
          <span className={styles.range}>{`${name(firstSlot)} to ${name(lastSlot)}`}</span>
        </div>
      ) : (
        <div className={styles.stripHead} data-one-line="">
          <span className={styles.range}>{lastSlot ? `${short(firstSlot)} to ${short(lastSlot)}` : ''}</span>
        </div>
      )}
      <div className={styles.overview} ref={strip} tabIndex={0} role="slider" aria-label="Quarters shown"
        aria-valuemin={clamp(0)} aria-valuemax={total - 1} aria-valuenow={shownEnd} aria-valuetext={`${name(firstSlot)} to ${name(lastSlot)}`}
        onKeyDown={onKey}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setDragging(true); moveTo(event.clientX) }}
        onPointerMove={(event) => { if (event.buttons) moveTo(event.clientX) }}
        onPointerUp={() => setDragging(false)}>
        <OverviewStrip slots={slots} fake={fake} start={start} end={shownEnd} wide={wide} />
      </div>
    </div>
  )
}

function OverviewStrip({ slots, fake, start, end, wide }: { slots: QuarterSlot[]; fake: number; start: number; end: number; wide: boolean }) {
  const points = slots
  const box = { width: wide ? 600 : 320, height: 46 }
  const count = points.length + fake
  const slot = (box.width - 4) / count
  const high = Math.max(...points.map((p) => Math.abs(p.point?.value ?? 0))) || 1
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
        if (!p.point) return null
        const value = p.point.value
        const h = (Math.abs(value) / high) * 19
        const index = i + fake
        return <rect key={p.periodEnd} className={styles.mini} data-in={index >= start && index <= end ? 'true' : undefined} data-negative={value < 0 ? 'true' : undefined} x={x(index) + slot * 0.15} y={value >= 0 ? base - h : base} width={slot * 0.7} height={Math.max(0.5, h)} />
      })}
      <rect className={styles.brush} x={x(start)} y={1} width={slot * (end - start + 1)} height={base + 4} rx={3} />
      <rect className={styles.handle} x={x(start) - 2} y={base / 2 - 6} width={4} height={14} rx={2} />
      <rect className={styles.handle} x={x(end + 1) - 2} y={base / 2 - 6} width={4} height={14} rx={2} />
    </ChartPlot>
  )
}
