import { redirect } from 'next/navigation'
import { findInstrument } from '@/components/instruments/InstrumentRoute'
import funds from '@/components/instruments/pages/fund'
import CurrencyNotice, { keptAsReported } from '@/components/stocks/CurrencyNotice'
import StockEventsResearch from '@/components/stocks/StockEventsResearch'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import { getTickerCorporateActions, getTickerDisclosures, getTickerEvents } from '@/lib/canonical-research'
import { getClosesIn } from '@/lib/finance'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import { timesOf } from '@/lib/instruments/times-source'
import { tickerFromParam } from '@/lib/page-title'
import { barDays } from '@/lib/price-basis'
import { getStockResearchIdentity } from '@/lib/stock-research'
import { resolveDisplayCurrency } from '@/lib/display-currency-server'

export const metadata = { title: 'Events' }

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10)
}

/** Five years of closes for the timeline's longest window. */
const TIMELINE_DAYS = 1826

export default async function EventsPage({ params, searchParams }: { params: Promise<{ ticker: string }>; searchParams: Promise<{ currency?: string | string[] }> }) {
  const { ticker } = await params, code = tickerFromParam(ticker)
  // A fund with a page of its own has no such tab, and nothing is asked for here. The layout opens that page too, but one that was drawn before the server knew of the fund is a company's, and stays.
  if (await findInstrument(funds, code)) redirect(instrumentHref('fund', code))
  // `?currency=`: amounts in that currency, converted by the backend at each value's date (founder, 2026-11-05).
  const displayCurrency = await resolveDisplayCurrency((await searchParams).currency).catch(() => null)
  // One window, fetched once: ten years back for the events that happened, one ahead for those to come.
  const today = new Date()
  const start = new Date(today)
  start.setUTCFullYear(start.getUTCFullYear() - 10)
  const end = new Date(today)
  end.setUTCFullYear(end.getUTCFullYear() + 1)

  // In the money the share trades in, which the blocks name: a return after inflation is after that money's.
  const times = timesOf('listing', ticker.toUpperCase())
  const identity = getStockResearchIdentity(ticker, displayCurrency).catch(() => null)
  // Prices only draw the line under the events; without them the events still show. They follow the page's
  // currency, so they wait for the identity alone, not for the other reads (one backend round fewer).
  const prices = identity.then((data) => data
    ? getClosesIn(ticker.toUpperCase(), TIMELINE_DAYS, data.displayCurrency).catch(() => ({ points: [] }))
    : { points: [] })

  const [data, events, disclosures, actions, { points }] = await Promise.all([
    identity,
    getTickerEvents(ticker, {
      startDate: isoDate(start),
      endDate: isoDate(end),
      latestOnly: true,
      limit: 200,
    }).catch(() => null),
    getTickerDisclosures(ticker, { latestOnly: true, limit: 100 }).catch(() => null),
    // Amounts and dates of dividends and splits, for the chosen event's detail.
    getTickerCorporateActions(ticker, { limit: 200, displayCurrency }).catch(() => null),
    prices,
  ])
  if (!data) return <ResearchFailed ticker={ticker.toUpperCase()} />
  const timesHere = await inHand(times)
  const closes = points.map((row) => ({ ...barDays(row), date: row.date.slice(0, 10), close: row.close }))
  return (
    <>
      <CurrencyNotice display={displayCurrency} listing={data.listingCurrency} summaryConverted={data.displayCurrency !== null} kept={keptAsReported([{ label: 'dividend amounts', read: actions }])} />
      <StockEventsResearch data={data} events={events} disclosures={disclosures} actions={actions} closes={closes} times={times} timesHere={timesHere} />
    </>
  )
}
