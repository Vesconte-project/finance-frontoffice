import CompanyFilings from '@/components/arrival/CompanyFilings'
import HashArrival from '@/components/arrival/HashArrival'
import ListingFacts from '@/components/arrival/ListingFacts'
import AssistantForReader from '@/components/assistant/AssistantForReader'
import ListingActions, { ListingExportRow, ListingStar } from '@/components/instruments/ListingActions'
import FundExposure from '@/components/instruments/pages/fund-exposure'
import FundHoldings from '@/components/instruments/pages/fund-holdings'
import FundIncome from '@/components/instruments/pages/fund-income'
import FundOverview from '@/components/instruments/pages/fund-overview'
import FundReturns from '@/components/instruments/pages/fund-returns'
import { TabCode } from '@/components/instruments/tabs/fund'
import { getTickerDisclosures } from '@/lib/canonical-research'
import { currencyUnit } from '@/lib/currency'
import { hasFilings } from '@/lib/event-research'
import { findFund, type FoundFund } from '@/lib/instruments/fund-source'
import { instrumentHref, tickerFromParam } from '@/lib/instruments/href'
import { surelyFund } from '@/lib/instruments/listed-funds'
import type { InstrumentSource } from '@/lib/instruments/page'
import { companyTitle } from '@/lib/page-title'
import { savedBy } from '@/lib/stock-ticker-chrome'

/** What the assistant is told: whose page it is, and that the fund has filings only when it has some. Read for a reader who has the assistant. */
function ForAssistant({ code, name }: { code: string; name: string }) {
  const filedBy = getTickerDisclosures(code, { latestOnly: true, limit: 100 }).then((disclosures) => (hasFilings(disclosures?.rows ?? []) ? code : null), () => null)
  return <><ListingFacts ticker={code} name={name} /><CompanyFilings ticker={filedBy} /></>
}

/** The money of its price, for a fund that the search list has without one. */
const moneyOf = (band: FoundFund['band']) => band.then(({ value }) => (value && 'currency' in value.unit ? value.unit.currency : null))

/** Funds, from the backend. A fund that never paid has no Income; the tabs of its kind that no fund has wait for their figures. */
const source: InstrumentSource = {
  kind: 'fund',
  code: <TabCode />,
  // Throws when the list cannot be read: nobody can then say that it is no fund.
  elsewhere: async (slug) => (await surelyFund(tickerFromParam(slug)) ? null : 'company'),
  async find(slug) {
    const found = await findFund(tickerFromParam(slug))
    if (!found) return null
    const { fund, band, has } = found, code = fund.symbol, page = instrumentHref('fund', code)
    const traded = currencyUnit(fund.currency ?? await moneyOf(band))?.currency ?? null
    const unsure = Object.fromEntries(Object.entries(has).flatMap(([key, answer]) => (typeof answer === 'boolean' ? [] : [[key, answer]])))
    const own = { code, page, traded, line: fund.line }, money = traded ? [{ param: 'currency' as const, own: traded, note: 'Traded price' }] : null
    const listing = { ticker: code, name: fund.name, page, saved: savedBy(code) }
    return {
      identity: { kind: 'fund', name: fund.name, code, line: fund.line ?? 'Fund', value: null, change: null, soon: band },
      actions: { wide: <ListingActions {...listing} />, phone: <ListingStar {...listing} />, row: <ListingExportRow {...listing} /> },
      // On Exposure the main chart is of weights: the block that a currency changes has the choice, and starts from this one.
      ...(money ? { choices: { overview: money, income: money } } : {}),
      tabs: {
        overview: (view) => FundOverview({ ...own, view }),
        holdings: () => FundHoldings(own),
        ...(has.exposure !== false ? { exposure: (view) => FundExposure({ ...own, view }) } : {}),
        returns: () => FundReturns(own),
        ...(has.income !== false ? { income: (view) => FundIncome({ ...own, view }) } : {}),
      },
      unsure,
      beside: <><HashArrival /><AssistantForReader><ForAssistant code={code} name={fund.name} /></AssistantForReader></>,
      // The overview leads with the ticker, as a company's does: "SPY · SPDR S&P 500 ETF Trust". So do the other tabs: "SPY Holdings".
      meta: ({ key, label }) => ({ title: key === 'overview' ? companyTitle({ ticker: code, name: fund.name }) : `${code} ${label}` }),
    }
  },
}

export default source
