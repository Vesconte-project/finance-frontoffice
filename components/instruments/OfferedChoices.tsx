'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import ViewControls from '@/components/charts/ViewControls'
import { PageChoices } from '@/hooks/useViewValue'
import type { PageViews, TabChoices } from '@/lib/view-params'
import styles from './InstrumentBand.module.css'

const NONE: PageViews = []
const DrawnViews = createContext<PageViews>(NONE)

/**
 * Gives a page its page-wide choices. The band draws the controls of the tab the reader is on.
 * What was chosen is read by the band and the blocks of every tab (`useViewParams`).
 * Usage: through `InstrumentFrame`.
 */
export default function OfferedChoices({ choices, basePath, first, children }: { choices: TabChoices; basePath: string; /** The tab of the page's own address. */ first: string; children: ReactNode }) {
  const pathname = usePathname()
  const tab = !pathname || pathname === basePath ? first : pathname.slice(basePath.length + 1).split('/')[0]
  return (
    <PageChoices.Provider value={choices}>
      <DrawnViews.Provider value={Object.hasOwn(choices, tab) ? choices[tab] : NONE}>{children}</DrawnViews.Provider>
    </PageChoices.Provider>
  )
}

/** The choices of this tab in the band. Usage: through `InstrumentBand`. */
export function BandChoices() {
  const views = useContext(DrawnViews)
  if (!views.length) return null
  return <div className={styles.control}><ViewControls key={views.map((view) => view.param).join()} views={views} /></div>
}
