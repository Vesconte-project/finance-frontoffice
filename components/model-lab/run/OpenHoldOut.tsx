'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import StatePrompt from '@/components/ui/StatePrompt'
import { labFetch } from '@/lib/model-lab/client'
import type { HoldOutOutcome } from '@/lib/model-lab/contract'
import { HOLDOUT_REFUSED } from '@/lib/model-lab/holdout'
import { formatFullDay } from '@/lib/format-date'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import RetryDialog from '../thesis/RetryDialog'

type Refusal = Extract<HoldOutOutcome, { outcome: 'refused' }>

/**
 * "Open hold-out" (B3.1), on the kept variant only. It asks first, in a PromptPanel dialog,
 * because it can be done once; opened, the page reloads with the sealed numbers. A refusal
 * is an answer, not a fault: an inline warning with its closed reason, linking to the log.
 */
export default function OpenHoldOut({ testId, variantId, logId }: { testId: string; variantId: string; logId: string }) {
  const router = useRouter()
  const id = useId()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [failed, setFailed] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const openRef = useRef<HTMLButtonElement>(null)
  const refusedRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (refusal) refusedRef.current?.focus()
  }, [refusal])

  async function open() {
    setBusy(true)
    try {
      const outcome = await labFetch<HoldOutOutcome>(`tests/${testId}/variants/${variantId}/holdout/open`, { method: 'POST', body: {} })
      if (outcome.outcome === 'refused') setRefusal(outcome)
      else router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  const copy = stateCopy('lab.run.holdout-confirm')
  const when = refusal?.opened ? formatFullDay(refusal.opened.openedAt) : null
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn(buttonClass({ size: 'sm' }), 'disabled:cursor-not-allowed disabled:opacity-50')}
        onClick={() => setAsking(true)}
        disabled={busy}
        data-open-holdout=""
      >
        {busy ? 'Opening…' : 'Open hold-out'}
      </button>
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={openRef} returnFocusRef={buttonRef}>
        <div data-holdout-confirm="">
          <PromptPanel
            status={copy.status}
            statusLabel={copy.statusLabel}
            title={copy.title}
            titleId={`${id}-title`}
            description={copy.description}
            descriptionId={`${id}-description`}
            actions={
              <div className="flex flex-wrap gap-2">
                <button
                  ref={openRef}
                  type="button"
                  className={buttonClass({ variant: 'primary', size: 'md' })}
                  onClick={() => {
                    setAsking(false)
                    void open()
                  }}
                  data-holdout-confirm-open=""
                >
                  {copy.primary}
                </button>
                <button type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={() => setAsking(false)}>
                  {copy.secondary}
                </button>
              </div>
            }
          />
        </div>
      </Dialog>
      {refusal ? (
        <div ref={refusedRef} tabIndex={-1} className="basis-full focus:outline-none" data-holdout-refused={refusal.reason}>
          <StatePrompt
            id="lab.run.holdout-refused"
            params={{ name: when ? `${HOLDOUT_REFUSED[refusal.reason]} Opened ${when}.` : HOLDOUT_REFUSED[refusal.reason] }}
            actions={(c) => <a href={`#${logId}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{c.primary}</a>}
          />
        </div>
      ) : null}
      <RetryDialog open={failed} state="lab.run.holdout-failed" onClose={() => setFailed(false)} onRetry={() => void open()} returnFocusRef={buttonRef} />
    </>
  )
}
