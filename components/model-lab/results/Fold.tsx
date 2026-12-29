'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/** The event a page sends a fold to open it (an address pointing inside it: HashTarget). */
export const FOLD_OPEN_EVENT = 'lab:fold-open'

/**
 * A block that folds behind one line on a phone and is plain content from `from` up (md 768 px,
 * xl 1200 px): the board's layout at its widths, a short page on a phone (FV-35). Not a
 * disclosure element: from `from` up the content is an ordinary block (or, with `contents`, leaves no
 * box so each child is an item of the parent's grid), drawn by plain CSS in every browser; only
 * the phone's one-line button is hidden there. The button says whether it is open.
 */
export default function Fold({ summary, from, contents, opened = false, className, children }: { summary: string; from: 'md' | 'xl' | 'never'; contents?: boolean; /** Open from the start: something inside must be read. */ opened?: boolean; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(opened)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const show = () => setOpen(true)
    // An address pointing inside the fold (a full load, or an in-page link such as the hold-out log's) opens it.
    const toHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1))
      if (id && el.querySelector(`#${CSS.escape(id)}`)) setOpen(true)
    }
    toHash()
    el.addEventListener(FOLD_OPEN_EVENT, show)
    window.addEventListener('hashchange', toHash)
    return () => {
      el.removeEventListener(FOLD_OPEN_EVENT, show)
      window.removeEventListener('hashchange', toHash)
    }
  }, [])
  const wide = from === 'md'
  // 'never': a fold at every width (a record under a block, such as the hold-out's openings).
  const at = from === 'never' ? null : wide ? 'md' : 'xl'
  return (
    <div ref={root} className={cn('min-w-0', contents && at && (at === 'md' ? 'md:contents' : 'xl:contents'), className)} data-fold={from} data-fold-open={open ? 'true' : 'false'}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 text-left text-body-sm text-content-primary',
          open && 'mb-2',
          at === null ? null : wide ? 'md:hidden' : 'xl:hidden',
        )}
        data-fold-summary=""
      >
        <span>{summary}</span>
        <ChevronDown aria-hidden="true" className={cn('h-4 w-4 shrink-0 text-content-secondary transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      <div
        id={id}
        className={cn(
          open ? (contents ? 'grid gap-4' : 'block') : 'hidden',
          at === null ? null : contents ? (wide ? 'md:contents' : 'xl:contents') : (wide ? 'md:block' : 'xl:block'),
        )}
        data-fold-content=""
      >
        {children}
      </div>
    </div>
  )
}
