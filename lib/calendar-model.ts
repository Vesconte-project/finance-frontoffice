import { formatDayMonthRange, formatDayRange, formatFullDay, formatWeekday } from './format-date'
import type { When, WhenKind } from './when'

export type CalendarCategory = 'all' | 'earnings' | 'dividends' | 'macro'

/** Where an event is listed: a category of the calendar, or a company's own page alone (a split). */
export type EventCategory = Exclude<CalendarCategory, 'all'> | 'company'

export type CalendarEvent = {
  id: string
  date: string
  title: string
  category: Exclude<CalendarCategory, 'all'>
  symbol: string | null
  source: string | null
  kind: WhenKind
  /** The name of its kind, as the backend serves it. */
  kindName: string
  when: When
  /** The month of a release already had its first figure: this one brings the full ones. */
  again: boolean
  /** The company's market value in USD, rounded; null when it is not known. */
  marketCapUsd?: number | null
  /** Earnings per share, as published: the source names no currency for it. */
  epsEstimate?: number | null
  epsActual?: number | null
  /** The company's sector as stored, null when it has none. */
  sector?: string | null
  /** A dividend's cash per share and the currency it is paid in. */
  cashAmount?: number | null
  currency?: string | null
}

export const CALENDAR_CATEGORIES: Array<{ key: CalendarCategory; label: string }> = [
  { key: 'all', label: 'All events' },
  { key: 'earnings', label: 'Earnings' },
  { key: 'dividends', label: 'Dividends' },
  { key: 'macro', label: 'Economy' },
]

export function calendarMonth(raw: string | null | undefined, fallback = new Date()): string {
  if (raw && /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(raw)) return raw
  return fallback.toISOString().slice(0, 7)
}

export function calendarDay(raw: string | null | undefined, month: string): string | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || !raw.startsWith(`${month}-`)) return null
  const parsed = new Date(`${raw}T12:00:00Z`)
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === raw ? raw : null
}

export function shiftMonth(month: string, shift: number): string {
  const [year, number] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + shift, 1)).toISOString().slice(0, 7)
}

export function monthBounds(month: string): { start: string; end: string } {
  const [year, number] = month.split('-').map(Number)
  return {
    start: `${month}-01`,
    end: new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10),
  }
}

const KIND_OF: Partial<Record<string, WhenKind>> = { earningsEvents: 'results', economicReleases: 'release', centralBankMeetings: 'meeting' }
/** The kind of an event from the domains the site reads; null for any other domain, which is left out. */
export function eventKind(domain: string, type: string, title: string): WhenKind | null {
  if (domain === 'corporateActions') return /dividend|distribution/.test(`${type} ${title}`.toLowerCase()) ? 'ex_dividend' : 'split'
  return KIND_OF[domain] ?? null
}

/** Splits stay on the company's own page. */
export const eventCategory = (kind: WhenKind): EventCategory => (kind === 'results' ? 'earnings' : kind === 'ex_dividend' ? 'dividends' : kind === 'release' || kind === 'meeting' ? 'macro' : 'company')

/** `Nov 28, 2026`, or `Saturday, Nov 28, 2026` with the weekday. */
export function humanDate(date: string, weekday = false): string {
  const day = date.slice(0, 10)
  const text = formatFullDay(day) ?? day
  return weekday ? `${formatWeekday(day, 'long') ?? ''}, ${text}` : text
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

function validDay(raw: string | null | undefined): string | null {
  if (!raw || !ISO_DAY.test(raw)) return null
  const parsed = new Date(`${raw}T12:00:00Z`)
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === raw ? raw : null
}

export function shiftDay(date: string, days: number): string {
  const parsed = new Date(`${date}T12:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

/** The Monday of the week holding `date` (weeks run Monday to Sunday, in UTC like the rest of the calendar). */
export function weekStart(date: string): string {
  const offset = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7
  return shiftDay(date, -offset)
}

export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDay(monday, index))
}

export type CalendarView = 'week' | 'month'

export type CalendarWindow = {
  view: CalendarView
  /** Monday of the week shown, or of the week holding the selected day in the month view. */
  week: string
  month: string
  start: string
  end: string
  thisWeek: string

}

export type CalendarHorizon = { first: string; last: string; firstWeek: string; lastWeek: string; firstMonth: string; lastMonth: string }

/**
 * How far the calendar goes: a year either way, a day inside the API's own limit. Only weeks and
 * months wholly inside it are shown, because a day that was never read would look like an empty one.
 */
export function calendarHorizon(today: string): CalendarHorizon {
  const first = shiftDay(today, -364), last = shiftDay(today, 364)
  const firstWeek = weekStart(shiftDay(first, 6)), lastWeek = shiftDay(weekStart(shiftDay(last, 1)), -7)
  // A month's days open in their weeks, so its first and last weeks count too.
  let firstMonth = first.slice(0, 7), lastMonth = last.slice(0, 7)
  while (weekStart(monthBounds(firstMonth).start) < firstWeek) firstMonth = shiftMonth(firstMonth, 1)
  while (weekStart(monthBounds(lastMonth).end) > lastWeek) lastMonth = shiftMonth(lastMonth, -1)
  return { first, last, firstWeek, lastWeek, firstMonth, lastMonth }
}

const between = (value: string, low: string, high: string) => value < low ? low : value > high ? high : value

/** Public week/month windows. An address outside the horizon opens on its edge. */
export function resolveCalendarWindow({ view, week, month, day, today }: {
  view?: string | null
  week?: string | null
  month?: string | null
  day?: string | null
  today: string
}): CalendarWindow {
  const thisWeek = weekStart(today)
  const resolvedView: CalendarView = view === 'month' ? 'month' : 'week'
  const anchor = validDay(week) ?? validDay(day)
  const { firstWeek, lastWeek, firstMonth, lastMonth } = calendarHorizon(today)
  const shownWeek = anchor ? between(weekStart(anchor), firstWeek, lastWeek) : thisWeek
  if (resolvedView === 'month') {
    const shownMonth = between(calendarMonth(month, new Date(`${today}T12:00:00Z`)), firstMonth, lastMonth)
    const bounds = monthBounds(shownMonth)
    return { view: 'month', week: shownWeek, month: shownMonth, ...bounds, thisWeek }
  }
  return {
    view: 'week',
    week: shownWeek,
    month: shownWeek.slice(0, 7),
    start: shownWeek,
    end: shiftDay(shownWeek, 6),
    thisWeek,
  }
}

/** `Nov 2 – 8` this year, `Nov 2 – 8, 2025` outside it. */
export function humanWeek(monday: string, today?: string): string {
  const sunday = shiftDay(monday, 6)
  const year = today?.slice(0, 4)
  return (year === monday.slice(0, 4) && year === sunday.slice(0, 4) ? formatDayMonthRange(monday, sunday) : formatDayRange(monday, sunday)) ?? monday
}

export function calendarHref({ category, view, week, month, day, focus = {} }: {
  category: CalendarCategory
  view: CalendarView
  week?: string | null
  month?: string | null
  day?: string | null
  focus?: CalendarFocusQuery
}): string {
  const path = `/calendar${category === 'all' ? '' : `/${category}`}`
  const params = new URLSearchParams(focusParams(focus))
  if (view === 'month') {
    params.set('view', 'month')
    if (month) params.set('month', month)
    if (day) params.set('day', day)
  } else {
    if (week) params.set('week', week)
    if (day) params.set('day', day)
  }
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

/** Narrowing the calendar to some companies: the reader's watchlist, or a company and what surrounds it in the atlas. */
export type CalendarFocusQuery = { list?: 'watchlist'; around?: string; sector?: SectorKey }

export function calendarFocus(raw: { list?: string | null; around?: string | null; sector?: string | null }): CalendarFocusQuery {
  const sector = CALENDAR_SECTORS.find((item) => item.key === raw.sector)?.key
  const withSector = sector ? { sector } : {}
  if (raw.list === 'watchlist') return { list: 'watchlist', ...withSector }
  const around = typeof raw.around === 'string' ? raw.around.trim().toUpperCase() : ''
  return /^[A-Z0-9][A-Z0-9.\-]{0,14}$/.test(around) ? { around, ...withSector } : withSector
}

export function focusParams(focus: CalendarFocusQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (focus.list) params.list = focus.list
  else if (focus.around) params.around = focus.around
  if (focus.sector) params.sector = focus.sector
  return params
}

/**
 * Keep company events for the given symbols. Events without a company (economic
 * releases) stay: they bear on every company in the selection.
 */
export function keepCompanies<T extends { symbol: string | null }>(events: T[], symbols: Set<string> | null): T[] {
  if (!symbols) return events
  return events.filter((event) => !event.symbol || symbols.has(event.symbol.toUpperCase()))
}

/** The colour families of the calendar: a company's sector, gathered into six so each colour stays easy to tell apart. */
export type SectorKey = 'tech' | 'health' | 'finance' | 'consumer' | 'industry' | 'resources'

export const CALENDAR_SECTORS: Array<{ key: SectorKey; label: string; includes: readonly string[] }> = [
  { key: 'tech', label: 'Tech', includes: ['technology', 'communication services'] },
  { key: 'health', label: 'Health', includes: ['healthcare'] },
  { key: 'finance', label: 'Finance', includes: ['financial services', 'real estate'] },
  { key: 'consumer', label: 'Consumer', includes: ['consumer cyclical', 'consumer defensive'] },
  { key: 'industry', label: 'Industry', includes: ['industrials'] },
  { key: 'resources', label: 'Resources', includes: ['energy', 'basic materials', 'utilities'] },
]

/** The family of a stored sector; null when the company has none, which is drawn neutral. */
export function sectorKey(sector: string | null | undefined): SectorKey | null {
  const name = sector?.trim().toLowerCase()
  return name ? CALENDAR_SECTORS.find((item) => item.includes.includes(name))?.key ?? null : null
}

/** Keep the companies of one family. Releases have no sector and step aside. */
export function keepSector<T extends { sector?: string | null }>(events: T[], key: SectorKey | null | undefined): T[] {
  return key ? events.filter((event) => sectorKey(event.sector) === key) : events
}
