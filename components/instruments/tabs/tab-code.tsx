'use client'

import { Suspense, useState, type ComponentType } from 'react'
import { usePathname } from 'next/navigation'
import { catchError } from 'next/error'
import { openedTab } from './fetch-tab'

/** What fails here is said in the place of the tab (`TabFailed`). */
const Quiet = catchError(() => null)

/**
 * What the frame of a page has of the tab it is opened on. The server then names the styles of the tab with the first bytes: named
 * with the tab itself they are asked for only once the tab has come, and the browser keeps it out of sight until they are here.
 * In the browser the list of blocks runs with the frame, so that the code is on its way when React comes to the tab.
 */
export function tabCode(kind: Parameters<typeof openedTab>[0], tabs: Readonly<Record<string, ComponentType>>) {
  return function TabCode() {
    const pathname = usePathname()
    // Drawn once: drawn anew on the way to another tab, it would hold the reader until the code of this one has come.
    const [opened] = useState(() => { const Opened = tabs[openedTab(kind, pathname) ?? '']; return Opened ? <Quiet><Suspense><Opened /></Suspense></Quiet> : null })
    return opened
  }
}
