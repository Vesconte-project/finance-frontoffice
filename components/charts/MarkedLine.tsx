'use client'

import ChartContainer from '@/components/charts/ChartContainer'
import { Reading } from '@/components/charts/chartKit'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { domainOf, nearestPlace, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import type { LineMark } from '@/lib/instruments/country'
import { changeTone, formatAxisValue, formatInstrumentChange, formatInstrumentDate } from '@/lib/instruments/format'
import { logTicks, thin, timed, timeOf, timeTicks, valueAt } from '@/lib/instruments/series'
import type { InstrumentUnit, SeriesPoint } from '@/lib/instruments/view'
import styles from './MarkedLine.module.css'

/**
 * One daily line with a few dated marks on it: what changed, the largest days. The marks are
 * listed beside it by the page, which says the same in words, so the drawing is for the eye.
 * `active` is shared with that list: a hover on either lights both.
 *
 * Usage: `<MarkedLine points={points} unit={unit} marks={marks} active={key} onActive={setKey} numbered />`
 */
export default function MarkedLine({ points, unit, marks, active, onActive, numbered = false, log = false, height = 'clamp(12rem, 9rem + 9vw, 17rem)' }: {
  points: readonly SeriesPoint[]
  unit: InstrumentUnit
  marks: readonly LineMark[]
  active: string | null
  onActive: (key: string | null) => void
  /** Each mark carries its place in the list, for five or so. */
  numbered?: boolean
  /** Equal distances for equal percent changes, for a line of decades. */
  log?: boolean
  height?: string
}) {
  const from = timeOf(points[0].date), to = timeOf(points[points.length - 1].date)
  const values = timed(points, from)
  return (
    <div className={styles.plot} style={{ height }} aria-hidden="true" onPointerLeave={() => onActive(null)} data-swipe-ignore="">
      <ChartContainer className={styles.container} loadingText="">
        {({ width, height: tall }) => {
          const on = (value: number) => (log ? Math.log(value) : value)
          const [low, high] = domainOf(values.map((point) => on(point.value)), 0.12)
          const ticks = log ? logTicks(Math.exp(low), Math.exp(high)) : niceTicks(low, high, 4)
          const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, unit).length)) * 7.4 + 12
          const x = scaleOf(from, to, 4, width - right), y = scaleOf(low, high, tall - 24, 8)
          const line = thin(values, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(on(point.value)) }))
          const places = marks.map((mark) => ({ x: x(timeOf(mark.date)), y: y(on(valueAt(values, timeOf(mark.date))?.value ?? values[0].value)) }))
          const lit = marks.findIndex((mark) => mark.key === active), mark = marks[lit]
          const read = (event: { clientX: number; clientY: number; currentTarget: Element }) => {
            const box = event.currentTarget.getBoundingClientRect()
            const near = nearestPlace(places, event.clientX - box.left, event.clientY - box.top, 40)
            onActive(near === -1 ? null : marks[near].key)
          }
          return (
            <>
              <svg width={width} height={tall} className={styles.svg} onPointerMove={read} onPointerDown={read}>
                {ticks.map((tick) => (
                  <g key={tick}>
                    <line x1={0} x2={width - right} y1={y(on(tick))} y2={y(on(tick))} className={temporal.gridLine} />
                    <text x={width - 2} y={y(on(tick)) + 4} textAnchor="end" className={styles.tick}>{formatAxisValue(tick, unit)}</text>
                  </g>
                ))}
                {timeTicks(from, to, Math.max(3, Math.floor(width / 110))).map((tick) => (x(tick.time) > 14 && x(tick.time) < width - right - 10
                  ? <text key={tick.time} x={x(tick.time)} y={tall - 5} textAnchor="middle" className={styles.tick}>{tick.label}</text> : null))}
                <path d={pathOf(line)} className={styles.line} />
                {marks.map((item, index) => (
                  <g key={item.key} className={styles.mark} data-tone={item.change === undefined ? undefined : changeTone(formatInstrumentChange({ value: item.change, unit: 'percent' }), 'price')} data-on={index === lit ? '' : undefined}>
                    {numbered ? <line x1={places[index].x} x2={places[index].x} y1={places[index].y} y2={tall - 24} className={styles.stem} /> : null}
                    <circle cx={places[index].x} cy={places[index].y} r={numbered ? 10 : index === lit ? 7 : 4.5} />
                    {numbered ? <text x={places[index].x} y={places[index].y + 4} textAnchor="middle">{index + 1}</text> : null}
                  </g>
                ))}
              </svg>
              {mark && !numbered ? (
                <Reading at={places[lit]} bounds={{ width, height: tall }} title={formatInstrumentDate(mark.date)} rows={[{ key: 'move', label: mark.title, value: mark.change === undefined ? mark.figure ?? '' : formatInstrumentChange({ value: mark.change, unit: 'percent' }) }]} />
              ) : null}
            </>
          )
        }}
      </ChartContainer>
    </div>
  )
}
