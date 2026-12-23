'use client'

import { useLayoutEffect, useEffect, useRef } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect
const ease = (t: number) => 1 - (1 - t) ** 3

/**
 * Carries a drawing from the figures it shows to the next ones. `target` is every
 * number the drawing needs, always in the same order and count; `paint` writes one
 * frame straight to the elements. React draws the first one, so the server's page
 * is already complete. A new target starts from wherever the last one had got to.
 */
export function useGlide(target: Float64Array, paint: (frame: Float64Array) => void, ms = 620) {
  const { reducedMotion } = useScrollRuntime()
  const shown = useRef<Float64Array | null>(null)
  const painter = useRef(paint)
  useIsoLayoutEffect(() => { painter.current = paint })
  useIsoLayoutEffect(() => {
    const from = shown.current
    if (!from || reducedMotion || from.length !== target.length) {
      shown.current = target
      painter.current(target)
      return
    }
    const began = performance.now()
    let raf = 0
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / ms))
      if (t >= 1) {
        shown.current = target
        painter.current(target)
        return
      }
      const k = ease(t), frame = new Float64Array(target.length)
      for (let i = 0; i < frame.length; i += 1) frame[i] = from[i] + (target[i] - from[i]) * k
      shown.current = frame
      painter.current(frame)
      raf = requestAnimationFrame(step)
    }
    // The first frame is the old drawing: React may already have written the new one.
    painter.current(from)
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, reducedMotion, ms])
}

/** "M x y L x y …" over parallel lists, from `start` for `count` points. */
export function line(xs: ArrayLike<number>, ys: ArrayLike<number>, start = 0, count = xs.length): string {
  let d = ''
  for (let i = start; i < start + count; i += 1) d += `${i === start ? 'M' : 'L'}${xs[i].toFixed(2)} ${ys[i].toFixed(2)}`
  return d
}

/** The closed shape between two lines over the same places. */
export function ring(xs: ArrayLike<number>, upper: ArrayLike<number>, lower: ArrayLike<number>, start = 0, count = xs.length): string {
  let d = line(xs, upper, start, count)
  for (let i = start + count - 1; i >= start; i -= 1) d += `L${xs[i].toFixed(2)} ${lower[i].toFixed(2)}`
  return `${d}Z`
}

/** One upright hairline every `every` points, as long as the gap between the two lines there. */
export function hairlines(xs: ArrayLike<number>, upper: ArrayLike<number>, lower: ArrayLike<number>, every = 1, start = 0, count = xs.length): string {
  let d = ''
  for (let i = start + every; i < start + count - 1; i += every) d += `M${xs[i].toFixed(2)} ${upper[i].toFixed(2)}V${lower[i].toFixed(2)}`
  return d
}
