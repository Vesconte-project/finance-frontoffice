'use client'

import { usePathname } from 'next/navigation'
import ResearchTabBar from '@/components/instruments/ResearchTabBar'
import ResearchTabSwipe from '@/components/instruments/ResearchTabSwipe'
import { useStandingCurrency } from '@/hooks/useDisplayCurrency'
import { withDisplayCurrency } from '@/lib/display-currency'
import { companyHref, readInstrumentPath, tabAt } from '@/lib/instruments/href'
import { companyTabs, type InstrumentTab } from '@/lib/instruments/kinds'

const keyOf = (pathname: string) => tabAt('company', readInstrumentPath(pathname)).key

/** The display currency travels with the reader from tab to tab, one that is being chosen too. */
function useHrefOf(ticker: string) {
  const displayCurrency = useStandingCurrency()
  return ({ key }: InstrumentTab) => withDisplayCurrency(companyHref(ticker, key), displayCurrency)
}

/** A company's tabs. */
export default function CompanyTabs({ ticker, assistant }: { ticker: string; assistant: boolean }) {
  return <ResearchTabBar items={companyTabs(assistant)} basePath={companyHref(ticker)} hrefOf={useHrefOf(ticker)} keyOf={keyOf} analyticsSurface="ticker_research_nav" aria-label="Ticker research" />
}

/** A sideways swipe between them, in the order of the row. */
export function CompanyTabSwipe({ assistant }: { assistant: boolean }) {
  const ticker = readInstrumentPath(usePathname())?.slug ?? ''
  return <ResearchTabSwipe items={companyTabs(assistant)} basePath={ticker ? companyHref(ticker) : ''} hrefOf={useHrefOf(ticker)} keyOf={keyOf} />
}
