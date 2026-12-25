'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/*
 * HomePhone's fold (round-3: each job an accordion, only the first open; jobs past the fourth
 * behind "N more jobs"). A phone-only disclosure: the toggle is drawn below 640 px, and the
 * contents are hidden there only while it is shut (`max-sm:hidden`). From 640 px there is no
 * toggle and nothing can be shut: plain markup, no closed `<details>` whose contents only a
 * newer browser's pseudo-element could show, so every browser shows every group (review round 2, N2).
 */
export default function JobFold({
  defaultOpen,
  head,
  after,
  toggleClassName,
  kind,
  children,
}: {
  defaultOpen: boolean
  /** The toggle's contents (the job's name and counts, or "N more jobs"). */
  head: ReactNode
  /** Drawn beside the toggle, outside the button (an availability tag). */
  after?: ReactNode
  toggleClassName?: string
  /** `job` for a job group's head (an h2), `more` for the "N more jobs" line. */
  kind: 'job' | 'more'
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  const button = (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={id}
      onClick={() => setOpen((v) => !v)}
      className={cn('flex w-full min-w-0 cursor-pointer items-baseline gap-x-3 text-left', toggleClassName)}
      data-fold-toggle={kind}
    >
      {head}
      {kind === 'job' ? <ChevronDown aria-hidden="true" className={cn('h-4 w-4 shrink-0 self-center text-content-muted transition-transform motion-reduce:transition-none', open && 'rotate-180')} /> : null}
    </button>
  )
  return (
    <div data-fold={kind} data-open={open ? 'true' : 'false'}>
      {kind === 'job' ? (
        <div className="flex items-center gap-x-3 sm:hidden">
          <h2 className="min-w-0 flex-1">{button}</h2>
          {after}
        </div>
      ) : (
        <div className="sm:hidden">{open ? null : button}</div>
      )}
      <div id={id} className={cn(!open && 'max-sm:hidden')}>
        {children}
      </div>
    </div>
  )
}

export type GroupItem = Readonly<{
  node: ReactNode
  /** A thesis row's place in the job's own order, which decides what the fold hides; a band's is its first row's. */
  rank: number
  /** A band over the rows of one benchmark: not a thesis, so "N more" does not count it. */
  band?: boolean
}>

/**
 * A job group's thesis rows: the first `shown` (wide) or `phoneShown` (phone) drawn, the rest
 * behind one "Show N more" that counts what that width hides. One list, each row once. A band
 * shows while any row under it does. The line goes once it is pressed, so the focus moves to the
 * first row it showed.
 */
export function GroupRows({ rows, shown, phoneShown }: { rows: readonly GroupItem[]; shown: number; phoneShown: number }) {
  // The first rank the pressed line kept back; null until it is pressed.
  const [from, setFrom] = useState<number | null>(null)
  const open = from !== null
  const id = useId()
  const listRef = useRef<HTMLUListElement>(null)
  const theses = rows.filter((r) => !r.band).length
  const wide = Math.max(0, theses - shown)
  const phone = Math.max(0, theses - phoneShown)
  const list = 'divide-y divide-[var(--line-soft,var(--line))]'
  useEffect(() => {
    if (from !== null) listRef.current?.querySelector<HTMLElement>(`:scope > [data-rank="${from}"]`)?.focus()
  }, [from])
  const toggle = (count: number, keptBack: number, className: string) => (
    <button
      type="button"
      aria-expanded={false}
      aria-controls={id}
      onClick={() => setFrom(keptBack)}
      className={cn('group/more min-h-9 max-xl:min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-md text-[13px] text-content-muted hover:bg-[var(--surface-soft)] hover:text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]', className)}
      data-fold-toggle="rows"
    >
      {/* The list's last line, as wide as a row: the count, then a chevron that nudges down on hover (FV, 2026-12-08). */}
      <span><span className="sr-only">Show </span>{count} more</span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 transition-transform group-hover/more:translate-y-0.5 motion-reduce:transition-none" strokeWidth={1.75} />
    </button>
  )
  return (
    <>
      <ul ref={listRef} id={id} className={cn(list, 'border-t border-[var(--line-soft,var(--line))]')}>
        {rows.map((row, i) => (
          <li key={i} tabIndex={-1} data-rank={row.rank} className={cn('focus:outline-none', !open && row.rank >= shown && 'hidden', !open && row.rank >= phoneShown && row.rank < shown && 'max-sm:hidden')} data-benchmark-band={row.band ? '' : undefined}>
            {row.node}
          </li>
        ))}
      </ul>
      {open ? null : (
        <>
          {phone > 0 ? toggle(phone, phoneShown, 'flex sm:hidden') : null}
          {wide > 0 ? toggle(wide, shown, 'hidden sm:flex') : null}
        </>
      )}
    </>
  )
}
