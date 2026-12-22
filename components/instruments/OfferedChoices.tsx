'use client'

import { useContext, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import ViewControls from '@/components/charts/ViewControls'
import { OfferedViews } from '@/hooks/useViewValue'
import type { PageViews, TabChoices } from '@/lib/view-params'
import styles from './InstrumentBand.module.css'

const NONE: PageViews = []

/**
 * Says which page-wide choices the tab the reader is on answers to, for its band and for its
 * blocks alike: the band draws those, and no block follows one that is not drawn. The value stays
 * in the address and is back on the tab that offers it. Usage: through `InstrumentFrame`.
 */
export default function OfferedChoices({ choices, basePath, first, children }: { choices: TabChoices; basePath: string; /** The tab of the page's own address. */ first: string; children: ReactNode }) {
  const pathname = usePathname()
  const tab = !pathname || pathname === basePath ? first : pathname.slice(basePath.length + 1).split('/')[0]
  return <OfferedViews.Provider value={Object.hasOwn(choices, tab) ? choices[tab] : NONE}>{children}</OfferedViews.Provider>
}

/** The choices of this tab in the band. Usage: through `InstrumentBand`. */
export function BandChoices() {
  const views = useContext(OfferedViews)
  if (!views?.length) return null
  return <div className={styles.control}><ViewControls key={views.map((view) => view.param).join()} views={views} /></div>
}
