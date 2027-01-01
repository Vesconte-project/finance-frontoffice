import type { ReactNode } from 'react'
import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import styles from '@/components/instruments/blocks/CommoditySupply.module.css'
import { BalanceBlock, FlowsBlock, NationalCredit, ProducersBlock, StocksBlock, StorageBlock, SupplyCredit } from '@/components/instruments/tabs/commodity'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { hasStocks, hasUse } from '@/lib/instruments/commodity-supply'
import { nationalOf, supplyOf } from '@/lib/instruments/commodity-supply-source'
import type { MarketTab } from '@/lib/instruments/market-page'

const both = (ofCountry: ReactNode, ofWorld: ReactNode) => (ofCountry && ofWorld ? <div className={styles.both}>{ofCountry}{ofWorld}</div> : ofCountry || ofWorld)

async function drawn({ id, name, page }: MarketTab) {
  const [supply, national] = await Promise.all([supplyOf(id), nationalOf(id)])
  const storage = both(national?.stocks.length ? <StorageBlock id={id} page={page} name={name} national={national} /> : null, supply && hasStocks(supply) ? <StocksBlock name={name} supply={supply} /> : null)
  const balance = both(national?.flows.length ? <FlowsBlock id={id} page={page} name={name} national={national} /> : null, supply && hasUse(supply) ? <BalanceBlock name={name} supply={supply} /> : null)
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.commodity['supply-demand']} name={name}
      real={{
        ...(storage ? { lead: { blocks: { '{name} in storage': () => storage } } } : {}),
        ...(supply ? { producers: { blocks: { 'Producing countries': () => <ProducersBlock name={name} supply={supply} /> } } } : {}),
        ...(balance ? { balance: { blocks: { 'Supply and use': () => balance } } } : {}),
      }}
      foot={supply || national ? <>{national ? <NationalCredit national={national} /> : null}{supply ? <SupplyCredit supply={supply} /> : null}</> : null}
    />
  )
}

/** One answer decides the tab: without it every block says what it will show, and so does one that it has no figure for. Where it has the years of the world and the weeks of one country, both stand in the block. */
export default async function CommoditySupplyDemand(tab: MarketTab) { return whole(drawn(tab)) }
