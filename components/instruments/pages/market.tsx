import { Suspense } from 'react'
import { BeingBuiltTab, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import { Said } from '@/components/instruments/OfferedChoices'
import type { Answer } from '@/lib/instruments/answer'
import type { BuiltTab } from '@/lib/instruments/being-built'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { FoundMarket } from '@/lib/instruments/market-source'
import type { MarketKind, MarketStudy } from '@/lib/instruments/markets'
import type { InstrumentContent, TabView } from '@/lib/instruments/page'
import { viewDefault, viewOption, viewValue, withViewParam, type PageViews, type ViewParam } from '@/lib/view-params'

/** The backend's name of a line. */
const LINE = /^[a-z0-9_]{1,40}$/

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

/**
 * The page of an index, a coin, a commodity or company credit: its band and its tabs, in the order of `being-built.ts`. The file of a kind says
 * which blocks of the overview are real. Every figure is the backend's.
 */
export function marketPage(kind: MarketKind, slug: string, { id, name, study }: FoundMarket, { choices, unlisted = [], read, tabs, overview }: {
  /** The page-wide choices its figures follow. */
  choices: PageViews
  /** Choices whose options come with a late answer (`later`). What the address says of one is asked for as it is. */
  unlisted?: readonly ViewParam[]
  /** The first answer, under what the reader asked for. */
  read: (asked: Asked) => Promise<Answer<MarketStudy>>
  tabs: Readonly<Record<string, BuiltTab>>
  overview: (tab: MarketTab) => { real: RealBlocks; foot: React.ReactNode }
}): InstrumentContent {
  const late = !study, any = choices.length > 0
  return {
    identity: { kind, name, code: null, line: study?.line ?? INSTRUMENT_KINDS[kind].label, value: study?.value ?? null, change: study?.change ?? null, ...(any ? { follows: choices } : late ? { follows: 'tab' } : {}), late },
    ...(any ? { choices: { overview: choices } } : {}),
    tabs: Object.fromEntries(Object.entries(tabs).map(([key, tab]) => [key, (view: TabView) => {
      const asked: Asked = Object.fromEntries([
        ...choices.flatMap((choice) => { const chosen = viewValue(choice, view[choice.param]); return chosen === viewDefault(choice) ? [] : [[choice.param, chosen]] }),
        ...unlisted.flatMap((param) => { const chosen = view[param]; return chosen && LINE.test(chosen) ? [[param, chosen]] : [] }),
      ])
      const answer = read(asked), page = (Object.keys(asked) as ViewParam[]).reduce((to, param) => withViewParam(to, param, asked[param]!), instrumentHref(kind, slug, key))
      const drawn = key === 'overview' ? overview({ name, id, asked, page, study: answer }) : null
      return <BeingBuiltTab tab={tab} name={name} real={drawn?.real} foot={<>{any || late ? <Suspense><Said option={any ? viewOption(choices, (param) => view[param]) : null} study={answer} /></Suspense> : null}{drawn?.foot}</>} />
    }])),
  }
}
