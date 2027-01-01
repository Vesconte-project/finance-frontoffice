'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { PLACE_KEPT_EVENT } from '@/components/page-room/place-kept'

/**
 * Headless controller for the marketing site chrome.
 *
 * Mirrors the technique used on wolverineworldwide.com: JS only maintains a
 * handful of *state classes* on <html> and lets CSS own every transition. It
 * It consumes the shared site scroll runtime, which owns the single
 * Lenis instance and keeps this CSS state machine synchronized with both
 * smooth and reduced-motion native scrolling.
 *
 * Classes toggled on documentElement:
 *   chrome-scrolled     scrollY past the "condense" threshold — the header goes
 *                       from a boxless floating row to the liquid-glass pill
 *   chrome-past-fold    scrollY past the hide/reveal threshold
 *   chrome-scroll-down  last meaningful scroll delta was downward
 *   chrome-scroll-up    last meaningful scroll delta was upward
 *
 * Two lengths go with chrome-scrolled: --band-folded, the height the band has
 * once it is folded, under which what a reader is brought to stops on a phone
 * (InstrumentFrame.module.css), and --band-open, the height the band of a
 * ticker or an instrument has just before it folds. The band keeps that room in
 * the page while it is folded (BandShell.module.css), so the page under
 * it stays where it is, also when it was scrolled before this script was awake.
 * Both are read under chrome-measuring, without transitions: for a moment the band
 * still has the height of the page before. A page that is scrolled as it starts,
 * or that is turned, stays under it until the band is folded again: the fold plays
 * only for a reader who scrolls.
 *
 * The bar→pill morph is pure CSS (max-width / padding / a fading ::before glass
 * layer), so there's no geometry library and no text-scaling artifacts.
 */

const SCROLLED = 40
const FOLD_BY_PROFILE = {
  // The pinned narrative hero keeps search reachable well into the page and
  // only lets the header tuck away once the reader is deep past it.
  narrative: 1200,
  operational: 120,
  standard: 120,
} as const
const DELTA = 5

/** `placed` puts the band where the page already is, without playing the fold. */
function setScrolled(root: HTMLElement, scrolled: boolean, placed = false) {
  if (scrolled && !root.classList.contains('chrome-scrolled')) {
    const band = document.querySelector('[data-ticker-hero]')
    if (band) {
      root.classList.add('chrome-measuring')
      root.style.setProperty('--band-open', `${band.getBoundingClientRect().height}px`)
      // Only a phone folds it. The section keeps its open height: what is folded is its content.
      if (placed || window.matchMedia('(max-width: 767.98px)').matches) {
        root.classList.add('chrome-scrolled')
        root.style.setProperty('--band-folded', `${band.firstElementChild!.getBoundingClientRect().height}px`)
      }
      if (!placed) {
        // Open again, and read so, for the fold to play from there.
        root.classList.remove('chrome-scrolled')
        band.getBoundingClientRect()
      }
      root.classList.remove('chrome-measuring')
    } else {
      // The next page with a band must not open at the height of an earlier one.
      root.style.removeProperty('--band-open')
      root.style.removeProperty('--band-folded')
    }
  }
  root.classList.toggle('chrome-scrolled', scrolled)
}

export default function SiteChromeMotion() {
  const { runtime } = useScrollRuntime()
  const pathname = usePathname()

  useEffect(() => {
    if (typeof window === 'undefined') return
    const root = document.documentElement
    const header = document.querySelector<HTMLElement>('.site-header')

    setScrolled(root, window.scrollY > SCROLLED, true)

    let width = window.innerWidth
    let headerHeight = 0
    let shouldMeasureHeader = true
    let collisionElement: HTMLElement | null = null
    let lastY = window.scrollY
    let ticking = false
    const onScroll = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const y = window.scrollY
        const profile = root.dataset.scrollProfile
        const fold = profile === 'narrative'
          ? FOLD_BY_PROFILE.narrative
          : FOLD_BY_PROFILE[profile === 'operational' ? 'operational' : 'standard']
        if (shouldMeasureHeader) {
          // The bar alone: an open menu makes the header taller, and closes again.
          const heightOf = (element?: Element | null) => element?.getBoundingClientRect().height ?? 0
          headerHeight = heightOf(header) - heightOf(header?.querySelector('.site-header__dropdowns'))
          shouldMeasureHeader = false
        }
        // The ticker navigation can arrive after Suspense resolves, and the
        // page can replace it while it loads. Cache it once found instead of
        // querying the whole document on every scroll, and find it again if the
        // cached node left the page (a detached node never collides, so the bar
        // stayed over the tabs).
        if (!collisionElement?.isConnected) {
          collisionElement = document.querySelector<HTMLElement>('[data-chrome-collision]')
        }
        const collisionRect = collisionElement?.getBoundingClientRect()
        const hasCollision = Boolean(
          collisionRect && collisionRect.top < headerHeight && collisionRect.bottom > 0
        )
        setScrolled(root, y > SCROLLED)
        root.classList.toggle('chrome-past-fold', y > fold)
        root.classList.toggle('chrome-collision', hasCollision)
        if (Math.abs(y - lastY) > DELTA) {
          const down = y > lastY && y > SCROLLED
          root.classList.toggle('chrome-scroll-down', down)
          root.classList.toggle('chrome-scroll-up', !down)
          lastY = y
        }
        ticking = false
      })
    }
    const onResize = () => {
      shouldMeasureHeader = true
      // A turned phone has a band of another height. The bars of its browser, which come and go with the scroll, change only the height of the window.
      if (window.innerWidth !== width) {
        width = window.innerWidth
        root.classList.remove('chrome-scrolled')
        setScrolled(root, window.scrollY > SCROLLED, true)
      }
      onScroll()
    }

    // The page put back in its place is not the reader going up or down.
    const onPlaceKept = () => { lastY = window.scrollY }

    const unsubscribe = runtime.subscribeScroll(onScroll)
    window.addEventListener(PLACE_KEPT_EVENT, onPlaceKept)
    window.addEventListener('resize', onResize)

    return () => {
      unsubscribe()
      window.removeEventListener('resize', onResize)
      window.removeEventListener(PLACE_KEPT_EVENT, onPlaceKept)
      root.classList.remove(
        'chrome-scrolled',
        'chrome-past-fold',
        'chrome-scroll-down',
        'chrome-scroll-up',
        'chrome-collision'
      )
    }
  }, [pathname, runtime])

  return null
}
