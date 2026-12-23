'use client'

import { useEffect } from 'react'

/** The header waits for this class before it comes in, as on today's homepage. */
export default function HeroReady() {
  useEffect(() => {
    const root = document.documentElement
    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) root.classList.add('hero-reveal-ready')
    })
    return () => {
      cancelled = true
      root.classList.remove('hero-reveal-ready')
    }
  }, [])
  return null
}
