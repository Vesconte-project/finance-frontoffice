'use client'

import { useEffect, useSyncExternalStore } from 'react'

function isApplePlatform(): boolean {
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? ''
  return /mac|iphone|ipad|ipod/i.test(platform)
}

/** Apple keyboards say ⌘K; every other keyboard says Ctrl K. */
function readShortcutLabel(): string {
  return isApplePlatform() ? '⌘K' : 'Ctrl K'
}

const noop = () => () => {}

/** The shortcut's label once the browser is known; null on the server, so nothing flashes. */
export function useSearchShortcutLabel(): string | null {
  return useSyncExternalStore(noop, readShortcutLabel, () => null)
}

function isVisible(element: HTMLElement) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
}

/**
 * ⌘K (Ctrl K elsewhere) opens the header search from anywhere on the page, as
 * it does in Linear, GitHub and TradingView. On a wide screen it focuses the
 * header's field, which brings a hidden header back (it stays while focused);
 * where the field folds behind an icon, it presses the icon.
 */
export function useSearchShortcut(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    // On a Mac, Ctrl K in a text box deletes to the end of the line: only ⌘K
    // is ours there. Elsewhere only Ctrl K.
    const apple = isApplePlatform()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || event.altKey || event.shiftKey) return
      if (apple ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return
      const field = document.querySelector<HTMLInputElement>('[data-header-search] input')
      if (field && isVisible(field)) {
        event.preventDefault()
        if (document.activeElement === field) {
          field.select()
          return
        }
        field.focus({ preventScroll: true })
        field.select()
        return
      }
      const trigger = document.querySelector<HTMLButtonElement>('.site-header__search-trigger')
      if (trigger && isVisible(trigger)) {
        event.preventDefault()
        if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
