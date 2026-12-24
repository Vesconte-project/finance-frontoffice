import type { CityId } from './city'

/** The usual hours of each city's stock exchange, in minutes of its own day, Monday to Friday. In the order of the day. */
const HOURS: readonly { city: CityId; zone: string; opens: number; closes: number }[] = [
  { city: 'tokyo', zone: 'Asia/Tokyo', opens: 9 * 60, closes: 15 * 60 + 30 },
  { city: 'paris', zone: 'Europe/Paris', opens: 9 * 60, closes: 17 * 60 + 30 },
  { city: 'london', zone: 'Europe/London', opens: 8 * 60, closes: 16 * 60 + 30 },
  { city: 'new-york', zone: 'America/New_York', opens: 9 * 60 + 30, closes: 16 * 60 },
]

/** The four cities in the order the day reaches them. */
export const DAY: readonly CityId[] = HOURS.map(({ city }) => city)

const CLOCKS = new Map(HOURS.map(({ zone }) => [zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })]))

/** The minute of the day in that zone, or undefined on a Saturday or a Sunday. */
function minuteOfWorkingDay(at: Date, zone: string) {
  const part = Object.fromEntries(CLOCKS.get(zone)!.formatToParts(at).map(({ type, value }) => [type, value]))
  return part.weekday === 'Sat' || part.weekday === 'Sun' ? undefined : Number(part.hour) * 60 + Number(part.minute)
}

/** The city at work at that moment, the last to have begun. Paris and London begin together: Paris has the morning, until its noon, and London the rest. */
function atWork(at: Date): CityId | undefined {
  const open = HOURS.flatMap(({ city, zone, opens, closes }) => {
    const minute = minuteOfWorkingDay(at, zone)
    return minute !== undefined && minute >= opens && minute < closes ? [{ city, minute, since: minute - opens }] : []
  }).sort((a, b) => a.since - b.since)
  if (open.length > 1 && open[0].city === 'paris' && open[0].minute >= 12 * 60) return 'london'
  return open[0]?.city
}

const QUARTER = 15 * 60_000

/** The city whose exchange's usual weekday hours contain the moment; when there is none, the next to begin. Holidays are not known here, so no page may say that a market is open. */
export function cityOfTheHour(at: Date): CityId {
  // The longest wait, over a weekend, is under 300 quarters of an hour.
  for (let quarter = 0; quarter < 400; quarter++) {
    const city = atWork(new Date(at.getTime() + quarter * QUARTER))
    if (city) return city
  }
  return 'new-york'
}

/** The four cities in the order of the day, beginning with the city of the hour. */
export function citiesFrom(at: Date): CityId[] {
  const first = DAY.indexOf(cityOfTheHour(at))
  return [...DAY.slice(first), ...DAY.slice(0, first)]
}

/** The moment a page is asked for: now, or the one in `?at=2027-03-09T10:00Z`. */
export function momentOf(asked: string | string[] | undefined): Date {
  const at = typeof asked === 'string' ? new Date(asked) : new Date()
  return Number.isNaN(at.getTime()) ? new Date() : at
}
