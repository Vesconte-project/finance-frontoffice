'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useMayHaveRow, useShownTabs } from '@/components/instruments/OfferedChoices'
import { fetchTab, serverTabGone } from '@/components/instruments/tabs/fetch-tab'
import ResearchLoading from '@/components/instruments/ResearchLoading'
import ResearchTabBar from '@/components/instruments/ResearchTabBar'
import ResearchTabSwipe from '@/components/instruments/ResearchTabSwipe'
import { offersChoice } from '@/lib/choice'
import { readInstrumentPath, tabNameAt } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS, type InstrumentKind } from '@/lib/instruments/kinds'
import styles from './InstrumentBand.module.css'

/**
 * An instrument's tab row; a page with one tab has none. One whose other tabs are not sure yet keeps the place of the row,
 * whether or not they come, so that the page under it does not move. Usage: through `InstrumentFrame`.
 */
export default function InstrumentTabs({ kind, name, basePath }: { kind: InstrumentKind; name: string; basePath: string }) {
  const tabs = useShownTabs(), kept = useMayHaveRow(), offered = offersChoice(tabs)
  if (!offered && !kept) return null
  const { row: own } = INSTRUMENT_KINDS[kind]
  const row = <ResearchTabBar items={tabs} basePath={basePath} analyticsSurface={own?.analytics ?? 'instrument_nav'} revealFocused={!own} onNear={(key) => fetchTab(kind, key)} aria-label={own?.label ?? `${name} pages`} />
  return offered ? row : <div className={styles.tabsPlace} aria-hidden="true">{row}</div>
}

/** A sideways swipe between the same tabs, on a phone. Usage: through `InstrumentFrame`. */
export function InstrumentTabSwipe({ basePath }: { basePath: string }) {
  return <ResearchTabSwipe items={useShownTabs()} basePath={basePath} />
}

/**
 * What a tab shows while its route loads. Usage, in the route's `loading.tsx`:
 * `<InstrumentLoading />`. It names the tab from the end of the address, in the gallery too.
 */
export function InstrumentLoading() {
  const pathname = usePathname()
  // That of the server is never mounted: this one is in the place of what was there.
  useEffect(serverTabGone, [])
  const path = readInstrumentPath(pathname)
  // The gallery names the kind in its address: /qa/instruments/<kind>/<slug>/<tab>.
  const [, , , kind = '', slug = '', tab = null] = pathname.split('/')
  return <ResearchLoading announce={tabNameAt(path ?? { kind: Object.hasOwn(INSTRUMENT_KINDS, kind) ? kind as InstrumentKind : 'company', slug, tab })} />
}
