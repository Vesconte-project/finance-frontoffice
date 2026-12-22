'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Numbers that travel to their new values instead of jumping: a bar, a band or an amount moving
 * to another year. It can be turned around half way, and it never delays the first drawing.
 * `rise` starts them at zero, for a drawing the reader has just asked for.
 */
export function useGlide(target: readonly number[], { ms = 340, rise = false }: { ms?: number; rise?: boolean } = {}): readonly number[] {
  const [shown, setShown] = useState<readonly number[]>(() => (rise ? target.map(() => 0) : target))
  const live = useRef(shown)
  const aim = useRef(target)
  const key = target.join(' ')
  useEffect(() => { aim.current = target })
  useEffect(() => {
    const from = live.current, to = aim.current
    if (from.length === to.length && from.every((value, index) => value === to[index])) return
    const whole = still() ? 0 : ms
    // Timed from the change, not from the next frame: a quick sweep retargets on every frame and must still move.
    const start = performance.now()
    let frame = window.requestAnimationFrame(function tick() {
      const done = whole === 0 ? 1 : Math.min(1, (performance.now() - start) / whole)
      const eased = 1 - (1 - done) ** 3
      live.current = done === 1 ? to : to.map((value, index) => (from[index] ?? 0) + (value - (from[index] ?? 0)) * eased)
      setShown(live.current)
      if (done < 1) frame = window.requestAnimationFrame(tick)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [key, ms])
  return shown
}

/** The width a drawing has, in CSS pixels, so its words keep their size. */
export function useWidth(initial: number): [number, (node: HTMLElement | null) => void] {
  const [width, setWidth] = useState(initial)
  const watch = useRef<ResizeObserver | null>(null)
  const ref = useCallback((node: HTMLElement | null) => {
    watch.current?.disconnect()
    watch.current = null
    if (!node) return
    const read = () => { if (node.clientWidth) setWidth(node.clientWidth) }
    watch.current = new ResizeObserver(read)
    watch.current.observe(node)
    read()
  }, [])
  return [width, ref]
}
