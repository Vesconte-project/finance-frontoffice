'use client'

import { useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import TickerSearchCombobox from '@/components/search/TickerSearchCombobox'
import HeaderContext from '@/components/header-menu/HeaderContext'
import { useSearchShortcut, useSearchShortcutLabel } from '@/components/header-menu/useSearchShortcut'
import { useSearchBackdrop } from '@/components/header-menu/useSearchBackdrop'
import { ATLAS_ROUTE, announceAtlasPick } from '@/lib/atlas-ticker-pick'
import { announceRankingPick, onRankingAnswersChange, rankingAnswersPicks } from '@/lib/ranking-pick'

/* The internal header's search column narrows below this width (see
   `--site-header-search-max` in globals.css) and the long placeholder no longer fits. */
const NARROW_SEARCH_QUERY = '(max-width: 1099px)'

function subscribeNarrow(onChange: () => void) {
  const media = window.matchMedia(NARROW_SEARCH_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export default function HeaderSearch({
  className,
  maxSuggestions,
  placeholder = 'Search tickers or companies',
  compactPlaceholder,
  typingHints,
  compactHeader = false,
}: {
  className?: string
  maxSuggestions?: number
  placeholder?: string
  /** Shown instead of `placeholder` where the header's search column narrows. */
  compactPlaceholder?: string
  typingHints?: readonly string[]
  /**
   * The internal header's search. Once the page scrolls and the header folds
   * into its compact bar, it carries where the reader is (`HeaderContext`), a
   * readable "Search" label with its shortcut, and ⌘K / Ctrl K opens it.
   */
  compactHeader?: boolean
}) {
  // On the atlas a ticker is selected on the map rather than opened.
  const onAtlas = usePathname() === ATLAS_ROUTE
  // On a ranking this reader can see, it is found in the list.
  const onRanking = useSyncExternalStore(onRankingAnswersChange, rankingAnswersPicks, () => false)
  // The server renders the long placeholder; the client swaps it after hydration.
  const narrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_SEARCH_QUERY).matches,
    () => false,
  )
  useSearchShortcut(compactHeader)
  // The open panel takes the header's backdrop, as an open menu does.
  const [panelOpen, setPanelOpen] = useState(false)
  useSearchBackdrop(compactHeader && panelOpen)
  const shortcut = useSearchShortcutLabel()
  const search = (
    <TickerSearchCombobox
      className={className}
      maxSuggestions={maxSuggestions}
      placeholder={compactPlaceholder && narrow ? compactPlaceholder : placeholder}
      typingHints={typingHints}
      routeForTicker={(symbol) => `/stocks/${encodeURIComponent(symbol)}`}
      onPickTicker={onAtlas ? announceAtlasPick : onRanking ? announceRankingPick : undefined}
      variant="header"
      onOpenChange={compactHeader ? setPanelOpen : undefined}
      logos={compactHeader}
    />
  )
  if (!compactHeader) return search
  return (
    <div className="site-header__compact">
      <HeaderContext />
      <div className="site-header__compact-search">
        {search}
        {/* The compact field's visible label; the input keeps its own accessible name. */}
        <span className="site-header__search-hint" aria-hidden="true">
          <span className="site-header__search-hint-word">Search</span>
          {shortcut ? <kbd className="site-header__kbd">{shortcut}</kbd> : null}
        </span>
      </div>
    </div>
  )
}
