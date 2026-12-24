'use client'

import { usePathname } from 'next/navigation'
import { useShownTabs } from '@/components/instruments/OfferedChoices'
import { ResearchTabBar } from '@/components/stocks/StockResearchNav'
import { ResearchTabSwipe } from '@/components/stocks/TickerTabSwipe'
import { ResearchLoading } from '@/components/stocks/TickerResearchLoading'
import { offersChoice } from '@/lib/choice'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'

/** An instrument's tab row; a page with one tab has none. Usage: through `InstrumentFrame`. */
export default function InstrumentTabs({ name, basePath }: { name: string; basePath: string }) {
  const tabs = useShownTabs()
  if (!offersChoice(tabs)) return null
  return <ResearchTabBar items={tabs} basePath={basePath} analyticsSurface="instrument_nav" revealFocused aria-label={`${name} pages`} />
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
  const last = pathname.split('/').at(-1)
  const tab = Object.values(INSTRUMENT_KINDS).flatMap((kind) => kind.tabs).find((item) => item.key === last)
  return <ResearchLoading announce={tab?.label ?? 'Overview'} />
}
