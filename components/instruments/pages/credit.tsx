import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage, type DrawnTab } from '@/components/instruments/pages/market'
import { BondFundsBlock } from '@/components/instruments/pages/bond-funds'
import { MonthsBlock } from '@/components/instruments/pages/credit-tabs'
import { DebtProfitBlock, MaturitiesBlock, type DebtAhead } from '@/components/instruments/pages/company-debt'
import { LendingBlock } from '@/components/instruments/pages/lending'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, type BuiltTab } from '@/lib/instruments/being-built'
import { bondFunds } from '@/lib/instruments/bond-funds-source'
import { companyDebt } from '@/lib/instruments/company-debt-source'
import { inHand } from '@/lib/instruments/events-source'
import { lendingStandards } from '@/lib/instruments/lending-source'
import { findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** What banks said of their loans stands across the page, over the new bonds that still wait. Without it the two places share a row. */
const ACROSS: BuiltTab = { ...BEING_BUILT.credit.refinancing, chapters: BEING_BUILT.credit.refinancing.chapters.map((chapter) => ('id' in chapter && chapter.id === 'door' ? { ...chapter, place: 'column', panels: chapter.panels.toReversed() } : chapter)) }

/** The market has nobody's debt: its places wait, as they do before the backend knows the question. */
const hasNone = (debt: Answer<unknown>) => debt.state === 'ready' && debt.data === null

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
        // Its blocks with figures decide how the tab is laid out: the tab comes whole when their answers are here.
        const owed = companyDebt(id), asked = lendingStandards(id), [debt, lending] = await Promise.all([owed, asked]), lent = lending.state !== 'ready' || lending.data !== null
        const ahead: Answer<DebtAhead | null> = debt.state === 'ready' ? ready(debt.data && { scope: debt.data.scope, due: debt.data.due }) : debt
        return {
          ...(lent ? { tab: ACROSS } : {}),
          real: {
            ...(hasNone(debt) ? {} : { lead: { blocks: { 'Debt maturities': (waiting) => <MaturitiesBlock name={name} page={page} debt={ahead} waiting={waiting} /> } } }),
            ...(lent ? { door: { blocks: { 'Bank lending standards': () => <LendingBlock name={name} page={page} first={owed} lending={lending} /> } } } : {}),
          },
          foot: <SourceLines answers={[owed.then((came) => (came.state === 'ready' && came.data ? ready({ sources: came.data.sources.slice(0, 1) }) : ready(null))), asked]} />,
        }
      },
      companies: async ({ name, id, page }) => {
        // The list of companies is over the funds and as long as it is: the tab comes whole when it is here.
        const owed = companyDebt(id), funds = bondFunds('credit', id), debt = await owed, here = await inHand(funds)
        return {
          real: {
            ...(hasNone(debt) ? {} : { carry: { blocks: { 'Debt and profit': (waiting) => <DebtProfitBlock id={id} name={name} page={page} debt={debt} waiting={waiting} /> } } }),
            funds: { blocks: { 'Bond funds': (waiting) => <BondFundsBlock name={name} page={page} first={owed} funds={funds} here={here} waiting={waiting} /> } },
          },
          foot: <SourceLines answers={[owed]} />,
        }
      },
    },
  })
}

const source: InstrumentSource = { kind: 'credit', find }
export default source
