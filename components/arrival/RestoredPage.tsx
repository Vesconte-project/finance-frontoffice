'use client'

import { useEffect } from 'react'

let restored: false | 'load' | 'history' = false

/** The browser brought the reader back to this page (reload, Back, Forward) and puts them where they were. */
export const pageIsRestored = () => restored !== false
/** The same, when the whole document was loaded again for it. */
export const pageIsLoadedAgain = () => restored === 'load'

/** Watches for a restored page from the root of the site; the reader's next press on it ends the restoring. */
export default function RestoredPage() {
  useEffect(() => {
    const [load] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    restored = (load?.type === 'reload' || load?.type === 'back_forward') && 'load'
    // The entry of a link inside the page has no state of the router.
    const onPopState = (event: PopStateEvent) => { if (event.state) restored = 'history' }
    const onClick = () => { restored = false }
    window.addEventListener('popstate', onPopState)
    window.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('click', onClick, true)
    }
  }, [])
  return null
}
