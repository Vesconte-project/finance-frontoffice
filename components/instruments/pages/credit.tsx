import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage } from '@/components/instruments/pages/market'
import { MonthsBlock } from '@/components/instruments/pages/credit-tabs'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** What companies pay to borrow over the government, by month. There is one such market, so the place of the related ones waits. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('credit', slug)
  if (!found) return findBeingBuilt('credit', slug)
  return marketPage('credit', slug, found, {
    choice: null,
    read: () => marketStudy({ id: found.id, kind: 'credit', money: OWN_MONEY }),
    tabs: BEING_BUILT.credit,
    overview: ({ name, page, study }) => ({
      real: {
        study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Extra yield" study={study} range="10Y" waiting={waiting} /> },
        earned: { blocks: { 'Months by extra yield': () => <MonthsBlock name={name} page={page} first={study} study={study} /> } },
      },
      foot: <SourceLines answers={[study]} />,
    }),
  })
}

const source: InstrumentSource = { kind: 'credit', find }
export default source
