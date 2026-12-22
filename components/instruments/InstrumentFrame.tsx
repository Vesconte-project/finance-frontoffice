import type { ReactNode } from 'react'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import InstrumentBand from '@/components/instruments/InstrumentBand'
import { InstrumentTabSwipe } from '@/components/instruments/InstrumentTabs'
import TickerUniverse from '@/components/stocks/TickerUniverse'
import type { InstrumentIdentity } from '@/lib/instruments/view'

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
  control,
  children,
}: {
  identity: InstrumentIdentity
  /** The page's own address, without a tab. */
  basePath: string
  /** One page-wide choice, beside the identity line. */
  control?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={layout.page} data-stock-ticker-layout="" data-instrument-page={identity.kind}>
      <TickerUniverse node={identity.code ?? identity.name} />
      <InstrumentBand identity={identity} basePath={basePath} control={control} />
      <div className={layout.content} data-arrival-part="content">{children}</div>
      <InstrumentTabSwipe kind={identity.kind} basePath={basePath} without={identity.without} />
    </div>
  )
}
