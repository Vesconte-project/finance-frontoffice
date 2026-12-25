'use client'

import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/** A reader who stops where the beginning is in view, for this long and above this height of the view, gets the whole picture. */
const PAUSE = 500
const SEEN = 0.8

/**
 * A section that plays its motion once, when its line's beginning (`data-start`, or else the section's top) has come up
 * to `start`, in heights of the view, or when the reader stops before that. What the server sends is the finished
 * picture. Only a section still below the view gets `data-play`: `wait` holds its CSS animations at their beginning,
 * `run` lets them go, and when they are over, or if the reader has jumped past it or come in with the keyboard, the
 * attribute is gone. As one/manhattan/Play.tsx, but for a stop where only the section's heading is in view: these sections
 * tell something with their motion, which would then be over before it is seen.
 */
export default function Play({ start = 0.8, lasts, children, ...section }: ComponentPropsWithoutRef<'section'> & { start?: number; lasts: number }) {
  const ref = useRef<HTMLElement>(null)
  const { reducedMotion } = useScrollRuntime()

  useEffect(() => {
    const root = ref.current
    if (!root || reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (root.getBoundingClientRect().top < window.innerHeight) return

    const mark = root.querySelector('[data-start]') ?? root
    let timer = 0
    let pause = 0
    const still = () => {
      window.clearTimeout(pause)
      window.removeEventListener('scroll', scrolled)
      observer.disconnect()
    }
    const finish = () => {
      window.clearTimeout(timer)
      still()
      root.removeEventListener('focusin', finish)
      window.removeEventListener('beforeprint', finish)
      delete root.dataset.play
    }
    const run = () => {
      still()
      root.dataset.play = 'run'
      timer = window.setTimeout(finish, lasts + 100)
    }
    function scrolled() {
      window.clearTimeout(pause)
      pause = window.setTimeout(() => {
        if (mark.getBoundingClientRect().top < SEEN * window.innerHeight && root!.getBoundingClientRect().bottom > 0) run()
      }, PAUSE)
    }
    // Everything above the view counts as seen, so a jump to the foot of the page is noticed too.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      if (entry.boundingClientRect.top < -window.innerHeight / 3) finish()
      else run()
    }, { rootMargin: `1000000px 0px ${Math.round(start * 100) - 100}% 0px` })

    root.dataset.play = 'wait'
    observer.observe(mark)
    window.addEventListener('scroll', scrolled, { passive: true })
    root.addEventListener('focusin', finish)
    window.addEventListener('beforeprint', finish)
    return finish
  }, [start, lasts, reducedMotion])

  return <section ref={ref} {...section}>{children}</section>
}
