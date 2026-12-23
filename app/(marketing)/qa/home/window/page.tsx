import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { APPLE_YEARS } from '@/components/marketing/home-study/apple-accounts'
import { APPLE_FILING } from '@/components/marketing/home-study/open/money-flow'
import BrowserWindow from '@/components/marketing/home-study/window/BrowserWindow'
import WindowTabsState from '@/components/marketing/home-study/window/WindowTabsState'
import styles from '@/components/marketing/home-study/window/WindowStates.module.css'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Home study: window',
  robots: { index: false, follow: false },
}

const CASH_AND_DEBT = {
  address: '/stocks/AAPL/fundamentals',
  href: '/stocks/AAPL/fundamentals?period=quarters#cash-and-debt',
  light: '/home-study/aapl-cash-debt-quarters-light.webp',
  dark: '/home-study/aapl-cash-debt-quarters-dark.webp',
  width: 1440,
  height: 757,
  alt: 'Apple’s debt and cash over its last eight quarters, $80.1 billion against $36.3 billion at the latest.',
}

const year = APPLE_YEARS[APPLE_YEARS.length - 1]!
const LINES: [string, number][] = [
  ['Net sales', year.sales],
  ['Cost of sales', year.costOfSales],
  ['Gross margin', year.grossProfit],
  ['Research and development', year.research],
  ['Selling, general and administrative', year.selling],
  ['Operating income', year.operatingIncome],
  ['Net income', year.netIncome],
]

/** The homepage's browser window in each of its states. */
export default function Page() {
  if (!stateGalleryEnabled()) notFound()
  return (
    <main className={`marketing-home ${styles.states}`}>
      <section>
        <h2>One link, cut at the right</h2>
        <div className={styles.half}><BrowserWindow {...CASH_AND_DEBT} /></div>
      </section>
      <section>
        <h2>Shrunk to its column</h2>
        <BrowserWindow {...CASH_AND_DEBT} href={undefined} fit="shrink" />
      </section>
      <div className={styles.pair}>
        <section>
          <h2>Tabs</h2>
          <WindowTabsState />
        </section>
        <section>
          <h2>A source, drawn by its parent</h2>
          <BrowserWindow address={APPLE_FILING.href} width={637} height={468} alt="Apple’s income statement for fiscal 2026, in millions of dollars">
            <table className={styles.lines}>
              <tbody>
                {LINES.map(([label, amount]) => <tr key={label}><th scope="row">{label}</th><td>{amount.toLocaleString('en-US')}</td></tr>)}
              </tbody>
            </table>
          </BrowserWindow>
        </section>
      </div>
    </main>
  )
}
