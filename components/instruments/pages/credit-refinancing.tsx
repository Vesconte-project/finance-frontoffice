import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import type { DebtAhead } from '@/components/instruments/blocks/company-debt'
import SourceLines from '@/components/instruments/SourceLines'
import { LendingBlock, MaturitiesBlock } from '@/components/instruments/tabs/credit'
import { hasNone, ready, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, type BuiltTab } from '@/lib/instruments/being-built'
import type { CompanyDebt } from '@/lib/instruments/company-debt'
import { companyDebt } from '@/lib/instruments/company-debt-source'
import { inHand } from '@/lib/instruments/events-source'
import { lendingStandards } from '@/lib/instruments/lending-source'
import type { MarketTab } from '@/lib/instruments/market-page'

/** What banks said of their loans stands across the page, over the new bonds that still wait. Without it the two places share a row. */
const LOANS = BEING_BUILT.credit.refinancing, ACROSS: BuiltTab = { ...LOANS, chapters: LOANS.chapters.map((chapter) => ('id' in chapter && chapter.id === 'door' ? { ...chapter, place: 'column', panels: chapter.panels.toReversed() } : chapter)) }

/** What this tab draws of the debt: the list stays on that of the companies. */
const aheadOf = (debt: Answer<CompanyDebt | null>): Answer<DebtAhead | null> => (debt.state === 'ready' ? ready(debt.data && { scope: debt.data.scope, due: debt.data.due }) : debt)

export default async function CreditRefinancing({ name, id, page }: MarketTab) {
  // Neither waits for the other. A late one has its room, and the lending its place across the page, whatever it says.
  const owed = companyDebt(id), ahead = owed.then(aheadOf), lending = lendingStandards(id), [debtHere, lendingHere] = await Promise.all([inHand(ahead), inHand(lending)])
  return (
    <BeingBuiltTab
      tab={hasNone(lendingHere) ? LOANS : ACROSS} name={name}
      real={{
        ...(hasNone(debtHere) ? {} : { lead: { blocks: { 'Debt maturities': (waiting) => <MaturitiesBlock name={name} page={page} answer={ahead} here={debtHere} waiting={waiting} /> } } }),
        ...(hasNone(lendingHere) ? {} : { door: { blocks: { 'Bank lending standards': (waiting) => <LendingBlock name={name} page={page} first={owed} lending={lending} here={lendingHere} waiting={waiting} /> } } }),
      }}
      foot={<SourceLines answers={[owed.then((came) => (came.state === 'ready' && came.data ? ready({ sources: came.data.sources.slice(0, 1) }) : ready(null))), lending]} />}
    />
  )
}
