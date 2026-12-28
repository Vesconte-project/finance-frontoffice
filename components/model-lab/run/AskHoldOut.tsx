'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { labFetch } from '@/lib/model-lab/client'
import { ModelLabError, type HoldOut, type HoldOutAsk, type HoldOutOutcome, type Unit } from '@/lib/model-lab/contract'
import { LOST_READS, askFailed, askPrice, askRefused, exactPrice, lostRead, stepMark, type AskProblem } from '@/lib/model-lab/holdout-step'
import { pollTab } from '@/lib/model-lab/run-poll'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import SignInLink from '../SignInLink'
import FocusKept from './FocusKept'

/**
 * "Run hold-out" (ENG-504), on the kept variant only: a job of its own, at the price on the button.
 * It asks first, and sends the price the dialog shows, so nobody pays another one. Whatever stops it
 * is said in the dialog, which stays until the reader closes it: a price that changed can then be
 * accepted, and a press that would only be refused again goes. Asked, the page is read again and says
 * where the hold-out stands.
 *
 * It is on the page also while nothing can be asked (`ask` null), so that a dialog that is open is
 * never taken away with its button. A lost answer does not say whether it started: the hold-out is
 * then followed, here and in the page after the dialog is closed, until it stands elsewhere than where
 * the page was drawn (`mark`).
 *
 * Focus never lands on nothing: it goes to the words that say where the hold-out stands (`saidId`), and to the state
 * that a page with its results removed has in their place (`removedId`).
 */
export default function AskHoldOut({ testId, ask, mark, name, facts, unit, again, saidId, removedId }: { testId: string; ask: HoldOutAsk | null; mark: string; name: string; facts: readonly string[]; unit: Unit; again: boolean; saidId: string; removedId: string }) {
  const router = useRouter()
  const id = useId()
  const [asking, setAsking] = useState(false)
  // What the dialog was opened with, and the price it shows: the page can be read again under it.
  const [held, setHeld] = useState<Readonly<{ ask: HoldOutAsk; facts: readonly string[] }> | null>(null)
  const [cost, setCost] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AskProblem | null>(null)
  /** Where the hold-out stood when an answer was lost. */
  const [lostAt, setLostAt] = useState<string | null>(null)
  // The page was read again since, and says where the hold-out stands in the place of this.
  const found = lostAt !== null && mark !== lostAt
  const lost = lostAt !== null && !found
  const refused = problem !== null && !problem.again
  // One request at a time: state updates land after the next click can.
  const sent = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const notNowRef = useRef<HTMLButtonElement>(null)
  /** The button, or once it is to go, the words that say where the hold-out stands. */
  const backRef = useRef<HTMLElement | null>(null)
  /** A refusal says something the page was not drawn with: it is read again when the reader has closed the dialog. */
  const outdated = useRef(false)

  useEffect(() => {
    if (refused) notNowRef.current?.focus()
  }, [refused])

  useEffect(() => {
    if (!lost) return
    let unchanged = 0
    const stop = pollTab({
      read: () => labFetch<HoldOut>(`tests/${testId}/holdout`),
      onRead: (next) => {
        if (stepMark(next) !== lostAt) return router.refresh()
        unchanged += 1
        if (unchanged === LOST_READS) stop()
        // A second press waits for its own answer.
        if (!sent.current) setProblem(lostRead(null))
      },
      onFail: (why) => {
        if (why) setProblem(lostRead(why))
      },
    })
    return stop
  }, [lost, lostAt, testId, router])

  // Closed on a refusal, the page read again can have no hold-out at all, and the words that had the focus go with it.
  // This runs once the new page stands in its place.
  const refusedHere = useRef(false)
  useEffect(
    () => () => {
      if (refusedHere.current && document.activeElement === document.body) document.getElementById(removedId)?.focus()
    },
    [removedId]
  )

  function close() {
    setAsking(false)
    if (found || !backRef.current?.isConnected) backRef.current = document.getElementById(saidId)
    if (!outdated.current) return
    outdated.current = false
    refusedHere.current = true
    router.refresh()
  }

  async function go(asked: HoldOutAsk) {
    if (sent.current) return
    sent.current = true
    setBusy(true)
    setProblem(null)
    try {
      const outcome = await labFetch<HoldOutOutcome>(`tests/${testId}/variants/${asked.variantId}/holdout/open`, { method: 'POST', body: { cost } })
      setLostAt(null)
      const refusal = outcome.outcome === 'refused' ? askRefused(outcome, unit) : null
      setProblem(refusal)
      if (refusal?.cost) setCost(refusal.cost)
      if (!refusal?.again) backRef.current = document.getElementById(saidId)
      if (refusal && !refusal.again) {
        outdated.current = true
        return
      }
      if (!refusal) setAsking(false)
      router.refresh()
    } catch (error) {
      const failure = askFailed(error instanceof ModelLabError ? error : new ModelLabError('upstream'))
      setProblem(failure)
      if (failure.lost) setLostAt(mark)
    } finally {
      sent.current = false
      setBusy(false)
    }
  }

  const copy = held && stateCopy('lab.run.holdout-ask', { name, list: askPrice(cost, held.ask, unit) })
  return (
    <>
      {ask ? (
        <FocusKept buttonRef={buttonRef} saidId={saidId}>
          <button
            ref={buttonRef}
            type="button"
            className={cn(buttonClass({ size: 'sm' }), 'max-lg:min-h-11')}
            onClick={() => {
              backRef.current = buttonRef.current
              setHeld({ ask, facts })
              setCost(ask.cost ?? 0)
              if (!lost) {
                setProblem(null)
                setLostAt(null)
              }
              setAsking(true)
            }}
            data-ask-holdout=""
          >
            {again ? 'Run it again' : 'Run hold-out'} · {exactPrice(ask.cost ?? 0, unit)}
          </button>
        </FocusKept>
      ) : null}
      {/* Always there, so that it is announced when the dialog closes on an answer that was lost. */}
      <p role="status" className="basis-full text-caption text-content-primary empty:absolute" data-holdout-ask-lost="">
        {lost && !asking && problem ? <>{problem.text}{problem.signIn ? <> <SignInLink /></> : null}</> : null}
      </p>
      {held && copy ? (
        <Dialog open={asking && !found} onClose={close} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={notNowRef} returnFocusRef={backRef}>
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
                    {held.facts.map((fact) => <li key={fact}>{fact}</li>)}
                  </ul>
                  <p role="status" className={cn('text-body-sm text-content-primary', !problem && 'sr-only')} data-holdout-ask-said="">
                    {problem?.text}{problem?.signIn ? <> <SignInLink /></> : null}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {refused ? null : (
                      <button
                        type="button"
                        className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'aria-disabled:opacity-50')}
                        onClick={() => void go(held.ask)}
                        aria-disabled={busy || undefined}
                        aria-busy={busy || undefined}
                        data-holdout-ask-run=""
                      >
                        {busy ? 'Asking…' : `${copy.primary} · ${exactPrice(cost, unit)}`}
                      </button>
                    )}
                    <button ref={notNowRef} type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={close}>
                      {refused || lost ? 'Close' : copy.secondary}
                    </button>
                  </div>
                </div>
              }
            />
          </div>
        </Dialog>
      ) : null}
    </>
  )
}
