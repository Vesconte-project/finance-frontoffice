'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import StatePrompt from '@/components/ui/StatePrompt'
import { labFetch } from '@/lib/model-lab/client'
import type { HoldOutOutcome } from '@/lib/model-lab/contract'
import { holdOutRefusedText } from '@/lib/model-lab/holdout'
import { pollStop } from '@/lib/model-lab/run-poll'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import SessionEndedDialog from '../SessionEndedDialog'
import RetryDialog from '../thesis/RetryDialog'

type Refusal = Extract<HoldOutOutcome, { outcome: 'refused' }>

/**
 * "Open hold-out" (B3.1), on the kept variant only, for numbers its run already has. It asks
 * first, in a PromptPanel dialog, because they cannot be unseen; opened, the page reloads with
 * them. A refusal is an answer, not a fault: an inline warning with its closed reason, linking
 * to the log. `looked`: how often these months were opened (`looksLine`), read before opening.
 */
export default function OpenHoldOut({ testId, variantId, logId, looked }: { testId: string; variantId: string; logId: string; looked: string | null }) {
  const router = useRouter()
  const id = useId()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [failed, setFailed] = useState<'again' | 'signed-out' | null>(null)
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
    } catch (error) {
      setFailed(pollStop(error) === 'signed-out' ? 'signed-out' : 'again')
    } finally {
      setBusy(false)
    }
  }

  const copy = stateCopy('lab.run.holdout-confirm')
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
              <div className="w-full space-y-3">
                {looked ? <p className="text-body-sm text-content-primary" data-holdout-looks="">{looked}</p> : null}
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
              </div>
            }
          />
        </div>
      </Dialog>
      {refusal ? (
        <div ref={refusedRef} tabIndex={-1} className="basis-full focus:outline-none" data-holdout-refused={refusal.reason}>
          <StatePrompt
            id="lab.run.holdout-refused"
            params={{ name: holdOutRefusedText(refusal) }}
            actions={(c) => <a href={`#${logId}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{c.primary}</a>}
          />
        </div>
      ) : null}
      <RetryDialog open={failed === 'again'} state="lab.run.holdout-failed" onClose={() => setFailed(null)} onRetry={() => void open()} returnFocusRef={buttonRef} />
      <SessionEndedDialog open={failed === 'signed-out'} state="lab.run.holdout-signed-out" onClose={() => setFailed(null)} returnFocusRef={buttonRef} />
    </>
  )
}
