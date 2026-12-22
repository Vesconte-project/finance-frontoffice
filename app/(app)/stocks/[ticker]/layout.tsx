import type { Metadata } from 'next'
import StockLifecycleContent from '@/components/stocks/StockLifecycleContent'
import StockTabsAuto from '@/components/stocks/StockTabsAuto'
import TickerTabSwipe from '@/components/stocks/TickerTabSwipe'
import TickerUniverse from '@/components/stocks/TickerUniverse'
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

export default function StockTickerLayout({ children, params }: StockTickerLayoutProps) {
  const chromeData = params.then(({ ticker }) => getStockTickerChromeData(ticker))

  return (
    <div className={styles.page} data-stock-ticker-layout="">
      <TickerUniverse />
      <StockTabsAuto chromeData={chromeData} />
      <div className={styles.content} data-arrival-part="content"><StockLifecycleContent params={params}>{children}</StockLifecycleContent></div>
      <TickerTabSwipe />
    </div>
  )
}
