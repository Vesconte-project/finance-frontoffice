'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { LAB_THINGS, whatGoes, type LabKind, type RemovalProblem } from '@/lib/model-lab/removals'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import { useRemovals } from './RemovalNotice'

type Props = Readonly<{
  /** The dialog's words are for what counts as a try, which a saved set never was. */
  kind: Exclude<LabKind, 'definition'>
  id: string
  /** Where the reader lands: the list the thing was in. */
  after: string
  /** How many runs, and how many kept models, go with it. */
  runs?: number
  models?: number
  /** What the reader calls it, when it is not the kind's own name: a question. */
  name?: string
  className?: string
}>

/**
 * Delete a thing of the Lab. A quiet action beside the page's own; it asks first. It is always
 * enabled: whether the thing can go now is the backend's answer, and a refusal is said in the
 * dialog. Closing the dialog does not stop what was asked: the action says so, and a refusal opens
 * it again. Drawn by `OfferDelete`.
 */
export default function DeleteAction({ kind, id, after, runs = 0, models = 0, name, className }: Props) {
  const { remove } = useRemovals()
  const uid = useId()
  const copy = stateCopy('lab.delete-confirm', { list: whatGoes(kind, runs, models, name) })
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<RemovalProblem | null>(null)
  const refused = problem?.state === 'refused'
  // One request at a time, and none after it went through: state updates land after the next click can.
  const sent = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const stayRef = useRef<HTMLButtonElement>(null)

  // The same press would only be refused again, so it goes, and the focus it held moves to the way out.
  useEffect(() => {
    if (refused) stayRef.current?.focus()
  }, [refused])

  async function go() {
    if (sent.current) return
    sent.current = true
    setBusy(true)
    setProblem(null)
    const answer = await remove(kind, id, after)
    // Deleted: it stays as it is until the page under it is gone.
    if (!answer) return
    sent.current = false
    setBusy(false)
    setProblem(answer)
    setAsking(true)
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn(buttonClass({ variant: 'ghost', size: 'sm' }), 'px-0 underline underline-offset-2 max-lg:min-h-11', className)}
        onClick={() => {
          setProblem(null)
          setAsking(true)
        }}
        aria-busy={busy || undefined}
        data-delete-open={kind}
      >
        {busy ? 'Deleting…' : `Delete ${name ?? LAB_THINGS[kind].name.toLowerCase()}`}
      </button>
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={`${uid}-title`} describedBy={`${uid}-description`} initialFocusRef={stayRef} returnFocusRef={buttonRef}>
        <div data-delete-confirm={kind}>
          <PromptPanel
            status={copy.status}
            statusLabel={copy.statusLabel}
            title={copy.title}
            titleId={`${uid}-title`}
            description={copy.description}
            descriptionId={`${uid}-description`}
            actions={
              <div className="w-full space-y-3">
                <p role="status" className={cn('text-body-sm text-content-primary', !problem && 'sr-only')} data-delete-said={problem?.reason}>
                  {problem?.text}
                </p>
                <div className="flex flex-wrap gap-2">
                  {refused ? null : (
                    <button
                      type="button"
                      className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'aria-disabled:opacity-50')}
                      onClick={() => void go()}
                      aria-disabled={busy || undefined}
                      aria-busy={busy || undefined}
                    >
                      {busy ? 'Deleting…' : copy.primary}
                    </button>
                  )}
                  {/* Once it is asked this answer is no longer true, so it cannot be given. */}
                  <button
                    ref={stayRef}
                    type="button"
                    className={cn(buttonClass({ variant: 'secondary', size: 'md' }), 'aria-disabled:opacity-50')}
                    aria-disabled={busy || undefined}
                    onClick={() => {
                      if (!busy) setAsking(false)
                    }}
                  >
                    {refused ? 'Close' : copy.secondary}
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
