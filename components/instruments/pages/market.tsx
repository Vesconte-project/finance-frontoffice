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
import { viewDefault, viewValue, withViewParam, type PageView } from '@/lib/view-params'

/** What a tab of one of these pages is drawn from. */
export type MarketTab = {
  name: string
  id: string
  /** What the reader chose of the page-wide choice, or null for its default. */
  asked: string | null
  page: string
  study: Promise<Answer<MarketStudy>>
}

/**
 * The page of an index, a coin or company credit: its band and its tabs, in the order of `being-built.ts`. The file of a kind says
 * which blocks of the overview are real. Every figure is the backend's.
 */
export function marketPage(kind: MarketKind, slug: string, { id, name, study }: FoundMarket, { choice, read, tabs, overview }: {
  /** The page-wide choice its figures follow. */
  choice: PageView | null
  /** The first answer, under what the reader asked for. */
  read: (asked: string | null) => Promise<Answer<MarketStudy>>
  tabs: Readonly<Record<string, BuiltTab>>
  overview: (tab: MarketTab) => { real: RealBlocks; foot: React.ReactNode }
}): InstrumentContent {
  const late = !study, option = (view: TabView) => (choice ? viewValue(choice, view[choice.param]) : null)
  return {
    identity: { kind, name, code: null, line: study?.line ?? INSTRUMENT_KINDS[kind].label, value: study?.value ?? null, change: study?.change ?? null, ...(choice ? { follows: choice } : late ? { follows: 'tab' } : {}), late },
    ...(choice ? { choices: { overview: [choice] } } : {}),
    tabs: Object.fromEntries(Object.entries(tabs).map(([key, tab]) => [key, (view: TabView) => {
      const chosen = option(view), asked = choice && chosen !== viewDefault(choice) ? chosen : null, address = instrumentHref(kind, slug, key), answer = read(asked)
      const drawn = key === 'overview' ? overview({ name, id, asked, page: choice ? withViewParam(address, choice.param, asked) : address, study: answer }) : null
      return <BeingBuiltTab tab={tab} name={name} real={drawn?.real} foot={<>{choice || late ? <Suspense><Said option={chosen} study={answer} /></Suspense> : null}{drawn?.foot}</>} />
    }])),
  }
}
