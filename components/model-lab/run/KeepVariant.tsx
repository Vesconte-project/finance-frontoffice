'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { labFetch } from '@/lib/model-lab/client'
import type { GuardId, KeepOutcome, KeepRefusalReason } from '@/lib/model-lab/contract'
import { GUARD_WORDS, guardAnchor } from '@/lib/model-lab/guards'
import { cn } from '@/lib/utils'
import RetryDialog from '../thesis/RetryDialog'
import { StateMark } from './Checks'

/** Each closed refusal (finance-backend #155) in one short sentence. */
const REFUSED: Readonly<Record<KeepRefusalReason, string>> = {
  guard_does_not_hold: 'A guard does not hold.',
  guard_not_evaluated: 'A guard was not evaluated; that is never a pass.',
  guards_incomplete: 'Its guards were not served.',
  run_not_completed: 'The run has not finished.',
  results_expired: 'Its results were removed after the retention period.',
  internal_plan_required: 'Keeping needs the internal plan.',
}

type Refusal = Extract<KeepOutcome, { outcome: 'refused' }>

/**
 * "Keep this variant" (B2.6): offered only when every guard holds. Kept, it becomes the
 * thesis's standing and the button becomes the "Kept" fact. A refusal is an answer, not a
 * fault: an inline warning with its reason and the guards that block, linking to their rows.
 */
export default function KeepVariant({ testId, variantId, guardsHold, kept, checksHref = '' }: { testId: string; variantId: string; guardsHold: boolean; kept: boolean; checksHref?: string }) {
  const router = useRouter()
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [failed, setFailed] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const refusedRef = useRef<HTMLDivElement>(null)
  // The answer appears beside the button; focus moves to it so it is read.
  useEffect(() => {
    if (refusal) refusedRef.current?.focus()
  }, [refusal])

  if (kept) {
    return (
      <span className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--text)] px-3 text-label-sm text-content-primary" data-kept-mark="">
        <span aria-hidden="true" className="relative inline-block h-3.5 w-3.5 rounded-full border-2 border-[var(--text)]"><i className="absolute left-1/2 top-1/2 block h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" /></span>
        Kept
      </span>
    )
  }

  async function keep() {
    setBusy(true)
    try {
      const outcome = await labFetch<KeepOutcome>(`tests/${testId}/variants/${variantId}/keep`, { method: 'POST', body: {} })
      if (outcome.outcome === 'refused') setRefusal(outcome)
      else router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const named = (refusal?.guards ?? []).filter((g) => g.id in GUARD_WORDS)
  return (
    <>
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        <button
          ref={buttonRef}
          type="button"
          className={cn(buttonClass({ size: 'sm' }), 'disabled:cursor-not-allowed disabled:opacity-50')}
          onClick={() => void keep()}
          disabled={!guardsHold || busy}
          aria-describedby={guardsHold ? undefined : `${id}-why`}
          data-keep-variant=""
        >
          {busy ? 'Keeping…' : 'Keep this variant'}
        </button>
        {guardsHold ? null : <span id={`${id}-why`} className="text-caption text-content-muted" data-keep-needs="">Needs every guard to hold</span>}
      </span>
      {refusal ? (
        <div ref={refusedRef} tabIndex={-1} className="basis-full focus:outline-none" data-keep-refused={refusal.reason}>
          <StatePrompt
            id="lab.run.keep-refused"
            params={{ name: REFUSED[refusal.reason] }}
            actions={(copy) => (
              <div className="w-full space-y-3">
                {named.length ? (
                  <ul className="space-y-1.5 text-body-sm text-content-primary" data-keep-blocking="">
                    {named.map((g) => (
                      <li key={g.id} className="flex items-center gap-2" data-keep-blocking-guard={g.id}>
                        <StateMark state={g.state} />
                        {GUARD_WORDS[g.id as GuardId].question}
                        <span className="text-caption text-content-muted">· {g.state === 'does_not_hold' ? 'does not hold' : 'not evaluated'}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {named.length ? <Link href={`${checksHref}#${guardAnchor(named[0].id as GuardId)}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link> : null}
              </div>
            )}
          />
        </div>
      ) : null}
      <RetryDialog open={failed} state="lab.run.keep-failed" onClose={() => setFailed(false)} onRetry={() => void keep()} returnFocusRef={buttonRef} />
    </>
  )
}
