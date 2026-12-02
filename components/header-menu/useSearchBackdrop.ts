'use client'

import { useEffect } from 'react'
import { watchBackdropCost } from '@/components/header-menu/backdrop-cost'
import { headerMenuOpen, setHeaderMenuOpen } from '@/components/header-menu/menu-open-signal'

/**
 * The header's search panel is something the header expands, like its menus,
 * so the page behind it takes the same blurred, dimmed backdrop (founder,
 * 2026-12-01, FV-15; values in design-system.md). A press on the backdrop
 * blurs the field, which closes the panel without acting on the page. When a
 * header menu already holds the backdrop, the search leaves it to the menu.
 */
export function useSearchBackdrop(open: boolean) {
  useEffect(() => {
    if (!open || headerMenuOpen()) return
    const root = document.documentElement
    setHeaderMenuOpen(true)
    const stopWatching = watchBackdropCost(root)
    return () => {
      stopWatching()
      // A menu opened from the same press keeps the backdrop it now holds.
      if (!document.querySelector('[data-site-header-row][data-menu-open]')) setHeaderMenuOpen(false)
    }
  }, [open])
}
