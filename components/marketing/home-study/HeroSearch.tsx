'use client'

import type { FocusEvent } from 'react'
import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import styles from './HeroSearch.module.css'

const emit = (focused: boolean) => window.dispatchEvent(new CustomEvent('meridian:search-focus', { detail: { focused } }))

/**
 * The homepage search, laid out by its parent instead of fixed to the middle of
 * the screen. The field and its results are today's; while it is focused the
 * network draws back, as it does today, and on scroll the header's own search
 * takes over.
 */
export default function HeroSearch({ placeholder, hints }: { placeholder: string; hints?: readonly string[] }) {
  return (
    <div
      data-dock-search
      data-reveal-ready="true"
      className={`dock-search ${styles.search}`}
      onFocus={() => emit(true)}
      onBlur={(event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) emit(false)
      }}
    >
      <TapToActivateField className="dock-search__field">
        <HeaderSearch className="w-full" maxSuggestions={4} placeholder={placeholder} typingHints={hints} />
      </TapToActivateField>
    </div>
  )
}
