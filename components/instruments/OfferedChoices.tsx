'use client'

import { createContext, use, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { LiveViewControls } from '@/components/charts/ViewControls'
import { useHeard, useNews, type News } from '@/hooks/useNews'
import { PageChoices } from '@/hooks/useViewValue'
import { tabKeyFromPath, tabsInRow, type ResearchTab } from '@/lib/research-tabs'
import type { Answer } from '@/lib/instruments/answer'
import type { BandFigures } from '@/lib/instruments/view'
import type { PageViews, TabChoices } from '@/lib/view-params'
import styles from './InstrumentBand.module.css'

const NONE: PageViews = []
/** What the page offers from the start: it changes with the page alone. */
type Offer = { first: TabChoices; awaited: TabChoices; tabs: readonly ResearchTab[]; unsure: Unsure | undefined; basePath: string }
const Offered = createContext<Offer>({ first: {}, awaited: {}, tabs: [], unsure: undefined, basePath: '' })
/**
 * What comes later is told as news (`useNews`): the blocks under these are still on their way when it does. What hangs on the tab the
 * reader is on is worked out by each that shows it, in the same step as the tab itself: the band is measured then.
 */
type Found = Readonly<Record<string, boolean>>
const FoundTabs = createContext<News<Found> | null>(null)
const NamedTabs = createContext<News<Labels | null> | null>(null)
/** What the tab told the band, and the option of the choice it holds for: null where the page has none. No figures: their answer did not bring them. */
type TabSaid = { option: string | null; figures: BandFigures | null }
const Told = createContext<News<TabSaid | null> | null>(null)
const Say = createContext<(said: TabSaid) => void>(() => undefined)

type Unsure = Readonly<Record<string, Promise<boolean>>>

/** Which of the tabs that are not sure turned out to be there, as the answers come. */
function useFound(unsure: Unsure | undefined): Found {
  const [has, setHas] = useState<Found>({})
  useEffect(() => {
    let left = false
    for (const [key, answer] of Object.entries(unsure ?? {})) answer.then((found) => { if (!left) setHas((known) => ({ ...known, [key]: found })) }, () => undefined)
    return () => { left = true }
  }, [unsure])
  return has
}

type Labels = Readonly<Record<string, string>>

/** The names of the tabs that had come when the reader went to this one: a name does not change under their eyes. */
function useNamed(later: Promise<Labels> | undefined, here: string): Labels | null {
  const [came, setCame] = useState<Labels | null>(null), [named, setNamed] = useState<{ here: string; labels: Labels | null }>({ here, labels: null })
  useEffect(() => {
    let left = false
    later?.then((labels) => { if (!left) setCame(labels) }, () => undefined)
    return () => { left = true }
  }, [later])
  if (named.here !== here) setNamed({ here, labels: came })
  return named.labels
}

/** The same list while its tabs and their names are the same, so that a swipe under way outlives the change of address of the one before. */
function useKept(tabs: readonly ResearchTab[]): readonly ResearchTab[] {
  const [kept, keep] = useState(tabs), same = kept.length === tabs.length && kept.every(({ key, label }, at) => key === tabs[at]!.key && label === tabs[at]!.label)
  if (!same) keep(tabs)
  return same ? kept : tabs
}

/** The choices as they are now: whole once those that come after the page are here. */
function useWhole(choices: TabChoices, later: Promise<TabChoices> | undefined): TabChoices {
  const [came, setCame] = useState<{ of: Promise<TabChoices>; whole: TabChoices } | null>(null)
  useEffect(() => {
    let left = false
    later?.then((whole) => { if (!left) setCame({ of: later, whole }) }, () => undefined)
    return () => { left = true }
  }, [later])
  return came && came.of === later ? came.whole : choices
}

/** The tab the reader is on. */
function useHere({ tabs, basePath }: Offer): string {
  return tabKeyFromPath(tabs, basePath, usePathname() ?? '')
}

/** The page's tabs, for its row and its swipe: more come as the answers do (`tabsInRow`). Usage: inside `OfferedChoices`. */
export function useShownTabs(): readonly ResearchTab[] {
  const offer = useContext(Offered), here = useHere(offer), has = useHeard(FoundTabs), labels = useHeard(NamedTabs), { tabs, unsure } = offer
  return useKept(useMemo(() => tabsInRow(tabs, (key) => (unsure && Object.hasOwn(unsure, key) ? has?.[key] : true), here)
    .map((tab) => (labels && Object.hasOwn(labels, tab.key) ? { ...tab, label: labels[tab.key] } : tab)), [tabs, unsure, here, has, labels]))
}

/** Whether the page may have more than one tab, with those that are not sure yet. Usage: the row keeps its place. */
export const useMayHaveRow = () => useContext(Offered).tabs.length > 1

/**
 * Gives a page its tabs and its page-wide choices. The band draws the controls of the tab the reader is on.
 * What was chosen is read by the band and the blocks of every tab (`useViewParams`).
 * Usage: through `InstrumentFrame`.
 */
export default function OfferedChoices({ choices: first, later, awaited, tabs, unsure, laterLabels, basePath, children }: { choices: TabChoices; /** `later` of the page's content. */ later?: Promise<TabChoices>; /** `awaited` of the page's content. */ awaited?: TabChoices; tabs: readonly ResearchTab[]; /** `unsure` of the page's content. */ unsure?: Unsure; /** `laterLabels` of the page's content. */ laterLabels?: Promise<Labels>; basePath: string; children: ReactNode }) {
  const offer = useMemo(() => ({ first, awaited: awaited ?? {}, tabs, unsure, basePath }), [first, awaited, tabs, unsure, basePath])
  const found = useFound(unsure), labels = useNamed(laterLabels, useHere(offer)), choices = useWhole(first, later)
  const [said, say] = useState<TabSaid | null>(null)
  return (
    <Offered.Provider value={offer}><PageChoices.Provider value={useNews(choices)}><FoundTabs.Provider value={useNews(found)}><NamedTabs.Provider value={useNews(labels)}>
      <Say.Provider value={say}><Told.Provider value={useNews(said)}>{children}</Told.Provider></Say.Provider>
    </NamedTabs.Provider></FoundTabs.Provider></PageChoices.Provider></Offered.Provider>
  )
}

/** What the tab told the band. Usage: through `BandReading`. */
export const useTabSaid = () => useHeard(Told)

/** A tab whose figures follow a page-wide choice tells the band what they are (`identity.follows`). Draws nothing. */
export function BandSays({ option, figures }: TabSaid) {
  const say = useContext(Say)
  useEffect(() => say({ option, figures }), [say, option, figures])
  return null
}

/** The same from an answer, once it comes. Usage: through `says` of the page's content, which `InstrumentTab` draws in every tab. */
export function Said({ option, study }: { option: string | null; study: Promise<Answer<BandFigures>> }) {
  const came = use(study)
  return <BandSays option={option} figures={came.state === 'ready' ? came.data : null} />
}

/** The choices of this tab in the band: one that comes later joins the others, and what was asked for goes on. Usage: through `InstrumentBand`. */
export function BandChoices() {
  const offer = useContext(Offered), here = useHere(offer), choices = useHeard(PageChoices)
  const of = (given: TabChoices | null) => (given && Object.hasOwn(given, here) ? given[here] : NONE), views = of(choices)
  // Those that may still come beside them, or that a late answer took away.
  const places = [...of(offer.first).filter(({ param }) => !views.some((view) => view.param === param)), ...of(offer.awaited)]
  return <LiveViewControls className={styles.control} views={views} places={places} />
}
