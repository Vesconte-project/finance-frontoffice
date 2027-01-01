import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { marketPage, type DrawnTab } from '@/components/instruments/pages/market'
import { BondFundsBlock } from '@/components/instruments/pages/bond-funds'
import { BreakdownBlock, MonthsBlock } from '@/components/instruments/pages/credit-tabs'
import { DebtProfitBlock, MaturitiesBlock, type DebtAhead } from '@/components/instruments/pages/company-debt'
import { LendingBlock } from '@/components/instruments/pages/lending'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, type BuiltTab } from '@/lib/instruments/being-built'
import { bondFunds } from '@/lib/instruments/bond-funds-source'
import { companyDebt } from '@/lib/instruments/company-debt-source'
import type { CompanyDebt } from '@/lib/instruments/company-debt'
import { lacksPremium, PREMIUM, withPremium } from '@/lib/instruments/extra-yield'
import { inHand } from '@/lib/instruments/events-source'
import { lendingStandards } from '@/lib/instruments/lending-source'
import { findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import { CHANGES_TITLE, FALLS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** What banks said of their loans stands across the page, over the new bonds that still wait. Without it the two places share a row. */
const ACROSS: BuiltTab = { ...BEING_BUILT.credit.refinancing, chapters: BEING_BUILT.credit.refinancing.chapters.map((chapter) => ('id' in chapter && chapter.id === 'door' ? { ...chapter, place: 'column', panels: chapter.panels.toReversed() } : chapter)) }

/** The answer is here and has nothing: its place waits, as it does before the backend knows the question. */
const hasNone = (here: Answer<unknown> | null) => here?.state === 'ready' && here.data === null
/** What the first tab draws of the debt: the list stays on the other one. */
const aheadOf = (debt: Answer<CompanyDebt | null>): Answer<DebtAhead | null> => (debt.state === 'ready' ? ready(debt.data && { scope: debt.data.scope, due: debt.data.due }) : debt)

/** What companies pay to borrow over the government, by month. There is one such market, so the place of the related ones waits. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('credit', slug)
  if (!found) return findBeingBuilt('credit', slug)
  return marketPage('credit', slug, found, {
    choices: [],
    read: () => marketStudy({ id: found.id, kind: 'credit', money: OWN_MONEY }),
    tabs: BEING_BUILT.credit,
    overview: async ({ name, id, page, study }) => {
      const parted = study.then(async (came) => {
        if (came.state !== 'ready' || !lacksPremium(came.data)) return came
        const line = await marketStudy({ id, kind: 'credit', money: OWN_MONEY, line: PREMIUM })
        return line.state === 'ready' ? ready(withPremium(came.data, line.data)) : line
      }), times = timesOf('credit', id), [here, timesHere] = await Promise.all([inHand(parted), inHand(times)]), at = { name, page, first: study }
      return {
        real: {
          study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Extra yield" study={study} waiting={waiting} /> },
          falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
          returns: { blocks: { [CHANGES_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} title={CHANGES_TITLE} waiting={waiting} /> } },
          earned: { blocks: {
            'Extra yield breakdown': (waiting) => <BreakdownBlock name={name} page={page} first={study} answer={parted} here={here} waiting={waiting} />,
            'Months by extra yield': () => <MonthsBlock name={name} page={page} first={study} study={study} />,
          } },
        },
        // Without that line the page still says who published the rest.
        foot: <SourceLines answers={[study, times, parted]} />,
      }
    },
    others: {
      refinancing: async ({ name, id, page }): Promise<DrawnTab> => {
        // Neither waits for the other. A late one has its room, and the lending its place across the page, whatever it says.
        const owed = companyDebt(id), ahead = owed.then(aheadOf), lending = lendingStandards(id), [debtHere, lendingHere] = await Promise.all([inHand(ahead), inHand(lending)])
        return {
          ...(hasNone(lendingHere) ? {} : { tab: ACROSS }),
          real: {
            ...(hasNone(debtHere) ? {} : { lead: { blocks: { 'Debt maturities': (waiting) => <MaturitiesBlock name={name} page={page} answer={ahead} here={debtHere} waiting={waiting} /> } } }),
            ...(hasNone(lendingHere) ? {} : { door: { blocks: { 'Bank lending standards': (waiting) => <LendingBlock name={name} page={page} first={owed} lending={lending} here={lendingHere} waiting={waiting} /> } } }),
          },
          foot: <SourceLines answers={[owed.then((came) => (came.state === 'ready' && came.data ? ready({ sources: came.data.sources.slice(0, 1) }) : ready(null))), lending]} />,
        }
      },
      companies: async ({ name, id, page }) => {
        const owed = companyDebt(id), funds = bondFunds('credit', id), [debtHere, here] = await Promise.all([inHand(owed), inHand(funds)])
        return {
          real: {
            ...(hasNone(debtHere) ? {} : { carry: { blocks: { 'Debt and profit': (waiting) => <DebtProfitBlock id={id} name={name} page={page} answer={owed} here={debtHere} waiting={waiting} /> } } }),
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
