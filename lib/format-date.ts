/**
 * Every date the site shows, in one format (founder decision FV-20, 2026-12-01):
 * month first, English month names, always in UTC.
 *
 * - `formatFullDay`  `Nov 28, 2026`; `formatFullDayPt` `28 de novembro de 2026`, for the Portuguese legal documents only
 * - `formatDay`      `Nov 28` in the current year, `Nov 28, 2025` outside it
 * - `formatDayMonth` `Nov 28`, for a surface that already omits the year (inside a dated group)
 * - `formatMoment`   `Nov 28, 14:12 UTC` (24-hour clock, zone named)
 * - `formatMonth`    `Nov 2026`; `formatQuarter` `Q2 2026`
 * - `formatTime`     `14:12 UTC`; `formatClock` `14:12` where the surface names the zone once
 * - compact chart ticks: `formatMonthTick` (`Nov`), `formatMonthYearTick` (`Nov '26`), `formatYearTick` (`2026`)
 *
 * Calendar days (`2026-11-28`) are read as UTC days, so they never move with the reader's
 * time zone; instants are shown in UTC, so the server and the browser render the same text.
 * No other file formats a date: `tests/format-guard.test.ts` fails on `toLocaleDateString`,
 * `Intl.DateTimeFormat` and the like anywhere else. Reading dates in the reader's own locale
 * and language is not built and needs a founder decision; it would change this module, not
 * its callers.
 */

export type DateInput = string | number | Date

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const

const DAY = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-\d{2}$/
const QUARTER = /^(\d{4})-Q([1-4])$/

/** The instant a value names, or null. A calendar day, month, quarter (`2026-Q2`) or year is the UTC midnight it starts at. */
export function parseDate(value: DateInput | null | undefined): Date | null {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value : null
  if (typeof value === 'number') return Number.isFinite(value) ? new Date(value) : null
  const text = value.trim()
  if (!text) return null
  const quarter = QUARTER.exec(text)
  if (quarter) return new Date(Date.UTC(Number(quarter[1]), Number(quarter[2]) * 3 - 3, 1))
  const iso = DAY.test(text) ? `${text}T00:00:00Z` : MONTH.test(text) ? `${text}-01T00:00:00Z` : text
  const time = Date.parse(iso)
  return Number.isFinite(time) ? new Date(time) : null
}

const two = (n: number) => String(n).padStart(2, '0')
const monthDay = (date: Date) => `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`

/** `Nov 28, 2026`. */
export function formatFullDay(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? `${monthDay(date)}, ${date.getUTCFullYear()}` : null
}

const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const

/** `28 de novembro de 2026`. Only for a text written in Portuguese: the legal documents. */
export function formatFullDayPt(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? `${date.getUTCDate()} de ${MONTHS_PT[date.getUTCMonth()]} de ${date.getUTCFullYear()}` : null
}

/** `Nov 28` in the current UTC year, `Nov 28, 2025` outside it. */
export function formatDay(value: DateInput | null | undefined, now: Date = new Date()): string | null {
  const date = parseDate(value)
  if (!date) return null
  return date.getUTCFullYear() === now.getUTCFullYear() ? monthDay(date) : `${monthDay(date)}, ${date.getUTCFullYear()}`
}

/** `Nov 28`, always without the year: only where the surface already gives it. */
export function formatDayMonth(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? monthDay(date) : null
}

/** `14:12 UTC`. */
export function formatTime(value: DateInput | null | undefined): string | null {
  const clock = formatClock(value)
  return clock ? `${clock} UTC` : null
}

/** `14:12`, in UTC: only on a surface that names the zone once ("Times in UTC"). */
export function formatClock(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}` : null
}

/** `Nov 28, 14:12 UTC`, or `Nov 28, 2025, 14:12 UTC` outside the current year. */
export function formatMoment(value: DateInput | null | undefined, now: Date = new Date()): string | null {
  const day = formatDay(value, now)
  const time = formatTime(value)
  return day && time ? `${day}, ${time}` : null
}

/** `Nov 28, 2026, 14:12 UTC`, whatever the year. */
export function formatFullMoment(value: DateInput | null | undefined): string | null {
  const day = formatFullDay(value)
  const time = formatTime(value)
  return day && time ? `${day}, ${time}` : null
}

/** `Nov 2026`. */
export function formatMonth(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}` : null
}

/** `Q2 2026`. */
export function formatQuarter(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? `Q${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}` : null
}

/** `Mon`, or `Monday` with `long`. */
export function formatWeekday(value: DateInput | null | undefined, width: 'short' | 'long' = 'short'): string | null {
  const date = parseDate(value)
  if (!date) return null
  return (width === 'long' ? WEEKDAYS_LONG : WEEKDAYS_SHORT)[date.getUTCDay()]
}

/** `Mon, Nov 28`: a day in a list that is already grouped by year. */
export function formatWeekdayDay(value: DateInput | null | undefined): string | null {
  const weekday = formatWeekday(value)
  const day = formatDayMonth(value)
  return weekday && day ? `${weekday}, ${day}` : null
}

/** `Nov 24 – 30, 2026`, `Nov 24 – Dec 1, 2026` or `Dec 29, 2025 – Jan 4, 2026`. */
export function formatDayRange(start: DateInput, end: DateInput): string | null {
  const from = parseDate(start)
  const to = parseDate(end)
  if (!from || !to) return null
  const sameYear = from.getUTCFullYear() === to.getUTCFullYear()
  const sameMonth = sameYear && from.getUTCMonth() === to.getUTCMonth()
  const head = sameYear ? monthDay(from) : `${monthDay(from)}, ${from.getUTCFullYear()}`
  const tail = sameMonth ? String(to.getUTCDate()) : monthDay(to)
  return `${head} – ${tail}, ${to.getUTCFullYear()}`
}

/** `Nov 24 – 30` or `Nov 24 – Dec 1`, without the year: only for a range inside the current one. */
export function formatDayMonthRange(start: DateInput, end: DateInput): string | null {
  const from = parseDate(start)
  const to = parseDate(end)
  if (!from || !to) return null
  return `${monthDay(from)} – ${from.getUTCMonth() === to.getUTCMonth() ? to.getUTCDate() : monthDay(to)}`
}

/** A compact month tick for a chart axis: `Nov`. */
export function formatMonthTick(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? MONTHS[date.getUTCMonth()] : null
}

/** A compact month tick that names its year: `Nov '26` (never `Nov 26`, which reads as a day). */
export function formatMonthYearTick(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? `${MONTHS[date.getUTCMonth()]} '${String(date.getUTCFullYear()).slice(2)}` : null
}

/** A year tick: `2026`. */
export function formatYearTick(value: DateInput | null | undefined): string | null {
  const date = parseDate(value)
  return date ? String(date.getUTCFullYear()) : null
}

/** The instant of a clock time on a day in a named zone (`2027-01-06`, `11:00`, `Europe/Luxembourg`), as ISO in UTC. Null for a zone nobody knows. */
export function instantIn(day: string, clock: string, zone: string): string | null {
  const wanted = Date.parse(`${day}T${clock}:00Z`)
  if (!Number.isFinite(wanted)) return null
  try {
    const format = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    /** What a clock in the zone shows at an instant, read as if it were UTC. */
    const shown = (time: number) => {
      const part = Object.fromEntries(format.formatToParts(time).map(({ type, value }) => [type, Number(value)]))
      return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute)
    }
    // Asked twice: the first guess can fall on the other side of a change of the clocks.
    const guess = wanted - (shown(wanted) - wanted)
    return new Date(guess - (shown(guess) - wanted)).toISOString()
  } catch { return null }
}

/** The day that a calendar in a zone shows at an instant. Null for a zone that does not exist. */
export function dayIn(instant: Date, zone: string): string | null {
  try {
    const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(instant).map(({ type, value }) => [type, value]))
    return `${part.year}-${part.month}-${part.day}`
  } catch { return null }
}

/** The place a zone is named after: `New York`. */
export const timeZonePlace = (zone: string): string => zone.split('/').at(-1)!.replaceAll('_', ' ')
