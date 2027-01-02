'use client'

import { useId, useState } from 'react'
import { TEXT_BUTTON } from '@/components/model-lab/composer/ReviewFold'
import { FindingMark } from '@/components/model-lab/composer/TestQuote'
import type { ComposerStep } from '@/lib/model-lab/composer-steps'
import type { ReviewRow } from '@/lib/model-lab/review-summary'
import { cn } from '@/lib/utils'

/**
 * Review: the test as it stands. What makes past results look better comes first, then every stock
 * by symbol, then each choice in words (`lib/model-lab/review-summary.ts`), with the way back to it.
 * On a phone what the sentence above the steps already says opens from the list's own line.
 */
export default function ReviewSummary({ rows, stocks, onEdit }: { rows: readonly ReviewRow[]; stocks: readonly string[]; onEdit: (step: ComposerStep, id: string) => void }) {
  const [all, setAll] = useState(false)
  const listId = useId()
  const marked = rows.filter((r) => r.note)
  return (
    <div data-review-summary="">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-label-sm font-medium text-content-primary">What this test uses</h3>
        <button type="button" aria-expanded={all} aria-controls={listId} onClick={() => setAll((open) => !open)} className={cn(TEXT_BUTTON, 'md:hidden')}>{all ? 'Show fewer' : 'Show all'}</button>
      </div>
      <ul id={listId} className="mt-2 divide-y divide-[var(--line)] border-y border-[var(--line)] text-sm" aria-label="What this test uses">
        {marked.map((row) => <SummaryRow key={row.id} row={row} onEdit={onEdit} />)}
        <li className="space-y-1.5 py-1 md:py-2.5" data-review-row="stocks">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-content-primary">{stocks.length} {stocks.length === 1 ? 'stock' : 'stocks'}</span>
            <button type="button" onClick={() => onEdit('stocks', 'stocks')} className={TEXT_BUTTON} aria-label="Edit stocks">Edit</button>
          </div>
          {stocks.length > 0 ? (
            <>
              <ul className="flex flex-wrap gap-1.5" aria-label="Stocks in this test">
                {stocks.map((symbol) => <li key={symbol} className="rounded-sm border border-[var(--line)] px-2 py-0.5 font-mono text-caption text-content-primary">{symbol}</li>)}
              </ul>
              <p className="text-caption text-content-muted">Chosen today, so past results can look better.</p>
            </>
          ) : null}
        </li>
        {rows.filter((r) => !r.note).map((row) => <SummaryRow key={row.id} row={row} onEdit={onEdit} folded={Boolean(row.said) && !all} />)}
      </ul>
      <p className="mt-2 text-caption text-content-muted">Everything else as in a new test.</p>
    </div>
  )
}

function SummaryRow({ row, onEdit, folded = false }: { row: ReviewRow; onEdit: (step: ComposerStep, id: string) => void; folded?: boolean }) {
  const { step } = row
  return (
    <li className={cn('grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)_auto] items-baseline gap-x-3 py-1 sm:grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] md:py-2.5', folded && 'max-md:hidden')} data-review-row={row.id}>
      <span className="min-w-0 break-words text-content-primary">{row.label}</span>
      <span className="min-w-0 break-words text-content-muted">{row.text}</span>
      {step ? <button type="button" onClick={() => onEdit(step, row.id)} className={TEXT_BUTTON} aria-label={`Edit ${row.label}`}>Edit</button> : <span />}
      {row.note ? (
        <span className="col-span-full flex items-center gap-1.5 text-caption text-content-primary" data-review-note="">
          <FindingMark severity="warn" size="sm" />
          {row.note}
        </span>
      ) : null}
    </li>
  )
}
