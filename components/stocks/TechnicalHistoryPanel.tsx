'use client'

import { X } from 'lucide-react'
import { useMemo } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { ChartLegend } from '@/components/charts/chartKit'
import { LowerPane, MainPane, scaleRoom, useStudyReading } from '@/components/instruments/StudyPanes'
import { formatFullDay, formatMonth } from '@/lib/format-date'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { timed, timeOf, valueAt, type SeriesStop } from '@/lib/instruments/series'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { historyStart, type TechnicalHistory, type TechnicalTimeframe } from '@/lib/technical-readings'
import { otherLevels, rangeOf, readingValue, UNIT, type ReadingRow } from './TechnicalReadings'
import styles from './TechnicalHistoryPanel.module.css'

type Line = { key: string; label: string; values: (number | null)[] }
/** An average is drawn with the price; a reading under it, on its own scale. */
export type Drawn = { name: string; lines: Line[]; /** How many closes the average counts. */ counts?: number; reading?: ReadingRow }

/** What a key draws; null where this timeframe has no history for it. */
export function drawnFor(key: string | null, history: TechnicalHistory, timeframe: TechnicalTimeframe, readings: readonly ReadingRow[]): Drawn | null {
  const unit = UNIT[timeframe]
  const reading = readings.find((row) => row.key === key)
  if (reading) return reading.now === null ? null : { name: reading.name, lines: [], reading }
  const level = otherLevels(unit).find((item) => item.key === key)
  if (level) return history[level.key].at(-1) == null ? null : { name: level.name, lines: [{ key: level.key, label: level.label, values: history[level.key] }], counts: 'counts' in level ? level.counts : undefined }
  const average = history.averages.find((row) => `average${row.period}` === key)
  if (!average || average.simple.at(-1) == null) return null
  const { period, simple, exponential } = average
  return {
    name: `Average of ${period} ${unit}s`,
    counts: period,
    lines: [{ key: 'simple', label: 'Simple', values: simple }, ...(exponential?.at(-1) == null ? [] : [{ key: 'exponential', label: 'Exponential', values: exponential }])],
  }
}

/**
 * The history of the row that was pressed, in the drawing of the instrument pages: the closes and,
 * with them, an average (the closes it counts in full) or a reading under them on the same dates.
 */
export default function TechnicalHistoryPanel({ history, timeframe, drawn, money, onClose }: {
  history: TechnicalHistory
  timeframe: TechnicalTimeframe
  drawn: Drawn
  /** How a price is written here. */
  money: InstrumentUnit
  onClose: () => void
}) {
  const { name, lines, counts, reading } = drawn, { dates } = history
  const start = historyStart(history, timeframe)
  const plot = useMemo(() => {
    const points = (values: readonly (number | null)[]) => dates.slice(start).flatMap((date, index) => { const value = values[start + index]; return value === null ? [] : [{ date, value }] })
    const series = [{ key: 'close', label: 'Close', values: history.close }, ...lines].map(({ key, label, values }) => ({ key, label, points: points(values) }))
    const placed = series.map((item) => timed(item.points, -Infinity))
    return { series, lines: placed, stops: placed[0].map(({ time, date }): SeriesStop => ({ time, date, gap: null })), points }
  }, [history, dates, start, lines])
  const from = plot.stops[0].time, to = plot.stops[plot.stops.length - 1].time, last = plot.stops.length - 1
  const { root, stop, reading: at, clear, read, onKeyDown } = useStudyReading(plot.stops, from, to)

  const written = (date: string) => (timeframe === '1W' ? `Week of ${formatFullDay(date)}` : formatInstrumentDate(date))
  const measure = useMemo(() => reading && {
    key: reading.key, label: reading.label, name: reading.name, unit: reading.unit, points: plot.points(history[reading.key]),
    usual: rangeOf(reading) ?? undefined, place: { low: reading.low, high: reading.high, usual: [reading.low, reading.high] as const },
  }, [reading, plot, history])
  const room = useMemo(() => {
    const prices = { values: plot.series.flatMap(({ points }) => points.map(({ value }) => value)), unit: money }
    return scaleRoom(measure ? [prices, { values: measure.points.map(({ value }) => value), unit: measure.unit }] : [prices])
  }, [plot, measure, money])
  const beside = useMemo(() => (measure ? timed(measure.points, -Infinity) : []), [measure])
  const spoken = ({ time, date }: SeriesStop) => {
    const said = plot.series.flatMap(({ label }, line) => { const point = valueAt(plot.lines[line], time); return point ? [`${label} ${formatInstrumentValue(point.value, money)}`] : [] })
    const under = reading ? valueAt(beside, time) : null
    return `${written(date)}: ${[...said, ...(reading && under ? [`${reading.label} ${readingValue(reading, under.value)}`] : [])].join(', ')}`
  }
  const first = counts ? dates[dates.length - counts] : undefined, counted = first ? Math.max(from, timeOf(first)) : null
  // A reading that needs earlier prices starts later than they do: its name says when.
  const starts = beside[0] && beside[0].time - from > 31 * 86_400_000 ? `, from ${formatMonth(beside[0].date)}` : ''
  const panes = { from, to, reading: at, measure, onRead: read, onLeave: clear, written, room }
  const usual = reading && rangeOf(reading)
  return (
    <section className={styles.panel} aria-label={name} data-technical-history="">
      <div className={styles.head}>
        <h3>{name}</h3>
        <button type="button" onClick={onClose} aria-label="Close the history"><X aria-hidden="true" /></button>
        <ChartLegend label="Marks" items={[
          { key: 'close', label: counts ? `Last ${counts} closes` : 'Close', look: 'measure' },
          ...(counted && counted > from ? [{ key: 'earlier', label: 'Earlier closes', look: 'faded' as const }] : []),
          ...lines.map(({ key, label }, index) => ({ key, label, look: index ? 'quiet' as const : 'ink' as const })),
          ...(reading ? [{ key: reading.key, label: `${reading.label}${starts}`, look: 'ink' as const }] : []),
          ...(usual ? [{ key: 'usual', label: `Usual range, ${readingValue(reading, usual.low)} to ${readingValue(reading, usual.high)}`, look: 'band' as const }] : []),
        ]} />
        {reading?.usual?.whole ? <p>Usual range: almost the whole scale</p> : null}
      </div>
      <div ref={root} className={styles.panes} data-swipe-ignore="">
        <div className={styles.main} role="slider" tabIndex={0} aria-label={`${name}, history`} aria-valuemin={0} aria-valuemax={last} aria-valuenow={stop ?? last} aria-valuetext={spoken(at ?? plot.stops[last])} onKeyDown={onKeyDown} onBlur={clear}>
          <ChartContainer className={styles.canvas} loadingText="">
            {({ width, height }) => (
              <MainPane
                width={width} height={height} view={{ series: plot.series, unit: money }} lines={plot.lines} marks={[]} mark={null} log={false} {...panes}
                shaded dated={!reading} counted={counted}
              />
            )}
          </ChartContainer>
        </div>
        {measure && reading ? (
          <div className={styles.lower}>
            <ChartContainer className={styles.canvas} loadingText="">
              {({ width, height }) => <LowerPane width={width} height={height} {...panes} measure={measure} scale={reading.low === 0 && reading.high === 100 ? [0, 100] : undefined} />}
            </ChartContainer>
          </div>
        ) : null}
      </div>
    </section>
  )
}
