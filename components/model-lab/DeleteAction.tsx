'use client'

import { useRouter } from 'next/navigation'
import { useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { describeError, labFetch } from '@/lib/model-lab/client'
import { readRemovalOutcome, removalRefusedText, removalSettledBy, type RemovalKind } from '@/lib/model-lab/removals'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

type Said = Readonly<{ kind: 'refused' | 'failed'; text: string; reason?: string }>

/**
 * Delete a run or a thesis (founder, 2026-12-07). A quiet action beside the page's own actions;
 * it asks first, in a PromptPanel warning dialog, because it cannot be undone. A refusal or a
 * failure is said inside the dialog; deleted (or already gone: not found), the reader lands on
 * `after` (the thesis, or the Lab). It is always enabled: whether it can be deleted now is the
 * platform's answer, said in the dialog. Render it only where `removalsShown(mode)` holds.
 */
export default function DeleteAction({ kind, id, after }: { kind: RemovalKind; id: string; after: string }) {
  const router = useRouter()
  const uid = useId()
  const copy = stateCopy(kind === 'run' ? 'lab.run.delete-confirm' : 'lab.thesis.delete-confirm')
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<Said | null>(null)
  const sending = useRef(false)
  // Deleted, on the way to `after`: asking again only moves on, it never asks the platform twice.
  const left = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  async function remove() {
    // One request at a time, whatever the clicks: state updates land after the next click can.
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setSaid(null)
    try {
      const outcome = readRemovalOutcome(await labFetch<unknown>('removals', { method: 'POST', body: { kind, id } }))
      if (outcome.outcome === 'refused') setSaid({ kind: 'refused', text: removalRefusedText(outcome.reason), reason: outcome.reason })
      else leave()
    } catch (error) {
      if (removalSettledBy(error)) leave()
      else setSaid({ kind: 'failed', text: describeError(error) })
    }
    sending.current = false
    // While leaving, the open dialog stays pending; closed, it resets (`close`).
    if (!left.current) setBusy(false)
  }

  /** Gone: never back to its page. The lists are read again on arrival. */
  function leave() {
    left.current = true
    router.replace(after)
    router.refresh()
  }

  function close() {
    setAsking(false)
    if (left.current) setBusy(false)
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'self-start px-0 underline underline-offset-2')}
        onClick={() => {
          if (left.current) return leave()
          setSaid(null)
          setAsking(true)
        }}
        data-delete-open={kind}
      >
        {copy.primary}
      </button>
      <Dialog open={asking} onClose={close} labelledBy={`${uid}-title`} describedBy={`${uid}-description`} initialFocusRef={cancelRef} returnFocusRef={buttonRef}>
        <div data-delete-confirm={kind}>
          <PromptPanel
            status={copy.status}
            statusLabel={copy.statusLabel}
            title={copy.title}
            titleId={`${uid}-title`}
            description={copy.description}
            descriptionId={`${uid}-description`}
            note={copy.note}
            actions={
              <div className="w-full space-y-3">
                <p role="status" aria-live="polite" className={cn('text-body-sm text-content-primary', !said && 'sr-only')} data-delete-said={said ? (said.kind === 'refused' ? said.reason : 'failed') : undefined}>
                  {said?.text ?? ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'disabled:opacity-50')}
                    onClick={() => void remove()}
                    disabled={busy || said?.kind === 'refused'}
                    aria-busy={busy || undefined}
                    data-delete-confirm-go={kind}
                  >
                    {busy ? 'Deleting…' : copy.primary}
                  </button>
                  <button ref={cancelRef} type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={close}>
                    {copy.secondary}
                  </button>
                </div>
              </div>
            }
          />
        </div>
      </Dialog>
    </>
  )
}
