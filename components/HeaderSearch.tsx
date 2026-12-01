'use client'

import { useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import TickerSearchCombobox from '@/components/search/TickerSearchCombobox'
import { ATLAS_ROUTE, announceAtlasPick } from '@/lib/atlas-ticker-pick'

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
}: {
  className?: string
  maxSuggestions?: number
  placeholder?: string
  /** Shown instead of `placeholder` where the header's search column narrows. */
  compactPlaceholder?: string
  typingHints?: readonly string[]
}) {
  // On the atlas a ticker is selected on the map rather than opened.
  const onAtlas = usePathname() === ATLAS_ROUTE
  // The server renders the long placeholder; the client swaps it after hydration.
  const narrow = useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_SEARCH_QUERY).matches,
    () => false,
  )
  return (
    <TickerSearchCombobox
      className={className}
      maxSuggestions={maxSuggestions}
      placeholder={compactPlaceholder && narrow ? compactPlaceholder : placeholder}
      typingHints={typingHints}
      routeForTicker={(symbol) => `/stocks/${encodeURIComponent(symbol)}`}
      onPickTicker={onAtlas ? announceAtlasPick : undefined}
      variant="header"
    />
  )
}
