'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * "Search models or stocks": filters the kept models by their statement or one of their
 * stocks. It sets `?q=` and the server renders the matching rows (lists scale with search,
 * FV-35). Nothing is requested per keystroke beyond the page itself, after a short pause.
 */
export default function ModelsSearch({ value }: { value: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [text, setText] = useState(value)
  useEffect(() => {
    if (text === value) return
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(params.toString())
      if (text.trim()) next.set('q', text.trim())
      else next.delete('q')
      const query = next.toString()
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [text, value, params, pathname, router])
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
