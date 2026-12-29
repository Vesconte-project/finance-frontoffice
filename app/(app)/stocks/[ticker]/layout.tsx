import type { Metadata } from 'next'
import InstrumentFrame from '@/components/instruments/InstrumentFrame'
import { findInstrument } from '@/components/instruments/InstrumentRoute'
import OwnTabs from '@/components/instruments/OwnTabs'
import funds from '@/components/instruments/pages/fund'
import ExploreThis from '@/components/model-lab/question/measures/ExploreThis'
import StockLifecycleContent from '@/components/stocks/StockLifecycleContent'
import StockTabsAuto from '@/components/stocks/StockTabsAuto'
import TickerTabSwipe from '@/components/stocks/TickerTabSwipe'
import TickerUniverse from '@/components/stocks/TickerUniverse'
import { instrumentHref } from '@/lib/instruments/href'
import { explorePage } from '@/lib/model-lab/question/explore'
import { brandedTitle, companyTabTemplate, tickerFromParam } from '@/lib/page-title'
import { getStockTickerChromeData } from '@/lib/stock-ticker-chrome'
import styles from './StockTickerLayout.module.css'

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

/** A fund's page has its own tabs, at the same kind of address. Nothing else here waits: the company band streams. */
export default async function StockTickerLayout({ children, params }: StockTickerLayoutProps) {
  const { ticker: param } = await params
  const ticker = tickerFromParam(param), fund = await findInstrument(funds, ticker), page = instrumentHref('fund', ticker)
  if (fund) return <InstrumentFrame content={fund} basePath={page}><OwnTabs kind="fund" page={page}>{children}</OwnTabs></InstrumentFrame>
  const chromeData = getStockTickerChromeData(param), explore = explorePage({ kind: 'company', slug: ticker })

  return (
    <div className={styles.page} data-stock-ticker-layout="">
      <TickerUniverse />
      <StockTabsAuto chromeData={chromeData} />
      <div className={styles.content} data-arrival-part="content"><StockLifecycleContent params={params}>{children}</StockLifecycleContent>{explore ? <ExploreThis page={explore} as="block" /> : null}</div>
      <TickerTabSwipe />
    </div>
  )
}
