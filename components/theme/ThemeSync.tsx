'use client'

import { useLayoutEffect } from 'react'
import { startThemeSync } from '@/lib/theme-store'

/** Puts the choice back when React rebuilds <html>, and keeps this tab in step with the others. */
export default function ThemeSync() {
  useLayoutEffect(startThemeSync, [])
  return null
}
