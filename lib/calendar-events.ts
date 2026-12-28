import 'server-only'

import { fetchBackendJson } from './backend'
import { calendarHorizon, eventCategory, eventKind, shiftDay, weekStart, type CalendarCategory, type CalendarEvent } from './calendar-model'
import { marketLimitNotice, type MarketLimitNotice } from './market-limit'
import { KIND_NAME, whenOf } from './when'

type PublicRow = {
  domain: string
  eventId: string | null
  symbol: string | null
  eventType: string
  title: string
  occursAt: string | null
  occursAtRole: string
  source: string | null
  kindName?: string
  when?: unknown
  again?: boolean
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
  /** The types whose source did not answer: missing, which is not the same as none. */
  missingKinds: CalendarCategory[]
  /** More events exist than one read returns. */
  truncated: boolean
  events: CalendarEvent[]
}

/** The most events one read returns. A read this long is cut even when the API does not say so (ENG-1372). */
export const READ_LIMIT = 500

const DOMAIN_KIND: Record<string, CalendarCategory> = { earningsEvents: 'earnings', corporateActions: 'dividends', economicReleases: 'macro', centralBankMeetings: 'macro' }

type Range = { start: string; end: string }

const number = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null

async function readRange({ start, end }: Range, category: CalendarCategory, today: string): Promise<CalendarResult> {
  const params = new URLSearchParams({ startDate: start, endDate: end, category })
  try {
    const payload = await fetchBackendJson<PublicCalendarPayload>(`/v1/calendar?${params}`, {
      context: `site.calendar.${category}`,
      init: { cache: 'no-store', next: { revalidate: 300 } },
    })
    return {
      available: payload.available,
      limit: null,
      missingKinds: (payload.unavailableDomains ?? []).flatMap((domain) => DOMAIN_KIND[domain] ?? []),
      truncated: Boolean(payload.truncated) || (payload.rows ?? []).length >= READ_LIMIT,
      events: (payload.rows ?? []).flatMap((row) => {
        if (!row.occursAt || !/^\d{4}-\d{2}-\d{2}/.test(row.occursAt)) return []
        // Splits stay on the company's own Events tab; unknown domains are left out.
        const kind = eventKind(row.domain, row.eventType, row.title), category = kind && eventCategory(kind)
        if (!kind || !category || category === 'company') return []
        const day = row.occursAt.slice(0, 10)
        // The event is not lost with a block that cannot be read: its day is known all the same.
        const when = whenOf(row, kind, day, today) ?? whenOf({}, kind, day, today)
        if (!when) return []
        return [{
          id: `${row.domain}:${row.eventId ?? `${row.symbol ?? 'market'}:${row.title}:${row.occursAt}`}`,
          date: when.day,
          title: row.title,
          category,
          symbol: row.symbol,
          source: row.source,
          kind,
          kindName: row.kindName ?? KIND_NAME[kind],
          when,
          again: row.again === true,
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
    return { available: false, limit: marketLimitNotice(error), missingKinds: [], truncated: false, events: [] }
  }
}

/** A cut range in parts: its weeks when it holds more than one, else two halves. */
function parts({ start, end }: Range): Range[] {
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000)
  if (days < 1) return []
  if (weekStart(start) === weekStart(end)) {
    const middle = shiftDay(start, Math.floor(days / 2))
    return [{ start, end: middle }, { start: shiftDay(middle, 1), end }]
  }
  const weeks: Range[] = []
  for (let from = start; from <= end; from = shiftDay(weekStart(from), 7)) {
    const sunday = shiftDay(weekStart(from), 6)
    weeks.push({ start: from, end: sunday < end ? sunday : end })
  }
  return weeks
}

async function readWhole(range: Range, category: CalendarCategory, today: string): Promise<CalendarResult> {
  const read = await readRange(range, category, today)
  const pieces = read.truncated ? parts(range) : []
  if (!pieces.length) return read
  const results = await Promise.all(pieces.map((piece) => readWhole(piece, category, today)))
  // A part that failed leaves the first read, still marked as cut.
  if (results.some((result) => !result.available)) return read
  return {
    available: true,
    limit: null,
    missingKinds: [...new Set(results.flatMap((result) => result.missingKinds))],
    truncated: results.some((result) => result.truncated),
    events: results.flatMap((result) => result.events),
  }
}

/**
 * Every event of a range. One read returns 500 events at most, so a full week or month would
 * lose its first days; a cut read is repeated in smaller parts until each fits. Days further
 * than the API serves are not asked for.
 */
export async function getWholeCalendarRange({ start, end }: Range, category: CalendarCategory, today = new Date().toISOString().slice(0, 10)): Promise<CalendarResult> {
  const { first, last } = calendarHorizon(today)
  return readWhole({ start: start < first ? first : start, end: end > last ? last : end }, category, today)
}
