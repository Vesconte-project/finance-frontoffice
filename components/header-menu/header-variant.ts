'use client'

import { useEffect, useSyncExternalStore } from 'react'

/*
 * REVIEW ONLY (round 4, 2026-12-01). Two directions for the compact header are
 * on this branch so the founder can compare them on the same pages:
 *   context  (default) — the place beside a short "Search" field;
 *   omnibox  (?header=omnibox) — the place written inside the search field,
 *            like a browser's address bar, replaced by the query on focus.
 * The losing direction and this switch are deleted before the branch is
 * published. The choice lives in this tab only (sessionStorage).
 */
export type HeaderVariant = 'context' | 'omnibox'

const KEY = 'vesconte-review-header-variant'

function read(): HeaderVariant {
  return document.documentElement.dataset.headerVariant === 'omnibox' ? 'omnibox' : 'context'
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-header-variant'] })
  return () => observer.disconnect()
}

/** Applies ?header=omnibox|context once, then keeps the choice for the tab. */
export function useHeaderVariantSwitch() {
  useEffect(() => {
    let chosen: string | null = null
    try {
      chosen = new URLSearchParams(window.location.search).get('header')
      if (chosen === 'omnibox' || chosen === 'context') window.sessionStorage.setItem(KEY, chosen)
      else chosen = window.sessionStorage.getItem(KEY)
    } catch {
      // Storage refused: the URL alone decides.
    }
    if (chosen === 'omnibox') document.documentElement.dataset.headerVariant = 'omnibox'
    else delete document.documentElement.dataset.headerVariant
  }, [])
}

export function useHeaderVariant(): HeaderVariant {
  return useSyncExternalStore(subscribe, read, () => 'context')
}
