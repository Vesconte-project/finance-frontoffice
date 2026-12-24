'use client'

import { useSyncExternalStore } from 'react'

const PHONE = '(max-width: 47.99rem)'

function subscribe(changed: () => void): () => void {
  const media = window.matchMedia(PHONE)
  media.addEventListener('change', changed)
  return () => media.removeEventListener('change', changed)
}

/** Whether the page is in its phone layout. False on the server; the stylesheet already knows. */
export function useNarrow(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false)
}
