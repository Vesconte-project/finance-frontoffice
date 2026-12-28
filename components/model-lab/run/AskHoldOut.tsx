'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { labFetch } from '@/lib/model-lab/client'
import { ModelLabError, type HoldOutAsk, type HoldOutOutcome, type Unit } from '@/lib/model-lab/contract'
import { askFailed, askPrice, askRefused, exactPrice, type AskProblem } from '@/lib/model-lab/holdout-step'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/**
 * "Run hold-out" (ENG-504), on the kept variant only: a job of its own, at the price on the button.
 * It asks first, and sends the price the dialog shows, so nobody pays another one. Whatever stops it
 * is said in the dialog, which stays: a price that changed can then be accepted, and a press that
 * would only be refused again goes. Asked, the page is read again and says where the hold-out stands.
 */
export default function AskHoldOut({ testId, ask, name, facts, unit, again, saidId }: { testId: string; ask: HoldOutAsk; name: string; facts: readonly string[]; unit: Unit; again: boolean; saidId: string }) {
  const router = useRouter()
  const id = useId()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AskProblem | null>(null)
  const refused = problem !== null && !problem.again
  const served = ask.cost ?? 0
  const cost = problem?.cost ?? served
  // One request at a time: state updates land after the next click can.
  const sent = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const notNowRef = useRef<HTMLButtonElement>(null)
  /** The button, or once it is asked and the button goes, the sentence that says where the hold-out stands. */
  const backRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (refused) notNowRef.current?.focus()
  }, [refused])

  async function go() {
    if (sent.current) return
    sent.current = true
    setBusy(true)
    setProblem(null)
    try {
      const outcome = await labFetch<HoldOutOutcome>(`tests/${testId}/variants/${ask.variantId}/holdout/open`, { method: 'POST', body: { cost } })
      if (outcome.outcome === 'refused') setProblem(askRefused(outcome, unit))
      else {
        backRef.current = document.getElementById(saidId)
        setAsking(false)
      }
      // A refusal too says something the page was not drawn with.
      router.refresh()
    } catch (error) {
      setProblem({ ...askFailed(error instanceof ModelLabError ? error : new ModelLabError('upstream')), cost })
    } finally {
      sent.current = false
      setBusy(false)
    }
  }

  const copy = stateCopy('lab.run.holdout-ask', { name, list: askPrice(cost, ask.estimatedSeconds, unit) })
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={cn(buttonClass({ size: 'sm' }), 'max-lg:min-h-11')}
        onClick={() => {
          backRef.current = buttonRef.current
          setProblem(null)
          setAsking(true)
        }}
        data-ask-holdout=""
      >
        {again ? 'Run it again' : 'Run hold-out'} · {exactPrice(served, unit)}
      </button>
      <Dialog open={asking} onClose={() => setAsking(false)} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={notNowRef} returnFocusRef={backRef}>
        <div data-holdout-ask="">
          <PromptPanel
            status={copy.status}
            statusLabel={copy.statusLabel}
            title={copy.title}
            titleId={`${id}-title`}
            description={copy.description}
            descriptionId={`${id}-description`}
            actions={
              <div className="w-full space-y-3 text-left">
                <ul className="list-disc space-y-1 pl-4 text-body-sm text-content-secondary" data-holdout-ask-facts="">
                  {facts.map((fact) => <li key={fact}>{fact}</li>)}
                </ul>
                <p role="status" className={cn('text-body-sm text-content-primary', !problem && 'sr-only')} data-holdout-ask-said="">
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
                      data-holdout-ask-run=""
                    >
                      {busy ? 'Asking…' : `${copy.primary} · ${exactPrice(cost, unit)}`}
                    </button>
                  )}
                  <button ref={notNowRef} type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={() => setAsking(false)}>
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
