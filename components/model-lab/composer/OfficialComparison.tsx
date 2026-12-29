'use client'

import { useId, useState, type ReactNode } from 'react'

/**
 * The comparison the checks will use, on one line: it is sent with the draft, and most readers never
 * change it. It opens the list; one that still needs an answer (`needed`) opens itself, and stays open.
 */
export default function OfficialComparison({ name, later, needed, children }: { name: string; /** Others can be seen once the test is done. */ later: boolean; needed: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(needed)
  if (needed && !open) setOpen(true)
  const id = useId()
  return (
    <div className="space-y-3" data-official-comparison={open ? 'open' : 'closed'}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="text-body-sm text-content-primary">Official comparison: <span className="font-medium" data-official-name="">{name}</span></p>
        <button type="button" aria-expanded={open} aria-controls={id} aria-label={open ? 'Close the official comparison' : 'Change the official comparison'} onClick={() => setOpen((o) => !o)} className="min-h-6 cursor-pointer text-label-sm text-content-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
          {open ? 'Close' : 'Change'}
        </button>
      </div>
      <p className="text-caption text-content-secondary">The checks use this one. What counts as a hit stays the same.{later ? ' You can look at others when the test is done, free.' : null}</p>
      <div id={id} hidden={!open}>{open ? children : null}</div>
    </div>
  )
}
