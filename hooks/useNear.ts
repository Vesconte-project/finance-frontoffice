'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Whether the reader has come near a place of the page: a little before it is seen. Once near it stays so.
 * Usage: `const [place, near] = useNear<HTMLDivElement>()`, with `ref={place}` on what keeps the room.
 */
export function useNear<Place extends HTMLElement>() {
  const place = useRef<Place>(null), [near, setNear] = useState(false)
  useEffect(() => {
    if (near || !place.current) return
    const observer = new IntersectionObserver((seen) => { if (seen.some(({ isIntersecting }) => isIntersecting)) setNear(true) }, { rootMargin: '200px 0px' })
    observer.observe(place.current)
    return () => observer.disconnect()
  }, [near])
  return [place, near] as const
}
