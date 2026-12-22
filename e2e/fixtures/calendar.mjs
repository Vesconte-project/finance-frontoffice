/**
 * Synthetic public calendar for browser QA. Symbols come from the market atlas
 * fixture so the ticker index names them; nothing here is a real schedule.
 */
import { tickerIndexFixture } from './market-atlas.mjs'

const EMPTY = { marketCapUsd: null, epsEstimate: null, epsActual: null, cashAmount: null, currency: null, sector: null }
const SECTORS = ['Technology', 'Healthcare', 'Energy', 'Industrials', null]

function shift(date, days) {
  const parsed = new Date(`${date}T12:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

/** Weeks with a fixed behaviour: one whose read fails, and one with more events than a read returns. */
export const FAILED_WEEK = '2026-01-05'
export const FULL_WEEK = '2026-01-12'
const READ_LIMIT = 500

export function calendarFails(startDate) {
  return startDate === FAILED_WEEK
}

export function calendarFixture(startDate, endDate, category = 'all') {
  const symbols = tickerIndexFixture().items.map((item) => item.symbol)
  const rows = []
  const span = Math.round((Date.parse(`${endDate}T12:00:00Z`) - Date.parse(`${startDate}T12:00:00Z`)) / 86_400_000)
  for (let offset = 0; offset <= span; offset += 1) {
    const date = shift(startDate, offset)
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay()
    if (weekday === 0 || weekday === 6) continue
    // One busy day a week, the rest light, so the board shows both.
    const full = date >= FULL_WEEK && date < shift(FULL_WEEK, 7)
    if (full) {
      for (let index = 0; index < 160; index += 1) rows.push({ ...EMPTY, domain: 'earningsEvents', eventId: `fx-f-${date}-${index}`, symbol: `FULL${index}`, eventType: 'earnings', title: 'Earnings 2026Q3 estimated', occursAt: date, occursAtRole: 'report_date', source: 'fixture', marketCapUsd: 3e11 / (index + 1) })
      continue
    }
    const count = weekday === 3 ? Math.min(24, symbols.length) : weekday === 1 ? 0 : 2 + (offset % 3)
    for (let index = 0; index < count; index += 1) {
      const symbol = symbols[(offset * 5 + index) % symbols.length]
      rows.push({ ...EMPTY, domain: 'earningsEvents', eventId: `fx-e-${date}-${symbol}`, symbol, eventType: 'earnings', title: 'Earnings 2026Q3 estimated', occursAt: date, occursAtRole: 'report_date', source: 'fixture', marketCapUsd: index % 5 === 4 ? null : 4e11 / (index + 1) ** 2, epsEstimate: 1.25, sector: SECTORS[index % SECTORS.length] })
    }
    if (weekday === 2) rows.push({ ...EMPTY, domain: 'corporateActions', eventId: `fx-d-${date}`, symbol: symbols[offset % symbols.length], eventType: 'cash_dividend', title: 'cash_dividend ex-date', occursAt: date, occursAtRole: 'ex_date', source: 'fixture', marketCapUsd: 6e10, cashAmount: 0.42, currency: 'USD' })
    if (weekday === 4) rows.push({ ...EMPTY, domain: 'economicReleases', eventId: `fx-m-${date}`, symbol: null, eventType: 'release', title: 'Synthetic labour release', occursAt: `${date}T12:30:00Z`, occursAtRole: 'scheduled_release_timestamp_utc', source: 'fixture' })
  }
  const kind = (row) => row.domain === 'economicReleases' ? 'macro' : row.domain === 'earningsEvents' ? 'earnings' : 'dividends'
  const filtered = category === 'all' ? rows : rows.filter((row) => kind(row) === category)
  return { available: true, reason: null, unavailableDomains: [], truncated: filtered.length > READ_LIMIT, snapshotMode: 'latest', isPointInTime: false, count: Math.min(filtered.length, READ_LIMIT), rows: filtered.slice(-READ_LIMIT) }
}
