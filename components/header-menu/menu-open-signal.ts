/**
 * Whether a header menu (or the compact search) is open, for canvases that
 * animate under it. The page behind an open menu is blurred: a canvas that
 * keeps drawing there makes the browser blur it again on every frame, for a
 * picture nobody is looking at. Such a canvas pauses while a menu is open and
 * resumes when it closes, the way it already does for a hidden tab.
 */
export const HEADER_MENU_EVENT = 'vesconte:header-menu'
const OPEN_CLASS = 'has-header-menu'

export function headerMenuOpen(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains(OPEN_CLASS)
}

/** Sets the page's open state and tells the canvases. */
export function setHeaderMenuOpen(open: boolean) {
  const root = document.documentElement
  if (root.classList.contains(OPEN_CLASS) === open) return
  root.classList.toggle(OPEN_CLASS, open)
  window.dispatchEvent(new CustomEvent(HEADER_MENU_EVENT, { detail: { open } }))
}

export function onHeaderMenuChange(listener: (open: boolean) => void): () => void {
  const handler = (event: Event) => listener(Boolean((event as CustomEvent<{ open: boolean }>).detail?.open))
  window.addEventListener(HEADER_MENU_EVENT, handler)
  return () => window.removeEventListener(HEADER_MENU_EVENT, handler)
}
