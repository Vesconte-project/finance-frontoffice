'use client'

import { Search } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { boardElement } from '@/lib/model-lab/board-elements'

/** "Search sets" (round-3 FeaturesSets): filters the table by name or member, as an address (`?q=`). */
export default function SetsSearch({ q }: { q: string }) {
  const router = useRouter()
  const path = usePathname()
  const params = useSearchParams()
  const [text, setText] = useState(q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])
  return (
    <span className="relative inline-flex w-full sm:w-60" {...boardElement('featuresets.search')}>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
      <input
        type="search"
        aria-label="Search sets"
        placeholder="Search sets"
        value={text}
        onChange={(e) => {
          const v = e.target.value
          setText(v)
          if (timer.current) clearTimeout(timer.current)
          timer.current = setTimeout(() => {
            const next = new URLSearchParams(params.toString())
            if (v.trim()) next.set('q', v.trim())
            else next.delete('q')
            const s = next.toString()
            router.replace(`${path}${s ? `?${s}` : ''}`, { scroll: false })
          }, 250)
        }}
        className="h-9 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-sm text-content-primary placeholder:text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
      />
    </span>
  )
}
