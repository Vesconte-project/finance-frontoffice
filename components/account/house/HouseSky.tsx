'use client'

import { useLayoutEffect, useRef } from 'react'
import { headerMenuOpen, onHeaderMenuChange } from '@/components/header-menu/menu-open-signal'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { onThemeChange } from '@/lib/theme-store'
import { createUniverse, projectUniverse, type ProjectedNode } from '@/lib/ticker-universe'
import { drawUniverseFrame, planCamera, readPalette, viewAt } from '@/lib/universe-flight'
import styles from './Sky.module.css'

/** Between the homepage's sky (0) and the faint band of the inner pages (1); from 0.35 no star is named. */
const STRENGTH = 0.38

/**
 * The site's market universe behind the whole page, nearly as strong as on the homepage: the panels
 * are solid and stand in front of it. One screen of it stays in place while the house scrolls over,
 * turning slowly around the reader's picture. It is about no company, so nothing leads to the
 * centre. The drawing and the turn are the site's own (`lib/universe-flight.ts`).
 */
export default function HouseSky() {
  const skyRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pivotRef = useRef<HTMLSpanElement>(null)
  const { reducedMotion } = useScrollRuntime()

  useLayoutEffect(() => {
    const sky = skyRef.current
    const canvas = canvasRef.current
    const g = canvas?.getContext('2d')
    const stage = sky?.closest('[data-account-stage]')
    const house = stage?.querySelector('[data-panels]')
    if (!sky || !canvas || !g || !stage || !house) return
    const words = [...stage.querySelectorAll('[data-on-sky]')]
    let palette = readPalette(g)
    const universe = createUniverse('account', sky.clientWidth, window.innerHeight)
    const { pairs, pairLengths, focus } = universe
    const kept = pairLengths.map((_, index) => index).filter((index) => pairs[index * 2] !== focus && pairs[index * 2 + 1] !== focus)
    universe.pairs = kept.flatMap((index) => [pairs[index * 2], pairs[index * 2 + 1]])
    universe.pairLengths = kept.map((index) => pairLengths[index])
    const plan = planCamera(universe, null)
    const projected: ProjectedNode[] = []
    let idle = 0
    let rafId = 0
    let lastFrame = 0
    let visible = true

    /**
     * The lines run on behind the panels and through the joints between them. A node goes behind a
     * panel like a star behind a hill: it grows small before it touches it, so none is ever cut in
     * half, and in a joint or a narrow margin none is wider than its place. The words on the sky are
     * given the same room.
     */
    function setBehind(box: DOMRect) {
      const { left: edge, top: first, bottom: last } = house!.getBoundingClientRect()
      const margin = edge - box.left
      const things = [...house!.children, ...words].map((element) => element.getBoundingClientRect())
      for (let index = 0; index < projected.length; index++) {
        const at = projected[index]
        const [x, y] = [at.sx + box.left, at.sy + box.top]
        const beside = y > first && y < last
        let room = beside ? Math.max(margin * 0.16, 3) : Infinity
        for (const { left, right, top, bottom } of things) room = Math.min(room, Math.hypot(Math.max(left - x, x - right, 0), Math.max(top - y, y - bottom, 0)) - 3)
        const size = universe.nodes[index].r
        if (size * at.s > room) at.s = Math.max(0, room) / size
      }
    }

    function frame() {
      const box = sky!.getBoundingClientRect()
      const width = box.width
      const height = Math.max(1, box.height)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const [w, h] = [Math.round(width * dpr), Math.round(height * dpr)]
      if (canvas!.width !== w || canvas!.height !== h) {
        canvas!.width = w
        canvas!.height = h
      }
      const pivot = pivotRef.current!.getBoundingClientRect()
      projectUniverse(universe, viewAt(plan, 1, idle, pivot.left - box.left, pivot.top - box.top), projected)
      setBehind(box)
      g!.setTransform(dpr, 0, 0, dpr, 0, 0)
      g!.clearRect(0, 0, width, height)
      // The band ends far below the screen: this sky does not fade, it is the page's own ground.
      drawUniverseFrame(g!, { universe, handoff: null, ownLinksFrom: universe.pairs.length, projected, k: STRENGTH, done: true, width, height, bandBottom: height * 4, palette })
    }
    function tick(now: number) {
      rafId = 0
      if (now - lastFrame >= 30) {
        lastFrame = now
        frame()
        idle += 0.00026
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
    observer.observe(sky)
    const resized = new ResizeObserver(() => frame())
    resized.observe(sky)
    const stopMenuWatch = onHeaderMenuChange((open) => { if (!open) schedule() })
    // A still or paused sky has no next frame to repaint a theme change, so it is drawn here.
    const stopThemeWatch = onThemeChange(() => {
      palette = readPalette(g)
      frame()
    })
    // Standing still, the sky is drawn again only for the panels that move over it.
    const moved = () => { if (!rafId) rafId = requestAnimationFrame(() => { rafId = 0; frame() }) }
    if (reducedMotion) window.addEventListener('scroll', moved, { passive: true })
    document.addEventListener('visibilitychange', schedule)
    frame()
    schedule()

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      observer.disconnect()
      resized.disconnect()
      stopMenuWatch()
      stopThemeWatch()
      window.removeEventListener('scroll', moved)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [reducedMotion])

  return (
    <div className={styles.layer} aria-hidden="true">
      <div ref={skyRef} className={styles.sky}>
        <canvas ref={canvasRef} className={styles.canvas} />
        <span ref={pivotRef} className={styles.pivot} />
      </div>
    </div>
  )
}
