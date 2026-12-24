'use client'

import { useEffect } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/** Marks the document once most of the first screen has gone, so that the site's bar can leave before the first picture comes to rest under it. */
export default function PastFirst() {
  const { runtime } = useScrollRuntime()

  useEffect(() => {
    const root = document.documentElement
    const unsubscribe = runtime.subscribeScroll(() => {
      const past = window.scrollY > window.innerHeight * 0.6
      if (past !== root.hasAttribute('data-one-past')) root.toggleAttribute('data-one-past', past)
    })
    return () => {
      unsubscribe()
      root.removeAttribute('data-one-past')
    }
  }, [runtime])

  return null
}
