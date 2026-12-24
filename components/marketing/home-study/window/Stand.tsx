'use client'

import type { FocusEvent, ReactNode } from 'react'

/** A section whose window is fixed to the screen. When the keyboard reaches something inside it, the page scrolls to it: the browser takes a fixed element as already in view. */
export default function Stand({ className, children }: { className?: string; children: ReactNode }) {
  function bring(event: FocusEvent<HTMLElement>) {
    const section = event.currentTarget
    if (!(event.target as HTMLElement).matches(':focus-visible') || section.contains(event.relatedTarget as Node | null)) return
    if (Math.abs(section.getBoundingClientRect().top) > 2) section.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  return <section className={className} onFocus={bring}>{children}</section>
}
