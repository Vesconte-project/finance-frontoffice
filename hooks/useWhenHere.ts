'use client'

import { useEffect, useState } from 'react'

/** What is here already, or null until it comes: for a part of a block that is drawn without it and must not be drawn anew. */
export function useWhenHere<T extends object>(coming: Promise<T> | T): T | null {
  const [came, setCame] = useState<{ of: Promise<T>; it: T } | null>(null), late = 'then' in coming ? coming : null
  useEffect(() => {
    let left = false
    late?.then((it) => { if (!left) setCame({ of: late, it }) }, () => undefined)
    return () => { left = true }
  }, [late])
  return late ? (came?.of === late ? came.it : null) : coming as T
}
