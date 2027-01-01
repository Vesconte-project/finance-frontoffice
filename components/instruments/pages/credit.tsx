import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import CreditCompanies from '@/components/instruments/pages/credit-companies'
import CreditOverview from '@/components/instruments/pages/credit-overview'
import CreditRefinancing from '@/components/instruments/pages/credit-refinancing'
import { TabCode } from '@/components/instruments/tabs/credit'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { marketPage } from '@/lib/instruments/market-page'
import { findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'

/** What companies pay to borrow over the government, by month. There is one such market, so the place of the related ones waits. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('credit', slug)
  if (!found) return findBeingBuilt('credit', slug)
  const { band, tab, overview } = marketPage('credit', slug, found, { choices: [], read: () => marketStudy({ id: found.id, kind: 'credit', money: OWN_MONEY }) })
  return {
    ...band,
    tabs: tabsOfKind(BEING_BUILT.credit, found.name, {
      overview: (view) => CreditOverview(overview(view)),
      refinancing: (view) => CreditRefinancing(tab('refinancing', view)),
      companies: (view) => CreditCompanies(tab('companies', view)),
    }),
  }
}

const source: InstrumentSource = { kind: 'credit', find, code: <TabCode /> }
export default source
