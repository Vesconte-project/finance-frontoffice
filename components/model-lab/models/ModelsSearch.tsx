'use client'

import { useEffect, useState } from 'react'
import { useAskedParams } from '@/hooks/useAskedParams'

/**
 * "Search models or stocks": filters the kept models by their statement or one of their
 * stocks. It sets `?q=` and the server renders the matching rows (lists scale with search,
 * FV-35). Nothing is requested per keystroke beyond the page itself, after a short pause.
 */
export default function ModelsSearch({ value }: { value: string }) {
  const [, ask] = useAskedParams()
  const [text, setText] = useState(value)
  useEffect(() => {
    if (text === value) return
    const timer = window.setTimeout(() => ask({ q: text.trim() }), 250)
    return () => window.clearTimeout(timer)
  }, [text, value, ask])
  return (
    <label className="block w-full sm:w-[280px]" data-board-element="models.search">
      <span className="sr-only">Search models or stocks</span>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search models or stocks"
        className="h-9 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-content-primary placeholder:text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
      />
    </label>
  )
}
