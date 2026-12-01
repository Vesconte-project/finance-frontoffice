'use client'

import { useMemo } from 'react'
import { usePathname } from 'next/navigation'
import HeaderMenuGlyph from '@/components/header-menu/HeaderMenuGlyph'
import {
  ACCOUNT_MENU_TILES,
  HEADER_MENUS,
  type HeaderMenuGlyphName,
} from '@/components/header-menu/header-menus'
import { allStockResearchItems, stockResearchKeyFromPath } from '@/components/stocks/stock-nav-config'
import { useIndexedTicker } from '@/components/search/TickerSearchCombobox'
import { tickerEntityDisplayName } from '@/lib/ticker-search'
import { tickerMark } from '@/lib/ticker-mark'
import { useHeaderVariant } from '@/components/header-menu/header-variant'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

type Place =
  | { kind: 'company'; symbol: string; tab: string }
  | { kind: 'destination'; label: string; glyph: HeaderMenuGlyphName }

/* The places the header menus name, longest address first so /models/alerts
   wins over /models. The compact header uses the menus' own words and marks. */
const DESTINATIONS = [...HEADER_MENUS.flatMap((menu) => menu.tiles), ...ACCOUNT_MENU_TILES]
  .map((tile) => ({ href: tile.href, label: tile.label, glyph: tile.glyph }))
  .sort((a, b) => b.href.length - a.href.length)

function placeFor(pathname: string): Place | null {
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
  const destination = DESTINATIONS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
  return destination ? { kind: 'destination', label: destination.label, glyph: destination.glyph } : null
}


/**
 * Where the reader is, for the compact header once the page's own heading has
 * scrolled away: the company (its ticker as listed, its name, the tab) or the
 * header destination (its menu mark and name). A press returns to the top of
 * the page. Pages the header menus do not name show nothing.
 */
export default function HeaderContext() {
  const pathname = usePathname()
  const place = useMemo(() => placeFor(pathname), [pathname])
  const entry = useIndexedTicker(place?.kind === 'company' ? place.symbol : null)
  // Review only: in the omnibox direction the place is written inside the
  // search field, which takes the press, so it is a label, not a button.
  const omnibox = useHeaderVariant() === 'omnibox'
  const { runtime, reducedMotion } = useScrollRuntime()
  const backToTop = () => runtime.scrollTo(0, { smooth: !reducedMotion })
  if (!place) return null
  const Element = omnibox ? 'span' : 'button'
  const interactive = omnibox
    ? { 'aria-hidden': true as const }
    : { type: 'button' as const, onClick: backToTop, title: 'Back to top' }

  if (place.kind === 'destination') {
    return (
      <Element
        {...interactive}
        data-header-context="destination"
        className="site-header__context"
        aria-label={omnibox ? undefined : `${place.label}, back to top`}
      >
        <span className="site-header__context-glyph">
          <HeaderMenuGlyph name={place.glyph} />
        </span>
        <span className="site-header__context-name">{place.label}</span>
      </Element>
    )
  }

  const mark = tickerMark(place.symbol, entry?.exchange ?? null)
  const name = entry ? tickerEntityDisplayName(entry) : null
  return (
    <Element
      {...interactive}
      data-header-context="company"
      className="site-header__context"
      aria-label={omnibox ? undefined : `${name ?? place.symbol}, ${place.tab}, back to top`}
    >
      <span className="site-header__context-plate numeric-tabular" aria-hidden="true">
        <span className="ticker-search__mark-code">{mark.code}</span>
        {mark.suffix ? <span className="ticker-search__mark-suffix">{mark.suffix}</span> : null}
      </span>
      {name ? <span className="site-header__context-name">{name}</span> : null}
      <span className="site-header__context-tab">{place.tab}</span>
    </Element>
  )
}
