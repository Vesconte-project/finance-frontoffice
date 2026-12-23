'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { useAuth } from '@clerk/nextjs'
import type { HeaderMenuTileData } from '@/components/header-menu/header-menus'

/**
 * The account menu's destinations behind a feature (lib/navigation.ts), as the server lists
 * them for this account. Asked once per reader when a menu that shows them opens, never on
 * page load; until the answer arrives, and after a failed one, the menu has none.
 */
type Known = Readonly<{ reader: string; links: readonly HeaderMenuTileData[] }>

const NONE: readonly HeaderMenuTileData[] = []
let known: Known | null = null
let asking: string | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

async function ask(reader: string) {
  if (asking === reader || known?.reader === reader) return
  asking = reader
  try {
    const response = await fetch('/api/navigation', { cache: 'no-store', credentials: 'same-origin' })
    const body = response.ok ? (await response.json()) as { links?: HeaderMenuTileData[] } : null
    // An answer for a reader who has since signed out or changed account is dropped.
    if (asking === reader && Array.isArray(body?.links)) {
      known = { reader, links: body.links }
      listeners.forEach((listener) => listener())
    }
  } catch {
    // The links stay hidden; the next opening asks again.
  } finally {
    if (asking === reader) asking = null
  }
}

export function useFeatureLinks(): { links: readonly HeaderMenuTileData[]; askLinks: () => void } {
  const { userId, orgId } = useAuth()
  const reader = userId ? `${userId}:${orgId ?? ''}` : null
  const current = useSyncExternalStore(subscribe, () => known, () => null)
  const askLinks = useCallback(() => { if (reader) void ask(reader) }, [reader])
  return { links: reader && current?.reader === reader ? current.links : NONE, askLinks }
}
