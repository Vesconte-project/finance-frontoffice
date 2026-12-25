'use client'

import { useEffect } from 'react'

/** How many frames to wait for a row folded in a phone line to be drawn before focusing it. */
const TRIES = 30

/**
 * Back to the row the reader came from (RUN-REPORT-EXPERT-CONTENT §9, "History"):
 * - `record`: a press on a row's link first writes that row's id into the current history
 *   entry (`#check-<id>`, replaceState, no new entry), so the browser's Back returns to it;
 * - on arrival with a hash, the link inside the targeted element takes focus once it is drawn
 *   (a phone line opens first: `HashArrival` asks it to). The scroll stays with `HashArrival`.
 * Used on the check list (rows) and on the All evidence index (the entry of the page left).
 */
export default function ReturnToRow({ record = false }: { record?: boolean }) {
  useEffect(() => {
    let frame = 0
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id) {
      let tries = 0
      const focus = () => {
        const link = document.getElementById(id)?.querySelector<HTMLElement>('a[href]')
        if (link && (link.checkVisibility?.() ?? link.offsetParent !== null)) {
          link.focus({ preventScroll: true })
          return
        }
        if (++tries < TRIES) frame = requestAnimationFrame(focus)
      }
      frame = requestAnimationFrame(focus)
    }
    if (!record) return () => cancelAnimationFrame(frame)
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest('a[href]')
      const row = link?.closest('[data-report-checks] li[id]')
      if (!row || row.id === decodeURIComponent(window.location.hash.slice(1))) return
      const url = new URL(window.location.href)
      url.hash = row.id
      window.history.replaceState(window.history.state, '', url)
    }
    document.addEventListener('click', onClick, true)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('click', onClick, true)
    }
  }, [record])
  return null
}
