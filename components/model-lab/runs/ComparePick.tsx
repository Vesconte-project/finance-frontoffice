'use client'

import Link from 'next/link'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { labHref } from '@/lib/model-lab/ia'
import { boardElement } from '@/lib/model-lab/board-elements'
import { cn } from '@/lib/utils'

/*
 * Two runs of the page's one job, picked to compare (round-3 Runs board: the A and B
 * marks and the tray). The page lists one job, so any two picks share it. Never more
 * than two, and never a whole-list compare: with two picked, the other boxes are off. The link
 * opens today's compare page (`runs=<a>,<b>`).
 */

type Picked = Readonly<{ id: string; label: string }>
type Pick = Readonly<{ picked: readonly Picked[]; toggle: (run: Picked) => void; clear: () => void }>

const PickContext = createContext<Pick | null>(null)

export function ComparePickProvider({ children }: { children: ReactNode }) {
  const [picked, setPicked] = useState<readonly Picked[]>([])
  const value = useMemo<Pick>(
    () => ({
      picked,
      toggle: (run) => setPicked((now) => (now.some((p) => p.id === run.id) ? now.filter((p) => p.id !== run.id) : now.length >= 2 ? now : [...now, run])),
      clear: () => setPicked([]),
    }),
    [picked]
  )
  return <PickContext.Provider value={value}>{children}</PickContext.Provider>
}

const SIDE = ['A', 'B'] as const

/** One run's box; it shows A or B once picked. */
export function PickBox({ id, label }: { id: string; label: string }) {
  const pick = useContext(PickContext)
  if (!pick) return null
  const at = pick.picked.findIndex((p) => p.id === id)
  const on = at >= 0
  const full = pick.picked.length >= 2 && !on
  return (
    <label className={cn('relative inline-flex h-6 w-6 items-center justify-center align-middle', full ? 'cursor-not-allowed' : 'cursor-pointer')} data-pick={on ? SIDE[at] : ''}>
      <input
        type="checkbox"
        checked={on}
        disabled={full}
        onChange={() => pick.toggle({ id, label })}
        aria-label={`Pick ${label} to compare`}
        className="peer absolute inset-0 m-0 cursor-[inherit] opacity-0"
      />
      <span
        aria-hidden="true"
        className={cn(
          'inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] border font-mono text-xs peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent)]',
          on ? (at === 0 ? 'border-[var(--text)] bg-[var(--text)] text-[var(--bg)]' : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]') : 'border-[var(--line-strong)]',
          full && 'opacity-40'
        )}
      >
        {on ? SIDE[at] : null}
      </span>
    </label>
  )
}

/** The tray under the table: what is picked, Clear and Compare. Quiet until a run is picked. */
export function PickTray({ jobName }: { jobName: string }) {
  const pick = useContext(PickContext)
  if (!pick) return null
  const [a, b] = pick.picked
  // Quiet until a run is picked: the boxes say what they do in their names.
  if (!a) return <div role="status" aria-live="polite" className="sr-only">Pick two runs to compare</div>
  return (
    <div role="status" aria-live="polite" className="mt-3 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-[var(--accent)] bg-[var(--surface)] px-4 py-2.5" data-compare-tray="" {...boardElement('runs.pick-tray')}>
      <span className="text-caption text-content-muted">{pick.picked.length} picked</span>
      {pick.picked.map((p, i) => (
        <span key={p.id} className="inline-flex items-center gap-1.5 text-body-sm text-content-primary">
          <span aria-hidden="true" className={cn('inline-flex h-[18px] w-[18px] items-center justify-center rounded-[3px] font-mono text-xs text-[var(--bg)]', i === 0 ? 'bg-[var(--text)]' : 'bg-[var(--accent)]')}>{SIDE[i]}</span>
          {p.label}
        </span>
      ))}
      <span className="text-caption text-content-muted">{jobName} · same job</span>
      <span className="ml-auto flex items-center gap-3">
        <button type="button" onClick={pick.clear} className="min-h-8 text-label-sm text-content-secondary underline underline-offset-2">Clear</button>
        {b ? (
          <Link href={labHref.compare({ testId: a.id }, { testId: b.id })} className={buttonClass({ size: 'sm' })} data-compare-link="">Compare</Link>
        ) : (
          <span className="text-caption text-content-muted">Pick one more</span>
        )}
      </span>
    </div>
  )
}
