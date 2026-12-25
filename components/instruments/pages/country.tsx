import { BeingBuiltTab, findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { ConnectedBlock } from '@/components/instruments/pages/connected'
import { SectorsBlock, StudyChapter } from '@/components/instruments/pages/country-tabs'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { FIGURES, figureChoice, isFigure } from '@/lib/instruments/countries'
import { countryLatest, countryLinks, countrySectors, countryStudy, findCountry } from '@/lib/instruments/country-source'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { viewDefault, viewValue, withViewParam } from '@/lib/view-params'

/**
 * Every figure is the backend's. The tabs are the ones `being-built.ts` describes, in the order of `kinds.ts`: a tab with
 * figures of its own gets its line in `real`, by its key.
 */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCountry(slug)
  if (!found) return findBeingBuilt('country', slug)
  const { id, name, study, late } = found, choice = figureChoice(study?.lines), without = study !== null && !study.lines.length
  /** The figure of the address, the same on every tab. */
  const from = (view: TabView) => {
    const asked = viewValue(choice, view.figure), figure = isFigure(asked) ? asked : 'output', own = asked === viewDefault(choice) ? null : figure
    return { asked, figure, own, answer: countryStudy(id, own) }
  }
  const overview = (view: TabView) => {
    const { figure, own, answer } = from(view)
    const page = withViewParam(instrumentHref('country', slug), 'figure', own), latest = countryLatest(id), sectors = countrySectors(id), links = countryLinks(id), at = { name, page, first: answer }
    return {
      real: {
        study: { whole: () => <StudyChapter name={name} page={page} study={answer} none={without} title={without ? 'Economy' : FIGURES[figure].title ?? FIGURES[figure].label} latest={latest} /> },
        ...(without ? {} : { sectors: { blocks: { 'Output by sector': (waiting: React.ReactNode) => <SectorsBlock {...at} sectors={sectors} waiting={waiting} /> } } }),
        connected: { blocks: { 'Connected to': (waiting: React.ReactNode) => <ConnectedBlock {...at} links={links} waiting={waiting} /> } },
      },
      foot: <SourceLines answers={[answer, latest, sectors]}>Changes are worked out from the published figures.</SourceLines>,
    }
  }
  return {
    identity: { kind: 'country', name, code: null, line: study?.line || INSTRUMENT_KINDS.country.label, value: study?.value ?? null, change: study?.change ?? null, follows: choice, late },
    says: (view) => { const { asked, answer } = from(view); return { option: asked, study: answer } },
    choices: { overview: [choice] },
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.country).map(([key, tab]) => [key, (view: TabView) => <BeingBuiltTab tab={tab} name={name} {...(key === 'overview' ? overview(view) : {})} />])),
    ...(without ? { mark: <BeingBuiltBadge />, description: `${name}: none of the sources has a figure of its economy.` } : {}),
  }
}

const source: InstrumentSource = { kind: 'country', find }
export default source
