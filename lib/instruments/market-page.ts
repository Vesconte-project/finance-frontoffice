import { viewDefault, viewOption, viewValue, withViewParam, type PageViews, type ViewParam } from '../view-params'
import type { Answer } from './answer'
import { instrumentHref } from './href'
import { INSTRUMENT_KINDS } from './kinds'
import type { FoundMarket } from './market-source'
import type { MarketKind, MarketStudy } from './markets'
import type { InstrumentContent, TabView } from './page'

export type Asked = Readonly<Partial<Record<ViewParam, string>>>
/** What a tab of one of these pages is drawn from. */
export type MarketTab = {
  name: string
  id: string
  /** What the reader chose of the page-wide choices. One that stands at its default is not here. */
  asked: Asked
  page: string
}
/** The same of the first tab, which has the figures of the band. */
export type MarketOverview = MarketTab & { study: Promise<Answer<MarketStudy>> }

/**
 * What the pages of an index, a coin, a commodity and company credit have alike: what the band says under the choices of the address,
 * and what each tab is given of them. The file of the kind says which choices there are and what the first answer is.
 */
export function marketPage(kind: MarketKind, slug: string, { id, name, study, late }: FoundMarket, { choices, open = [], read }: {
  /** The page-wide choices its figures follow. */
  choices: PageViews
  /** Those that only the first answer can bring, until it does: what the address names of one is passed on as it is. */
  open?: readonly Exclude<ViewParam, 'currency'>[]
  /** The first answer, under what the reader asked for. */
  read: (asked: Asked) => Promise<Answer<MarketStudy>>
}): { band: Omit<InstrumentContent, 'tabs'>; tab: (key: string, view: TabView) => MarketTab; overview: (view: TabView) => MarketOverview } {
  const any = choices.length > 0
  const asked = (view: TabView): Asked => Object.fromEntries([
    ...choices.flatMap((choice) => { const chosen = viewValue(choice, view[choice.param]); return chosen === viewDefault(choice) ? [] : [[choice.param, chosen]] }),
    ...open.flatMap((param) => (view[param] ? [[param, view[param]]] : [])),
  ])
  const tab = (key: string, view: TabView): MarketTab => {
    const chosen = asked(view)
    return { name, id, asked: chosen, page: (Object.keys(chosen) as ViewParam[]).reduce((to, param) => withViewParam(to, param, chosen[param]!), instrumentHref(kind, slug, key)) }
  }
  return {
    band: {
      identity: { kind, name, code: null, line: study?.line ?? INSTRUMENT_KINDS[kind].label, value: study?.value ?? null, change: study?.change ?? null, ...(any ? { follows: choices } : late ? { follows: 'tab' } : {}), late },
      ...(any || late ? { says: (view) => ({ option: any ? viewOption(choices, (param) => view[param]) : null, study: read(asked(view)) }) } : {}),
      ...(any ? { choices: { overview: choices } } : {}),
    },
    tab,
    overview: (view) => ({ ...tab('overview', view), study: read(asked(view)) }),
  }
}
