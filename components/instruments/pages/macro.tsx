import { Chapter, findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import { Overview, Releases } from '@/components/instruments/pages/indicator-tabs'
import { ForecastsTab } from '@/components/instruments/pages/forecasts'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import SourceLines from '@/components/instruments/SourceLines'
import { ownChapters } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import { hasForecasts, instrumentForecasts } from '@/lib/instruments/forecasts-source'
import { instrumentHref } from '@/lib/instruments/href'
import { TODAY } from '@/lib/instruments/indicator'
import { findIndicator, indicatorCountries, indicatorLinks, indicatorReleases, indicatorStudy } from '@/lib/instruments/indicator-source'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { timesOf } from '@/lib/instruments/times-source'
import { knownOnChoice } from '@/lib/instruments/view-choices'
import { viewValue, withViewParam } from '@/lib/view-params'

/** Every figure is the backend's. One without figures that it or the site lists says «Being built»; one nobody knows has no page. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const asked = hasForecasts(`macro:${slug}`), found = await findIndicator(slug)
  if (!found) return findBeingBuilt('macro', slug)
  const { id, name, study, late, days, tab } = found, [own] = ownChapters('macro', slug), page = instrumentHref('macro', slug)
  const expected = await inHand(asked) ?? asked
  const knownOf = (offered: readonly string[]) => ({ ...knownOnChoice(offered), days: true as const }), known = knownOf(days instanceof Promise ? [] : days)
  const choices = (choice: typeof known) => ({ overview: [choice], ...(expected ? { expected: [choice] } : {}), releases: [choice] })
  /** Both tabs read the two answers of the day in the address. */
  const from = (tab: string, view: TabView) => {
    const option = viewValue(known, view.known), on = option === TODAY ? null : option
    return { name, label: study?.label ?? name, page, here: withViewParam(instrumentHref('macro', slug, tab), 'known', on), option, study: indicatorStudy(id, on), releases: indicatorReleases(id, on), countries: indicatorCountries(id, on) }
  }
  return {
    identity: { kind: 'macro', name, code: null, line: study?.line ?? 'Indicator', value: study?.value ?? null, change: study?.change ?? null, follows: known, late },
    says: (view) => { const { option, study } = from('overview', view); return { option, study } },
    choices: choices(known),
    ...(days instanceof Promise ? { awaited: choices(known), later: days.then((offered) => choices(knownOf(offered))) } : {}),
    unsure: { ...(expected instanceof Promise ? { expected } : {}), ...(tab instanceof Promise ? { releases: tab } : {}) },
    tabs: {
      overview: async (view) => {
        // What happened since is not of a past day: the falls and the periods are of today's page alone.
        const given = from('overview', view), links = indicatorLinks(id), times = given.option === TODAY ? timesOf('macro', id) : null, timesHere = times && await inHand(times)
        return <Overview {...given} tab={tab} links={links} times={times && { times, here: timesHere }} waits={own && { title: own.title!, place: <Chapter chapter={own} name={name} /> }} />
      },
      ...(expected ? { expected: async (view: TabView) => {
        const { option, here } = from('expected', view), forecasts = instrumentForecasts(id, option === TODAY ? null : option), at = { name, page: here, forecasts, here: await inHand(forecasts) }
        return <InstrumentPage lead={<ForecastsTab {...at} />} foot={<SourceLines answers={[forecasts]} />} />
      } } : {}),
      ...(tab ? { releases: (view: TabView) => <Releases {...from('releases', view)} /> } : {}),
    },
  }
}

const source: InstrumentSource = { kind: 'macro', find }
export default source
