import type { ReactNode } from 'react'
import { Search } from 'lucide-react'
import { readRunSearch, RUN_SEARCH_PROBLEM } from '@/lib/model-lab/run-search'
import { cn } from '@/lib/utils'

/**
 * The runs search box (round-3 Runs and Compare): Enter searches (the boards draw no button; one
 * stays for assistive technology). What is typed is read by `run-search.ts`; a search that cannot
 * be sent (not a real day, a range that ends first) keeps its words and says why under the box.
 * The search reloads the page, so a live region alone would not be heard: the box takes focus
 * back, and its name, its invalid state and the reason (its description) are read out.
 */
export default function RunSearchBox({ action, value, label, placeholder, className, children }: { action: string; value: string | null; label: string; placeholder: string; className?: string; children?: ReactNode }) {
  const search = readRunSearch(value)
  const problem = search.kind === 'invalid' ? RUN_SEARCH_PROBLEM[search.reason] : null
  return (
    <form action={action} method="get" role="search" className={cn('min-w-0 flex-1', className)} data-run-search={search.kind}>
      {children}
      <label className="relative block min-w-0">
        <span className="sr-only">{label}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
        <input
          type="search"
          name="q"
          defaultValue={value ?? ''}
          maxLength={100}
          placeholder={placeholder}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? 'run-search-problem' : undefined}
          // Only after a search that could not be sent, to say why.
          autoFocus={problem ? true : undefined}
          className={cn('h-10 w-full rounded-md border bg-[var(--surface)] pl-9 pr-3 text-body-sm text-content-primary placeholder:text-content-muted focus-visible:outline-2 focus-visible:outline-[var(--accent)]', problem ? 'border-[var(--line-strong)]' : 'border-[var(--line)]')}
        />
      </label>
      {problem ? <p id="run-search-problem" role="status" className="mt-1 text-caption text-content-secondary" data-run-search-problem="">{problem}</p> : null}
      <button type="submit" className="sr-only">Search</button>
    </form>
  )
}
