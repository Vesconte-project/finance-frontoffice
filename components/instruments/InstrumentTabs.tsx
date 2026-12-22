'use client'

import { usePathname } from 'next/navigation'
import { ResearchTabBar } from '@/components/stocks/StockResearchNav'
import { ResearchTabSwipe } from '@/components/stocks/TickerTabSwipe'
import { ResearchLoading } from '@/components/stocks/TickerResearchLoading'
import { offersChoice } from '@/lib/choice'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'

/** An instrument's tab row, from `lib/instruments/kinds.ts`. Usage: through `InstrumentFrame`. */
export default function InstrumentTabs({ kind, name, basePath }: { kind: InstrumentKind; name: string; basePath: string }) {
  const { tabs } = INSTRUMENT_KINDS[kind]
  if (!offersChoice(tabs)) return null
  return <ResearchTabBar items={tabs} basePath={basePath} analyticsSurface="instrument_nav" aria-label={`${name} pages`} />
}

/** A sideways swipe between the same tabs, on a phone. Usage: through `InstrumentFrame`. */
export function InstrumentTabSwipe({ kind, basePath }: { kind: InstrumentKind; basePath: string }) {
  return <ResearchTabSwipe items={INSTRUMENT_KINDS[kind].tabs} basePath={basePath} />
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
