'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition, type MouseEvent, type ReactNode } from 'react'
import { ask } from './asked'
import type { PlaceId } from './week'

/** Opens the sheet of a place where the open one is. Without a script it is a link to the same page with that sheet in it. */
export default function Door({ place, className, children }: { place: PlaceId; className: string; children: ReactNode }) {
  const router = useRouter()
  const [opening, open] = useTransition()

  const enter = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    // Whatever else the address says stays as it is.
    const to = new URL(window.location.href)
    to.searchParams.set('place', place)
    to.hash = ''
    ask(place)
    open(() => router.push(`${to.pathname}${to.search}`, { scroll: false }))
  }

  return <Link href={`?place=${place}#place`} prefetch={false} scroll={false} onClick={enter} className={className} data-opening={opening || undefined}>{children}</Link>
}
