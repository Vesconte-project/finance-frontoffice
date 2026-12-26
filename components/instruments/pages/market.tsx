import { BeingBuiltTab, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import type { Answer } from '@/lib/instruments/answer'
import type { BuiltTab } from '@/lib/instruments/being-built'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { FoundMarket } from '@/lib/instruments/market-source'
import type { MarketKind, MarketStudy } from '@/lib/instruments/markets'
import type { InstrumentContent, TabView } from '@/lib/instruments/page'
import { viewDefault, viewOption, viewValue, withViewParam, type PageViews, type ViewParam } from '@/lib/view-params'

export type Asked = Readonly<Partial<Record<ViewParam, string>>>
/** What a tab of one of these pages is drawn from. */
export type MarketTab = {
  name: string
  id: string
  /** What the reader chose of the page-wide choices. One that stands at its default is not here. */
  asked: Asked
  page: string
  study: Promise<Answer<MarketStudy>>
}

/** What draws a tab that is not the overview. */
export type OtherTab = (tab: Omit<MarketTab, 'study'>) => DrawnTab | Promise<DrawnTab>
export type DrawnTab = { /** The tab without a chapter it will never have. */ tab?: BuiltTab; real: RealBlocks; foot: React.ReactNode }

/**
 * The page of an index, a coin, a commodity or company credit: its band and its tabs, in the order of `being-built.ts`. The file of a kind says
 * which blocks of the overview are real. Every figure is the backend's.
 */
export function marketPage(kind: MarketKind, slug: string, { id, name, study, late }: FoundMarket, { choices, open = [], read, tabs, overview, others = {} }: {
  /** The page-wide choices its figures follow. */
  choices: PageViews
  /** Those that only the first answer can bring, until it does: what the address names of one is passed on as it is. */
  open?: readonly Exclude<ViewParam, 'currency'>[]
  /** The first answer, under what the reader asked for. */
  read: (asked: Asked) => Promise<Answer<MarketStudy>>
  tabs: Readonly<Record<string, BuiltTab>>
  overview: (tab: MarketTab) => DrawnTab | Promise<DrawnTab>
  /** The same for the other tabs that have figures. */
  others?: Readonly<Record<string, OtherTab>>
}): InstrumentContent {
  const any = choices.length > 0
  const asked = (view: TabView): Asked => Object.fromEntries([
    ...choices.flatMap((choice) => { const chosen = viewValue(choice, view[choice.param]); return chosen === viewDefault(choice) ? [] : [[choice.param, chosen]] }),
    ...open.flatMap((param) => (view[param] ? [[param, view[param]]] : [])),
  ])
  return {
    identity: { kind, name, code: null, line: study?.line ?? INSTRUMENT_KINDS[kind].label, value: study?.value ?? null, change: study?.change ?? null, ...(any ? { follows: choices } : late ? { follows: 'tab' } : {}), late },
    ...(any || late ? { says: (view) => ({ option: any ? viewOption(choices, (param) => view[param]) : null, study: read(asked(view)) }) } : {}),
    ...(any ? { choices: { overview: choices } } : {}),
    tabs: Object.fromEntries(Object.entries(tabs).map(([key, tab]) => [key, async (view: TabView) => {
      const chosen = asked(view), at = { name, id, asked: chosen, page: (Object.keys(chosen) as ViewParam[]).reduce((to, param) => withViewParam(to, param, chosen[param]!), instrumentHref(kind, slug, key)) }
      return <BeingBuiltTab tab={tab} name={name} {...(key === 'overview' ? await overview({ ...at, study: read(chosen) }) : await others[key]?.(at))} />
    }])),
  }
}
