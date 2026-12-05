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
/** A sort the board offers; `disabled` says why it cannot sort yet, and the option stays in place. */
export type SortOption = Readonly<{ value: string; label: string; disabled: string | null }>
export type FilterSelect = Readonly<{ key: string; label: string; options: readonly FilterOption[]; value: string | null; disabled: string | null }>

function Select({ select, onChange }: { select: FilterSelect; onChange: (key: string, value: string) => void }) {
  const id = `filter-${select.key}`
  const reason = `${id}-reason`
  const shown = select.options.find((o) => o.value === select.value)?.label ?? 'All'
  return (
    <span className={cn('relative inline-flex h-9 min-w-0 items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--surface)] pl-3 pr-8 text-sm sm:shrink-0', select.disabled ? 'opacity-60' : null)} title={select.disabled ?? shown}>
      <label htmlFor={id} className="shrink-0 text-content-muted">{select.label}</label>
      {/*
        The select is as wide as the value it shows, in full (the longest, "Outside the families",
        is about 9rem): an unseen copy of the value sizes the box, and the select lies over it (and
        over the chevron's room). The selects never give way: the search does first, then the row
        wraps (Sort to a second line). Only a phone's half-width cell may cut a value short; it
        keeps its whole text in the name and the tip.
      */}
      <span className="relative block min-w-0 flex-1 sm:flex-none">
        <span aria-hidden="true" className="invisible block truncate whitespace-pre" data-filter-value="">{shown}</span>
        <select
          id={id}
          value={select.value ?? ''}
          disabled={select.disabled !== null}
          aria-label={`${select.label}: ${shown}`}
          aria-describedby={select.disabled ? reason : undefined}
          onChange={(e) => onChange(select.key, e.target.value)}
          className="absolute inset-y-0 left-0 -right-8 min-w-0 appearance-none truncate bg-transparent pr-8 text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed"
        >
          <option value="">All</option>
          {select.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </span>
      {select.disabled ? <span id={reason} className="sr-only">{select.disabled}</span> : null}
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 h-4 w-4 text-content-muted" />
    </span>
  )
}

export default function CatalogueFilters({ selects, sorts, sort, scope, q }: { selects: readonly FilterSelect[]; sorts: readonly SortOption[]; sort: string; scope: 'all' | 'runs'; q: string }) {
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
    <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap" role="search" aria-label="Filter features">
      {/* The search gives way first: it starts at 10rem and grows to 13rem where the row has room. */}
      <span className="relative col-span-2 inline-flex w-full sm:w-64 lg:w-auto lg:max-w-[13rem] lg:flex-[1_1_10rem]">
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
      {/* The board's three sorts always show; one with nothing served to sort on is disabled, its reason in the tip. */}
      <span className="col-span-2 flex shrink-0 items-center gap-2 lg:ml-auto">
        <span className="text-xs text-content-muted">Sort</span>
        <SegmentedControl
          options={sorts.map((s) => s.value)}
          optionDetails={Object.fromEntries(sorts.map((s) => [s.value, { label: s.label, title: s.disabled ?? undefined, disabled: s.disabled !== null }]))}
          value={sort}
          onChange={(v) => go('sort', v)}
          ariaLabel="Sort by"
          analyticsId="feature-lab-sort"
        />
      </span>
    </div>
  )
}
