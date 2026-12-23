'use client'

import { useEffect, useRef, type HTMLAttributes } from 'react'

/**
 * Lets a drawing make its point once, as it comes into view. The drawing is complete without this: only when its first
 * edge shows from below is it set back (`waiting`), and once a good part of it can be seen it is finished (`drawn`).
 * A reader who jumps to it, prefers less motion or has no script sees it finished.
 */
export default function Drawn({ at = 0.5, ...props }: { at?: number } & HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const drawing = ref.current
    if (!drawing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let waiting = false
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      if (!waiting) {
        if (entry.boundingClientRect.top <= 0 || entry.intersectionRatio >= at) return observer.disconnect()
        waiting = true
        drawing.dataset.drawn = 'waiting'
      }
      if (entry.intersectionRatio < at) return
      drawing.dataset.drawn = 'drawn'
      observer.disconnect()
    }, { threshold: [0, 0.02, at] })
    observer.observe(drawing)
    return () => {
      observer.disconnect()
      delete drawing.dataset.drawn
    }
  }, [at])

  return <div ref={ref} {...props} />
}
