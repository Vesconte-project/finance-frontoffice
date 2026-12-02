'use client'

import { useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { COMPARE_MAX, COMPARE_MIN } from '@/lib/model-lab/compare'
import type { ThesisSummary } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'
import { PathKey, RowHeads, ThesisRow } from './ThesisList'


/**
 * Pick two to four tested theses, each drawn as the list draws it (checks, path,
 * return), so the choice is made on the numbers. A GET form to this page: a fifth
 * box cannot be ticked, and the button waits for two.
 */
export default function ComparePicker({ theses, initial }: { theses: readonly ThesisSummary[]; initial: readonly string[] }) {
  const [picked, setPicked] = useState<readonly string[]>(() => initial.filter((id) => theses.some((t) => t.id === id)).slice(0, COMPARE_MAX))
  const ready = picked.length >= COMPARE_MIN && picked.length <= COMPARE_MAX

  function toggle(id: string, on: boolean) {
    setPicked((current) => (on ? (current.includes(id) || current.length >= COMPARE_MAX ? current : [...current, id]) : current.filter((x) => x !== id)))
  }

  return (
    <form method="get" action="/models/compare" className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="flex w-full flex-wrap items-center justify-between gap-2 pb-1">
          <span className="text-section-title text-content-primary">Pick {COMPARE_MIN} to {COMPARE_MAX}</span>
          <span aria-hidden="true"><PathKey /></span>
        </legend>
        <div className="pl-9"><RowHeads /></div>
        <ul className="space-y-2">
          {theses.map((t) => {
            const on = picked.includes(t.id)
            const full = !on && picked.length >= COMPARE_MAX
            return (
              <li key={t.id}>
                <label className={cn('grid cursor-pointer grid-cols-[1.5rem_minmax(0,1fr)] items-center gap-3', full && 'cursor-not-allowed')}>
                  <input
                    type="checkbox"
                    name="ids"
                    value={t.id}
                    checked={on}
                    disabled={full}
                    onChange={(e) => toggle(t.id, e.target.checked)}
                    className="h-5 w-5 justify-self-center accent-[var(--accent)]"
                  />
                  <ThesisRow thesis={t} className={cn(on && '!border-[var(--accent)]', full && 'opacity-60')} />
                </label>
              </li>
            )
          })}
        </ul>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 pl-9">
        <button type="submit" disabled={!ready} className={buttonClass()}>Compare</button>
        <span className="text-caption tabular-nums text-content-muted" aria-live="polite">{picked.length} of {COMPARE_MAX} picked</span>
      </div>
    </form>
  )
}
