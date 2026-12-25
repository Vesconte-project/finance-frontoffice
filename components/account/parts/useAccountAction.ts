'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ActionField, ActionRefusal, ActionResult } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { announce, prepareAnnouncements } from './announce'
import { markSaved, type SavedAbout } from './saved'

type AccountActionError = Readonly<{
  /** The field the answer is about; null when it is about the whole action. */
  field: ActionField | null
  reason: 'field' | 'limited' | 'failed' | 'refused' | 'unconfirmed'
  message: string
}>

/** `ignored`: an earlier press is still being answered. `cancelled`: the reader closed the identity check. */
type AccountActionOutcome = 'done' | 'cancelled' | 'error' | 'ignored'

type AccountActionState = Readonly<{
  pending: boolean
  error: AccountActionError | null
  /** The last press went through. False again from the next one. */
  done: boolean
  /** Which press is being answered; null when none is. */
  attempt: number | null
}>

/** What to say about it. `failedText` replaces the general sentence of a failure. */
type AccountActionWords = Readonly<{
  /** Announced when it goes through. */
  said?: string
  /** What the change was about: `JustSaved` draws `said` there for a few seconds. */
  saved?: SavedAbout
  failedText?: string
}>

const IDLE: AccountActionState = { pending: false, error: null, done: false, attempt: null }

/** What a refusal says to the reader; nothing when they closed the identity check themselves. */
export function refusalError(refusal: ActionRefusal, failedText: string = ACCOUNT_COPY.failed): AccountActionError | null {
  if (refusal.reason === 'cancelled') return null
  if (refusal.reason === 'field') return { field: refusal.field, reason: 'field', message: refusal.message }
  if (refusal.reason === 'refused') return { field: null, reason: 'refused', message: refusal.message }
  return { field: null, reason: refusal.reason, message: refusal.reason === 'failed' ? failedText : ACCOUNT_COPY[refusal.reason] }
}

/** One count for every action of the page: a dialog with two of them can tell their presses apart. */
let presses = 0

/**
 * Runs one account action at a time. A second press while the first is pending does nothing;
 * `cancelled` leaves no trace; everything else is said once, politely, to a screen reader.
 * `carried` is a refusal from the step before, shown until the next press.
 */
export function useAccountAction(carried: AccountActionError | null = null): AccountActionState & Readonly<{
  run(action: () => Promise<ActionResult>, words?: AccountActionWords): Promise<AccountActionOutcome>
  /** A finding of the form's own, shown where the server's answer would be. */
  refuse(field: ActionField, message: string): void
  reset(): void
}> {
  const [state, setState] = useState<AccountActionState>({ ...IDLE, error: carried })
  const busy = useRef(false)

  useEffect(prepareAnnouncements, [])

  const run = useCallback(async (action: () => Promise<ActionResult>, words: AccountActionWords = {}): Promise<AccountActionOutcome> => {
    // A ref, not the state: two presses can land before the first one is drawn.
    if (busy.current) return 'ignored'
    busy.current = true
    presses += 1
    setState({ pending: true, error: null, done: false, attempt: presses })
    let result: ActionResult
    try {
      result = await action()
    } catch {
      result = { ok: false, reason: 'failed' }
    }
    busy.current = false
    if (result.ok) {
      setState({ ...IDLE, done: true })
      if (words.said) {
        announce(words.said)
        if (words.saved) markSaved(words.saved, words.said)
      }
      return 'done'
    }
    const error = refusalError(result, words.failedText)
    setState({ ...IDLE, error })
    return error ? 'error' : 'cancelled'
  }, [])

  const refuse = useCallback((field: ActionField, message: string) => setState({ ...IDLE, error: { field, reason: 'field', message } }), [])
  const reset = useCallback(() => {
    if (!busy.current) setState(IDLE)
  }, [])

  return { ...state, run, refuse, reset }
}
