import { useSyncExternalStore } from 'react'

/*
 * Three shapes of the page, the same in its style sheets:
 * - desk: the figures in one line, and once there is an order each chosen one over its column;
 * - tablet: the figures in two lines, folded away to read the list;
 * - phone: a figure is one row.
 */
export type Size = 'desk' | 'tablet' | 'phone'

const DESK = '(min-width: 1200px)'
const PHONE = '(max-width: 699.98px)'

function subscribe(onChange: () => void): () => void {
  const queries = [DESK, PHONE].map((query) => window.matchMedia(query))
  queries.forEach((query) => query.addEventListener('change', onChange))
  return () => queries.forEach((query) => query.removeEventListener('change', onChange))
}

export const readSize = (): Size => (window.matchMedia(DESK).matches ? 'desk' : window.matchMedia(PHONE).matches ? 'phone' : 'tablet')

/** The server does not know the screen: the frame it sends is the same in the three shapes. */
export const useSize = (): Size => useSyncExternalStore(subscribe, readSize, () => 'desk')
