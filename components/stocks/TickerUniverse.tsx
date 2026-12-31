'use client'

import { useLayoutEffect, useRef } from 'react'
import { useParams } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { createUniverse, ensureOwnLinks, projectUniverse, type ProjectedNode } from '@/lib/ticker-universe'
import { headerMenuOpen, onHeaderMenuChange } from '@/components/header-menu/menu-open-signal'
import { onIdleFrame } from '@/lib/idle-frame'
import {
  adoptFlight,
  ARRIVAL_MS,
  drawUniverseFrame,
  ease,
  endFlight,
  lerp,
  placeOrb,
  planCamera,
  readPalette,
  releaseFlight,
  rememberRest,
  rgbOf,
  viewAt,
  type RestNode,
} from '@/lib/universe-flight'
import styles from './TickerUniverse.module.css'

// The page rises over the universe this long after the flight began.
const RISE_AFTER_MS = 700
const RISE_MS = 520
// What rises over the universe (app/globals.css, universe-arrival-rise).
const RISING = '[data-arrival-part], [data-ticker-navigation]'

/**
 * The market universe behind the ticker's identity band. Arriving from the
 * homepage it adopts the flight already under way (lib/universe-flight) and
 * finishes it behind the page: the camera turns until the homepage's node
 * lands on the identity node while the page rises over it. Otherwise it
 * builds a universe around the ticker and rests there. It stays faint so it
 * never competes with the band's text.
 *
 * `node` names what the universe turns around on a page that has no ticker in its
 * address (a currency, a country); a company page reads its ticker from the route.
 */
export default function TickerUniverse({ node }: { node?: string }) {
  const params = useParams<{ ticker?: string }>()
  const ticker = (node ?? decodeURIComponent(params.ticker ?? '')).toUpperCase()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { reducedMotion } = useScrollRuntime()

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const g = canvas?.getContext('2d')
    if (!canvas || !g || !ticker) return
    const html = document.documentElement
    let palette = readPalette(g)

    const flight = adoptFlight(ticker)
    const handoff = flight?.handoff ?? null
    const universe = flight?.universe ?? createUniverse(ticker, document.body.clientWidth, window.innerHeight)
    // Links the node gains here (the homepage gave it too few) fade in.
    const ownLinksFrom = flight?.ownLinksFrom ?? ensureOwnLinks(universe)
    const plan = flight?.plan ?? planCamera(universe, null)
    const projected: ProjectedNode[] = []
    const arriving = Boolean(flight) && !reducedMotion
    const startedAt = flight?.startedAt ?? performance.now()
    let idle = 0
    let rafId = 0
    /** Cancels the frame that waits for the page to be done, while one does. */
    let resting: (() => void) | null = null
    let visible = true
    let done = !arriving
    let dpr = 1, cssW = 0, cssH = 0
    // Where the identity node rests is saved once, and again after a resize.
    let remembered = false

    let rising = 0
    let latecomers: MutationObserver | null = null
    if (arriving) {
      // The page rises on the flight's clock, however long it took to load;
      // a page that arrives late still rises, just without waiting.
      const elapsed = Math.min(RISE_AFTER_MS, performance.now() - startedAt)
      html.style.setProperty('--universe-arrival-elapsed', elapsed + 'ms')
      html.dataset.universeArrival = ''
      // The identity node stays hidden while the flying node stands in for it.
      html.dataset.universeOrb = ''
      // The company's data replaces the loading header while it rises. The new elements join the rise
      // where it is; on the clock above they would start it again, and the header would vanish.
      const clock = performance.now() - elapsed
      latecomers = new MutationObserver((records) => {
        const now = performance.now() - clock + 'ms'
        for (const { addedNodes } of records) {
          for (const node of addedNodes) {
            if (!(node instanceof HTMLElement)) continue
            for (const part of [node, ...node.querySelectorAll<HTMLElement>(RISING)]) {
              if (part.matches(RISING)) part.style.setProperty('--universe-arrival-elapsed', now)
            }
          }
        }
      })
      latecomers.observe(canvas.parentElement!, { childList: true, subtree: true })
      rising = window.setTimeout(() => {
        latecomers?.disconnect()
        delete html.dataset.universeArrival
      }, RISE_AFTER_MS - elapsed + 360 + RISE_MS)
      // The homepage may have been scrolled; the ticker page opens at its top.
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else if (flight) {
      endFlight(flight)
    }

    const anchorOf = () => document.querySelector<HTMLElement>('[data-stock-ticker-layout] [data-selected-ticker-anchor]')
    // The tabs end the band. Its section is taller than what it draws while it is folded on a phone.
    const bandOf = () => document.querySelector<HTMLElement>('[data-stock-ticker-layout] [data-ticker-hero] [data-ticker-navigation]')
    // The flying node hands over to the identity node only once the identity
    // has finished rising: a page that loaded late is still fading in when the
    // camera lands, and swapping then would show the node half-transparent.
    const identityRisen = () => {
      const part = document.querySelector<HTMLElement>('[data-stock-ticker-layout] [data-arrival-part="identity"]')
      return !part || part.getAnimations().every((a) => a.playState === 'finished' || a.playState === 'idle')
    }

    function frame(now: number) {
      rafId = 0
      resting = null
      const k = done ? 1 : ease(Math.min(1, (now - startedAt) / ARRIVAL_MS))
      const box = canvas!.getBoundingClientRect()
      const band = bandOf()?.getBoundingClientRect()
      const bandBottom = band ? band.bottom - box.top : 300
      const height = Math.max(bandBottom, k < 1 ? window.innerHeight - box.top : 0)
      const width = box.width
      const nextDpr = Math.min(2, window.devicePixelRatio || 1)
      if (width !== cssW || height !== cssH || nextDpr !== dpr) {
        cssW = width; cssH = height; dpr = nextDpr
        canvas!.style.height = height + 'px'
        canvas!.width = Math.round(width * dpr); canvas!.height = Math.round(height * dpr)
      }

      // Where the node sits: where the homepage had it, the identity node at rest.
      const anchor = anchorOf()
      const rect = anchor?.getBoundingClientRect()
      const style = anchor ? getComputedStyle(anchor) : null
      const rest: RestNode = {
        x: rect ? rect.left + rect.width / 2 - box.left : 56,
        y: rect ? rect.top + rect.height / 2 - box.top : 140,
        bandBottom,
        outer: rect ? rect.width / 2 : 8.5,
        ring: style ? Number.parseFloat(style.borderTopWidth) || 2 : 2,
        tone: style?.borderTopColor ? rgbOf(g!, style.borderTopColor) : palette.accent,
      }
      const x = handoff ? lerp(handoff.view.x - box.left, rest.x, k) : rest.x
      const y = handoff ? lerp(handoff.view.y - box.top, rest.y, k) : rest.y
      projectUniverse(universe, viewAt(plan, k, idle, x, y), projected)

      g!.setTransform(dpr, 0, 0, dpr, 0, 0)
      g!.globalCompositeOperation = 'source-over'
      g!.clearRect(0, 0, width, height)
      const { labels } = drawUniverseFrame(g!, { universe, handoff, ownLinksFrom, projected, k, done, width, height, bandBottom, palette, symbolAnchor: width < 768 })

      // The flying node rides above the page, which rises around it.
      if (flight && handoff && !done) {
        placeOrb(flight.orb, flight.orbLabel, { handoff, k, x: x + box.left, y: y + box.top, rest, palette, labels })
      }
      if (!done && k >= 1 && (identityRisen() || now - startedAt > ARRIVAL_MS + RISE_MS * 3)) {
        done = true
        endFlight(flight!)
        delete html.dataset.universeOrb
      }
      if (done && rect && !remembered) {
        remembered = true
        rememberRest({ ...rest, x: rest.x + box.left, y: rest.y + box.top })
      }
      if (!reducedMotion) idle += 0.00026
      schedule()
    }

    let lastFrame = 0
    function schedule() {
      // At rest it pauses under an open header menu, as in a hidden tab
      // (menu-open-signal); an arrival flight always finishes.
      if (rafId || resting || !visible || document.hidden || (reducedMotion && done) || (done && headerMenuOpen())) return
      // At rest it leaves the processor to what the reader asked for.
      if (done) resting = onIdleFrame(tick)
      else rafId = requestAnimationFrame(tick)
    }
    function tick(now: number) {
      rafId = 0
      resting = null
      // At rest the turn is slow enough for half the frame rate.
      if (done && now - lastFrame < 30) { schedule(); return }
      lastFrame = now
      frame(now)
    }

    /** Now, in place of a frame that waits. */
    function redraw() {
      resting?.()
      frame(performance.now())
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) schedule()
    })
    observer.observe(canvas)
    const onVisibility = () => { if (!document.hidden) schedule() }
    const stopMenuWatch = onHeaderMenuChange((open) => { if (!open) schedule() })
    const onResize = () => { remembered = false; if (!rafId) redraw() }
    // A reduced-motion page has no idle frames to repaint a theme change.
    const refreshTheme = () => {
      const next = readPalette(g)
      if (next.accent === palette.accent && next.bg === palette.bg) return
      palette = next
      if (!rafId) redraw()
    }
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    const themeObserver = new MutationObserver(refreshTheme)
    themeObserver.observe(html, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    scheme.addEventListener('change', refreshTheme)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize)
    // Draw the first frame before the browser paints, so the flight's last
    // frame over the homepage and this one are the same picture.
    frame(performance.now())

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      resting?.()
      observer.disconnect()
      themeObserver.disconnect()
      scheme.removeEventListener('change', refreshTheme)
      stopMenuWatch()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', onResize)
      window.clearTimeout(rising)
      latecomers?.disconnect()
      delete html.dataset.universeArrival
      delete html.dataset.universeOrb
      if (flight && !done) releaseFlight(flight)
    }
  }, [ticker, reducedMotion])

  return <canvas ref={canvasRef} className={styles.universe} aria-hidden="true" data-ticker-universe="" />
}
