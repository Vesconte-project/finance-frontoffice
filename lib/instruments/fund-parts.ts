import 'server-only'
import type { Filing } from '../../components/stocks/events/FilingsList'
import { getAtlasCompany, getAtlasOverview } from '../atlas'
import { zoneHues } from '../atlas-view'
import type { AtlasCompanyPanel } from '../atlas-model'
import { getTickerCorporateActions, getTickerDisclosures, getTickerEvents, getTickerMarketMetrics } from '../canonical-research'
import { resolveDisplayCurrency } from '../display-currency-server'
import { eventDetails, type EventDetail } from '../event-details'
import { companyEvents, type EventMarker } from '../event-markers'
import type { TimelineClose } from '../event-timeline'
import { describeFiling } from '../filing-labels'
import { getClosesIn, getConvertedOhlc, getOhlcData, type OhlcPoint } from '../finance'
import type { OhlcLoadResult } from '../ohlc-data'
import { barDays } from '../price-basis'
import { priceLabel } from '../currency'
import { getTickerPageSummary } from '../ticker-data'
import { multipleReading, type MultipleReading } from '../valuation-reading'
import { onDay, readWhen, whenWords } from '../when'

/** The prices of a listing, bar by bar: the whole history, the last year by day, and both in the reader's currency where one is asked for. */
export type FundBars = { /** What the prices are in, by the listing's own label: GBp is pence. */ label: string | null; full: OhlcLoadResult; daily: OhlcLoadResult; converted: { full: OhlcPoint[]; daily: OhlcPoint[] } | null }
/** `reading` is null for a fund that no price to earnings was ever seen of. */
export type FundMultiple = { reading: MultipleReading | null }
/** Where a fund is on the weekly atlas; `none` for one that is not on it, and `account` where only a reader with one sees it. */
export type FundAtlas = { at: { panel: AtlasCompanyPanel; hues: Record<string, number> } | 'none' | 'account' }
export type FundEvents = { events: EventMarker[]; details: Record<string, EventDetail>; closes: TimelineClose[]; filings: Filing[]; today: string; now: number }

/** Five years of closes for the longest window of the events. */
const TIMELINE_DAYS = 1826
const WEEK = 365

async function bars(ticker: string, currency: string | null): Promise<FundBars> {
  const money = currency ? await resolveDisplayCurrency(currency) : null
  const [{ asset }, full, daily, converted] = await Promise.all([
    // Without the listing nobody knows what its prices are in, so they do not come either.
    getTickerPageSummary(ticker),
    getOhlcData(ticker), getOhlcData(ticker, WEEK),
    money ? Promise.all([getConvertedOhlc(ticker, money), getConvertedOhlc(ticker, money, WEEK)]).then(([full, daily]) => ({ full, daily }), () => null) : null,
  ])
  return { label: priceLabel(ticker, asset?.currency), full, daily, converted }
}

async function multiple(ticker: string): Promise<FundMultiple> {
  const payload = await getTickerMarketMetrics(ticker, { metric: 'trailing_pe', latestOnly: false, limit: 1000 })
  const reading = multipleReading(payload.available ? payload.rows : [], new Date().toISOString().slice(0, 10))
  // A fund of bonds has none: that its source gives no value is no figure on its way.
  return { reading: reading.points.length ? reading : null }
}

async function atlas(ticker: string): Promise<FundAtlas> {
  // The second only for the colours of the regions, so the orbit matches the market's atlas.
  const [place, overview] = await Promise.all([getAtlasCompany(ticker), getAtlasOverview(0)])
  if (place.status === 'ok') return { at: { panel: place.data, hues: overview.status === 'ok' ? Object.fromEntries(zoneHues(overview.data.zones)) : {} } }
  if (place.status === 'unavailable') throw new Error('The atlas did not answer')
  return { at: place.status === 'denied' && place.reason === 'sign_in_required' ? 'account' : 'none' }
}

/** What the fund filed, and its dated events with what each says. Ten years back, and one ahead for those to come. */
async function events(ticker: string, currency: string | null): Promise<FundEvents> {
  const read = new Date(), from = new Date(read), to = new Date(read), day = (date: Date) => date.toISOString().slice(0, 10)
  from.setUTCFullYear(from.getUTCFullYear() - 10)
  to.setUTCFullYear(to.getUTCFullYear() + 1)
  const money = currency ? await resolveDisplayCurrency(currency) : null
  const [happened, disclosures, actions, prices] = await Promise.all([
    getTickerEvents(ticker, { startDate: day(from), endDate: day(to), latestOnly: true, limit: 200 }),
    getTickerDisclosures(ticker, { latestOnly: true, limit: 100 }),
    // Only the amounts of the events, and the line under them: without either the events are still told.
    getTickerCorporateActions(ticker, { limit: 200, displayCurrency: money }).catch(() => null),
    getClosesIn(ticker, TIMELINE_DAYS, money).catch(() => ({ points: [] })),
  ])
  const markers = companyEvents(happened.rows ?? [])
  const filings = (disclosures.rows ?? []).flatMap((row, index): Filing[] => {
    const when = row.domain === 'filings' && row.documentUrl && row.occursAt ? readWhen(row.when, row) ?? onDay(row.occursAt.slice(0, 10)) : null
    const words = when && whenWords(when, 'filing')
    return when && words ? [{ key: row.eventId ?? String(index), date: when.day, technical: [words.session, words.technical].filter(Boolean).join(' · ') || null, url: row.documentUrl!, ...describeFiling(row.documentType, row.title) }] : []
  }).sort((one, other) => other.date.localeCompare(one.date))
  return {
    events: markers, filings, today: day(read), now: read.getTime(),
    details: eventDetails(markers, {
      earnings: [], next: null, actions: actions && actions.available !== false ? actions.rows ?? [] : [],
      documents: filings.map(({ date, label, url }) => ({ date, label, url })), compactMoney: String,
    }),
    closes: prices.points.map((row) => ({ ...barDays(row), date: row.date.slice(0, 10), close: row.close })),
  }
}

const PARTS = { bars, multiple, atlas, events }
export type FundPart = keyof typeof PARTS
export const isFundPart = (part: string): part is FundPart => Object.hasOwn(PARTS, part)
export const fundPart = (part: FundPart, ticker: string, currency: string | null): Promise<unknown> => PARTS[part](ticker, currency)
