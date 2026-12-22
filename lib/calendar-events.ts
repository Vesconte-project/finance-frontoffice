import 'server-only'

import { fetchBackendJson } from './backend'
import { eventCategory, monthBounds, shiftDay, type CalendarCategory, type CalendarEvent } from './calendar-model'
import { marketLimitNotice, type MarketLimitNotice } from './market-limit'

type PublicRow = {
  domain: string
  eventId: string | null
  symbol: string | null
  eventType: string
  title: string
  occursAt: string | null
  occursAtRole: string
  source: string | null
  marketCapUsd?: number | null
  sector?: string | null
  epsEstimate?: number | null
  epsActual?: number | null
  cashAmount?: number | null
  currency?: string | null
}

type PublicCalendarPayload = {
  available: boolean
  reason: string | null
  unavailableDomains: string[]
  truncated: boolean
  rows: PublicRow[]
}

export type CalendarResult = {
  /** False when the read failed: never to be shown as a week without events. */
  available: boolean
  /** The reader's own limit was reached (429): it says when, and is no fault. */
  limit: MarketLimitNotice | null
  unavailableDomains: string[]
  /** More events exist than one read returns. */
  truncated: boolean
  events: CalendarEvent[]
}

type Range = { start: string; end: string }

export async function getPublicCalendar(month: string, category: CalendarCategory, symbol?: string): Promise<CalendarResult> {
  return getPublicCalendarRange(monthBounds(month), category, symbol)
}

const number = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null

export async function getPublicCalendarRange({ start, end }: Range, category: CalendarCategory, symbol?: string): Promise<CalendarResult> {
  const params = new URLSearchParams({ startDate: start, endDate: end, category })
  if (symbol && category !== 'macro') params.set('symbol', symbol)
  try {
    const payload = await fetchBackendJson<PublicCalendarPayload>(`/v1/calendar?${params}`, {
      context: `site.calendar.${category}`,
      init: { cache: 'no-store', next: { revalidate: 300 } },
    })
    return {
      available: payload.available,
      limit: null,
      unavailableDomains: payload.unavailableDomains ?? [],
      truncated: Boolean(payload.truncated),
      events: (payload.rows ?? []).flatMap((row) => {
        if (!row.occursAt || !/^\d{4}-\d{2}-\d{2}/.test(row.occursAt)) return []
        // Splits stay on the company's own Events tab; unknown domains are left out.
        const category = eventCategory(row.domain, row.eventType, row.title)
        if (category === null || category === 'company') return []
        return [{
          id: `${row.domain}:${row.eventId ?? `${row.symbol ?? 'market'}:${row.title}:${row.occursAt}`}`,
          date: row.occursAt.slice(0, 10),
          title: row.title,
          category,
          symbol: row.symbol,
          source: row.source,
          detail: row.domain === 'economicReleases' ? 'Scheduled release · UTC' : null,
          marketCapUsd: number(row.marketCapUsd),
          sector: typeof row.sector === 'string' ? row.sector : null,
          epsEstimate: number(row.epsEstimate),
          epsActual: number(row.epsActual),
          cashAmount: number(row.cashAmount),
          currency: row.currency ?? null,
        }]
      }),
    }
  } catch (error) {
    console.error('[calendar] events unavailable', { start, end, category, message: error instanceof Error ? error.message : String(error) })
    return { available: false, limit: marketLimitNotice(error), unavailableDomains: [], truncated: false, events: [] }
  }
}

/**
 * Every event of a range. One read returns 500 events at most and keeps the latest, so a full
 * week would lose its first days; a cut read is repeated in two halves until each fits.
 */
export async function getWholeCalendarRange(range: Range, category: CalendarCategory): Promise<CalendarResult> {
  const read = await getPublicCalendarRange(range, category)
  const days = Math.round((Date.parse(range.end) - Date.parse(range.start)) / 86_400_000)
  if (!read.truncated || days < 1) return read
  const middle = shiftDay(range.start, Math.floor(days / 2))
  const [first, second] = await Promise.all([
    getWholeCalendarRange({ start: range.start, end: middle }, category),
    getWholeCalendarRange({ start: shiftDay(middle, 1), end: range.end }, category),
  ])
  // A half that failed leaves the first read, still marked as cut.
  if (!first.available || !second.available) return read
  return {
    available: true,
    limit: null,
    unavailableDomains: [...new Set([...first.unavailableDomains, ...second.unavailableDomains])],
    truncated: first.truncated || second.truncated,
    events: [...first.events, ...second.events],
  }
}
