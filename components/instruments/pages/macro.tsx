import examples from '@/components/instruments/pages/macro-example'
import { Overview, Releases } from '@/components/instruments/pages/indicator-tabs'
import { instrumentHref } from '@/lib/instruments/href'
import { TODAY } from '@/lib/instruments/indicator'
import { findIndicator, indicatorReleases, indicatorStudy } from '@/lib/instruments/indicator-source'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { knownOnChoice } from '@/lib/instruments/view-choices'
import { viewValue } from '@/lib/view-params'

async function indicator(slug: string): Promise<InstrumentContent | null> {
  const found = await findIndicator(slug)
  if (!found) return null
  const { id, name, study, days, tab } = found, known = { ...knownOnChoice(days), days: true as const }, page = instrumentHref('macro', slug)
  /** Both tabs read the two answers of the day in the address. */
  const from = (view: TabView) => {
    const option = viewValue(known, view.known), on = option === TODAY ? null : option
    return { name, label: study?.label ?? name, page, option, study: indicatorStudy(id, on), releases: indicatorReleases(id, on) }
  }
  return {
    identity: { kind: 'macro', name, code: null, line: study?.line ?? 'Indicator', value: study?.value ?? null, change: study?.change ?? null, follows: known },
    choices: { overview: [known], releases: [known] },
    ...(tab instanceof Promise ? { unsure: { releases: tab } } : {}),
    tabs: {
      overview: (view) => <Overview {...from(view)} tab={tab} />,
      ...(tab ? { releases: (view: TabView) => <Releases {...from(view)} /> } : {}),
    },
  }
}

const source: InstrumentSource = { kind: 'macro', find: async (slug) => await examples.find(slug) ?? indicator(slug) }
export default source
