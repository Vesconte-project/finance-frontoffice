import { BeingBuiltTab, whole } from '@/components/instruments/BeingBuiltPage'
import { CoinCompaniesBlock, CoinFundsBlock } from '@/components/instruments/tabs/crypto'
import { BEING_BUILT, isChapter, type BuiltTab } from '@/lib/instruments/being-built'
import type { MarketTab } from '@/lib/instruments/market-page'
import { coinCompanies, coinFunds, OWN_MONEY } from '@/lib/instruments/market-source'

/** The funds stand across the page, over the companies, when either has come. Without both the two places share a row. */
const FUNDS = BEING_BUILT.crypto['funds-companies'], ACROSS: BuiltTab = isChapter(FUNDS.lead) ? FUNDS : { ...FUNDS, lead: { id: 'lead', place: 'column', panels: FUNDS.lead } }

async function drawn({ id, name, page, asked: { currency: money = OWN_MONEY } }: MarketTab) {
  // The first blocks of the tab, each as long as its list: the tab comes whole when their one answer is here, so that it moves nothing.
  const [funds, companies] = await Promise.all([coinFunds(id, money), coinCompanies(id, money)]), at = { name, page }
  return (
    <BeingBuiltTab
      tab={[funds, companies].some((came) => came.state === 'ready' && came.data) ? ACROSS : FUNDS} name={name}
      real={{ lead: { blocks: {
        ...(funds.state === 'ready' && !funds.data ? {} : { '{name} funds': (waiting) => <CoinFundsBlock {...at} funds={funds} waiting={waiting} /> }),
        ...(companies.state === 'ready' && !companies.data ? {} : { '{name} companies': (waiting) => <CoinCompaniesBlock {...at} companies={companies} waiting={waiting} /> }),
      } } }}
    />
  )
}

export default async function CryptoFundsCompanies(tab: MarketTab) { return whole(drawn(tab)) }
