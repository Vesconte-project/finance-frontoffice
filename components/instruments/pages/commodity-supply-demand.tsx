import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import { BalanceBlock, ProducersBlock, StocksBlock, SupplyCredit } from '@/components/instruments/tabs/commodity'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { hasStocks, hasUse } from '@/lib/instruments/commodity-supply'
import { supplyOf } from '@/lib/instruments/commodity-supply-source'
import type { MarketTab } from '@/lib/instruments/market-page'

async function drawn({ id, name }: MarketTab) {
  const supply = await supplyOf(id), tab = BEING_BUILT.commodity['supply-demand']
  if (!supply) return <BeingBuiltTab tab={tab} name={name} />
  const at = { name, supply }
  return (
    <BeingBuiltTab
      tab={tab} name={name}
      real={{
        ...(hasStocks(supply) ? { lead: { blocks: { '{name} in storage': () => <StocksBlock {...at} /> } } } : {}),
        producers: { blocks: { 'Producing countries': () => <ProducersBlock {...at} /> } },
        ...(hasUse(supply) ? { balance: { blocks: { 'Supply and use': () => <BalanceBlock {...at} /> } } } : {}),
      }}
      foot={<SupplyCredit supply={supply} />}
    />
  )
}

/** One answer decides the tab: without it every block says what it will show, and so does one that it has no figure for. */
export default async function CommoditySupplyDemand(tab: MarketTab) { return whole(drawn(tab)) }
