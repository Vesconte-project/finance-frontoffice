import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import YieldsCurve from '@/components/instruments/pages/yields-curve'
import YieldsOverview from '@/components/instruments/pages/yields-overview'
import YieldsStocks from '@/components/instruments/pages/yields-stocks'
import { TabCode } from '@/components/instruments/tabs/yields'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { maturityOf } from '@/lib/instruments/rates'
import { findCurve, yieldStudy } from '@/lib/instruments/rates-source'
import { viewDefault, viewValue, withViewParam } from '@/lib/view-params'

/** Every figure is the backend's. A block it has nothing for says «Being built», in its place. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCurve(slug)
  if (!found) return findBeingBuilt('yields', slug)
  const { id, name, study, late } = found, maturity = maturityOf(study?.lines)
  /** The maturity of the address, and null for the one the page opens on. */
  const lineOf = (view: TabView) => { const line = viewValue(maturity, view.maturity); return { line, own: line === viewDefault(maturity) ? null : line } }
  const tab = (key: string, view: TabView) => { const { line, own } = lineOf(view); return { id, name, line, own, page: withViewParam(instrumentHref('yields', slug, key), 'maturity', own), known: view.known ?? null } }
  return {
    identity: { kind: 'yields', name, code: null, line: study?.line ?? 'Government bonds', value: study?.value ?? null, change: study?.change ?? null, follows: maturity, late },
    says: (view) => { const { line, own } = lineOf(view); return { option: line, study: yieldStudy(id, own) } },
    choices: { overview: [maturity] },
    tabs: tabsOfKind(BEING_BUILT.yields, name, {
      overview: (view) => YieldsOverview({ ...tab('overview', view), twice: study?.twice ?? false }),
      curve: (view) => YieldsCurve(tab('curve', view)),
      stocks: (view) => YieldsStocks(tab('stocks', view)),
    }),
  }
}

const source: InstrumentSource = { kind: 'yields', find, code: <TabCode /> }
export default source
