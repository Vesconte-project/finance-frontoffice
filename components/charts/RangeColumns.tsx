'use client'

import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { ChartLegend, Reading, stepKey, useDismiss, type LegendItem, type ReadingRow } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { RangeColumn } from '@/lib/instruments/charts-time'
import { domainOf, LEAST_POINTS, namesUnder, niceTicks, pathOf, scaleOf, valuesBeside, type Box } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './RangeColumns.module.css'

/** The most columns whose values are written at rest. */
const WRITTEN = 8
/** How wide a value is, in pixels: its figures are all of one width. */
const wideOf = (value: string) => [...value].reduce((sum, sign) => sum + (sign === '%' ? 11 : sign === '.' || sign === ',' ? 3.5 : 7.2), 0)
/** A name on two lines: "Dec 2026", "Longer run", and a day with its year under it. */
const brokenIn = (label: string) => label.split(label.includes(', ') ? ', ' : ' ')
/** How far a diamond reaches, in pixels. */
const DIAMOND = 7
/** How wide a text of the axis is, in pixels, with a little air: its signs are all of one width. */
const widthOf = (text: string, size: number) => text.length * size * 0.6 + 2

/**
 * A figure with the range around it, column by column: what was expected of each year, or of one year by each edition.
 * The middle is a thick bar across, with a line from one to the next; most of the range is a box and all of it a thin
 * line with ends, so none of the three needs its colour to be told apart. What came true is a dashed line through all
 * columns (`across`), or a diamond in its own column (`met`).
 *
 * A column `apart` stands after a rule, and no line runs to it: it is of no date. Values are written beside the
 * middles where there is room and they are few, and read by hover, tap or arrow keys everywhere. Narrow: the same drawing with fewer names under it.
 *
 * Usage: `<RangeColumns ariaLabel="Policy rate expected of each year" columns={columns} unit={unit} head="Year" words={words} />`
 */
export default function RangeColumns({ columns, unit, drawnUnit = unit, ariaLabel, head, words, across }: {
  /** In reading order. */
  columns: readonly RangeColumn[]
  unit: InstrumentUnit
  /** How the columns are written in the drawing and its readings, when the table has more decimals. What came true is always whole. */
  drawnUnit?: InstrumentUnit
  ariaLabel: string
  /** What a column is, in one word. */
  head: string
  words: { middle: string; inner: string; outer: string; met: string; /** Why a column can have no middle. */ none: string }
  /** One value that all the columns are read against. */
  across?: number
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const text = (value: number, as = unit) => formatInstrumentValue(value, as), spread = ({ low, high }: { low: number; high: number }, as = unit) => `${text(low, as)} to ${text(high, as)}`
  const has = { inner: columns.some(({ inner }) => inner), outer: columns.some(({ outer }) => outer), met: across !== undefined || columns.some(({ met }) => met !== undefined) }
  const metOf = ({ met }: RangeColumn) => met ?? across
  const saidOf = (column: RangeColumn) => column.middle !== null || column.inner !== null || column.outer !== null
  const rowsOf = (column: RangeColumn): (ReadingRow & { value: string })[] => [
    ...(saidOf(column) ? [{ key: 'middle', label: words.middle, look: 'measure' as const, value: column.middle === null ? words.none : text(column.middle, drawnUnit) }] : []),
    ...(column.inner ? [{ key: 'inner', label: words.inner, look: 'band' as const, value: spread(column.inner, drawnUnit) }] : []),
    ...(column.outer ? [{ key: 'outer', label: words.outer, look: 'ink' as const, value: spread(column.outer, drawnUnit) }] : []),
    ...(metOf(column) === undefined ? [] : [{ key: 'met', label: words.met, look: across === undefined ? 'diamond' as const : 'reference' as const, value: text(metOf(column)!) }]),
  ]
  const last = columns.length - 1, at = Math.min(index ?? last, last)
  const spoken = columns[at] ? `${columns[at].name ?? columns[at].label}: ${rowsOf(columns[at]).map(({ label, value }) => `${label} ${value}`).join(', ')}${columns[at].note ? `. ${columns[at].note}` : ''}` : ''
  const legend: LegendItem[] = [
    { key: 'middle', label: words.middle, look: 'measure' },
    ...(has.inner ? [{ key: 'inner', label: words.inner, look: 'band' as const }] : []),
    ...(has.outer ? [{ key: 'outer', label: words.outer, look: 'ink' as const }] : []),
    ...(has.met ? [{ key: 'met', label: words.met, look: across === undefined ? 'diamond' as const : 'reference' as const }] : []),
  ]

  return (
    <div className={styles.root}>
      <ChartLegend items={legend} label="Marks" />
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={at}
        aria-valuetext={spoken}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, columns.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const [floor, ceiling] = domainOf([...columns.flatMap(({ middle, inner, outer, met }) => [middle ?? [], inner ? [inner.low, inner.high] : [], outer ? [outer.low, outer.high] : [], met ?? []].flat()), ...(across === undefined ? [] : [across])], 0.08, unit.kind === 'percent' ? LEAST_POINTS : 0)
            const ticks = niceTicks(floor, ceiling, compact ? 4 : 5)
            const right = Math.max(0, ...ticks.map((tick) => formatAxisValue(tick, unit).length)) * (compact ? 7.9 : 7.3) + 12
            // What is of no date stands half a column further on.
            const gaps = columns.map((column, place) => (column.apart && place > 0 ? 0.5 : 0)), slots = columns.length + gaps.reduce<number>((sum, gap) => sum + gap, 0)
            const written = columns.length <= WRITTEN
            // The last value stands beside its mark too.
            const wide = (width - right - 4 - (written && compact ? 10 : 0)) / Math.max(slots, 1), tight = written && wide < 72
            // Every column has its name while its words fit under it, on two lines at most.
            // On a phone they are written smaller before any is left out.
            const linesIn = (size: number) => columns.map(({ label }) => (widthOf(label, size) <= wide ? [label] : brokenIn(label)))
            const fit = (size: number) => linesIn(size).every((words, place) => words.length <= 2 && words.every((word) => widthOf(word, size) <= wide * (columns[place].apart ? 1.3 : 1)))
            const sizes = compact ? [13, 11] : [11], fits = sizes.find(fit), named = fits !== undefined, size = fits ?? sizes[0], lines = named ? linesIn(size) : columns.map(({ label }) => brokenIn(label))
            const deep = lines.some((words) => words.length > 1) ? 14 : 0
            const box = { left: 4, right: width - right, top: 16, bottom: height - 26 - deep }
            const y = scaleOf(floor, ceiling, box.bottom, box.top)
            const centre = (place: number) => box.left + (place + 0.5 + gaps.slice(0, place + 1).reduce<number>((sum, gap) => sum + gap, 0)) * wide
            // Where values are written, the marks leave them the room beside.
            const thick = Math.min(26, Math.max(5, wide * (tight ? 0.24 : 0.5))), bar = Math.min(38, Math.max(8, wide * (tight ? 0.42 : 0.74))), cap = Math.min(10, thick * 0.7)
            const joined = columns.flatMap((column, place) => (column.middle === null || column.apart ? [] : [{ x: centre(place), y: y(column.middle) }]))
            const marks: Box[] = columns.flatMap(({ middle, inner, outer, met }, place) => {
              const x = centre(place), of = (reach: number, high: number, low: number): Box => ({ left: x - reach, right: x + reach, top: y(high) - 2, bottom: y(low) + 2 })
              return [...(outer ? [of(cap / 2, outer.high, outer.low)] : []), ...(inner ? [of(thick / 2, inner.high, inner.low)] : []), ...(middle === null ? [] : [of(bar / 2, middle, middle)]), ...(met === undefined ? [] : [of(DIAMOND, met, met)])]
            })
            const valued = !written ? [] : columns.flatMap(({ key, middle, met }, place) => {
              const value = middle ?? met
              return value === undefined || value === null ? [] : [{ key, text: text(value, middle === null ? unit : drawnUnit), x: centre(place), y: y(value), reach: (middle === null ? DIAMOND : bar / 2) + (tight ? 0 : 3) }]
            })
            const lined = [joined, ...(across === undefined ? [] : [[{ x: box.left, y: y(across) }, { x: box.right, y: y(across) }]])]
            const besides = (short: boolean) => {
              const all = valued.map((one) => ({ ...one, text: short ? one.text.replace('%', '') : one.text })).map((one) => ({ ...one, wide: wideOf(one.text) }))
              return valuesBeside(all, lined, marks, { left: box.left, right: box.right + 6, top: 0, bottom: box.bottom + 8 }).map((at) => ({ ...at, text: all.find(({ key }) => key === at.key)!.text }))
            }
            // The scale says the unit where that gives all of them room.
            const full = besides(false), short = full.length === valued.length ? full : besides(true), values = short.length === valued.length ? short : full
            // Where they have no room for all, the first and the last have theirs, and the last before one that stands apart.
            const places = (size: number) => columns.map(({ key }, place) => ({ key, words: lines[place], x: centre(place), wide: Math.max(...lines[place].map((word) => widthOf(word, size))) }))
            const ends = columns[last]?.apart ? [last, last - 1] : [last], under = (size: number) => namesUnder(places(size), ends, box.left, box.right)
            const nameSize = named ? size : sizes.find((one) => ends.every((end) => under(one).some(({ key }) => key === columns[end]?.key))) ?? sizes[sizes.length - 1], names = named ? places(size) : under(nameSize)
            const read = (event: PointerEvent<SVGRectElement>) => {
              const x = event.clientX - event.currentTarget.getBoundingClientRect().left + box.left
              setIndex(columns.reduce((best, _, place) => (Math.abs(centre(place) - x) < Math.abs(centre(best) - x) ? place : best), 0))
            }
            const seen = index === null ? null : columns[at], top = seen ? Math.min(...[seen.outer?.high, seen.inner?.high, seen.middle, seen.met].flatMap((value) => (value === undefined || value === null ? [] : [y(value)]))) : 0
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {columns.map((column, place) => (column.apart && place > 0 ? <line key={column.key} x1={centre(place) - wide * 0.75} x2={centre(place) - wide * 0.75} y1={box.top} y2={box.bottom} className={styles.rule} /> : null))}
                  {seen ? <rect x={centre(at) - wide / 2} y={box.top - 8} width={wide} height={box.bottom - box.top + 8} className={styles.seen} /> : null}
                  {columns.map(({ key, inner, outer }, place) => (
                    <g key={key} transform={`translate(${centre(place).toFixed(1)} 0)`}>
                      {outer ? <path d={`M${-cap / 2} ${y(outer.high).toFixed(1)}H${cap / 2}M0 ${y(outer.high).toFixed(1)}V${y(outer.low).toFixed(1)}M${-cap / 2} ${y(outer.low).toFixed(1)}H${cap / 2}`} className={styles.outer} /> : null}
                      {inner ? <rect x={-thick / 2} y={y(inner.high)} width={thick} height={Math.max(2, y(inner.low) - y(inner.high))} rx="2" className={styles.inner} /> : null}
                    </g>
                  ))}
                  <path d={pathOf(joined)} className={styles.between} />
                  {across === undefined ? null : <line x1={box.left} x2={box.right} y1={y(across)} y2={y(across)} className={styles.across} />}
                  {columns.map(({ key, middle }, place) => (middle === null ? null : <rect key={key} x={centre(place) - bar / 2} y={y(middle) - 2} width={bar} height="4" rx="2" className={styles.middle} data-middle="" />))}
                  {columns.map(({ key, met }, place) => (met === undefined ? null : <rect key={key} x={centre(place) - 4.5} y={y(met) - 4.5} width="9" height="9" transform={`rotate(45 ${centre(place)} ${y(met)})`} className={styles.met} />))}
                  {values.map(({ key, left, bottom, text: value }) => <text key={key} x={left} y={bottom - 2} className={styles.value}>{value}</text>)}
                  {names.map(({ key, words, x }) => words.map((word, line) => <text key={`${key}-${line}`} x={x} y={height - 6 - deep + line * 14} textAnchor="middle" className={temporal.axisLabel} style={{ fontSize: nameSize }} data-column-name="">{word}</text>))}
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
                {seen ? <Reading at={{ x: centre(at), y: top }} bounds={{ width, height }} title={seen.name ?? seen.label} rows={rowsOf(seen)} note={seen.note} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable
        caption={ariaLabel}
        head={[head, words.middle, ...(has.inner ? [words.inner] : []), ...(has.outer ? [words.outer] : []), ...(has.met ? [words.met] : [])]}
        rows={() => columns.map((column) => ({
          key: column.key,
          cells: [
            <span key="name">{column.name ?? column.label}{column.note ? <small className={styles.note}>{column.note}</small> : null}</span>,
            column.middle === null ? (saidOf(column) ? <MissingValue key="middle" variant="label" reason={words.none} /> : '') : text(column.middle),
            ...(has.inner ? [column.inner ? spread(column.inner) : ''] : []), ...(has.outer ? [column.outer ? spread(column.outer) : ''] : []),
            ...(has.met ? [metOf(column) === undefined ? '' : text(metOf(column)!)] : []),
          ],
        }))}
      />
    </div>
  )
}
