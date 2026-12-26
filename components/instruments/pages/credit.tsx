import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage, type DrawnTab } from '@/components/instruments/pages/market'
import { BondFundsBlock } from '@/components/instruments/pages/bond-funds'
import { MonthsBlock } from '@/components/instruments/pages/credit-tabs'
import { LendingBlock } from '@/components/instruments/pages/lending'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { bondFunds } from '@/lib/instruments/bond-funds-source'
import { inHand } from '@/lib/instruments/events-source'
import { lendingStandards } from '@/lib/instruments/lending-source'
import { findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** What companies pay to borrow over the government, by month. There is one such market, so the place of the related ones waits. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('credit', slug)
  if (!found) return findBeingBuilt('credit', slug)
  return marketPage('credit', slug, found, {
    choices: [],
    read: () => marketStudy({ id: found.id, kind: 'credit', money: OWN_MONEY }),
    tabs: BEING_BUILT.credit,
    overview: ({ name, page, study }) => ({
      real: {
        study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Extra yield" study={study} range="10Y" waiting={waiting} /> },
        earned: { blocks: { 'Months by extra yield': () => <MonthsBlock name={name} page={page} first={study} study={study} /> } },
      },
      foot: <SourceLines answers={[study]} />,
    }),
    others: {
      refinancing: async ({ name, id, page }): Promise<DrawnTab> => {
        const lending = lendingStandards(id), here = await inHand(lending)
        if (here?.state === 'ready' && !here.data) return { real: {}, foot: null }
        return { real: { door: { blocks: { 'Bank lending standards': (waiting) => <LendingBlock name={name} page={page} lending={lending} here={here} waiting={waiting} /> } } }, foot: <SourceLines answers={[lending]} /> }
      },
      companies: async ({ name, id, page }) => {
        const funds = bondFunds('credit', id), here = await inHand(funds)
        return { real: { funds: { blocks: { 'Bond funds': (waiting) => <BondFundsBlock name={name} page={page} funds={funds} here={here} waiting={waiting} /> } } }, foot: null }
      },
    },
  })
}

const source: InstrumentSource = { kind: 'credit', find }
export default source
