'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ChevronDown, Search } from 'lucide-react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/utils'

/*
 * The catalogue's filter row (round-3 FeaturesCatalogue): search, all or in runs, source,
 * family, timing, verdict, and the sort. Every choice is an address, so the table stays
 * server-rendered and a filtered view can be shared. A filter with nothing served to filter on
 * stays visible and disabled, its reason in the tip.
 */

export type FilterOption = Readonly<{ value: string; label: string }>
export type FilterSelect = Readonly<{ key: string; label: string; options: readonly FilterOption[]; value: string | null; disabled: string | null }>

function Select({ select, onChange }: { select: FilterSelect; onChange: (key: string, value: string) => void }) {
  const id = `filter-${select.key}`
  return (
    <span className={cn('relative inline-flex h-9 min-w-0 items-center gap-2 rounded-md lg:w-[9rem] lg:shrink-0 border border-[var(--line)] bg-[var(--surface)] pl-3 pr-8 text-sm', select.disabled ? 'opacity-60' : null)} title={select.disabled ?? undefined}>
      <label htmlFor={id} className="text-content-muted">{select.label}</label>
      <select
        id={id}
        value={select.value ?? ''}
        disabled={select.disabled !== null}
        onChange={(e) => onChange(select.key, e.target.value)}
        className="min-w-0 flex-1 appearance-none truncate bg-transparent text-content-primary sm:flex-none lg:flex-1 focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed"
      >
        <option value="">All</option>
        {select.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 h-4 w-4 text-content-muted" />
    </span>
  )
}

export default function CatalogueFilters({ selects, sorts, sort, scope, q }: { selects: readonly FilterSelect[]; sorts: readonly FilterOption[]; sort: string; scope: 'all' | 'runs'; q: string }) {
  const router = useRouter()
  const path = usePathname()
  const params = useSearchParams()
  const [text, setText] = useState(q)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const go = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString())
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    const s = next.toString()
    router.replace(s ? `${path}?${s}` : path, { scroll: false })
  }

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap lg:flex-nowrap" role="search" aria-label="Filter features">
      <span className="relative col-span-2 inline-flex w-full sm:w-64 lg:w-52 lg:shrink-0">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
        <input
          type="search"
          aria-label="Search features"
          placeholder="Search features"
          value={text}
          onChange={(e) => {
            const v = e.target.value
            setText(v)
            if (timer.current) clearTimeout(timer.current)
            timer.current = setTimeout(() => go('q', v.trim()), 250)
          }}
          className="h-9 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-sm text-content-primary placeholder:text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
        />
      </span>
      <SegmentedControl options={['all', 'runs'] as const} optionDetails={{ all: { label: 'All' }, runs: { label: 'In runs' } }} value={scope} onChange={(v) => go('scope', v === 'all' ? '' : v)} ariaLabel="Which features" analyticsId="feature-lab-scope" />
      {selects.map((s) => <Select key={s.key} select={s} onChange={go} />)}
      {sorts.length > 1 ? (
        <span className="col-span-2 flex shrink-0 items-center gap-2 lg:ml-auto">
          <span className="text-xs text-content-muted">Sort</span>
          <SegmentedControl options={sorts.map((s) => s.value)} optionDetails={Object.fromEntries(sorts.map((s) => [s.value, { label: s.label }]))} value={sort} onChange={(v) => go('sort', v)} ariaLabel="Sort by" analyticsId="feature-lab-sort" />
        </span>
      ) : null}
    </div>
  )
}
