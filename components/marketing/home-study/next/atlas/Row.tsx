'use client'

import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/** So much of the row has to be in view before its line goes on, in pixels: the small drawings, and not only their upper edge. */
const SEEN = 160
/** The row's line and then its drawing, in milliseconds (Places.module.css). */
const LASTS = 760

/**
 * The row's motion, which goes on from the sheet's (`#place`, Open.tsx). The sheet's line runs into the row as soon as it
 * leaves the sheet, so that it is never broken at the border: `down`. It turns and goes on into its small drawing only
 * when that is in view: `run`. Before both the row waits, and what the server sends is the finished picture, as in
 * one/manhattan/Play.tsx. Under a sheet that was asked for in the row it plays once more.
 */
export default function Row({ children, ...section }: ComponentPropsWithoutRef<'section'>) {
  const ref = useRef<HTMLElement>(null)
  const { reducedMotion } = useScrollRuntime()

  useEffect(() => {
    const root = ref.current
    const sheet = document.getElementById('place')
    if (!root || !sheet || reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!sheet.hasAttribute('data-opened') && root.getBoundingClientRect().top < window.innerHeight) return

    let seen = false
    let timer = 0
    const go = () => {
      if (!seen || root.dataset.play !== 'down') return
      root.dataset.play = 'run'
      timer = window.setTimeout(finish, LASTS + 100)
    }
    const come = () => {
      if (root.dataset.play !== 'wait') return
      root.dataset.play = 'down'
      go()
    }
    /** The sheet's last stroke has ended, or the sheet has nothing more to play. */
    const left = ({ target }: AnimationEvent) => { if ((target as Element).hasAttribute('data-last')) come() }
    const rests = () => { if (!sheet.querySelector('[data-play], [data-motion]')) come() }
    const sheets = new MutationObserver(rests)
    const view = new IntersectionObserver(([{ isIntersecting, boundingClientRect }]) => {
      seen = isIntersecting
      // The reader has jumped past it.
      if (seen && boundingClientRect.bottom < 0) finish()
      else go()
    }, { rootMargin: `1000000px 0px -${SEEN}px 0px` })
    function finish() {
      window.clearTimeout(timer)
      sheets.disconnect()
      view.disconnect()
      sheet!.removeEventListener('animationend', left)
      root!.removeEventListener('focusin', finish)
      window.removeEventListener('beforeprint', finish)
      delete root!.dataset.play
    }

    root.dataset.play = 'wait'
    sheets.observe(sheet, { subtree: true, attributeFilter: ['data-play', 'data-motion'] })
    view.observe(root)
    sheet.addEventListener('animationend', left)
    root.addEventListener('focusin', finish)
    window.addEventListener('beforeprint', finish)
    rests()
    return finish
  }, [reducedMotion])

  return <section ref={ref} {...section}>{children}</section>
}
