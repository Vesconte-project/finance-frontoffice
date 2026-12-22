import { formatDayMonthRange, formatDayRange, formatFullDay, formatWeekday } from './format-date'
export type CalendarCategory = 'all' | 'earnings' | 'dividends' | 'macro'

/** What an event is: a calendar category, or a company event (a split) that only the company's own page shows. */
export type EventKind = Exclude<CalendarCategory, 'all'> | 'company'

export type CalendarEvent = {
  id: string
  date: string
  title: string
  category: Exclude<CalendarCategory, 'all'>
  symbol: string | null
  source: string | null
  detail: string | null
  /** The company's market value in USD, rounded; null when it is not known. */
  marketCapUsd?: number | null
  /** Earnings per share, as published: the source names no currency for it. */
  epsEstimate?: number | null
  epsActual?: number | null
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

/** The kind of an event from the domains the site reads; null for any other domain, which is left out. */
export function eventCategory(domain: string, type: string, title: string): EventKind | null {
  if (domain === 'economicReleases') return 'macro'
  if (domain === 'earningsEvents') return 'earnings'
  if (domain === 'corporateActions') return /dividend|distribution/.test(`${type} ${title}`.toLowerCase()) ? 'dividends' : 'company'
  return null
}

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

/** Public week/month windows; the backend enforces the shared configured horizon. */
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
  const shownWeek = anchor ? weekStart(anchor) : thisWeek
  if (resolvedView === 'month') {
    const shownMonth = calendarMonth(month, new Date(`${today}T12:00:00Z`))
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

/** Event wording from the source, readable: `cash_dividend ex-date` → `Cash dividend ex-date`. */
export function readableTitle(title: string): string {
  const spaced = title.replaceAll('_', ' ').replace(/\s+/g, ' ').trim()
  return spaced ? spaced[0].toUpperCase() + spaced.slice(1) : spaced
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
export type CalendarFocusQuery = { list?: 'watchlist'; around?: string; sector?: string }

export function calendarFocus(raw: { list?: string | null; around?: string | null; sector?: string | null }): CalendarFocusQuery {
  const sector = calendarSector(raw.sector)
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

export function calendarSector(raw: string | null | undefined): string | null {
  const sector = typeof raw === 'string' ? raw.trim() : ''
  return sector && sector.length <= 60 && /^[\p{L}\p{N} &,.'/-]+$/u.test(sector) ? sector : null
}

/** Sectors present among the window's company events, busiest first. */
export function sectorCounts(events: Array<{ symbol: string | null }>, sectors: Map<string, string>): Array<{ sector: string; count: number }> {
  const counts = new Map<string, number>()
  for (const event of events) {
    const sector = event.symbol ? sectors.get(event.symbol.toUpperCase()) : undefined
    if (sector) counts.set(sector, (counts.get(sector) ?? 0) + 1)
  }
  return [...counts].map(([sector, count]) => ({ sector, count })).sort((a, b) => b.count - a.count || a.sector.localeCompare(b.sector))
}

/** Keep company events in one sector; economic releases stay. */
export function keepSector<T extends { symbol: string | null }>(events: T[], sector: string | null, sectors: Map<string, string> | null): T[] {
  if (!sector || !sectors) return events
  return events.filter((event) => !event.symbol || sectors.get(event.symbol.toUpperCase()) === sector)
}
