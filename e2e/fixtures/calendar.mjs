/**
 * Synthetic public calendar for browser QA. Symbols come from the market atlas
 * fixture so the ticker index names them; nothing here is a real schedule.
 */
import { instrumentIndexFixture } from './market-atlas.mjs'

const EMPTY = { marketCapUsd: null, epsEstimate: null, epsActual: null, cashAmount: null, currency: null, sector: null }
const SECTORS = ['Technology', 'Healthcare', 'Energy', 'Industrials', null]

function shift(date, days) {
  const parsed = new Date(`${date}T12:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

/** The Monday of the week holding the 12th, some months ahead: whole inside its month, and never past what the calendar serves. */
function midMonth(ahead) {
  const now = new Date()
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + ahead, 12, 12))
  return shift(day.toISOString().slice(0, 10), -((day.getUTCDay() + 6) % 7))
}

/** Weeks with a fixed behaviour: one whose read fails, one with more events than a read returns, and one read without its releases and cut short. */
export const FULL_WEEK = midMonth(2)
export const FAILED_WEEK = midMonth(3)
export const CUT_WEEK = midMonth(4)
// As the API does: a read holds this many events, keeps the latest, and may not say it was cut (ENG-1372).
const READ_LIMIT = 500

export function calendarFails(startDate) {
  return startDate === FAILED_WEEK
}

export function calendarFixture(startDate, endDate, category = 'all') {
  const symbols = instrumentIndexFixture().items.map((item) => item.id)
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
  const cut = startDate >= CUT_WEEK && endDate < shift(CUT_WEEK, 7)
  const filtered = rows.filter((row) => (category === 'all' || kind(row) === category) && !(cut && kind(row) === 'macro'))
  return { available: true, reason: null, unavailableDomains: cut ? ['economicReleases'] : [], truncated: cut, snapshotMode: 'latest', isPointInTime: false, count: Math.min(filtered.length, READ_LIMIT), rows: filtered.slice(-READ_LIMIT) }
}
