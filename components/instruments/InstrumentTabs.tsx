'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useMayHaveRow, useShownTabs } from '@/components/instruments/OfferedChoices'
import { fetchTab, serverTabGone } from '@/components/instruments/tabs/fetch-tab'
import { ResearchTabBar } from '@/components/stocks/StockResearchNav'
import { ResearchTabSwipe } from '@/components/stocks/TickerTabSwipe'
import { ResearchLoading } from '@/components/stocks/TickerResearchLoading'
import { offersChoice } from '@/lib/choice'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'
import styles from './InstrumentBand.module.css'

/**
 * An instrument's tab row; a page with one tab has none. One whose other tabs are not sure yet keeps the place of the row,
 * whether or not they come, so that the page under it does not move. Usage: through `InstrumentFrame`.
 */
export default function InstrumentTabs({ kind, name, basePath }: { kind: InstrumentKind; name: string; basePath: string }) {
  const tabs = useShownTabs(), kept = useMayHaveRow(), offered = offersChoice(tabs)
  if (!offered && !kept) return null
  const row = <ResearchTabBar items={tabs} basePath={basePath} analyticsSurface="instrument_nav" revealFocused onNear={(key) => fetchTab(kind, key)} aria-label={`${name} pages`} />
  return offered ? row : <div className={styles.tabsPlace} aria-hidden="true">{row}</div>
}

/** A sideways swipe between the same tabs, on a phone. Usage: through `InstrumentFrame`. */
export function InstrumentTabSwipe({ basePath }: { basePath: string }) {
  return <ResearchTabSwipe items={useShownTabs()} basePath={basePath} />
}

/**
 * What a tab shows while its route loads. Usage, in the route's `loading.tsx`:
 * `<InstrumentLoading />`. It names the tab from the end of the address.
 */
export function InstrumentLoading() {
  const pathname = usePathname()
  // That of the server is never mounted: this one is in the place of what was there.
  useEffect(serverTabGone, [])
  const last = pathname.split('/').at(-1)
  const tab = Object.values(INSTRUMENT_KINDS).flatMap((kind) => kind.tabs).find((item) => item.key === last)
  return <ResearchLoading announce={tab?.label ?? 'Overview'} />
}
