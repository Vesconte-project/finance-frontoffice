import type { HeaderMenuTileData } from './header-menus'

/** The place the open page named for itself (HeaderPlace), beside the ones the menus name. */
let place: HeaderMenuTileData | null = null
const listeners = new Set<() => void>()

function change(next: HeaderMenuTileData | null) {
  place = next
  listeners.forEach((listener) => listener())
}

/** Names the open page; the returned function takes the name back when the page goes. */
export function setHeaderPlace(next: HeaderMenuTileData): () => void {
  change(next)
  return () => { if (place === next) change(null) }
}

export function subscribeHeaderPlace(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const headerPlace = (): HeaderMenuTileData | null => place
