'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { RecountMarks } from '@/components/charts/Recounted'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import DateSlider from '@/components/charts/DateSlider'
import { ChartLegend, Reading, stepKey, useDismiss, type MarkLook } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { CurveLine, CurveSnapshot, CurveTerm, UndatedLine } from '@/lib/instruments/charts-time'
import { curveStretches, domainOf, keepClear, nearestOf, niceTicks, pathOf, scaleOf, stepRuns } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './CurveChart.module.css'

const titleOf = ({ name, apart }: CurveTerm) => [name, apart].filter(Boolean).join(', ')
const LOOKS: readonly MarkLook[] = ['measure', 'ink', 'quiet']
/** A line by its name, and its day when it has one. */
const named = ({ label, date }: CurveLine | UndatedLine) => (date === undefined ? label : `${label}, ${formatInstrumentDate(date)}`)

/**
 * A value by maturity or expiry: a government's yields, a commodity's delivery months. Up
 * to three lines (dates or places); terms stand at their true distance, so the crowded
 * short end looks crowded. Every term keeps its dot; only the names that fit are written.
 *
 * With `history` a slider moves the first line through past dates on a scale that does not
 * change, so what moves is the curve. A term with no value is crossed by a dashed line, or by none (`broken`).
 * An `open` term is an estimate or a projection, and the lines come to it dashed.
 *
 * Narrow (under 520 px): a taller plot with fewer names. The shape is the answer, so it
 * stays a curve; hover becomes a tap or a sideways drag.
 *
 * Usage: `<CurveChart ariaLabel="US government yields by maturity" unit={{ kind: 'percent' }}
 *   terms={terms} lines={[now, yearAgo]} history={snapshots} />`
 */
export default function CurveChart({ terms, lines, unit, ariaLabel, axisLabel, history = [], historyLabel = 'Curve on', stepped = false, reference, minorKeys, missing = 'Not issued', broken = false, date, onDateChange, close = false }: {
  /** Nearest first. */
  terms: readonly CurveTerm[]
  /** One to three. The first is the subject. */
  lines: readonly (CurveLine | UndatedLine)[]
  unit: InstrumentUnit
  ariaLabel: string
  /** What the terms are: "Years to maturity", "Delivery month". */
  axisLabel: string
  /** Past dates of the first line, oldest first, its own date last. */
  history?: readonly CurveSnapshot[]
  historyLabel?: string
  /** Each value holds from its term's `at` to its `to`: a rate for each stretch of coming years. */
  stepped?: boolean
  reference?: { value: number; label: string }
  /** Terms named last when room is short. */
  minorKeys?: readonly string[]
  /** Why a term can have no value, 1–3 words. */
  missing?: string
  /** The line stops at a term without a value: for prices nobody may read between. */
  broken?: boolean
  /** The date the slider stands on, when another block can choose it; with `onDateChange`. */
  date?: string
  onDateChange?: (date: string) => void
  /** At the last date, a scale that fits the lines drawn; the one of all dates once the slider moves. */
  close?: boolean
}) {
  const [ownAt, setAt] = useState(history.length - 1)
  const at = date === undefined ? Math.min(ownAt, history.length - 1) : Math.max(0, history.findIndex((item) => item.date === date))
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)

  const snapshot = history[at]
  const drawn = snapshot ? lines.map((line, order) => (order === 0 ? { ...line, ...snapshot, label: at === history.length - 1 ? line.label : 'Chosen date' } : line)) : lines
  // One scale for every date the slider can reach: the curve moves, the ruler does not.
  const near = close && at === history.length - 1
  const [floor, ceiling] = useMemo(() => {
    const all = [...lines, ...(near ? [] : history)].flatMap((line) => Object.values(line.values)).filter((value): value is number => value !== null)
    return domainOf(reference ? [...all, reference.value] : all)
  }, [lines, history, reference, near])

  const rowsAt = (term: CurveTerm) => drawn.map((line, order) => {
    const value = line.values[term.key] ?? null
    return {
      key: line.key,
      label: line.label,
      look: LOOKS[order],
      value: value === null ? <MissingValue variant="label" reason={missing} /> : formatInstrumentValue(value, unit),
      ...(line.date === undefined ? {} : { note: formatInstrumentDate(line.date) }),
    }
  })
  const spoken = (place: number) => {
    const term = terms[place]
    return term ? `${titleOf(term)}: ${drawn.map((line) => {
      const value = line.values[term.key] ?? null
      return `${named(line)}, ${value === null ? missing.toLowerCase() : formatInstrumentValue(value, unit)}`
    }).join('; ')}` : ''
  }

  return (
    <div className={styles.root}>
      <ChartLegend items={[
        ...drawn.map((line, order) => ({ key: line.key, label: named(line), look: LOOKS[order] })),
        ...(reference ? [{ key: 'reference', label: reference.label, look: 'reference' as const }] : []),
      ]} />
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={terms.length - 1}
        aria-valuenow={index ?? terms.length - 1}
        aria-valuetext={spoken(index ?? terms.length - 1)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, terms.length, 0)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const ticks = niceTicks(floor, ceiling, compact ? 4 : 5)
            const tickLabels = ticks.map((tick) => formatAxisValue(tick, unit))
            const right = Math.max(...tickLabels.map((label) => label.length)) * (compact ? 7.9 : 7.3) + 12
            const box = { left: 10, right: width - right - 6, top: 10, bottom: height - 26 }
            const far = terms[terms.length - 1]?.at ?? 1
            const near = stepped ? terms[0]?.at ?? 0 : Math.min(0, terms[0]?.at ?? 0)
            const endOf = (term: CurveTerm) => (stepped ? term.to ?? term.at : term.at), last = terms.length ? endOf(terms[terms.length - 1]) : far
            const x = scaleOf(near, last, box.left, box.right), y = scaleOf(floor, ceiling, box.bottom, box.top)
            const middle = (term: CurveTerm) => (x(term.at) + x(endOf(term))) / 2
            const nameOf = (term: CurveTerm) => {
              const half = (term.label.length * (compact ? 7.8 : 6.6)) / 2 + 4
              const centre = Math.max(half, Math.min(width - half, middle(term)))
              return { key: term.key, label: term.label, x: centre, left: centre - half, right: centre + half, top: 0, bottom: 1 }
            }
            // The far end first, then the terms in order of how much room is around them.
            const order = terms.map((term, place) => ({ term, place, room: place === terms.length - 1 ? Infinity : minorKeys?.includes(term.key) ? 0 : term.at - (terms[place - 1]?.at ?? 0) }))
              .sort((a, b) => b.room - a.room || a.place - b.place)
            const names = keepClear(order.map(({ term }) => nameOf(term)))
            const term = index === null ? null : terms[index]
            const placeX = term ? middle(term) : 0
            const values = term ? drawn.map((line) => line.values[term.key] ?? null) : []
            const read = (event: PointerEvent<SVGRectElement>) => {
              const pointer = event.clientX - event.currentTarget.getBoundingClientRect().left
              setIndex(nearestOf(terms.map((item) => middle(item) - box.left), pointer))
            }
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick, place) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{tickLabels[place]}</text>
                    </g>
                  ))}
                  <RecountMarks at={terms.flatMap((item, place) => (item.apart && place > 0 ? [(middle(terms[place - 1]) + middle(item)) / 2] : []))} top={box.top} bottom={box.bottom} />
                  {reference ? <line x1={box.left} x2={box.right} y1={y(reference.value)} y2={y(reference.value)} className={styles.reference} /> : null}
                  {term ? <line x1={placeX} x2={placeX} y1={box.top} y2={box.bottom} className={styles.crosshair} /> : null}
                  {drawn.map((line, order) => ({ line, order })).reverse().map(({ line, order }) => {
                    const points = terms.map((item) => {
                      const value = line.values[item.key] ?? null
                      return value === null ? null : { x: x(item.at), y: y(value), open: item.open }
                    })
                    const stretches = stepped
                      ? stepRuns(terms.map((item, place) => ({ from: x(item.at), to: x(endOf(item)), y: points[place]?.y ?? null }))).map((run) => ({ points: run, dashed: false }))
                      : curveStretches(terms.map((item, place) => ({ ...points[place], apart: Boolean(item.apart) }))).filter(({ across }) => !(broken && across))
                    return (
                      <g key={line.key} data-line={LOOKS[order]} className={styles.series}>
                        {stretches.map((stretch, place) => (
                          <path key={place} d={pathOf(stretch.points, stepped)} className={styles.line} data-dashed={stretch.dashed ? 'true' : undefined} />
                        ))}
                        {stepped || (compact && order > 0) ? null : terms.map((item, place) => (points[place] ? <circle key={item.key} cx={points[place]!.x} cy={points[place]!.y} r={order === 0 ? 3.5 : 2.25} className={styles.point} /> : null))}
                      </g>
                    )
                  })}
                  {terms.map((item) => <line key={item.key} x1={middle(item)} x2={middle(item)} y1={box.bottom} y2={box.bottom + 4} className={styles.tick} />)}
                  {names.map((name) => <text key={name.key} x={name.x} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{name.label}</text>)}
                  {term ? values.map((value, order) => (value === null ? null : <circle key={order} cx={placeX} cy={y(value)} r="5" className={styles.dot} data-line={LOOKS[order]} />)) : null}
                  <rect
                    x={box.left}
                    y={0}
                    width={Math.max(1, box.right - box.left)}
                    height={height}
                    fill="transparent"
                    onPointerDown={read}
                    onPointerMove={read}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {term ? (
                  <Reading at={{ x: placeX, y: values[0] === null || values[0] === undefined ? height / 2 : y(values[0]) }} bounds={{ width, height }} title={titleOf(term)} rows={rowsAt(term)} />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <p className={styles.axis}>{axisLabel}</p>
      <DateSlider
        label={historyLabel}
        dates={history.map((item) => item.date)}
        date={history[at]?.date ?? ''}
        onChange={(next) => { setAt(history.findIndex((item) => item.date === next)); onDateChange?.(next) }}
      />
      <ChartTable
        caption={ariaLabel}
        head={[axisLabel, ...drawn.map(named)]}
        rows={() => terms.map((term) => ({ key: term.key, cells: [titleOf(term), ...rowsAt(term).map((row) => row.value)] }))}
      />
    </div>
  )
}
