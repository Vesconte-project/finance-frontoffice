/*
 * The two settings counted in calendar days, how long each step learns and how long each test is, and their words
 * (ENG-1522). The horizon and the embargo are trading days, and the platform's own labels say "252 days" of both.
 */

/** Calendar days in a year. History, learning window, test length and hold-out are all calendar time on the platform (`train` 365 = 1 year). */
export const CALENDAR_DAYS_PER_YEAR = 365

export const inCalendarDays = (setting: string): boolean => setting === 'train' || setting === 'test'

/** About how long that is, in the unit a person would say it in: weeks, months, then half years. Null under six weeks, where the days say it. */
export function aboutTime(days: number): string | null {
  if (!(days >= 42)) return null
  if (days < 90) return `about ${Math.round(days / 7)} weeks`
  if (days < 2 * CALENDAR_DAYS_PER_YEAR) return `about ${Math.round((days * 12) / CALENDAR_DAYS_PER_YEAR)} months`
  return `about ${Math.round((days * 2) / CALENDAR_DAYS_PER_YEAR) / 2} years`
}

/** "252 calendar days, about 8 months". */
export function calendarDaysText(days: number): string {
  const about = aboutTime(days)
  return `${days} calendar ${days === 1 ? 'day' : 'days'}${about ? `, ${about}` : ''}`
}

/** A label as the platform writes it: "252 days" of one of these settings in the words above, any other as served. */
export function servedSettingText(setting: string, label: string): string {
  const days = inCalendarDays(setting) ? /^(\d+) days?$/.exec(label) : null
  return days ? calendarDaysText(Number(days[1])) : label
}
