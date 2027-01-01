'use client'

import { createContext, use, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { LiveViewControls } from '@/components/charts/ViewControls'
import { PageChoices } from '@/hooks/useViewValue'
import { tabKeyFromPath, tabsInRow, type ResearchTab } from '@/lib/research-tabs'
import type { Answer } from '@/lib/instruments/answer'
import type { BandFigures } from '@/lib/instruments/view'
import type { PageViews, TabChoices } from '@/lib/view-params'
import styles from './InstrumentBand.module.css'

const NONE: PageViews = []
const DrawnViews = createContext<PageViews>(NONE)
/** Those that may still come beside them, or that a late answer took away. */
const Places = createContext<PageViews>(NONE)
/** What the tab told the band, and the option of the choice it holds for: null where the page has none. No figures: their answer did not bring them. */
type TabSaid = { option: string | null; figures: BandFigures | null }
const Told = createContext<{ said: TabSaid | null; say: (said: TabSaid) => void }>({ said: null, say: () => undefined })
const ShownTabs = createContext<readonly ResearchTab[]>([])
/** How many tabs the page may come to have. */
const MostTabs = createContext(0)

type Unsure = Readonly<Record<string, Promise<boolean>>>

/** The tabs in the row now: more come as the answers do (`tabsInRow`). */
function useTabs(tabs: readonly ResearchTab[], unsure: Unsure | undefined, here: string): readonly ResearchTab[] {
  const [has, setHas] = useState<Readonly<Record<string, boolean>>>({})
  useEffect(() => {
    let left = false
    for (const [key, answer] of Object.entries(unsure ?? {})) answer.then((found) => { if (!left) setHas((known) => ({ ...known, [key]: found })) }, () => undefined)
    return () => { left = true }
  }, [unsure])
  return useMemo(() => tabsInRow(tabs, (key) => (unsure && Object.hasOwn(unsure, key) ? has[key] : true), here), [tabs, unsure, here, has])
}

type Labels = Readonly<Record<string, string>>

/** The tabs by the names that had come when the reader went to this one: a name does not change under their eyes. */
function useNamed(tabs: readonly ResearchTab[], later: Promise<Labels> | undefined, here: string): readonly ResearchTab[] {
  const [came, setCame] = useState<Labels | null>(null), [named, setNamed] = useState<{ here: string; labels: Labels | null }>({ here, labels: null })
  useEffect(() => {
    let left = false
    later?.then((labels) => { if (!left) setCame(labels) }, () => undefined)
    return () => { left = true }
  }, [later])
  if (named.here !== here) setNamed({ here, labels: came })
  return useMemo(() => tabs.map((tab) => (named.labels && Object.hasOwn(named.labels, tab.key) ? { ...tab, label: named.labels[tab.key] } : tab)), [tabs, named.labels])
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

/** The page's tabs, for its row and its swipe. Usage: inside `OfferedChoices`. */
export const useShownTabs = () => useContext(ShownTabs)

/** Whether the page may have more than one tab, with those that are not sure yet. Usage: the row keeps its place. */
export const useMayHaveRow = () => useContext(MostTabs) > 1

/**
 * Gives a page its tabs and its page-wide choices. The band draws the controls of the tab the reader is on.
 * What was chosen is read by the band and the blocks of every tab (`useViewParams`).
 * Usage: through `InstrumentFrame`.
 */
export default function OfferedChoices({ choices: first, later, awaited, tabs, unsure, laterLabels, basePath, children }: { choices: TabChoices; /** `later` of the page's content. */ later?: Promise<TabChoices>; /** `awaited` of the page's content. */ awaited?: TabChoices; tabs: readonly ResearchTab[]; /** `unsure` of the page's content. */ unsure?: Unsure; /** `laterLabels` of the page's content. */ laterLabels?: Promise<Labels>; basePath: string; children: ReactNode }) {
  const tab = tabKeyFromPath(tabs, basePath, usePathname() ?? ''), shown = useNamed(useTabs(tabs, unsure, tab), laterLabels, tab)
  const choices = useWhole(first, later)
  const of = (given: TabChoices) => (Object.hasOwn(given, tab) ? given[tab] : NONE), drawn = of(choices)
  const places = [...of(first).filter(({ param }) => !drawn.some((view) => view.param === param)), ...of(awaited ?? {})]
  const [said, say] = useState<TabSaid | null>(null), told = useMemo(() => ({ said, say }), [said])
  return (
    <PageChoices.Provider value={choices}>
      <DrawnViews.Provider value={drawn}><MostTabs.Provider value={tabs.length}><ShownTabs.Provider value={shown}><Told.Provider value={told}><Places.Provider value={places}>{children}</Places.Provider></Told.Provider></ShownTabs.Provider></MostTabs.Provider></DrawnViews.Provider>
    </PageChoices.Provider>
  )
}

/** What the tab told the band. Usage: through `BandReading`. */
export const useTabSaid = () => useContext(Told).said

/** A tab whose figures follow a page-wide choice tells the band what they are (`identity.follows`). Draws nothing. */
export function BandSays({ option, figures }: TabSaid) {
  const { say } = useContext(Told)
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
  const views = useContext(DrawnViews), places = useContext(Places)
  return <LiveViewControls className={styles.control} views={views} places={places} />
}
