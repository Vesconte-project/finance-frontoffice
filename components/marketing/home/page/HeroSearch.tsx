'use client'

import { useEffect, useRef, type FocusEvent } from 'react'
import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import styles from './HeroSearch.module.css'

const emit = (focused: boolean) => window.dispatchEvent(new CustomEvent('meridian:search-focus', { detail: { focused } }))

/** Where a keyboard covers half of the screen, the field goes up under the bar while its results are open (Opening.module.css). */
function makeRoom(search: HTMLElement) {
  const words = search.closest<HTMLElement>('[data-opening]')
  if (!words || !window.matchMedia('(max-width: 767px), (pointer: coarse)').matches) return
  const raised = new DOMMatrix(getComputedStyle(words).transform).m42
  words.style.setProperty('--lift', `${Math.min(0, 76 - (search.getBoundingClientRect().top - raised))}px`)
}

/**
 * The homepage search, laid out by its parent. While it is focused the network
 * draws back, and on scroll the header's own search takes over.
 */
export default function HeroSearch({ placeholder, hints }: { placeholder: string; hints?: readonly string[] }) {
  const root = useRef<HTMLDivElement>(null)
  /** Scrolled out of view, it lets go of the cursor, and with it the keyboard and the network. */
  useEffect(() => {
    const search = root.current
    if (!search) return
    const gone = new IntersectionObserver(([entry]) => {
      const active = document.activeElement
      if (!entry.isIntersecting && active instanceof HTMLElement && search.contains(active)) active.blur()
    })
    gone.observe(search)
    return () => gone.disconnect()
  }, [])
  return (
    <div
      ref={root}
      data-dock-search
      data-reveal-ready="true"
      className={`dock-search ${styles.search}`}
      onFocus={(event: FocusEvent<HTMLDivElement>) => { makeRoom(event.currentTarget); emit(true) }}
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
