'use client'

import { useEffect } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/**
 * Marks the document as the reader leaves the first screen: `data-one-past` when most of it has gone, so that the site's
 * bar can leave before the first picture comes to rest under it, and `data-one-past="covered"` when nothing of it is
 * left, with a little to spare, so that the field is not painted under sections that cover it.
 */
export default function PastFirst() {
  const { runtime } = useScrollRuntime()

  useEffect(() => {
    const root = document.documentElement
    const mark = () => {
      const screens = window.scrollY / window.innerHeight
      const past = screens > 1.15 ? 'covered' : screens > 0.6 ? '' : null
      if (past === root.getAttribute('data-one-past')) return
      if (past === null) root.removeAttribute('data-one-past')
      else root.setAttribute('data-one-past', past)
    }
    const unsubscribe = runtime.subscribeScroll(mark)
    // A phone that is turned keeps its place, but not its height.
    window.addEventListener('resize', mark)
    return () => {
      unsubscribe()
      window.removeEventListener('resize', mark)
      root.removeAttribute('data-one-past')
    }
  }, [runtime])

  return null
}
