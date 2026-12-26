'use client'

import ChartContainer from '@/components/charts/ChartContainer'
import { Reading } from '@/components/charts/chartKit'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { domainOf, nearestPlace, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { markDate, type LineMark } from '@/lib/instruments/country'
import { changeTone, formatAxisValue, formatInstrumentChange } from '@/lib/instruments/format'
import { heightAt, logTicks, runsOf, thin, timed, timeOf, timeTicks } from '@/lib/instruments/series'
import type { InstrumentUnit, SeriesGap, SeriesPoint } from '@/lib/instruments/view'
import styles from './MarkedLine.module.css'

/** A rise points up and a fall down, for a reader who does not tell the colours apart. */
export const wedge = (tone: 'up' | 'down', size: number) => (tone === 'up' ? `M0 ${-size}L${size} ${size * 0.75}H${-size}Z` : `M0 ${size}L${size} ${-size * 0.75}H${-size}Z`)

/**
 * One daily line with a few dated marks on it: what changed, the largest days. The marks are
 * listed beside it by the page, which says the same in words, so the drawing is for the eye.
 * `active` is shared with that list: a hover on either lights both. A rise points up and a fall down.
 * A day the line does not reach has no mark: it stays in the list.
 *
 * Usage: `<MarkedLine points={points} unit={unit} marks={marks} active={key} onActive={setKey} numbered />`
 */
export default function MarkedLine({ points, gaps = [], unit, marks, active, onActive, numbered = false, log = false, height = 'clamp(12rem, 9rem + 9vw, 17rem)' }: {
  points: readonly SeriesPoint[]
  /** Where the line has no value: it is broken there. */
  gaps?: readonly SeriesGap[]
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
  const values = timed(points, from), runs = runsOf(values, gaps)
  return (
    <div className={styles.plot} style={{ height }} aria-hidden="true" onPointerLeave={() => onActive(null)} data-swipe-ignore="">
      <ChartContainer className={styles.container} loadingText="">
        {({ width, height: tall }) => {
          const on = (value: number) => (log ? Math.log(value) : value)
          const [low, high] = domainOf(values.map((point) => on(point.value)), 0.12)
          const ticks = log ? logTicks(Math.exp(low), Math.exp(high)) : niceTicks(low, high, 4)
          const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, unit).length)) * 7.4 + 12
          const x = scaleOf(from, to, 4, width - right), y = scaleOf(low, high, tall - 24, 8)
          const lines = runs.map((run) => thin(run, (time) => Math.round(x(time))).map((point) => ({ x: x(point.time), y: y(on(point.value)) })))
          const placed = marks.flatMap((mark, index) => { const time = timeOf(mark.date), tall = heightAt(runs, time, on); return tall === null ? [] : [{ mark, number: index + 1, x: x(time), y: y(tall) }] })
          const lit = placed.find(({ mark }) => mark.key === active), mark = lit?.mark
          const read = (event: { clientX: number; clientY: number; currentTarget: Element }) => {
            const box = event.currentTarget.getBoundingClientRect()
            const near = nearestPlace(placed, event.clientX - box.left, event.clientY - box.top, 40)
            onActive(near === -1 ? null : placed[near].mark.key)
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
                {lines.map((line, index) => <path key={index} d={pathOf(line)} className={styles.line} />)}
                {placed.map((place) => {
                  const { mark: { key, change }, number, x: left, y: top } = place, tone = change === undefined ? undefined : changeTone(formatInstrumentChange({ value: change, unit: 'percent' }), 'price')
                  return (
                    <g key={key} className={styles.mark} data-tone={tone} data-on={place === lit ? '' : undefined}>
                      {numbered ? <line x1={left} x2={left} y1={top} y2={tall - 24} className={styles.stem} /> : null}
                      {numbered || (tone !== 'up' && tone !== 'down') ? <circle cx={left} cy={top} r={numbered ? 10 : place === lit ? 7 : 4.5} /> : <path d={wedge(tone, place === lit ? 8 : 6)} transform={`translate(${left.toFixed(1)} ${top.toFixed(1)})`} />}
                      {numbered ? <text x={left} y={top + 4} textAnchor="middle">{number}</text> : null}
                    </g>
                  )
                })}
              </svg>
              {lit && mark && !numbered ? (
                <Reading at={lit} bounds={{ width, height: tall }} title={markDate(mark)} rows={[{ key: 'move', label: mark.title, value: mark.change === undefined ? mark.figure ?? '' : formatInstrumentChange({ value: mark.change, unit: 'percent' }) }]} />
              ) : null}
            </>
          )
        }}
      </ChartContainer>
    </div>
  )
}
