import type { ReactNode } from 'react'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import OfferedChoices from '@/components/instruments/OfferedChoices'
import InstrumentBand from '@/components/instruments/InstrumentBand'
import { InstrumentTabSwipe } from '@/components/instruments/InstrumentTabs'
import TickerUniverse from '@/components/stocks/TickerUniverse'
import page from '@/components/instruments/InstrumentPage.module.css'
import { instrumentTabs } from '@/lib/instruments/kinds'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import type { TabChoices } from '@/lib/view-params'

/**
 * The frame of every instrument page, drawn once in the route's layout so it stays put
 * from tab to tab: the universe, the band with its tabs, the content column and the
 * phone's swipe between tabs.
 *
 * Usage, in a `layout.tsx`:
 * `<InstrumentFrame identity={identity} basePath="/currencies/euro">{children}</InstrumentFrame>`
 */
export default function InstrumentFrame({
  identity,
  basePath,
  choices = {},
  children,
}: {
  identity: InstrumentIdentity
  /** The page's own address, without a tab. */
  basePath: string
  /** The page-wide choices of each tab: the ones its main chart follows. */
  choices?: TabChoices
  children: ReactNode
}) {
  return (
    <OfferedChoices choices={choices} basePath={basePath} first={instrumentTabs(identity.kind, identity.without)[0]?.key ?? ''}>
      <div className={layout.page} data-stock-ticker-layout="" data-instrument-page={identity.kind}>
        <TickerUniverse node={identity.code ?? identity.name} />
        <InstrumentBand identity={identity} basePath={basePath} />
        <div className={cn(layout.content, page.content)} data-arrival-part="content">{children}</div>
        <InstrumentTabSwipe kind={identity.kind} basePath={basePath} without={identity.without} />
      </div>
    </OfferedChoices>
  )
}
