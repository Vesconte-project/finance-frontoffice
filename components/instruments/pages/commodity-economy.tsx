import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { ConsumerPricesBlock, CurrenciesBlock, InflationPartBlock, NetExportsBlock, TradeCredit } from '@/components/instruments/tabs/commodity'
import { hasNothing, ready } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { hasTrade } from '@/lib/instruments/commodity-supply'
import { supplyOf } from '@/lib/instruments/commodity-supply-source'
import { inHand } from '@/lib/instruments/events-source'
import type { MarketTab } from '@/lib/instruments/market-page'
import { linkedCurrencies } from '@/lib/instruments/market-source'
import type { CommodityLines } from '@/lib/instruments/markets'
import { consumerPricesOf, inflationPartOf } from '@/lib/instruments/study-lines-source'

export default async function CommodityEconomy({ id, name, page, byMonth, monthOf }: MarketTab & CommodityLines) {
  // Asked for together, before any is waited for.
  const currencies = byMonth ? linkedCurrencies(id) : null, trade = supplyOf(id).then((supply) => ready(supply && hasTrade(supply) ? supply : null)), prices = consumerPricesOf(id), part = inflationPartOf(id)
  const [here, pricesHere, partHere] = await Promise.all([inHand(trade), inHand(prices), inHand(part)])
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.commodity.economy} name={name}
      real={{
        ...(hasNothing(pricesHere) ? {} : { lead: { blocks: { '{name} and consumer prices': (waiting) => <ConsumerPricesBlock title={`${name} and consumer prices`} name={name} came={pricesHere ?? prices} waiting={waiting} /> } } }),
        ...(hasNothing(here) ? {} : { 'net-exports': { blocks: { 'Net exports by country': (waiting) => <NetExportsBlock name={name} came={here ?? trade} waiting={waiting} /> } } }),
        ...(currencies ? { currencies: { blocks: { 'Currencies and the price': (waiting) => <CurrenciesBlock name={name} page={page} line={monthOf()} currencies={currencies} waiting={waiting} /> } } } : {}),
        ...(hasNothing(partHere) ? {} : { inflation: { blocks: { 'Contribution to inflation': (waiting) => <InflationPartBlock name={name} came={partHere ?? part} waiting={waiting} /> } } }),
      }}
      foot={<><SourceLines answers={[...(currencies ? [currencies] : []), prices, part]} /><TradeCredit came={here ?? trade} /></>}
    />
  )
}
