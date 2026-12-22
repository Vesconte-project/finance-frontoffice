'use client'

import { useEffect, useRef, useState } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

/**
 * Numbers on their way to a new year. A change that lands mid-way starts from where they are,
 * so dragging across years never jumps. Reduced motion goes straight there.
 */
export function useTween(target: readonly number[], ms: number): readonly number[] {
  const { reducedMotion } = useScrollRuntime()
  const [shown, setShown] = useState(target)
  const now = useRef(target)
  const goal = target.join()

  useEffect(() => {
    const to = goal.split(',').map(Number)
    const from = now.current
    if (to.every((value, index) => value === from[index])) return
    const start = performance.now()
    let frame = 0
    const step = () => {
      const t = reducedMotion ? 1 : Math.min(1, (performance.now() - start) / ms)
      const eased = 1 - (1 - t) ** 3
      now.current = t === 1 ? to : to.map((value, index) => from[index] + (value - from[index]) * eased)
      setShown(now.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [goal, ms, reducedMotion])

  return shown
}
