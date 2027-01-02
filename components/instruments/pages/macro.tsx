import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import MacroExpected from '@/components/instruments/pages/macro-expected'
import MacroOverview from '@/components/instruments/pages/macro-overview'
import MacroReleases from '@/components/instruments/pages/macro-releases'
import { TabCode } from '@/components/instruments/tabs/macro'
import { inHand } from '@/lib/instruments/events-source'
import { hasForecasts } from '@/lib/instruments/forecasts-source'
import { instrumentHref } from '@/lib/instruments/href'
import { TODAY } from '@/lib/instruments/indicator'
import { findIndicator, indicatorStudy } from '@/lib/instruments/indicator-source'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { knownOnChoice } from '@/lib/instruments/view-choices'
import { viewValue, withViewParam } from '@/lib/view-params'

/** Every figure is the backend's. One without figures that it or the site lists says «Being built»; one nobody knows has no page. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const asked = hasForecasts(`macro:${slug}`), found = await findIndicator(slug)
  if (!found) return findBeingBuilt('macro', slug)
  const { id, name, study, late, days, tab: releases } = found, page = instrumentHref('macro', slug)
  const expected = await inHand(asked) ?? asked
  const knownOf = (offered: readonly string[]) => ({ ...knownOnChoice(offered), days: true as const }), known = knownOf(days instanceof Promise ? [] : days)
  const choices = (choice: typeof known) => ({ overview: [choice], ...(expected ? { expected: [choice] } : {}), releases: [choice] })
  /** The day of the address, the same on every tab. */
  const dayOf = (view: TabView) => { const option = viewValue(known, view.known); return { option, on: option === TODAY ? null : option } }
  const tab = (key: string, view: TabView) => { const { option, on } = dayOf(view); return { id, name, label: study?.label ?? name, page, here: withViewParam(instrumentHref('macro', slug, key), 'known', on), option, on } }
  return {
    identity: { kind: 'macro', name, code: null, line: study?.line ?? 'Indicator', value: study?.value ?? null, change: study?.change ?? null, follows: known, late },
    says: (view) => { const { option, on } = dayOf(view); return { option, study: indicatorStudy(id, on) } },
    choices: choices(known),
    ...(days instanceof Promise ? { awaited: choices(known), later: days.then((offered) => choices(knownOf(offered))) } : {}),
    unsure: { ...(expected instanceof Promise ? { expected } : {}), ...(releases instanceof Promise ? { releases } : {}) },
    tabs: {
      overview: (view) => MacroOverview({ ...tab('overview', view), slug, releases }),
      ...(expected ? { expected: (view) => MacroExpected(tab('expected', view)) } : {}),
      ...(releases ? { releases: (view) => MacroReleases(tab('releases', view)) } : {}),
    },
  }
}

const source: InstrumentSource = { kind: 'macro', find, code: <TabCode /> }
export default source
