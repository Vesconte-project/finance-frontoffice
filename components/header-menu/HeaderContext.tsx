'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import HeaderMenuGlyph from '@/components/header-menu/HeaderMenuGlyph'
import {
  ACCOUNT_MENU_TILES,
  HEADER_MENUS,
  type HeaderMenuGlyphName,
  type HeaderMenuTileData,
} from '@/components/header-menu/header-menus'
import { headerPlace, subscribeHeaderPlace } from '@/components/header-menu/header-place'
import { allStockResearchItems, stockResearchKeyFromPath } from '@/components/stocks/stock-nav-config'
import { useIndexedTicker } from '@/components/search/TickerSearchCombobox'
import { tickerEntityDisplayName } from '@/lib/ticker-search'
import { tickerMark } from '@/lib/ticker-mark'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

type Place =
  | { kind: 'company'; symbol: string; tab: string }
  | { kind: 'destination'; label: string; glyph: HeaderMenuGlyphName }

/* The places the header menus name, longest address first so a place inside another
   wins over it. The compact header uses the menus' own words and marks. */
const DESTINATIONS = [...HEADER_MENUS.flatMap((menu) => menu.tiles), ...ACCOUNT_MENU_TILES]
  .map((tile) => ({ href: tile.href, label: tile.label, glyph: tile.glyph }))
  .sort((a, b) => b.href.length - a.href.length)

function placeFor(pathname: string, named: HeaderMenuTileData | null): Place | null {
  const company = /^\/stocks\/([^/]+)/.exec(pathname)
  if (company) {
    let symbol = company[1]
    try {
      symbol = decodeURIComponent(symbol)
    } catch {
      // Keep the raw segment.
    }
    const key = stockResearchKeyFromPath(pathname)
    const tab = allStockResearchItems.find((item) => item.key === key)?.label ?? 'Overview'
    return { kind: 'company', symbol: symbol.toUpperCase(), tab }
  }
  const here = (item: { href: string }) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  // A page behind a feature names itself: the menus written here do not carry it.
  const destination = named && here(named) ? named : DESTINATIONS.find(here)
  return destination ? { kind: 'destination', label: destination.label, glyph: destination.glyph } : null
}

/* The compact bar's foot, with a little air: the page's own heading counts as
   gone once it has passed under it. */
const BAR_FOOT_PX = 56

function pageHeading(): HTMLElement | null {
  return document.querySelector<HTMLElement>('main h1')
}

/**
 * Whether the page's own heading (the company's name, the ranking's title) has
 * scrolled under the bar. Until it has, the place would repeat it, so the bar
 * stays short. A page that renders no heading counts as scrolled away.
 *
 * Pages replace their heading while they load (a server heading, then the
 * client's), so the watch follows whichever `main h1` is in the page now: a
 * detached node reports an empty box, which read as "scrolled away" at the top.
 */
function useHeadingAway(pathname: string): boolean {
  const [away, setAway] = useState(false)
  useEffect(() => {
    let watched: HTMLElement | null = null
    let frame = 0
    let noHeading = 0
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.target.isConnected) return
        setAway(!entry.isIntersecting && entry.boundingClientRect.bottom < BAR_FOOT_PX)
      },
      { rootMargin: `-${BAR_FOOT_PX}px 0px 0px 0px` },
    )
    const attach = () => {
      frame = 0
      const heading = pageHeading()
      if (heading === watched) return
      if (watched) observer.unobserve(watched)
      watched = heading
      window.clearTimeout(noHeading)
      if (heading) observer.observe(heading)
      // Give a loading page a moment to render its heading before counting it as absent.
      else noHeading = window.setTimeout(() => setAway(true), 1000)
    }
    const mutations = new MutationObserver(() => {
      if (!frame) frame = window.requestAnimationFrame(attach)
    })
    mutations.observe(document.body, { childList: true, subtree: true })
    attach()
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(noHeading)
      mutations.disconnect()
      observer.disconnect()
    }
  }, [pathname])
  return away
}

/* After back to top the compact bar (and this button) folds away: focus goes
   to the page's heading, so a keyboard reader is not left on nothing. */
function focusPageTop() {
  const target = pageHeading() ?? document.querySelector<HTMLElement>('main')
  if (!target) return
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  // A press with the pointer does not make programmatic focus "visible", so the
  // heading is marked until focus leaves it: the reader sees where they landed.
  target.setAttribute('data-returned-focus', '')
  target.addEventListener('blur', () => target.removeAttribute('data-returned-focus'), { once: true })
  target.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
}

/**
 * Where the reader is, for the compact header once the page's own heading has
 * scrolled away: the company (its ticker as listed, its name, the tab) or the
 * header destination (its menu mark and name). A press returns to the top of
 * the page. Pages the header menus do not name show nothing.
 */
export default function HeaderContext() {
  const pathname = usePathname()
  const named = useSyncExternalStore(subscribeHeaderPlace, headerPlace, () => null)
  const place = useMemo(() => placeFor(pathname, named), [pathname, named])
  const entry = useIndexedTicker(place?.kind === 'company' ? place.symbol : null)
  const { runtime, reducedMotion } = useScrollRuntime()
  const away = useHeadingAway(pathname)
  const backToTop = () => {
    runtime.scrollTo(0, { smooth: !reducedMotion })
    focusPageTop()
  }
  if (!place) return null

  if (place.kind === 'destination') {
    return (
      <button
        type="button"
        onClick={backToTop}
        title="Back to top"
        data-header-context="destination"
        data-away={away ? '' : undefined}
        className="site-header__context"
        aria-label={`${place.label}, back to top`}
      >
        <span className="site-header__context-glyph">
          <HeaderMenuGlyph name={place.glyph} />
        </span>
        <span className="site-header__context-name">{place.label}</span>
      </button>
    )
  }

  const mark = tickerMark(place.symbol, entry?.exchange ?? null)
  const name = entry ? tickerEntityDisplayName(entry) : null
  return (
    <button
      type="button"
      onClick={backToTop}
      title="Back to top"
      data-header-context="company"
      data-away={away ? '' : undefined}
      className="site-header__context"
      aria-label={`${name ?? place.symbol}, ${place.tab}, back to top`}
    >
      <span className="site-header__context-plate numeric-tabular" aria-hidden="true">
        <span className="ticker-search__mark-code">{mark.code}</span>
        {mark.suffix ? <span className="ticker-search__mark-suffix">{mark.suffix}</span> : null}
      </span>
      {name ? <span className="site-header__context-name">{name}</span> : null}
      <span className="site-header__context-tab">{place.tab}</span>
    </button>
  )
}
