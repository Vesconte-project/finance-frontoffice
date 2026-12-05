'use client'

import { createContext, useContext, useId, useState } from 'react'
import { cn } from '@/lib/utils'

/*
 * Phone length on read pages (FV-35: one screen plus at most one fold), the same two patterns
 * the composer uses (FIX-P): a block that opens from one line, and a list that shows its first
 * items behind "Show N more". Below md only; md and up always show everything. Nothing is
 * dropped: every child is rendered, only hidden on a phone until the reader opens it, and the
 * toggle stays in place ("Hide", "Show fewer") so focus never falls to the page.
 */

const LINE = 'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--line)] px-4 text-sm text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:hidden'

/** A block that opens from one line on a phone: its label, and a short summary that stays visible while it is closed. */
export function PhoneLine({ label, summary, children, className, data }: { label: string; summary?: React.ReactNode; children: React.ReactNode; className?: string; data?: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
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
