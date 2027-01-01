import { Suspense } from 'react'
import { BeingBuiltTab, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import { InstrumentLoading } from '@/components/instruments/InstrumentTabs'
import type { Answer } from '@/lib/instruments/answer'
import type { BuiltTab } from '@/lib/instruments/being-built'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { FoundMarket } from '@/lib/instruments/market-source'
import type { MarketKind, MarketStudy } from '@/lib/instruments/markets'
import type { InstrumentContent, TabView } from '@/lib/instruments/page'
import { viewDefault, viewOption, viewValue, withViewParam, type PageViews, type ViewParam } from '@/lib/view-params'
import styles from '@/components/instruments/blocks/Market.module.css'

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
 * What draws a tab that is not the overview. One whose first block decides what the tab is gives a promise: its body waits for that
 * behind the site's loading, and is drawn once, so that nothing being read moves. The band and its figures do not wait.
 */
export type OtherTab = (tab: Omit<MarketTab, 'study'>) => DrawnTab | Promise<DrawnTab>
export type DrawnTab = { /** The tab without a chapter it will never have. */ tab?: BuiltTab; real: RealBlocks; foot: React.ReactNode }

/** The body of a tab, as soon as it is known what is on it. */
async function Body({ tab, name, drawn }: { tab: BuiltTab; name: string; drawn: Promise<DrawnTab> }) {
  return <BeingBuiltTab tab={tab} name={name} {...await drawn} />
}
/** A tab of any kind: at once, or whole when what decides it is here. */
export async function tabOf(tab: BuiltTab, name: string, drawn?: DrawnTab | Promise<DrawnTab>) {
  if (!drawn || !('then' in drawn)) return <BeingBuiltTab tab={tab} name={name} {...drawn} />
  const here = await inHand(drawn)
  return here ? <BeingBuiltTab tab={tab} name={name} {...here} /> : <Suspense fallback={<div className={styles.awaited}><InstrumentLoading /></div>}><Body tab={tab} name={name} drawn={drawn} /></Suspense>
}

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
      if (key === 'overview') return <BeingBuiltTab tab={tab} name={name} {...await overview({ ...at, study: read(chosen) })} />
      return tabOf(tab, name, others[key]?.(at))
    }])),
  }
}
