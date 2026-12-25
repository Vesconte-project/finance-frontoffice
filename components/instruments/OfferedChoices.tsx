'use client'

import { createContext, use, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import ViewControls from '@/components/charts/ViewControls'
import { PageChoices } from '@/hooks/useViewValue'
import { tabKeyFromPath, tabsInRow, type ResearchTab } from '@/lib/research-tabs'
import type { Answer } from '@/lib/instruments/answer'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import type { PageViews, TabChoices } from '@/lib/view-params'
import styles from './InstrumentBand.module.css'

const NONE: PageViews = []
const DrawnViews = createContext<PageViews>(NONE)
/** What the tab told the band, and the option of the choice it holds for: null where the page has none. */
type TabSaid = { option: string | null } & Pick<InstrumentIdentity, 'line' | 'value' | 'change'>
const Told = createContext<{ said: TabSaid | null; say: (said: TabSaid) => void }>({ said: null, say: () => undefined })
const ShownTabs = createContext<readonly ResearchTab[]>([])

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

/**
 * Gives a page its tabs and its page-wide choices. The band draws the controls of the tab the reader is on.
 * What was chosen is read by the band and the blocks of every tab (`useViewParams`).
 * Usage: through `InstrumentFrame`.
 */
export default function OfferedChoices({ choices: first, later, tabs, unsure, basePath, children }: { choices: TabChoices; /** `later` of the page's content. */ later?: Promise<TabChoices>; tabs: readonly ResearchTab[]; /** `unsure` of the page's content. */ unsure?: Unsure; basePath: string; children: ReactNode }) {
  const tab = tabKeyFromPath(tabs, basePath, usePathname() ?? ''), shown = useTabs(tabs, unsure, tab)
  const choices = useWhole(first, later)
  const [said, say] = useState<TabSaid | null>(null), told = useMemo(() => ({ said, say }), [said])
  return (
    <PageChoices.Provider value={choices}>
      <DrawnViews.Provider value={Object.hasOwn(choices, tab) ? choices[tab] : NONE}><ShownTabs.Provider value={shown}><Told.Provider value={told}>{children}</Told.Provider></ShownTabs.Provider></DrawnViews.Provider>
    </PageChoices.Provider>
  )
}

/** What the tab told the band. Usage: through `BandReading`. */
export const useTabSaid = () => useContext(Told).said

/** A tab whose figures follow a page-wide choice tells the band what they are (`identity.follows`). Draws nothing. */
export function BandSays({ option, line, value, change }: TabSaid) {
  const { say } = useContext(Told)
  useEffect(() => say({ option, line, value, change }), [say, option, line, value, change])
  return null
}

/** The same from an answer, once it comes. Usage: `<Suspense><Said option={option} study={study} /></Suspense>` */
export function Said({ option, study }: { option: string | null; study: Promise<Answer<Omit<TabSaid, 'option'>>> }) {
  const came = use(study)
  return came.state === 'ready' ? <BandSays option={option} line={came.data.line} value={came.data.value} change={came.data.change} /> : null
}

/** The choices of this tab in the band. Usage: through `InstrumentBand`. */
export function BandChoices() {
  const views = useContext(DrawnViews)
  if (!views.length) return null
  return <div className={styles.control}><ViewControls key={views.map((view) => view.param).join()} views={views} /></div>
}
