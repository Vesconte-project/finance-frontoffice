/**
 * The Events tab's timeline: a company's price over a chosen window with its
 * events on the days they happened, and those still to come.
 *
 * Everything placed comes from the backend: reported closes, and events at
 * their own dates.
 */
import { markerBarIndex, stackMarkerLevels, type EventBar, type EventMarker } from './event-markers'

export type TimelineRange = '1Y' | '2Y' | '5Y'
export const TIMELINE_RANGES: readonly TimelineRange[] = ['1Y', '2Y', '5Y']
const MAX_LANES = 4
const RANGE_DAYS: Record<TimelineRange, number> = { '1Y': 365, '2Y': 730, '5Y': 1826 }

export type TimelineClose = EventBar & { close: number }

export type PlacedEvent = EventMarker & {
  /** Position across the plot, 0–width. */
  x: number
  /** Stack level above the price line, so close events never overlap. */
  level: number
  /** The close the stem points at; null for an event that we have nothing of. */
  y: number | null
  /** Where its day was before it changed, when that one passed inside the window. */
  passedX: number | null
}

export type TimelineGeometry = {
  width: number
  height: number
  /** Top of the price area: the event lanes sit above it. */
  plotTop: number
  /** Marker lanes above the price. */
  lanes: number
  start: string
  end: string
  today: string
  /** x of today; everything right of it is still to come. */
  todayX: number
  /** The word `Today` has no room on the right of its line. */
  todayOnLeft: boolean
  line: string
  area: string
  low: number
  high: number
  events: PlacedEvent[]
  /** Month ticks along the bottom. */
  ticks: Array<{ x: number; label: string }>
}

const DAY_MS = 86_400_000
const toTime = (date: string) => Date.parse(`${date.slice(0, 10)}T00:00:00Z`)
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10)

/**
 * The window shown: the range back from today, and forward to the last event to come (at least a month, at most a year), so what is coming has room too.
 */
export function timelineWindow(range: TimelineRange, today: string, events: readonly { date: string }[]): { start: string; end: string } {
  const start = toDate(toTime(today) - RANGE_DAYS[range] * DAY_MS)
  const furthest = events.reduce((latest, event) => (event.date > latest ? event.date : latest), today)
  const ahead = Math.min(365, Math.max(30, Math.round((toTime(furthest) - toTime(today)) / DAY_MS) + 14))
  return { start, end: toDate(toTime(today) + ahead * DAY_MS) }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function timelineGeometry(input: {
  closes: readonly TimelineClose[]
  events: readonly EventMarker[]
  range: TimelineRange
  today: string
  width: number
  height: number
  /** Minimum gap between two markers on one level, in plot units. */
  gap: number
}): TimelineGeometry {
  const { width, height, today } = input
  const { start, end } = timelineWindow(input.range, today, input.events)
  const t0 = toTime(start)
  const span = Math.max(1, toTime(end) - t0)
  // Room at both ends so a marker on the first or last day is not cut in half.
  const edge = Math.max(10, input.gap * 0.6)
  const xOf = (date: string) => edge + ((toTime(date) - t0) / span) * (width - edge * 2)
  const closes = input.closes.filter((point) => point.date >= start && point.date <= today && Number.isFinite(point.close))
  const prices = closes.map((point) => point.close)
  const inWindow = input.events.filter((event) => event.date >= start && event.date <= end)
  const xs = inWindow.map((event) => xOf(event.date))
  const levels = stackMarkerLevels(xs, input.gap)
  // Only as many marker lanes as the stacking needs (at least two), so few events leave little empty space.
  const lanes = Math.min(MAX_LANES, Math.max(2, ...levels.map((level) => level + 1), 0))
  const laneHeight = Math.max(14, height * 0.065)
  const plotTop = lanes * laneHeight + 8
  const bottom = height - 22
  const values = closes.map((point) => point.close)
  const low = values.length ? Math.min(...values) : 0
  const high = values.length ? Math.max(...values) : 1
  const pad = (high - low || Math.abs(high) || 1) * 0.08
  const yOf = (value: number) => bottom - ((value - (low - pad)) / (high + pad - (low - pad))) * (bottom - plotTop)
  const round = (value: number) => Math.round(value * 10) / 10
  const path = closes.map((point, index) => `${index ? 'L' : 'M'} ${round(xOf(point.date))} ${round(yOf(point.close))}`).join(' ')
  const area = closes.length
    ? `${path} L ${round(xOf(closes[closes.length - 1].date))} ${bottom} L ${round(xOf(closes[0].date))} ${bottom} Z`
    : ''

  const events: PlacedEvent[] = inWindow.map((event, index) => {
    const bar = event.state === 'out' ? markerBarIndex(closes, event.date) : null
    return {
      ...event,
      x: round(xs[index]),
      passedX: event.passed && event.passed >= start && event.passed <= end ? round(xOf(event.passed)) : null,
      level: Math.min(lanes - 1, levels[index]),
      y: bar === null ? null : round(yOf(prices[bar])),
    }
  })

  // A tick on the first of each month, thinned so labels keep about 70 units apart.
  const ticks: TimelineGeometry['ticks'] = []
  const first = new Date(t0)
  let cursor = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1)
  const every = Math.max(1, Math.ceil(70 / ((30 * DAY_MS) / span * (width - edge * 2))))
  let count = 0
  while (cursor <= toTime(end)) {
    const date = new Date(cursor)
    if (count % every === 0) {
      const month = date.getUTCMonth()
      ticks.push({ x: round(xOf(toDate(cursor))), label: month === 0 ? String(date.getUTCFullYear()) : MONTHS[month] })
    }
    count += 1
    cursor = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  }

  return {
    width,
    height,
    plotTop,
    lanes,
    start,
    end,
    today,
    todayX: round(xOf(today)),
    todayOnLeft: width - xOf(today) < input.gap * 2.75,
    line: path,
    area,
    low,
    high,
    events,
    ticks,
  }
}

/** The y of an event's marker dot, in its lane above the price area. */
export function laneY(geometry: TimelineGeometry, level: number): number {
  const laneHeight = (geometry.plotTop - 8) / geometry.lanes
  return geometry.plotTop - 8 - laneHeight * (level + 0.5)
}
