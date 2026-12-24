'use client'

import { useSyncExternalStore } from 'react'
import { onThemeChange, setThemeChoice, subscribeThemeChoice, themeChoice, themeInForce } from '@/lib/theme-store'
import type { Theme, ThemeChoice } from '@/lib/theme'

const unknown = () => null

/**
 * The reader's choice, kept in this browser. `choice` is null on the server and
 * until the page has mounted: draw the options with none marked, at their final size.
 */
export function useThemeChoice(): Readonly<{ choice: ThemeChoice | null; setChoice: (choice: ThemeChoice) => void }> {
  const choice = useSyncExternalStore<ThemeChoice | null>(subscribeThemeChoice, themeChoice, unknown)
  return { choice, setChoice: setThemeChoice }
}

/** The theme on screen now, whoever chose it. Null until known, as above. */
export function useThemeInForce(): Theme | null {
  return useSyncExternalStore<Theme | null>(onThemeChange, themeInForce, unknown)
}
