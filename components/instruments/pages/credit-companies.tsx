import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { BondFundsBlock, DebtProfitBlock } from '@/components/instruments/tabs/credit'
import { hasNone } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { bondFunds } from '@/lib/instruments/bond-funds-source'
import { companyDebt } from '@/lib/instruments/company-debt-source'
import { inHand } from '@/lib/instruments/events-source'
import type { MarketTab } from '@/lib/instruments/market-page'

export default async function CreditCompanies({ name, id, page }: MarketTab) {
  const owed = companyDebt(id), funds = bondFunds('credit', id), [debtHere, here] = await Promise.all([inHand(owed), inHand(funds)])
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.credit.companies} name={name}
      real={{
        ...(hasNone(debtHere) ? {} : { carry: { blocks: { 'Debt and profit': (waiting) => <DebtProfitBlock id={id} name={name} page={page} answer={owed} here={debtHere} waiting={waiting} /> } } }),
        funds: { blocks: { 'Bond funds': (waiting) => <BondFundsBlock name={name} page={page} first={owed} funds={funds} here={here} waiting={waiting} /> } },
      }}
      foot={<SourceLines answers={[owed]} />}
    />
  )
}
