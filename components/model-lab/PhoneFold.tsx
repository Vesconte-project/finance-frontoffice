'use client'

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { FOLD_OPEN_EVENT } from '@/components/arrival/arrival'
import { pageIsRestored } from '@/components/arrival/RestoredPage'
import { cn } from '@/lib/utils'

/*
 * Phone length on read pages (FV-35: one screen plus at most one fold), the same two patterns
 * the composer uses (FIX-P): a block that opens from one line, and a list that shows its first
 * items behind "Show N more". Below md only; md and up always show everything. Nothing is
 * dropped: every child is rendered, only hidden on a phone until the reader opens it, and the
 * toggle stays in place ("Hide", "Show fewer") so focus never falls to the page.
 */

const LINE = 'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--line)] px-4 text-sm text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden'

/**
 * A block that opens from one line on a phone: its label, and a short summary that stays visible while it is closed.
 *
 * `keep` (FV-41, the Checks lines): a two-line header, the title then the summary under it, that
 * keeps the summary while open (no "Hide"), with a chevron. The summary is drawn for the eye and
 * said in `keep.words` for assistive technology, so the button's name is the title and the words.
 * The line also opens when an address points inside it (a tally stat, a link to a check, a fold
 * event from `HashArrival`), then brings that row into view (unless the browser restores the
 * page) and gives its link focus. `heading`
 * wraps the button in a heading (the APG accordion pattern).
 */
export function PhoneLine({ label, summary, children, className, data, keep, bodyClassName }: {
  label: string
  summary?: React.ReactNode
  children: React.ReactNode
  className?: string
  data?: string
  keep?: Readonly<{ words: string; analytics?: string; heading?: 'h2' | 'h3' }>
  bodyClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const keeping = !!keep
  useEffect(() => {
    if (!keeping) return
    const el = root.current
    if (!el) return
    const arrive = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1))
      const target = hash ? el.querySelector<HTMLElement>(`#${CSS.escape(hash)}`) : null
      if (!target) return
      setOpen(true)
      // Once the line has opened, the row is placed below the sticky header (its scroll-margin) and its link takes focus.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
        if (!pageIsRestored()) window.scrollTo({ top: Math.max(0, window.scrollY + target.getBoundingClientRect().top - margin), behavior: 'instant' })
        const link = target.matches('a, button') ? target : target.querySelector<HTMLElement>('a, button')
        link?.focus({ preventScroll: true })
      }))
    }
    const show = () => setOpen(true)
    arrive()
    el.addEventListener(FOLD_OPEN_EVENT, show)
    window.addEventListener('hashchange', arrive)
    return () => {
      el.removeEventListener(FOLD_OPEN_EVENT, show)
      window.removeEventListener('hashchange', arrive)
    }
  }, [keeping])
  if (keep) {
    const Heading = keep.heading ?? 'h3'
    return (
      <div ref={root} className={className} data-phone-line={data ?? ''} data-fold="md" data-fold-open={open ? 'true' : 'false'}>
        <Heading className="m-0 md:hidden">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((o) => !o)}
            data-analytics={keep.analytics}
            className="grid min-h-11 w-full cursor-pointer grid-cols-[minmax(0,1fr)_1rem] items-center gap-x-2.5 gap-y-0.5 px-3.5 py-2 text-left text-content-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            <span className="text-sm font-medium">{label}<span className="sr-only">{`${label.endsWith('?') ? '' : '.'} ${keep.words}`}</span></span>
            <ChevronDown aria-hidden="true" className={cn('row-span-2 h-4 w-4 text-content-muted', open && 'rotate-180')} />
            <span aria-hidden="true" className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-0.5 text-[12.5px] leading-snug text-content-secondary" data-line-summary="">{summary}</span>
          </button>
        </Heading>
        <div id={id} className={cn(!open && 'max-md:hidden', bodyClassName)}>{children}</div>
      </div>
    )
  }
  return (
    <div className={className} data-phone-line={data ?? ''}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={LINE}>
        <span className="font-medium">{label}</span>
        <span className="min-w-0 truncate text-content-muted">{open ? 'Hide' : summary}</span>
      </button>
      <div id={id} className={cn(!open && 'max-md:hidden', open && 'max-md:mt-3')}>{children}</div>
    </div>
  )
}

/**
 * A list whose items carrying `data-phone-fold` hide on a phone behind "Show N more". The server
 * marks the items (`phoneFoldAttr` in lib/model-lab/phone-fold.ts), so the list itself stays server-rendered.
 */
export function PhoneMoreList({ folded, children, className, buttonClassName }: { folded: number; children: React.ReactNode; className?: string; buttonClassName?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <div id={id} className={cn(!open && 'max-md:[&_[data-phone-fold]]:hidden', className)}>{children}</div>
      {folded > 0 ? (
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={cn(LINE, 'justify-center', buttonClassName)} data-phone-more="">
          {open ? 'Show fewer' : `Show ${folded} more`}
        </button>
      ) : null}
    </>
  )
}

const GroupOpen = createContext<Readonly<{ open: boolean; id: string }> | null>(null)

/**
 * Like `PhoneLine`, for content that is not one block: one line opens every `PhoneFolded` inside
 * it, wherever it sits (a chart above, a few facts in a row below), so the desktop layout stays
 * as it is. What is not wrapped in `PhoneFolded` stays in view on a phone.
 */
export function PhoneGroup({ label, summary, children, data }: { label: string; summary?: React.ReactNode; children: React.ReactNode; data?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <GroupOpen.Provider value={{ open, id }}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={LINE} data-phone-line={data ?? ''}>
        <span className="font-medium">{label}</span>
        <span className="min-w-0 truncate text-content-muted">{open ? 'Hide' : summary}</span>
      </button>
      {children}
    </GroupOpen.Provider>
  )
}

/** A part of a `PhoneGroup` hidden on a phone until the group opens. `first` carries the id the line controls. */
export function PhoneFolded({ children, className, first = false }: { children: React.ReactNode; className?: string; first?: boolean }) {
  const group = useContext(GroupOpen)
  return <div id={first ? group?.id : undefined} className={cn(className, group && !group.open && 'max-md:hidden')}>{children}</div>
}
