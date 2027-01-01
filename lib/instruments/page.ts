import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import type { TabChoices, TabParam, ViewParam } from '../view-params'
import { INSTRUMENT_KINDS, type InstrumentKind, type InstrumentTab } from './kinds'
import type { Answer } from './answer'
import type { BandFigures, InstrumentIdentity } from './view'

/** The page-wide choices in the address, for a tab whose figures change with them, and what one of its blocks opens on. Read a choice with `viewValue`. */
export type TabView = Readonly<Partial<Record<ViewParam | TabParam, string>>>

/** What draws a tab. */
export type TabDraw = (view: TabView) => ReactNode | Promise<ReactNode>

/**
 * What the route file of a ticker's tab is given to draw it with. Next sends a tab drawn on the server only what its own route
 * file names, so a company's tabs are each named by theirs (`tickerTab`).
 */
export type TickerTabProps = { ticker: string; searchParams: Promise<Record<string, string | string[] | undefined>> }

/** The controls at the end of the band's line; the one beside the search and the menu of a phone; and a line of that menu. */
export type BandActions = { wide: ReactNode; phone: ReactNode; row: ReactNode }

/** One instrument's page: its band, and what each of its tabs draws. */
export type InstrumentContent = {
  identity: InstrumentIdentity
  /** By tab key, from `lib/instruments/kinds.ts`. A tab left out is not in the page's tab row (`tabsOf`). Null: its route file draws it. */
  tabs: Readonly<Record<string, TabDraw | null>>
  /** The band, where the kind has one of its own. It is drawn inside the frame, so it can stream. */
  band?: ReactNode
  /** What a reader can do with it, in the shared band. Given by the source, so that no other kind sends its code. */
  actions?: BandActions
  /** What has to be known before any tab is shown, around the tab. */
  gate?: (tab: ReactNode) => ReactNode
  /** What the frame has of the tab the page is opened on, where its source has no one answer (`code` of the source). */
  code?: ReactNode
  /** What stands beside the page and is not drawn in it. */
  beside?: ReactNode
  /** Its tabs bring the room at their end themselves. */
  ownFoot?: true
  /** What the browser and the search engines are told of a tab, where that is not its name after the page's. */
  meta?: (tab: InstrumentTab) => Metadata | Promise<Metadata>
  /** What a tab is called on this page, by its key, where the kind's own word does not hold. Known as the page is laid out: a name never changes in front of the reader. */
  labels?: Readonly<Record<string, string>>
  /** The same where they are not known by then: the row takes them with the reader's next tab, and not while it is being read. */
  laterLabels?: Promise<Readonly<Record<string, string>>>
  /**
   * With `follows` on the identity: the option of the address and its figures, for the band. The route draws it in every
   * tab, because the address keeps the choice on all of them.
   */
  says?: (view: TabView) => { option: string | null; study: Promise<Answer<BandFigures>> }
  /** Those of `tabs` that may have nothing to draw, each with the answer. The page does not wait for it: the row adds the tab when it comes. */
  unsure?: Readonly<Record<string, Promise<boolean>>>
  /** On which tabs the band draws each page-wide choice. */
  choices?: TabChoices
  /** The same with every option, when some come after the page. */
  later?: Promise<TabChoices>
  /**
   * The choices that only `later` can bring, as wide as they usually are: the band keeps their place, and a tab is given what
   * the address says of them, and reads it against the answer. Left out where it is known that there are none.
   */
  awaited?: TabChoices
  /** What the band says on every tab in the place of figures. Search engines are told to leave out a page that has it. */
  mark?: ReactNode
  /** What search engines and previews of a link say under its title. Without one they say the site's. */
  description?: string
}

/** The tabs a page shows: the ones it draws, in its kind's order. The first is at the page's own address. */
export const tabsOf = ({ identity, tabs, labels = {} }: InstrumentContent): readonly InstrumentTab[] =>
  INSTRUMENT_KINDS[identity.kind].tabs.flatMap((tab) => (Object.hasOwn(tabs, tab.key) ? [Object.hasOwn(labels, tab.key) ? { ...tab, label: labels[tab.key] } : tab] : []))

/** Pages, by slug. */
export type InstrumentContents = Readonly<Record<string, InstrumentContent>>

/**
 * Where the pages of one kind come from: what each file in `components/instruments/pages/` exports, and
 * all that a route knows. `find` answers null for an instrument with no page. A kind whose figures come
 * from the backend reads them in its own `find`; no route, link or other kind changes with it.
 *
 * `find` waits for no figures: the page begins to arrive once it has answered. Which kind it found is on the identity, for a place
 * that two kinds share (`pages/stocks.tsx`).
 */
export type InstrumentSource = {
  kind: InstrumentKind
  find: (slug: string) => Promise<InstrumentContent | null>
  /** The kind an address of this place really names, when it is another: its page is there. Null too while nobody can tell. */
  elsewhere?: (slug: string) => Promise<InstrumentKind | null>
  /** What fetches the code of the tab the page is opened on, for the frame: a part of the page that is drawn before any tab. */
  code?: ReactNode
}
