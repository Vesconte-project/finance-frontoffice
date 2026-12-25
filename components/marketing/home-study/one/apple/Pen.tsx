'use client'

import { useEffect, useRef, type ComponentPropsWithoutRef } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { drawn, reach, type Path } from './path'

/** The plate plays when its level line has come up to here, in heights of the view. */
const START = 0.62
/** How long the line takes from one edge of the plate to the other, as in Apple.module.css. */
const CROSSING = 400
/** The same width, in the time the rest of the line takes for it. */
const PACE = 700
/** The place has gone from under the line, and the years and the number are all in. */
const SETTLED = 1200
/** A reader who stops with the last row in view, or takes hold of the page, gets the whole line. */
const PAUSE = 500

/**
 * The section, and the pen that draws its line. What the server sends is the finished picture; only a section that is
 * still below the view is taken back to its beginning. The level line plays once, by CSS. The rest of the line goes
 * where the reader goes, at one pace at most, and never back.
 */
export default function Pen({ children, ...section }: ComponentPropsWithoutRef<'section'>) {
  const ref = useRef<HTMLElement>(null)
  const { reducedMotion } = useScrollRuntime()

  useEffect(() => {
    const root = ref.current
    const line = root?.querySelector<HTMLElement>('[data-line]')
    if (!root || !line || reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (line.getBoundingClientRect().top < window.innerHeight) return

    const strokes = (['down', 'back', 'mark'] as const).flatMap((name) => line.querySelector<HTMLElement>(`[data-stroke="${name}"]`) ?? [])
    let lengths: number[] = []
    let path: Path = { fall: 0, total: 0, above: 0 }
    let corner = 0
    let speed = 1
    let length = 0
    let began = 0
    let last = 0
    let frame = 0
    let pause = 0
    let whole = false

    const measure = () => {
      const plan = Array.from(root.querySelectorAll<HTMLElement>('[data-plan]')).find(({ offsetWidth }) => offsetWidth > 0)!
      const box = plan.getBoundingClientRect()
      const turn = line.getBoundingClientRect()
      lengths = strokes.map((stroke, at) => (at ? stroke.offsetWidth : stroke.offsetHeight))
      path = { fall: lengths[0], total: lengths.reduce((sum, length) => sum + length), above: turn.top - root.getBoundingClientRect().top }
      speed = box.width / PACE
      corner = ((turn.right - box.left) / box.width) * CROSSING
    }
    const draw = () => {
      const parts = drawn(length, lengths)
      strokes.forEach((stroke, at) => { stroke.style.transform = `scale${at ? 'X' : 'Y'}(${parts[at].toFixed(4)})` })
    }
    const stop = () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(pause)
      window.removeEventListener('scroll', scrolled)
      root.removeEventListener('focusin', finish)
      root.removeEventListener('pointerover', held)
      window.removeEventListener('resize', resize)
      window.removeEventListener('beforeprint', stop)
      delete root.dataset.motion
      strokes.forEach((stroke) => stroke.style.removeProperty('transform'))
    }
    const step = (now: number) => {
      frame = 0
      const view = window.innerHeight
      const top = line.getBoundingClientRect().top
      if (!began) {
        if (top > view * START) return
        // The picture is not ready, or the reader is already past it: it stands finished.
        const south = Array.from(root.querySelectorAll<HTMLImageElement>('[data-plan] div img')).find(({ offsetWidth }) => offsetWidth > 0)
        if (top < 0 || !south?.complete || !south.naturalWidth) return stop()
        root.dataset.motion = 'run'
        began = last = now
      }
      const since = now - began
      if (since > corner) {
        const target = whole ? path.total : reach(top, view, START, path)
        length = Math.max(length, Math.min(target, length + speed * Math.min(now - last, 50, since - corner)))
        draw()
        if (length >= path.total && since > SETTLED) return stop()
        if (since > SETTLED && length >= target) { root.dataset.motion = 'follow'; last = now; return }
      }
      last = now
      frame = window.requestAnimationFrame(step)
    }
    function wake() {
      if (frame) return
      last = Math.max(last, performance.now() - 17)
      frame = window.requestAnimationFrame(step)
    }
    function finish() { whole = true; wake() }
    function held(event: PointerEvent) { if ((event.target as Element).closest('a')) finish() }
    function scrolled() {
      wake()
      window.clearTimeout(pause)
      pause = window.setTimeout(() => { if (line!.getBoundingClientRect().bottom < window.innerHeight) finish() }, PAUSE)
    }
    function resize() { measure(); wake() }

    measure()
    draw()
    root.dataset.motion = 'set'
    window.addEventListener('scroll', scrolled, { passive: true })
    root.addEventListener('focusin', finish)
    root.addEventListener('pointerover', held)
    window.addEventListener('resize', resize)
    window.addEventListener('beforeprint', stop)
    return stop
  }, [reducedMotion])

  return <section ref={ref} {...section}>{children}</section>
}
