'use client'

import { useState } from 'react'
import { labFetch } from '@/lib/model-lab/client'
import { pickableRuns } from '@/lib/model-lab/compare'
import type { CompareRef } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import type { Job } from '@/lib/model-lab/jobs'
import { runsQueryString } from '@/lib/model-lab/read-models'
import type { RunIndexItem, RunIndexPage } from '@/lib/model-lab/run-index'
import { buttonClass } from '@/components/ui/Button'
import { PickRow } from './PickRow'
import { stateCopy } from '@/lib/state-copy'

/**
 * The picker's further pages of the run index (finance-backend BE-4: `cursor`, `limit`,
 * `next_cursor`), read through the local route on the reader's ask and listed under the first
 * page with the same rows and the same filter. A failed read says so in place, with a retry;
 * the rows already listed stay.
 */
export default function MorePicks({ job, thesisId, cursor, a, b, listed }: {
  job: Job
  thesisId: string
  /** The first page's `next_cursor`. */
  cursor: string
  a: CompareRef
  /** Null while B is still to be picked. */
  b: CompareRef | null
  /** The runs the first page lists. */
  listed: readonly string[]
}) {
  const [rows, setRows] = useState<readonly RunIndexItem[]>([])
  const [next, setNext] = useState<string | null>(cursor)
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle')

  const more = async () => {
    if (!next) return
    setState('loading')
    try {
      const page = await labFetch<RunIndexPage>(`runs?${runsQueryString({ job, thesisId, cursor: next })}`)
      const seen = new Set([...listed, ...rows.map((r) => r.testId)])
      setRows((prev) => [...prev, ...pickableRuns(page.items, { aId: a.testId, picking: b ? 'both' : 'b', listed: seen })])
      setNext(page.nextCursor)
      setState('idle')
    } catch {
      setState('failed')
    }
  }

  const hrefA = (id: string) => (b ? labHref.compare({ testId: id }, b) : labHref.compare({ testId: id }))
  const hrefB = (id: string) => labHref.compare(a, { testId: id })
  // One block's failed read, in the catalog's words (lab.error.upstream.inline).
  const failure = stateCopy('lab.error.upstream.inline')
  return (
    <div data-more-picks="">
      {rows.length ? (
        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]" aria-label="More runs">
          {rows.map((item) => <PickRow key={item.testId} item={item} aId={a.testId} bId={b?.testId ?? null} hrefA={hrefA(item.testId)} hrefB={hrefB(item.testId)} />)}
        </ul>
      ) : null}
      {state === 'failed' ? (
        <p role="alert" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-content-secondary" data-more-picks-failed="">
          {failure.title}
          <button type="button" onClick={more} className="min-h-11 text-content-primary underline underline-offset-2">{failure.primary}</button>
        </p>
      ) : next ? (
        <button type="button" onClick={more} disabled={state === 'loading'} aria-busy={state === 'loading'} className={`${buttonClass({ variant: 'secondary', size: 'sm' })} mt-3`} data-more-picks-button="">
          {state === 'loading' ? 'Loading runs…' : 'More runs'}
        </button>
      ) : rows.length ? (
        <p className="mt-3 text-caption text-content-muted" data-more-picks-end="">Every run of this job is listed.</p>
      ) : null}
    </div>
  )
}
