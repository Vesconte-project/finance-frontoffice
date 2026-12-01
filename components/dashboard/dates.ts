/**
 * Dates on the personal pages, one format everywhere: the day as `Nov 27`,
 * and where a time shows, `Nov 27, 14:12 UTC`. Calendar days (`2026-11-27`) are read as UTC
 * days so they never move with the reader's time zone; timestamps are shown in
 * UTC with the zone named, so server and browser render the same text.
 */

function parse(value: string): Date | null {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value
  const time = Date.parse(day)
  return Number.isFinite(time) ? new Date(time) : null
}

/** `Nov 27`, or `Nov 27, 2025` outside the current year. */
export function formatDay(value: string, now: Date = new Date()): string | null {
  const date = parse(value)
  if (!date) return null
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear()
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  })
}

/**
 * The same day, with its UTC time: `Nov 28, 14:12 UTC`, or
 * `Nov 28, 2025, 14:12 UTC` outside the current year.
 */
export function formatMoment(value: string, now: Date = new Date()): string | null {
  const date = parse(value)
  const day = formatDay(value, now)
  if (!date || !day) return null
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
  return `${day}, ${time} UTC`
}
