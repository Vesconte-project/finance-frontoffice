'use client'

import { useEffect } from 'react'

/**
 * Gives an evidence page's heading focus when the page is reached (RUN-REPORT-EXPERT-CONTENT
 * "Focus on arrival"): the heading carries `tabindex=-1`, and a new page (a new `target`) moves
 * focus again. An address that points at a row (`#check-<id>`) keeps that row's own arrival.
 */
export default function FocusOnArrival({ target }: { target: string }) {
  useEffect(() => {
    if (window.location.hash) return
    document.getElementById(target)?.focus({ preventScroll: true })
  }, [target])
  return null
}
