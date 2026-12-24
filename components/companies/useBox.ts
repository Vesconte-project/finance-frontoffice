import { useLayoutEffect, useState, type RefObject } from 'react'
import type { Box } from './draw-cloud'

/** The size of an element in whole pixels, as it is now; null while it has none. */
export function useBox(ref: RefObject<HTMLElement | null>): Box | null {
  const [box, setBox] = useState<Box | null>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => {
      const { width, height } = element.getBoundingClientRect()
      const next = { width: Math.floor(width), height: Math.floor(height) }
      setBox((known) => {
        if (next.width === 0 || next.height === 0) return null
        return known?.width === next.width && known.height === next.height ? known : next
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return box
}
