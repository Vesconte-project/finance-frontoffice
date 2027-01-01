import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { CompaniesMovedBlock, SellersBlock } from '@/components/instruments/tabs/commodity'
import { hasNone, ready } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { inHand } from '@/lib/instruments/events-source'
import type { MarketTab } from '@/lib/instruments/market-page'
import { companiesMoved } from '@/lib/instruments/market-source'

async function drawn({ id, name, page }: MarketTab) {
  const moved = companiesMoved(id), sellers = companiesOf(id), [came, here] = await Promise.all([sellers, inHand(moved)])
  // Too few say so: the place of the list says what it will be.
  const shown = came.state !== 'ready' ? came : came.data && ready(came.data)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.commodity.companies} name={name}
      real={{
        ...(shown ? { lead: { blocks: { '{name} sellers': () => <SellersBlock name={name} page={page} came={shown} /> } } } : {}),
        // Known to have none, it is a place like the others that wait.
        ...(hasNone(here) ? {} : { 'shares-moved': { blocks: { 'Share price reaction': (waiting) => <CompaniesMovedBlock name={name} page={page} first={sellers} moved={moved} here={here} waiting={waiting} /> } } }),
      }}
      foot={<SourceLines answers={[moved]} />}
    />
  )
}

export default async function CommodityCompanies(tab: MarketTab) { return whole(drawn(tab)) }
