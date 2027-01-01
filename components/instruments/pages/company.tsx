import { cache } from 'react'
import HashArrival from '@/components/arrival/HashArrival'
import AssistantForReader from '@/components/assistant/AssistantForReader'
import CompanyBand from '@/components/instruments/CompanyBand'
import StockLifecycleContent from '@/components/stocks/StockLifecycleContent'
import { assistantReleased } from '@/lib/assistant/released'
import { companyHref } from '@/lib/instruments/href'
import { companyTabs, INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { InstrumentSource } from '@/lib/instruments/page'
import { companyTitle } from '@/lib/page-title'
import { listedFund } from '@/lib/instruments/listed-funds'
import { getStockTickerChromeData } from '@/lib/stock-ticker-chrome'
import { getTickerPageSummary } from '@/lib/ticker-data'

/** What the band says and what the assistant is told: one read of a request. */
const bandOf = cache((ticker: string) => {
  const data = getStockTickerChromeData(ticker)
  // Its reader, the band, says when it failed.
  data.catch(() => {})
  return data
})

/** Nothing of the band is asked for until it is drawn: a move from tab to tab does not draw it again. */
const Band = ({ ticker }: { ticker: string }) => <CompanyBand ticker={ticker} basePath={companyHref(ticker)} data={bandOf(ticker)} />

/**
 * Every ticker that is no fund with a page of its own. It asks nothing of the company, so its band streams; the tab row is drawn
 * once, right, so it waits for whether every reader has the assistant, which has a short limit. Each tab is drawn by its route
 * file, from `company-<tab>.tsx`.
 */
const source: InstrumentSource = {
  kind: 'company',
  // A list that cannot be read says nothing: the ticker keeps this page.
  elsewhere: async (ticker) => (await listedFund(ticker) ? 'fund' : null),
  async find(ticker) {
    const assistant = await assistantReleased()
    return {
      identity: { kind: 'company', name: ticker, code: ticker, line: INSTRUMENT_KINDS.company.label, value: null, change: null },
      tabs: Object.fromEntries(companyTabs(assistant).map(({ key }) => [key, null])),
      band: <Band ticker={ticker} />,
      gate: (tab) => <StockLifecycleContent ticker={ticker}>{tab}</StockLifecycleContent>,
      beside: <><HashArrival /><AssistantForReader /></>,
      ownFoot: true,
      async meta({ key, label, title = label }) {
        if (key === 'relationships') return { title, description: `Where ${ticker} sits on the weekly market atlas and the companies it moves with.` }
        if (key !== 'overview') return { title }
        const summary = await getTickerPageSummary(ticker).catch(() => null), name = summary?.quote?.name
        return {
          title: companyTitle({ ticker, name, assetType: summary?.asset?.assetType }),
          description: `Price history, technical readings, fundamentals and relationships for ${name || ticker} (${ticker}).`,
        }
      },
    }
  },
}

export default source
