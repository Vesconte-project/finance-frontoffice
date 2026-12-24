'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/**
 * The roof to the right of the seam, in the units of the survey (Nvidia.module.css): from where the seam meets its north
 * edge, round by the east, to where the seam leaves it at its corner. The seam is x = 2576.4 - SLOPE * y.
 */
const SLOPE = 0.579835
const SEAM = 2576.4
const ROOF = [
  [2412.4, 282.8], [2543.4, 271.7], [2619.2, 399.6], [2756.8, 641.6], [2673.1, 761.5], [2607.8, 868.9], [2482.9, 1086.9],
  [2432.6, 1202.4], [2359.4, 1334.3], [2081.1, 1319.2], [1955.2, 1316.4], [1808.1, 1325],
] as const
/** How far to the right a line with the seam's own slope touches the roof's far edge, which runs the same way. */
const FAR = 557
/** The part of the way in which the seam is moving; the second line has the rest. */
const SEAMS = 0.72
/** A reader who stops with a third of the view on the picture gets the rest of the motion. */
const PAUSE = 500

type Point = readonly [number, number]

/** The roof's edge as far as the moving seam has it, and where the seam enters and leaves the roof. */
function cut(by: number) {
  const over = ([x, y]: Point) => x + SLOPE * y - SEAM - by
  const kept: Point[] = []
  const met: Point[] = []
  ROOF.forEach((point, at) => {
    const before = ROOF[at - 1]
    if (before && over(before) > 0 !== over(point) > 0) {
      const share = over(before) / (over(before) - over(point))
      const on: Point = [before[0] + (point[0] - before[0]) * share, before[1] + (point[1] - before[1]) * share]
      kept.push(on)
      met.push(on)
    }
    if (over(point) <= 0) kept.push(point)
  })
  return { kept, from: met.at(0) ?? ROOF[3], to: met.at(-1) ?? ROOF[3] }
}

/**
 * The whole roof is a photograph, up to its own edge. A line lying along that edge moves in with the reader, always
 * parallel, and leaves the drawing behind it, until it falls into the seam; then the second line leaves for the number.
 * Around the roof nothing changes. What the server sends is the finished picture. Only a picture still below the view is
 * wound back, and once the line has arrived every trace of the motion is taken off again.
 */
export default function SeamLine({ className, children }: { className: string | undefined; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { runtime } = useScrollRuntime()

  useEffect(() => runtime.registerScene(({ gsap }) => {
    const plan = ref.current
    if (!plan) return
    const [solid, seam, slide, drop, row] = ['solid', 'seam', 'slide', 'drop', 'row'].map((name) => plan.querySelector<HTMLElement>(`[data-${name}]`))
    if (!solid || !seam || !slide || !drop || !row) return

    // The seam starts when the picture is a third up the view, and is done when the picture stands in it.
    const range = () => {
      const view = window.innerHeight
      return [view * 0.64, Math.max(view * 0.12, Math.min(view - plan.offsetHeight - 44, view * 0.5))] as const
    }
    if (plan.getBoundingClientRect().top <= range()[0]) return

    let size = { height: 0, start: 0, unit: 1, left: 0, top: 0, falls: false }
    const measure = () => {
      const style = getComputedStyle(plan)
      const across = parseFloat(style.getPropertyValue('--across-roof'))
      // The mark on the plan is as wide as the roof and starts where it does, so it gives the unit and the place of 0,0.
      const mark = plan.querySelector<HTMLElement>('[data-roof]')!
      const unit = mark.offsetWidth / across
      size = {
        height: plan.offsetHeight,
        start: seam.offsetLeft + seam.offsetWidth,
        unit,
        left: mark.offsetLeft - 1472.7 * unit,
        top: mark.offsetTop - 268.6 * unit,
        falls: drop.offsetHeight > 0,
      }
      draw()
    }

    const line = { at: 0 }
    let reached = 0
    const share = (value: number) => Math.min(1, Math.max(0, value))
    function draw() {
      const { height, start, unit, left, top, falls } = size
      const by = FAR * (1 - share(line.at / SEAMS))
      const { kept, from, to } = cut(by)
      const px = ([x, y]: Point) => `${(left + x * unit).toFixed(1)}px ${(top + y * unit).toFixed(1)}px`
      solid!.style.clipPath = `polygon(0 0,${start}px 0,${kept.map(px).join()},${start - SLOPE * height}px ${height}px,0 100%)`
      // The seam stands from the start where it is not on the roof.
      const [north, south] = [ROOF[0], ROOF[ROOF.length - 1]].map(([, y]) => top + y * unit)
      const out = by > 0.5
      seam!.style.clipPath = out ? `polygon(evenodd,-2px -2px,120% -2px,120% 102%,-2px 102%,-2px -2px,-2px ${north}px,120% ${north}px,120% ${south}px,-2px ${south}px,-2px ${north}px)` : ''
      slide!.style.visibility = out ? 'visible' : 'hidden'
      slide!.style.transform = `translateX(${by * unit}px)`
      slide!.style.clipPath = `inset(${top + from[1] * unit}px -2px ${Math.max(0, seam!.offsetHeight - top - to[1] * unit)}px -2px)`
      const rest = share((line.at - SEAMS) / (1 - SEAMS))
      if (falls) drop!.style.transform = `scaleY(${share(rest / 0.8)})`
      row!.style.transform = `scaleX(${falls ? share((rest - 0.8) / 0.2) : rest})`
    }

    let live = true
    let pause = 0
    const finish = () => {
      if (!live) return
      live = false
      unsubscribe()
      resize.disconnect()
      window.clearTimeout(pause)
      gsap.killTweensOf(line)
      plan.removeEventListener('focusin', finish)
      window.removeEventListener('beforeprint', finish)
      for (const part of [solid, seam, slide, drop, row]) part.removeAttribute('style')
    }

    const go = (to: number, duration: number, ease: string) => {
      reached = to
      gsap.to(line, { at: to, duration, ease, overwrite: true, onUpdate: draw, onComplete: to === 1 ? finish : undefined })
    }
    const resize = new ResizeObserver(measure)
    const unsubscribe = runtime.subscribeScroll(() => {
      window.clearTimeout(pause)
      pause = window.setTimeout(() => {
        const { top, bottom } = plan.getBoundingClientRect()
        if (reached < 1 && top < window.innerHeight * 0.7 && bottom > 0) go(1, 0.3 + 0.9 * (1 - line.at), 'none')
      }, PAUSE)
      const [from, to] = range()
      const next = share((from - plan.getBoundingClientRect().top) / (from - to))
      if (next > reached) go(next, 0.35, 'power2.out') // the line never goes back
    })
    measure()
    resize.observe(plan)
    plan.addEventListener('focusin', finish)
    window.addEventListener('beforeprint', finish)
    return finish
  }), [runtime])

  return <div ref={ref} className={className}>{children}</div>
}
