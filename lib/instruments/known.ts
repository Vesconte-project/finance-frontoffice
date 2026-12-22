import type { InstrumentDate, SeriesPoint } from './view'

/** One printing of a figure: what it was from that day on. Oldest first. */
export type Printing = { on: InstrumentDate; value: number }

/** The day a period is over: a month's last day, or the day itself. */
function endOf(period: InstrumentDate): InstrumentDate {
  if (period.length > 7) return period
  const [year, month] = period.split('-').map(Number)
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
}

/** The same points with the day each came out: `released(rates, releaseDay)`. */
export const released = (points: readonly SeriesPoint[], dayOf: (period: InstrumentDate) => InstrumentDate): SeriesPoint[] =>
  points.map((point) => ({ ...point, releasedOn: dayOf(point.date) }))

/**
 * A series as it stood at the end of a day: without the periods that came out later, and with
 * each figure as it was then, before its later revisions. A point without `releasedOn` was
 * known when its own period ended (a close, a rate in force).
 *
 * Every block of a page read "as known on" a date takes its series here, and so does the page of
 * today: a figure of a week that has not been published is not on it.
 *
 * `asKnownOn(released(rates, releaseDay), '2025-07-11', (period) => printings.get(period))`
 */
export function asKnownOn(points: readonly SeriesPoint[], day: InstrumentDate, printings?: (period: InstrumentDate) => readonly Printing[] | undefined): SeriesPoint[] {
  return points.flatMap((point) => {
    if ((point.releasedOn ?? endOf(point.date)) > day) return []
    const printed = printings?.(point.date)?.filter((item) => item.on <= day).at(-1)
    return [printed ? { ...point, value: printed.value } : point]
  })
}
