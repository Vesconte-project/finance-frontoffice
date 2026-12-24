import { useCallback, useState } from 'react'
import type { Box } from './draw-cloud'

/** The size in whole pixels, as it is now, of the element the ref is on; null while it has none. */
export function useBox() {
  const [box, setBox] = useState<Box | null>(null)
  const ref = useCallback((element: HTMLElement | null) => {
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
  }, [])
  return [ref, box] as const
}
