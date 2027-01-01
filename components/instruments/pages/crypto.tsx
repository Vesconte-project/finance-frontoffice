import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import CryptoFundsCompanies from '@/components/instruments/pages/crypto-funds-companies'
import CryptoOverview from '@/components/instruments/pages/crypto-overview'
import { TabCode } from '@/components/instruments/tabs/crypto'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { marketPage } from '@/lib/instruments/market-page'
import { coinMoney, findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** A coin, in the reader's money. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('crypto', slug)
  if (!found) return findBeingBuilt('crypto', slug)
  const { id, name } = found, codes = await coinMoney()
  const { band, tab, overview } = marketPage('crypto', slug, found, {
    choices: [{ param: 'currency', own: OWN_MONEY, note: 'Daily price', ...(codes ? { codes } : {}) }],
    read: ({ currency = OWN_MONEY }) => marketStudy({ id, kind: 'crypto', money: currency }),
  })
  return {
    ...band,
    tabs: tabsOfKind(BEING_BUILT.crypto, name, {
      overview: (view) => CryptoOverview(overview(view)),
      'funds-companies': (view) => CryptoFundsCompanies(tab('funds-companies', view)),
    }),
  }
}

const source: InstrumentSource = { kind: 'crypto', find, code: <TabCode /> }
export default source
