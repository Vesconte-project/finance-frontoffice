'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { BareSelect } from '@/components/ui/Select'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { useAskedParams } from '@/hooks/useAskedParams'
import { cn } from '@/lib/utils'

/*
 * The catalogue's filter row (F0 board, ENG-585): search, source, family, timing, all or in runs;
 * then the target tabs (Return, Risk), the Return table's basis and the order. Every choice is an
 * address, so the table stays server-rendered and a view can be shared. A filter with nothing
 * served to filter on stays visible and disabled, its reason in the tip.
 */

export type FilterOption = Readonly<{ value: string; label: string }>
/** A segmented choice in the address (`key=value`); the first option is the default and leaves the key out. */
export type Segment = Readonly<{ key: string; label: string; options: readonly FilterOption[]; value: string }>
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
        <BareSelect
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
        </BareSelect>
      </span>
      {select.disabled ? <span id={reason} className="sr-only">{select.disabled}</span> : null}
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 h-4 w-4 text-content-muted" />
    </span>
  )
}

export default function CatalogueFilters({ selects, segments, order, scope, q }: { selects: readonly FilterSelect[]; segments: readonly Segment[]; order: Segment; scope: 'all' | 'runs'; q: string }) {
  const [chosen, ask] = useAskedParams()
  const [text, setText] = useState(q)
  // The box keeps what is typed; only an address change it did not send (Clear filters, back) resets it. One that it sent can come after the next was sent.
  const [sent, setSent] = useState<readonly string[]>([q])
  const [seen, setSeen] = useState(q)
  if (q !== seen) {
    setSeen(q)
    const own = sent.indexOf(q)
    if (own < 0) setText(q)
    setSent(own < 0 ? [q] : sent.slice(own))
  }
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const pick = (seg: Segment) => (v: string) => ask({ [seg.key]: v === seg.options[0]?.value ? null : v })
  /** What is chosen shows at once; an address that leaves the name out is at the first option. */
  const shown = <T extends string | null>(key: string, drawn: T, first: T): T => {
    const value = chosen(key)
    return value === undefined ? drawn : (value as T) ?? first
  }
  const control = (seg: Segment) => (
    <SegmentedControl
      key={seg.key}
      options={seg.options.map((o) => o.value)}
      optionDetails={Object.fromEntries(seg.options.map((o) => [o.value, { label: o.label }]))}
      value={shown(seg.key, seg.value, seg.options[0]!.value)}
      onChange={pick(seg)}
      ariaLabel={seg.label}
      analyticsId={`feature-lab-${seg.key}`}
    />
  )

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return (
    <div className="space-y-2" role="search" aria-label="Filter groups">
      <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
        {/* The search gives way first: it starts at 10rem and grows to 15rem where the row has room. */}
        <span className="relative col-span-2 inline-flex w-full sm:w-64 lg:w-auto lg:max-w-[15rem] lg:flex-[1_1_10rem]">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
          <input
            type="search"
            aria-label="Find an input"
            placeholder="Find an input"
            value={text}
            onChange={(e) => {
              const v = e.target.value
              setText(v)
              if (timer.current) clearTimeout(timer.current)
              timer.current = setTimeout(() => {
                setSent((before) => [...before, v.trim().toLowerCase()])
                ask({ q: v.trim() })
              }, 250)
            }}
            className="h-9 w-full rounded-md border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-sm text-content-primary placeholder:text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
          />
        </span>
        {selects.map((s) => <Select key={s.key} select={{ ...s, value: shown(s.key, s.value, null) }} onChange={(key, value) => ask({ [key]: value })} />)}
        <span className="col-span-2"><SegmentedControl options={['all', 'runs'] as const} optionDetails={{ all: { label: 'All' }, runs: { label: 'In runs' } }} value={shown('scope', scope, 'all')} onChange={(v) => ask({ scope: v === 'all' ? null : v })} ariaLabel="Which groups" analyticsId="feature-lab-scope" /></span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {segments.map(control)}
        <span className="flex shrink-0 items-center gap-2 lg:ml-auto">
          <span className="text-xs text-content-muted">Order</span>
          {control(order)}
        </span>
      </div>
    </div>
  )
}
