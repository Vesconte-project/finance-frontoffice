'use client'

import { useEffect } from 'react'
import { FOLD_OPEN_EVENT } from './Fold'

/** How long the report may still be growing above the row (streamed blocks), in ms. */
const SETTLE_MS = 2000

/**
 * Brings the row an address points at (`#check-<id>`) into view once the report has drawn it.
 * A link from another page (the thesis page's guard marks) arrives by client navigation, which
 * does not reach a row drawn after the first frame. While blocks above it still stream in, the
 * row is kept in view, until the reader scrolls or the page settles.
 */
export default function HashTarget() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (!id) return
    let frame = 0
    const place = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const target = document.getElementById(id)
        if (!target) return
        // A row folded on a phone opens its fold first, as the browser does for a full load.
        const fold = target.closest('[data-fold]')
        if (fold && !target.checkVisibility()) {
          fold.dispatchEvent(new Event(FOLD_OPEN_EVENT))
          return // The opened fold resizes the page, and the row is placed on that frame.
        }
        const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
        // Native, not through Lenis: right after a client navigation Lenis still holds the last
        // page's height and would stop short; a native jump is read by Lenis as the reader's own.
        window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - margin), behavior: 'instant' })
      })
    }
    const resize = new ResizeObserver(place)
    resize.observe(document.body)
    const stop = () => {
      resize.disconnect()
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchstart', stop)
      window.removeEventListener('keydown', stop)
    }
    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('touchstart', stop, { passive: true })
    window.addEventListener('keydown', stop)
    const settle = window.setTimeout(stop, SETTLE_MS)
    place()
    return () => {
      stop()
      window.clearTimeout(settle)
      cancelAnimationFrame(frame)
    }
  }, [])
  return null
}
