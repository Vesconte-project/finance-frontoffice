'use client'

import { memo, useCallback, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { Reading, useDismiss } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { CurveFieldMeasure } from '@/lib/instruments/bonds'
import type { CurveTerm } from '@/lib/instruments/charts-time'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './CurveField.module.css'

const LEVELS = 12
const tint = (level: number) => ({ '--tint': `${Math.round(5 + (level / LEVELS) * 90)}%` }) as CSSProperties
type Side = 'above' | 'below'
/** `level` is null where nothing was published. */
type Run = { from: number; to: number; level: number | null; side: Side }

/** The colours alone: neighbours of one shade are one mark, and they are not drawn again while the reader moves. */
const Cells = memo(function Cells({ runs, columnWide, rowTall, left }: { runs: readonly (readonly Run[])[]; columnWide: number; rowTall: number; left: number }) {
  return (
    <g>
      {runs.map((row, r) => row.map((run) => (run.level === null ? (
        <rect key={`${r}-${run.from}`} x={left + run.from * columnWide + 0.5} width={Math.max(1, (run.to - run.from) * columnWide - 1)} y={r * rowTall + 0.5} height={rowTall - 2} rx={2} className={styles.blank} />
      ) : (
        <rect key={`${r}-${run.from}`} x={left + run.from * columnWide} width={(run.to - run.from) * columnWide + 0.4} y={r * rowTall} height={rowTall - 1} className={styles.cell} data-side={run.side} style={tint(run.level)} />
      ))))}
    </g>
  )
})

/**
 * Every curve since a first date at once: time across, maturity down, the value as shade. A
 * press chooses a date, for the chart beside it to draw.
 *
 * `HeatStrip` writes a number or names a state in each of at most 60 cells; this one has as
 * many columns as there are dates and only its shade speaks at rest.
 *
 * Reading: hover, tap, or the arrow keys (left and right a date, up and down a maturity);
 * Enter chooses the date. A maturity without a value on a date has the dashed place of a missing
 * value there, never the pale shade of a low one.
 *
 * Usage: `<CurveField ariaLabel="Yields since 1990" terms={terms} dates={dates} measure={measure} date={date} onChoose={setDate} />`
 */
export default function CurveField({ terms, dates, measure, ariaLabel, date, onChoose, missing = 'Not published' }: {
  /** In the order of the rows, top first. */
  terms: readonly CurveTerm[]
  /** Oldest first. */
  dates: readonly InstrumentDate[]
  measure: CurveFieldMeasure
  ariaLabel: string
  /** The chosen date, marked. */
  date?: InstrumentDate
  onChoose?: (date: InstrumentDate) => void
  /** Why a cell can be blank, 1–3 words. */
  missing?: string
}) {
  const [place, setPlace] = useState<{ r: number; c: number } | null>(null)
  const clear = useCallback(() => setPlace(null), [])
  const ref = useDismiss<HTMLDivElement>(place !== null, clear)
  const full = useMemo(() => measure.rows.flat().reduce<number>((most, value) => Math.max(most, Math.abs(value ?? 0)), 0), [measure])
  const deepest = useMemo(() => measure.rows.flat().reduce<number>((least, value) => Math.min(least, value ?? 0), 0), [measure])
  const runs = useMemo(() => measure.rows.map((row) => row.reduce<Run[]>((list, value, c) => {
    const level = value === null ? null : Math.round((Math.abs(value) / (full || 1)) * LEVELS), side: Side = value !== null && value < 0 ? 'below' : 'above'
    const last = list[list.length - 1]
    if (last && last.level === level && last.side === side) last.to = c + 1
    else list.push({ from: c, to: c + 1, level, side })
    return list
  }, [])), [measure, full])
  /** A yield can fall below zero too: the key then starts under it. */
  const both = measure.signed || deepest < 0
  const write = (value: number) => (measure.signed ? formatSignedInstrumentValue(value, measure.unit) : formatInstrumentValue(value, measure.unit))
  const spoken = (value: number | null) => (value === null ? missing.toLowerCase() : write(value))
  const valueOf = (value: number | null) => (value === null ? <MissingValue variant="label" reason={missing} /> : write(value))
  const last = { r: 0, c: dates.length - 1 }
  const at = place ?? last
  const chosen = date ? dates.reduce((found, item, c) => (item <= date ? c : found), 0) : -1
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return clear()
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); return onChoose?.(dates[at.c]) }
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], PageDown: [0, -8], PageUp: [0, 8], Home: [0, -dates.length], End: [0, dates.length] }[event.key]
    if (!step) return
    event.preventDefault()
    setPlace(place === null ? last : { r: Math.max(0, Math.min(terms.length - 1, at.r + step[0])), c: Math.max(0, Math.min(dates.length - 1, at.c + step[1])) })
  }
  return (
    <div className={styles.root}>
      <p className={styles.key}>
        {both ? <span>{write(deepest)}</span> : <span>{write(0)}</span>}
        <span className={styles.ramp} aria-hidden="true">
          {both ? [Math.abs(deepest) / full, Math.abs(deepest) / full / 2].map((share) => <i key={share} data-side="below" style={tint(share * LEVELS)} />) : null}
          {(both ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((share) => <i key={share} style={tint(share * LEVELS)} />)}
        </span>
        <span>{write(full)}</span>
      </p>
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={dates.length - 1}
        aria-valuenow={at.c}
        aria-valuetext={`${formatInstrumentDate(dates[at.c])}, ${terms[at.r].name}: ${spoken(measure.rows[at.r][at.c])}`}
        onKeyDown={onKeyDown}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const left = 36, foot = 22
            const columnWide = (width - left) / dates.length, rowTall = (height - foot) / terms.length
            const years = dates.flatMap((item, c) => (c > 0 && item.slice(0, 4) !== dates[c - 1].slice(0, 4) ? [{ c, year: Number(item.slice(0, 4)) }] : []))
            const every = [1, 2, 5, 10, 20].find((step) => years.filter(({ year }) => year % step === 0).length * 52 <= width - left) ?? 20
            const spot = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              return {
                r: Math.max(0, Math.min(terms.length - 1, Math.floor((event.clientY - frame.top) / rowTall))),
                c: Math.max(0, Math.min(dates.length - 1, Math.floor((event.clientX - frame.left) / columnWide))),
              }
            }
            return (
              <div className={styles.canvas}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {terms.map((term, r) => <text key={term.key} x={left - 7} y={(r + 0.5) * rowTall + 4} textAnchor="end" className={temporal.axisLabel}>{term.label}</text>)}
                  <Cells runs={runs} columnWide={columnWide} rowTall={rowTall} left={left} />
                  {years.filter(({ year }) => year % every === 0).map(({ c, year }) => <text key={year} x={Math.max(left + 14, Math.min(width - 16, left + c * columnWide))} y={height - 5} textAnchor="middle" className={temporal.axisLabel}>{year}</text>)}
                  {chosen >= 0 ? <rect x={Math.min(width - 5, left + (chosen + 0.5) * columnWide - Math.max(3, columnWide / 2))} width={Math.max(6, columnWide)} y={1} height={rowTall * terms.length - 2} rx={2} className={styles.chosen} /> : null}
                  {place ? <rect x={left + place.c * columnWide - 1} width={columnWide + 2} y={place.r * rowTall} height={rowTall - 1} rx={1} className={styles.lit} /> : null}
                  <rect
                    x={left}
                    y={0}
                    width={Math.max(1, width - left)}
                    height={rowTall * terms.length}
                    fill="transparent"
                    cursor={onChoose ? 'pointer' : undefined}
                    onPointerMove={(event) => setPlace(spot(event))}
                    onPointerDown={(event) => { const next = spot(event); setPlace(next); onChoose?.(dates[next.c]) }}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {place ? <Reading at={{ x: left + (place.c + 0.5) * columnWide, y: (place.r + 0.5) * rowTall }} bounds={{ width, height }} title={formatInstrumentDate(dates[place.c])} rows={[{ key: 'value', label: terms[place.r].name, value: valueOf(measure.rows[place.r][place.c]) }]} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
    </div>
  )
}
