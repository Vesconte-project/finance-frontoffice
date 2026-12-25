import type { ReactNode } from 'react'
import type { TabChoices, ViewParam } from '../view-params'
import type { PageKind } from './href'
import { INSTRUMENT_KINDS, type InstrumentTab } from './kinds'
import type { InstrumentIdentity } from './view'

/** What a page, and its row in the search, say of invented figures. */
export const EXAMPLE_WORDS = 'Example data'

/** The page-wide choices in the address, for a tab whose figures change with them. Read one with `viewValue`. */
export type TabView = Readonly<Partial<Record<ViewParam, string>>>

/** One instrument's page: its band, and what each of its tabs draws. */
export type InstrumentContent = {
  identity: InstrumentIdentity
  /** By tab key, from `lib/instruments/kinds.ts`. A tab left out is not in the page's tab row (`tabsOf`). */
  tabs: Readonly<Record<string, (view: TabView) => ReactNode>>
  /** Those of `tabs` that may have nothing to draw, each with the answer. The page does not wait for it: the row adds the tab when it comes. */
  unsure?: Readonly<Record<string, Promise<boolean>>>
  /** On which tabs the band draws each page-wide choice. */
  choices?: TabChoices
  /** The same with every option, when some come after the page. */
  later?: Promise<TabChoices>
  /** The figures are invented: the band says so on every tab, and search engines are told to leave the page out. */
  example?: boolean
}

/** The tabs a page shows: the ones it draws, in its kind's order. The first is at the page's own address. */
export const tabsOf = ({ identity, tabs }: InstrumentContent): readonly InstrumentTab[] =>
  INSTRUMENT_KINDS[identity.kind].tabs.filter(({ key }) => Object.hasOwn(tabs, key))

/** Pages, by slug. */
export type InstrumentContents = Readonly<Record<string, InstrumentContent>>

/**
 * Where the pages of one kind come from: what each file in `components/instruments/pages/` exports, and
 * all that a route knows. `find` answers null for an instrument with no page. A kind whose figures come
 * from the backend reads them in its own `find`; no route, link or other kind changes with it.
 *
 * A company and a fund share an address, so the funds' `find` is asked about every ticker, before the
 * company's band is drawn: it says no to a company from the registry's kind alone, without waiting for figures.
 */
export type InstrumentSource = { kind: PageKind; find: (slug: string) => Promise<InstrumentContent | null> }
