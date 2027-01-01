import type { ReactNode } from 'react'
import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import { GAP, RATE } from '@/components/instruments/bonds/looks'
import SourceLines from '@/components/instruments/SourceLines'
import { AboveBondsBlock, BondFundsBlock, CorrelationBlock, HigherYieldsBlock, ProfitYieldsBlock } from '@/components/instruments/tabs/yields'
import { ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, withoutChapters } from '@/lib/instruments/being-built'
import { isFundless } from '@/lib/instruments/bond-funds'
import { bondFunds } from '@/lib/instruments/bond-funds-source'
import { companiesAbove } from '@/lib/instruments/country-source'
import { inHand } from '@/lib/instruments/events-source'
import { fundMoves } from '@/lib/instruments/fund-source'
import type { YieldStudy, YieldTab } from '@/lib/instruments/rates'
import { yieldStudy } from '@/lib/instruments/rates-source'
import { SHARES_AND_BONDS } from '@/lib/instruments/shares-and-bonds'

/** What the answer of one maturity has for other tabs than this one: of its figures only the yield is there. */
const BESIDE_YIELDS = ['After inflation', 'Inflation priced in', 'Slope', 'Policy rate', 'Less inflation', 'Gap to the euro area']

async function drawn({ id, name, page, line, own, known }: YieldTab) {
  const answer = yieldStudy(id, own), at = { name, page }, funds = SHARES_AND_BONDS[id], companies = companiesAbove(id, known, line), held = bondFunds('yields', id)
  const [moves, here, holders] = await Promise.all([funds ? fundMoves(funds.shares, null, funds.traded) : null, inHand(companies), inHand(held)]), beside = { ...at, id, companies, here }
  // Where no list tells whose bonds they are, there will be no such funds.
  const fundless = holders?.state === 'ready' && isFundless(holders.data), tab = BEING_BUILT.yields.stocks
  return (
    <BeingBuiltTab
      tab={fundless ? withoutChapters(tab, ['funds']) : tab} name={name}
      real={{
        lead: { blocks: { 'Profit and bond yields': (waiting) => <ProfitYieldsBlock {...beside} waiting={waiting} /> } },
        ...(moves ? { link: { measure: RATE, blocks: { Correlation: (waiting: ReactNode) => <CorrelationBlock {...at} moves={moves} {...funds} waiting={waiting} /> } } } : {}),
        paying: { measure: GAP, blocks: {
          'Companies above bonds': (waiting) => <AboveBondsBlock {...beside} first={companies} waiting={waiting} />,
          'Dividend yield': (waiting) => <HigherYieldsBlock {...beside} first={companies} waiting={waiting} />,
        } },
        ...(fundless ? {} : { funds: { blocks: { 'Bond funds': (waiting: ReactNode) => <BondFundsBlock {...at} first={companies} funds={held} here={holders} beside="At least 80% of each fund is in these bonds." waiting={waiting} /> } } }),
      }}
      foot={<SourceLines answers={[companies, companies.then<Answer<YieldStudy | null>>((came) => (came.state === 'ready' && came.data ? answer : ready(null)))]} elsewhere={BESIDE_YIELDS} />}
    />
  )
}

export default async function YieldsStocks(tab: YieldTab) { return whole(drawn(tab)) }
