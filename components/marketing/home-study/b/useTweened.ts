'use client'

import { useEffect, useRef, useState } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

const settle = (at: number) => 1 - (1 - at) ** 3
const travel = (at: number) => at < 0.5 ? 4 * at ** 3 : 1 - (2 - 2 * at) ** 3 / 2

/**
 * The geometry of a drawing on its way to new values; each change starts from what is on screen.
 * For positions and sizes only: a filed figure is never shown on its way to another.
 */
export function useTweened(target: readonly number[], ms = 320, between = false): readonly number[] {
  const { reducedMotion } = useScrollRuntime()
  const [value, setValue] = useState<readonly number[]>(target)
  const shown = useRef<readonly number[]>(target)
  const wanted = useRef<readonly number[]>(target)
  const key = target.map((item) => item.toFixed(4)).join()

  useEffect(() => { wanted.current = target })

  useEffect(() => {
    const from = shown.current
    const to = wanted.current
    if (reducedMotion) {
      shown.current = to
      return
    }
    if (from.every((item, index) => Math.abs(item - to[index]) < 1e-4)) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const at = Math.min(1, Math.max(0, (now - start) / ms))
      const eased = between ? travel(at) : settle(at)
      const next = to.map((item, index) => at === 1 ? item : from[index] + (item - from[index]) * eased)
      shown.current = next
      setValue(next)
      if (at < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [key, ms, between, reducedMotion])

  return reducedMotion ? target : value
}
