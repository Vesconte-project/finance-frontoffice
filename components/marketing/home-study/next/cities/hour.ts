import type { CityId } from './city'

/** The usual hours of each city's stock exchange, in minutes of its own day. In the order in which the day reaches them. */
export const HOURS: Readonly<Record<CityId, { zone: string; opens: number; closes: number }>> = {
  tokyo: { zone: 'Asia/Tokyo', opens: 9 * 60, closes: 15 * 60 + 30 },
  seoul: { zone: 'Asia/Seoul', opens: 9 * 60, closes: 15 * 60 + 30 },
  'hong-kong': { zone: 'Asia/Hong_Kong', opens: 9 * 60 + 30, closes: 16 * 60 },
  singapore: { zone: 'Asia/Singapore', opens: 9 * 60, closes: 17 * 60 },
  'abu-dhabi': { zone: 'Asia/Dubai', opens: 10 * 60, closes: 14 * 60 + 45 },
  paris: { zone: 'Europe/Paris', opens: 9 * 60, closes: 17 * 60 + 30 },
  london: { zone: 'Europe/London', opens: 8 * 60, closes: 16 * 60 + 30 },
  // Its closing from November to March. While New York has its summer time São Paulo closes with it, an hour earlier.
  'sao-paulo': { zone: 'America/Sao_Paulo', opens: 10 * 60, closes: 18 * 60 },
  'new-york': { zone: 'America/New_York', opens: 9 * 60 + 30, closes: 16 * 60 },
}

/** Each day has one city from each of these, in turn. They only share the cities out over the hours: no page names them. */
const STRETCHES: readonly (readonly CityId[])[] = [['tokyo', 'seoul'], ['hong-kong', 'singapore', 'abu-dhabi'], ['paris', 'london'], ['sao-paulo', 'new-york']]

/** All the cities, in the order of the day. */
export const DAY: readonly CityId[] = STRETCHES.flat()

/** Monday, December 14, 2026, from which the atlas counts its weeks too (atlas/week.ts). The site's days are UTC days, and every city's hours lie within one. */
const FIRST = Date.UTC(2026, 11, 14)
const ONE_DAY = 24 * 60 * 60_000

/** The four cities of the day of that moment. */
function fourOf(at: number): CityId[] {
  const day = Math.floor((at - FIRST) / ONE_DAY)
  return STRETCHES.map((stretch) => stretch[((day % stretch.length) + stretch.length) % stretch.length])
}

const CLOCKS = new Map(Object.values(HOURS).map(({ zone }) => [zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })]))

function minuteIn(zone: string, at: number) {
  const part = Object.fromEntries(CLOCKS.get(zone)!.formatToParts(at).map(({ type, value }) => [type, value]))
  return Number(part.hour) * 60 + Number(part.minute)
}

const NOON = 12 * 60

/** Which of the four has the page: a city keeps it until its own noon, also when the next has begun; after that the last to have begun has it. */
function inItsHours(at: number): CityId | undefined {
  const begun = fourOf(at).flatMap((city) => {
    const { zone, opens, closes } = HOURS[city], minute = minuteIn(zone, at)
    return minute >= opens && minute < closes ? [{ city, minute, since: minute - opens }] : []
  }).sort((a, b) => b.since - a.since)
  return (begun.find(({ minute }) => minute < NOON) ?? begun.at(-1))?.city
}

const QUARTER = 15 * 60_000

/** The moment that decides the page: this one, or the quarter of an hour in which the next city begins, which late in the evening is one of the next day's four. */
function turn(at: Date) {
  const now = Math.floor(at.getTime() / 60_000) * 60_000
  for (let moment = now; moment < now + ONE_DAY; moment = (Math.floor(moment / QUARTER) + 1) * QUARTER) {
    const city = inItsHours(moment)
    if (city) return { city, moment }
  }
  return { city: fourOf(now)[0], moment: now }
}

/** The city whose exchange has its usual hours at that moment, or else the next to begin. Weekends and holidays are not told apart, so no page may say that a market is open. */
export function cityOfTheHour(at: Date): CityId {
  return turn(at).city
}

/** The four cities of the day, beginning with the city of the hour. */
export function citiesFrom(at: Date): CityId[] {
  const { city, moment } = turn(at)
  const four = fourOf(moment), first = four.indexOf(city)
  return [...four.slice(first), ...four.slice(0, first)]
}

/** The moment a page is asked for: now, or the one in `?at=2027-03-09T10:00Z`. */
export function momentOf(asked: string | string[] | undefined): Date {
  const at = typeof asked === 'string' ? new Date(asked) : new Date()
  return Number.isNaN(at.getTime()) ? new Date() : at
}

/** What `?city=` asks for, or null. */
export function cityFrom(value: unknown): CityId | null {
  return DAY.find((city) => city === value) ?? null
}
