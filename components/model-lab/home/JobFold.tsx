'use client'

import { useId, useState, type ReactNode } from 'react'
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

/**
 * A job group's thesis rows: the first `shown` (wide) or `phoneShown` (phone) drawn, the rest
 * behind one "Show N more" that counts what that width hides. One list, each row once.
 */
export function GroupRows({ rows, shown, phoneShown }: { rows: readonly ReactNode[]; shown: number; phoneShown: number }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const wide = Math.max(0, rows.length - shown)
  const phone = Math.max(0, rows.length - phoneShown)
  const list = 'divide-y divide-[var(--line-soft,var(--line))]'
  const toggle = (count: number, className: string) => (
    <button
      type="button"
      aria-expanded={false}
      aria-controls={id}
      onClick={() => setOpen(true)}
      className={cn('min-h-8 cursor-pointer items-center px-2 text-label-sm text-content-secondary underline underline-offset-2', className)}
      data-fold-toggle="rows"
    >
      Show {count} more
    </button>
  )
  return (
    <>
      <ul id={id} className={cn(list, 'border-t border-[var(--line-soft,var(--line))]')}>
        {rows.map((row, i) => (
          <li key={i} className={cn(!open && i >= shown && 'hidden', !open && i >= phoneShown && i < shown && 'max-sm:hidden')}>
            {row}
          </li>
        ))}
      </ul>
      {open ? null : (
        <>
          {phone > 0 ? toggle(phone, 'inline-flex sm:hidden') : null}
          {wide > 0 ? toggle(wide, 'hidden sm:inline-flex') : null}
        </>
      )}
    </>
  )
}
