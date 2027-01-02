'use client'

import { useEffect } from 'react'

/**
 * Gives an evidence page's heading focus when the page is reached (RUN-REPORT-EXPERT-CONTENT
 * "Focus on arrival"): the heading carries `tabindex=-1`, and a new page (a new `target`) moves
 * focus again. With `within`, the page is one block headed by its own title: the first heading
 * inside that element takes focus (given `tabindex=-1` here). An address that points at a row
 * (`#check-<id>`, `#evidence-entry-<page>`) keeps that row's own arrival.
 */
export default function FocusOnArrival({ target, within }: { target: string; within?: string }) {
  useEffect(() => {
    if (window.location.hash) return
    const heading = within ? document.querySelector<HTMLElement>(`${within} :is(h1, h2, h3)`) : document.getElementById(target)
    if (!heading) return
    if (within && !heading.hasAttribute('tabindex')) {
      heading.setAttribute('tabindex', '-1')
      heading.classList.add('focus:outline-none')
    }
    heading.focus({ preventScroll: true })
  }, [target, within])
  return null
}
