'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent } from 'react'
import { usePathname } from 'next/navigation'
import {
  stockResearchHref,
  stockResearchKeyFromPath,
  stockResearchTabs,
  TICKER_TAB_SWIPE_EVENT,
  type TickerTabSwipeDetail,
} from '@/components/stocks/stock-nav-config'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { useViewHref } from '@/hooks/useViewHref'
import { withDisplayCurrency } from '@/lib/display-currency'
import { tabHref, tabKeyFromPath, type ResearchTab } from '@/lib/research-tabs'
import styles from './StockResearchNav.module.css'

type ActiveRail = {
  left: number
  width: number
  ready: boolean
}

// A tab chosen while its route is still on its way stays selected this long at most.
const CHOSEN_TIMEOUT_MS = 10000

/** `over`: the tabs the address may stand on until the chosen one is there, the one it was chosen on and those swiped past. */
type Chosen = { key: string; over: readonly string[] }

/** Whether a chosen tab is still on its way. Arrived, or moved anywhere else (back, a link in the page), the address decides again. */
const stillOnItsWay = (chosen: Chosen | null, activeKey: string) => !!chosen && chosen.key !== activeKey && chosen.over.includes(activeKey)

/**
 * The tab bar of a research page: the row of tabs, the rail under the current one and
 * the rail's answer to a sideways swipe (TICKER_TAB_SWIPE_EVENT, sent by ResearchTabSwipe
 * for the same `items`). The active tab is read from the address, by `keyOf`.
 *
 * Usage: `<ResearchTabBar items={tabs} basePath="/currencies/euro" aria-label="Euro pages" />`.
 * The page-wide choices in the address (lib/view-params.ts) go along to the next tab.
 * `hrefOf` and `keyOf` are only for addresses that are not `basePath/key`.
 */
export function ResearchTabBar<T extends ResearchTab>({
  items,
  basePath,
  hrefOf: hrefOfTab,
  keyOf = (pathname) => tabKeyFromPath(items, basePath, pathname),
  analyticsSurface,
  revealFocused = false,
  onNear,
  'aria-label': ariaLabel,
}: {
  items: readonly T[]
  basePath: string
  hrefOf?: (item: T) => string
  keyOf?: (pathname: string) => string
  analyticsSurface: string
  /** Slides a tab reached by keyboard fully into the bar. Company pages leave it to the browser. */
  revealFocused?: boolean
  /** Told of a tab the reader is about to open: under the pointer or a finger, focused, or next in a swipe. */
  onNear?: (key: string) => void
  'aria-label': string
}) {
  const pathname = usePathname()
  const withView = useViewHref()
  const hrefOf = hrefOfTab ?? ((item: T) => withView(tabHref(items, basePath, item.key)))
  const scrollerRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLSpanElement>(null)
  const restingRail = useRef({ left: 0, width: 0 })
  const [activeRail, setActiveRail] = useState<ActiveRail>({ left: 0, width: 0, ready: false })
  const activeKey = keyOf(pathname)
  // The tab the reader has just chosen (a click or a swipe), selected at once
  // rather than when its route arrives. The page itself (aria-current) is still
  // the one on screen until then.
  const [chosen, setChosen] = useState<Chosen | null>(null)
  const waits = stillOnItsWay(chosen, activeKey)
  // Arrived or gone elsewhere: the choice is over, and going back to the tab it was made on is not on the way to it.
  if (chosen && !waits) setChosen(null)
  const shownKey = waits ? chosen!.key : activeKey
  // A tab that joins the row, or takes another name, moves those after it.
  const row = items.map(({ key, label }) => `${key} ${label}`).join()
  const placedOnce = useRef(false)
  // The swipe listener outlives renders: it reads the current tabs from here.
  const tabsRef = useRef({ items, keyOf, onNear })
  useEffect(() => {
    tabsRef.current = { items, keyOf, onNear }
  })

  useEffect(() => {
    if (!chosen) return
    // A route that never arrives gives the bar back to the address.
    const timer = window.setTimeout(() => setChosen(null), CHOSEN_TIMEOUT_MS)
    return () => window.clearTimeout(timer)
  }, [chosen])

  useEffect(() => {
    const syncActiveRail = (animate: boolean) => {
      const scroller = scrollerRef.current
      const activeItem = scroller?.querySelector<HTMLElement>('[data-active="true"]')
      if (!scroller || !activeItem) return

      setActiveRail({ left: activeItem.offsetLeft, width: activeItem.offsetWidth, ready: true })
      const centeredLeft = activeItem.offsetLeft - (scroller.clientWidth - activeItem.offsetWidth) / 2
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      // The bar slides to a newly chosen tab; it is placed without motion on arrival and resize.
      scroller.scrollTo({ left: Math.max(0, centeredLeft), behavior: animate && !reduced ? 'smooth' : 'auto' })
    }

    syncActiveRail(placedOnce.current)
    placedOnce.current = true
    const onResize = () => syncActiveRail(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [shownKey, row])

  const choose = (event: MouseEvent<HTMLAnchorElement>, key: string) => {
    // A new tab or window, or another handler, leaves this page where it is.
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    setChosen(key === activeKey ? null : { key, over: [activeKey] })
  }

  const reveal = (event: FocusEvent<HTMLAnchorElement>) => {
    const scroller = scrollerRef.current
    const item = event.currentTarget.parentElement
    if (!scroller || !item || !event.currentTarget.matches(':focus-visible')) return
    // Centred, as the chosen tab is: it is where the bar's own snapping would settle.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller.scrollTo({ left: Math.max(0, item.offsetLeft - (scroller.clientWidth - item.offsetWidth) / 2), behavior: reduced ? 'auto' : 'smooth' })
  }

  // During a sideways swipe the rail slides toward the neighbouring tab with the finger.
  useEffect(() => {
    const onSwipe = (event: Event) => {
      const rail = railRef.current
      const scroller = scrollerRef.current
      if (!rail || !scroller) return
      const { progress, from: start, committed } = (event as CustomEvent<TickerTabSwipeDetail>).detail
      // A committed swipe selects its tab now, not when the tab arrives.
      const { items: tabs, keyOf: keyAt } = tabsRef.current
      const committedKey = committed === undefined ? undefined : tabs[committed]?.key
      if (committedKey) {
        const here = keyAt(window.location.pathname)
        // A chain keeps the tabs it has swiped past: the address may still stop on each.
        setChosen((previous) => committedKey === here ? null : { key: committedKey, over: stillOnItsWay(previous, here) ? [...previous!.over, previous!.key] : [here] })
      }
      if (progress === null) {
        // Back to where React placed it, easing.
        rail.style.transition = ''
        rail.style.setProperty('--active-rail-left', `${restingRail.current.left}px`)
        rail.style.setProperty('--active-rail-width', `${restingRail.current.width}px`)
        return
      }
      const drawn = Array.from(scroller.querySelectorAll<HTMLElement>('[data-active]'))
      const current = start ?? drawn.findIndex((item) => item.dataset.active === 'true')
      const near = tabs[current + Math.sign(progress)]
      if (progress && near) tabsRef.current.onNear?.(near.key)
      const from = drawn[current]
      const to = drawn[current + Math.sign(progress)] ?? from
      if (!from || !to) return
      const share = Math.min(1, Math.abs(progress))
      const left = from.offsetLeft + (to.offsetLeft - from.offsetLeft) * share
      const width = from.offsetWidth + (to.offsetWidth - from.offsetWidth) * share
      // Follows the finger directly; a commit (±1) or a release back to a tab (0) eases.
      rail.style.transition = share === 1 || progress === 0 ? '' : 'none'
      rail.style.setProperty('--active-rail-left', `${left}px`)
      rail.style.setProperty('--active-rail-width', `${width}px`)
    }
    window.addEventListener(TICKER_TAB_SWIPE_EVENT, onSwipe)
    return () => window.removeEventListener(TICKER_TAB_SWIPE_EVENT, onSwipe)
  }, [])

  useEffect(() => {
    restingRail.current = { left: activeRail.left, width: activeRail.width }
  }, [activeRail])

  const railStyle = {
    '--active-rail-left': `${activeRail.left}px`,
    '--active-rail-width': `${activeRail.width}px`,
  } as CSSProperties

  return (
    <div className={styles.root} data-stock-research-nav="">
      <nav data-analytics-surface={analyticsSurface} aria-label={ariaLabel} className={styles.nav}>
        <div ref={scrollerRef} className={styles.scroller}>
          {items.map((item) => {
            const selected = shownKey === item.key
            return (
              <div key={item.key} className={styles.item} data-active={selected}>
                <Link
                  prefetch={false}
                  href={hrefOf(item)}
                  aria-current={activeKey === item.key ? 'page' : undefined}
                  onClick={(event) => choose(event, item.key)}
                  onPointerEnter={() => onNear?.(item.key)}
                  onFocus={(event) => {
                    onNear?.(item.key)
                    if (revealFocused) reveal(event)
                  }}
                  className={styles.link}
                >
                  <span className={styles.linkLabel}>{item.label}</span>
                </Link>
              </div>
            )
          })}
          <span
            ref={railRef}
            aria-hidden="true"
            data-page-room-part=""
            className={styles.activeRail}
            data-ready={activeRail.ready}
            style={railStyle}
          />
        </div>
      </nav>
    </div>
  )
}

/** A company's tabs. The display currency travels with the reader from tab to tab. */
export default function StockResearchNav({ ticker, assistant }: { ticker: string; assistant: boolean }) {
  const displayCurrency = useDisplayCurrencyParam()
  return (
    <ResearchTabBar
      items={stockResearchTabs(assistant)}
      basePath={`/stocks/${ticker}`}
      hrefOf={(item) => withDisplayCurrency(stockResearchHref(ticker, item), displayCurrency)}
      keyOf={stockResearchKeyFromPath}
      analyticsSurface="ticker_research_nav"
      aria-label="Ticker research"
    />
  )
}
