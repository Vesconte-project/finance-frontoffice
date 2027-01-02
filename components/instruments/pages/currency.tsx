import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import CurrencyOverview from '@/components/instruments/pages/currency-overview'
import CurrencyRates from '@/components/instruments/pages/currency-rates'
import { TabCode } from '@/components/instruments/tabs/currency'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { OWN_MONEY } from '@/lib/instruments/currencies'
import { currencyStudy, findCurrency } from '@/lib/instruments/currency-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { viewValue, withViewParam, type CurrencyView } from '@/lib/view-params'

/** Every figure is the backend's, in the reader's money. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurrency(slug)
  if (!found) return findBeingBuilt('currency', slug)
  const { id, name, code, codes, study, late } = found
  const choice: CurrencyView = { param: 'currency', own: OWN_MONEY, note: code === OWN_MONEY ? 'Trade basket' : 'Daily rate', exact: true, ...(codes ? { codes } : {}) }
  /** The reader's money, the same on every tab. */
  const from = (view: TabView) => { const money = viewValue(choice, view.currency); return { money, answer: currencyStudy({ id, code, money }) } }
  const tab = (key: string, view: TabView) => { const { money } = from(view); return { id, name, code, money, page: withViewParam(instrumentHref('currency', slug, key), 'currency', money === OWN_MONEY ? null : money) } }
  return {
    identity: { kind: 'currency', name, code, line: study?.line ?? 'Currency', value: study?.value ?? null, change: study?.change ?? null, follows: choice, late },
    says: (view) => { const { money, answer } = from(view); return { option: money, study: answer } },
    choices: { overview: [choice], rates: [choice] },
    tabs: tabsOfKind(BEING_BUILT.currency, name, {
      overview: (view) => CurrencyOverview({ ...tab('overview', view), home: instrumentHref('currency', slug), study: from(view).answer, basket: study?.basket ?? null }),
      rates: (view) => CurrencyRates(tab('rates', view)),
    }),
  }
}

const source: InstrumentSource = { kind: 'currency', find, code: <TabCode /> }
export default source
