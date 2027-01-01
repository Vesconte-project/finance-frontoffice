import type { ReactNode } from 'react'
import layout from '@/components/instruments/InstrumentFrame.module.css'
import OfferedChoices from '@/components/instruments/OfferedChoices'
import InstrumentBand from '@/components/instruments/InstrumentBand'
import { InstrumentTabSwipe } from '@/components/instruments/InstrumentTabs'
import TabPlace from '@/components/instruments/TabPlace'
import TickerUniverse from '@/components/stocks/TickerUniverse'
import page from '@/components/instruments/InstrumentPage.module.css'
import { tabsOf, type InstrumentContent } from '@/lib/instruments/page'
import { cn } from '@/lib/utils'

/**
 * The frame of every instrument page, drawn once in the route's layout so it stays put
 * from tab to tab: the universe, the band with its tabs, the content column and the
 * phone's swipe between tabs.
 *
 * Usage: through `InstrumentRoute`, whose `instrumentLayout(source)` is a route's `layout.tsx`.
 */
export default function InstrumentFrame({
  content,
  basePath,
  children,
}: {
  content: InstrumentContent
  /** The page's own address, without a tab. */
  basePath: string
  children: ReactNode
}) {
  const { identity, actions, choices = {}, later, awaited, mark, unsure, laterLabels, band, gate, beside, ownFoot } = content
  return (
    <OfferedChoices choices={choices} later={later} awaited={awaited} tabs={tabsOf(content)} unsure={unsure} laterLabels={laterLabels} basePath={basePath}>
      <div className={layout.page} data-stock-ticker-layout="" data-instrument-page={ownFoot ? undefined : identity.kind}>
        <TickerUniverse node={identity.code ?? identity.name} />
        {band ?? <InstrumentBand identity={identity} basePath={basePath} mark={mark} actions={actions} />}
        <TabPlace className={cn(layout.content, !ownFoot && page.content)}>{gate ? gate(children) : children}</TabPlace>
        <InstrumentTabSwipe basePath={basePath} />
        {beside}
      </div>
    </OfferedChoices>
  )
}
