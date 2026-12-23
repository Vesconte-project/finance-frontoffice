'use client'

import { useEffect } from 'react'
import { setHeaderPlace } from '@/components/header-menu/header-place'
import type { HeaderMenuTileData } from '@/components/header-menu/header-menus'

/**
 * Tells the compact header the name and mark of a page it does not know: one behind a
 * feature, whose layout renders this only after the page opened. Draws nothing.
 */
export default function HeaderPlace({ place }: { place: HeaderMenuTileData }) {
  const { label, href, glyph, description } = place
  useEffect(() => setHeaderPlace({ label, href, glyph, description }), [label, href, glyph, description])
  return null
}
