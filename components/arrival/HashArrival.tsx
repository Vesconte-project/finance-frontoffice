'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { arrive, decoded } from './arrival'
import { jumpArrivingAt, writePlace } from './jump-trail'
import { pageIsLoadedAgain, pageIsRestored } from './RestoredPage'

const LEFT_KEY = 'vesconte:left-at'

/** Keeps the height the reader leaves this address at, for when the browser loads it again. */
function keepHeight() {
  if (!window.location.hash) return
  try { sessionStorage.setItem(LEFT_KEY, JSON.stringify({ href: window.location.href, top: Math.round(window.scrollY) })) } catch { /* Without storage the browser does what it can. */ }
}

/** The height this address was left at, or null when it is not known. */
function heightLeft(): number | null {
  try {
    const { href, top } = JSON.parse(sessionStorage.getItem(LEFT_KEY) ?? '{}')
    return href === window.location.href && Number.isFinite(top) ? top : null
  } catch { return null }
}

/**
 * Brings the place an address points at (`#multiples`, `#check-<id>`) into view once the page has
 * drawn it. A client navigation does not reach an element drawn after the first frame. A jump of
 * `usePageJump` places itself, and the browser places a page it restores. A document loaded again is
 * shorter than it was until its content comes: it goes back to the height it was left at once it can.
 */
export default function HashArrival() {
  const pathname = usePathname()
  useEffect(() => {
    window.addEventListener('pagehide', keepHeight)
    return () => window.removeEventListener('pagehide', keepHeight)
  }, [])
  useEffect(() => {
    const { pathname: path, hash } = window.location
    const jumpedTo = jumpArrivingAt(path)
    if (jumpedTo !== null) {
      writePlace(jumpedTo)
      // The jump asked the router not to scroll, so that a cancelled one stays put: the new page starts at its top.
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (!hash) return
    if (pageIsRestored()) {
      const top = pageIsLoadedAgain() ? heightLeft() : null
      return top === null ? undefined : arrive(decoded(pathname), { top }).cancel
    }
    return arrive(decoded(pathname), { id: decoded(hash.slice(1)) }).cancel
  }, [pathname])
  return null
}
