'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { drawPulse, fadeSky } from '@/lib/universe-pulse'
import { createUniverse, ensureOwnLinks, projectUniverse, type ProjectedNode } from '@/lib/ticker-universe'
import { onThemeChange } from '@/lib/theme-store'
import { drawUniverseFrame, planCamera, readPalette, viewAt } from '@/lib/universe-flight'
import { headerMenuOpen, onHeaderMenuChange } from '@/components/header-menu/menu-open-signal'
import styles from './Rankings.module.css'

/**
 * The market universe behind the rankings header, at rest: the same faint band
 * the ticker page keeps under its identity, turning slowly around the header's
 * own node (`[data-rankings-anchor]`). Decorative and seeded per page, so each
 * reading has its own sky. Reduced motion draws one still frame.
 */
export default function RankingsUniverse({ seed, subject = true, signals = true, fades = false, pulses = 0 }: {
  seed: string
  /**
   * False for a page about no company (the calendar): the seeded node still
   * pivots the camera at the anchor, as everywhere else, but has no links of
   * its own, so nothing on screen is the subject.
   */
  subject?: boolean
  /** False where rows stand over the sky: no accent node passes behind them, which would read as a mark on a row. */
  signals?: boolean
  /** True where words follow right under the anchor: from there down the subject's own links fade too. */
  fades?: boolean
  /** Each time it grows, one light leaves the anchor along its own links. */
  pulses?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { reducedMotion } = useScrollRuntime()
  const pulseStart = useRef<number | null>(null)

  useEffect(() => {
    if (pulses > 0) pulseStart.current = performance.now()
  }, [pulses])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const g = canvas?.getContext('2d')
    const root = canvas?.parentElement
    if (!canvas || !g || !root) return
    let palette = readPalette(g)
    const universe = createUniverse(seed, root.clientWidth, window.innerHeight)
    if (!subject) {
      const { pairs, pairLengths, focus } = universe
      universe.pairs = []
      universe.pairLengths = []
      for (let p = 0; p < pairs.length; p += 2) {
        if (pairs[p] === focus || pairs[p + 1] === focus) continue
        universe.pairs.push(pairs[p], pairs[p + 1])
        universe.pairLengths.push(pairLengths[p / 2])
      }
    }
    if (!signals) universe.nodes.forEach((node) => { node.signal = false })
    const ownLinksFrom = subject ? ensureOwnLinks(universe) : universe.pairs.length
    const plan = planCamera(universe, null)
    const projected: ProjectedNode[] = []
    let idle = 0
    let rafId = 0
    let visible = true
    let lastFrame = 0
    let dpr = 1, cssW = 0, cssH = 0

    function frame() {
      const box = canvas!.getBoundingClientRect()
      const band = root!.querySelector<HTMLElement>('[data-rankings-band]')?.getBoundingClientRect()
      const bandBottom = band ? band.bottom - box.top : 280
      const width = box.width
      const height = Math.max(1, bandBottom)
      const nextDpr = Math.min(2, window.devicePixelRatio || 1)
      if (width !== cssW || height !== cssH || nextDpr !== dpr) {
        cssW = width; cssH = height; dpr = nextDpr
        canvas!.style.height = height + 'px'
        canvas!.width = Math.round(width * dpr); canvas!.height = Math.round(height * dpr)
      }
      const anchor = root!.querySelector<HTMLElement>('[data-rankings-anchor]')?.getBoundingClientRect()
      const x = anchor ? anchor.left + anchor.width / 2 - box.left : 40
      const y = anchor ? anchor.top + anchor.height / 2 - box.top : 120
      projectUniverse(universe, viewAt(plan, 1, idle, x, y), projected)
      g!.setTransform(dpr, 0, 0, dpr, 0, 0)
      g!.clearRect(0, 0, width, height)
      drawUniverseFrame(g!, { universe, handoff: null, ownLinksFrom, projected, k: 1, done: true, width, height, bandBottom, palette })
      if (pulseStart.current !== null && !reducedMotion) drawPulse(g!, { universe, projected, palette, since: performance.now() - pulseStart.current })
      if (fades) fadeSky(g!, { from: y, to: height, width })
      if (!reducedMotion) idle += 0.00026
    }

    function tick(now: number) {
      rafId = 0
      if (now - lastFrame >= 30) {
        lastFrame = now
        frame()
      }
      schedule()
    }
    function schedule() {
      // Paused under an open header menu, as in a hidden tab (menu-open-signal).
      if (rafId || !visible || document.hidden || reducedMotion || headerMenuOpen()) return
      rafId = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) schedule()
    })
    observer.observe(canvas)
    const onVisibility = () => { if (!document.hidden) schedule() }
    const stopMenuWatch = onHeaderMenuChange((open) => { if (!open) schedule() })
    const onResize = () => frame()
    // A still or paused sky has no next frame to repaint a theme change, so it is drawn here.
    const stopThemeWatch = onThemeChange(() => {
      const next = readPalette(g)
      if (next.accent === palette.accent && next.bg === palette.bg) return
      palette = next
      frame()
    })
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize)
    frame()
    schedule()

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      observer.disconnect()
      stopMenuWatch()
      stopThemeWatch()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', onResize)
    }
  }, [fades, seed, signals, subject, reducedMotion])

  return <canvas ref={canvasRef} className={styles.universe} aria-hidden="true" data-rankings-universe="" />
}
