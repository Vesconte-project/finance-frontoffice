'use client'

import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { answered } from './asked'
import type { PlaceId } from './week'

/** The sheet does not wait longer than this for its pictures, in milliseconds. */
const PATIENCE = 1800

/**
 * The room a sheet opens in. A sheet the reader has asked for in the row comes in the place of the one before it, the
 * page goes up to it, and it plays from its beginning. The sections play only when they first stand below the view, so
 * this one is kept there until its pictures have come. `data-opened` tells the row to draw its line again (Places.module.css).
 */
export default function Open({ place, className, children }: { place: PlaceId; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const asked = useRef<boolean | null>(null)
  const { reducedMotion, runtime } = useScrollRuntime()

  // Before the section's own effects, which measure where it stands.
  useLayoutEffect(() => {
    asked.current ??= answered(place)
    if (asked.current && !reducedMotion) ref.current!.dataset.held = ref.current!.dataset.opened = ''
  }, [place, reducedMotion])

  useEffect(() => {
    const room = ref.current
    if (!room || !asked.current) return
    room.focus({ preventScroll: true })
    // Going up brings the site's bar back over the top of the page: the sheet stops under it.
    const { top } = room.getBoundingClientRect()
    const bar = top < 0 ? document.querySelector<HTMLElement>('[data-site-header-row]')?.offsetHeight ?? 0 : 0
    runtime.scrollTo(top + window.scrollY - bar, { smooth: !reducedMotion })
    if (reducedMotion) {
      asked.current = false
      return
    }

    let waits = true
    const show = () => {
      if (!waits) return
      waits = false
      window.clearTimeout(late)
      asked.current = false
      delete room.dataset.held
      // The page may already have come to rest: tell the section that it is seen.
      window.requestAnimationFrame(() => window.dispatchEvent(new Event('scroll')))
    }
    const late = window.setTimeout(show, PATIENCE)
    const pictures = Array.from(room.querySelectorAll('img')).filter(({ offsetWidth }) => offsetWidth > 0)
    pictures.forEach((picture) => { picture.loading = 'eager' })
    void Promise.all(pictures.map((picture) => picture.decode().catch(() => undefined))).then(show)
    return () => {
      waits = false
      window.clearTimeout(late)
    }
  }, [reducedMotion, runtime])

  return <div ref={ref} id="place" tabIndex={-1} className={className}>{children}</div>
}
