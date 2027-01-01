import type { Metadata } from 'next'
import AssistantForReader from '@/components/assistant/AssistantForReader'
import CompanyFilings from '@/components/arrival/CompanyFilings'
import HashArrival from '@/components/arrival/HashArrival'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import { findInstrument } from '@/components/instruments/InstrumentRoute'
import OwnTabs from '@/components/instruments/OwnTabs'
import funds from '@/components/instruments/pages/fund'
import StockLifecycleContent from '@/components/stocks/StockLifecycleContent'
import StockTabsAuto from '@/components/stocks/StockTabsAuto'
import { CompanyTabSwipe } from '@/components/stocks/CompanyTabs'
import TickerUniverse from '@/components/stocks/TickerUniverse'
import { assistantReleased } from '@/lib/assistant/released'
import { getTickerDisclosures } from '@/lib/canonical-research'
import { hasFilings } from '@/lib/event-research'
import { instrumentHref, tickerFromParam } from '@/lib/instruments/href'
import { brandedTitle, companyTabTemplate } from '@/lib/page-title'
import { getStockTickerChromeData, type StockTickerChromeData } from '@/lib/stock-ticker-chrome'
import styles from '@/components/instruments/InstrumentFrame.module.css'

type StockTickerLayoutProps = {
  children: React.ReactNode
  params: Promise<{ ticker: string }>
}

/** Every tab of a company opens with its ticker; the overview, in this same segment, writes its own title. */
export function generateMetadata({ params }: Pick<StockTickerLayoutProps, 'params'>): Promise<Metadata> {
  return params.then(({ ticker: param }) => {
    const ticker = tickerFromParam(param)
    return { title: { template: companyTabTemplate(ticker), absolute: brandedTitle(ticker) } }
  })
}

/**
 * A fund's page has its own tabs, at the same kind of address, and nothing of the assistant. A company's
 * band streams; its tab bar is drawn once, right, so it waits for one more answer, which has a short limit.
 */
export default async function StockTickerLayout({ children, params }: StockTickerLayoutProps) {
  const { ticker: param } = await params
  const ticker = tickerFromParam(param), fund = await findInstrument(funds, ticker), page = instrumentHref('fund', ticker)
  if (fund) return <>{funds.code}<InstrumentFrame content={fund} basePath={page}><OwnTabs kind="fund" page={page}>{children}</OwnTabs></InstrumentFrame></>
  const chromeData = getStockTickerChromeData(param)
  // Its reader, the tab bar, says when it failed; it is not there yet while the tabs are awaited.
  chromeData.catch(() => {})
  const assistant = await assistantReleased()

  return (
    <div className={styles.page} data-stock-ticker-layout="">
      <TickerUniverse />
      <StockTabsAuto chromeData={chromeData} assistant={assistant} />
      <div className={styles.content} data-arrival-part="content"><StockLifecycleContent params={params}>{children}</StockLifecycleContent></div>
      <CompanyTabSwipe assistant={assistant} />
      <HashArrival />
      <AssistantForReader><FundFilings chromeData={chromeData} /></AssistantForReader>
    </div>
  )
}

/** The assistant offers a fund its filings only when it has some; the same read as the Events tab's. */
function FundFilings({ chromeData }: { chromeData: Promise<StockTickerChromeData> }) {
  const filedBy = chromeData.then(async ({ ticker, kind }) => {
    if (kind !== 'fund') return null
    const disclosures = await getTickerDisclosures(ticker, { latestOnly: true, limit: 100 }).catch(() => null)
    return hasFilings(disclosures?.rows ?? []) ? ticker : null
  })
  return <CompanyFilings ticker={filedBy} />
}
