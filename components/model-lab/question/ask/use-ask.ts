'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { newIdempotencyKey } from '@/lib/model-lab/client'
import { ModelLabError } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { QuestionError, type RunBody } from '@/lib/model-lab/question/api'
import { question } from '@/lib/model-lab/question/client'
import { countPoll } from '@/lib/model-lab/question/count-poll'
import { dropDraft, keepDraft, readDraft } from '@/lib/model-lab/question/draft'
import type { Ask, AskBody, Count, Facts, Json, Move, Price, Stop } from '@/lib/model-lab/question/types'
import { ASK, ASK_ERRORS, REFUSAL_WORDS } from '@/lib/model-lab/question/words'

export type Notice = Readonly<{ kind: 'refused' | 'failed'; title: string; says: string; retry: (() => void) | null }>
type Base = Pick<AskBody, 'question' | 'from' | 'dropped'>

const wordsOf = (error: unknown): string => (error instanceof ModelLabError ? (error.reason && ASK_ERRORS[error.reason]) || error.message : new ModelLabError('upstream').message)
const signedOut = (error: unknown): boolean => error instanceof ModelLabError && error.code === 'unauthenticated'
const factsOf = ({ stop, ...facts }: Count): Facts => { void stop; return facts }

/** The count of the question on the page, while there is one to wait for. */
function useCount(ask: Ask | null): Readonly<{ facts: Facts | null; stop: Stop | null }> {
  const [counted, setCounted] = useState<Readonly<{ of: Ask; count: Count | null; ended: boolean }> | null>(null)
  const own = counted && counted.of === ask ? counted : null
  useEffect(() => {
    const id = ask?.facts?.state === 'counting' ? ask.facts.count_id : null
    if (!ask || !id) return
    const poll = countPoll({
      read: (signal) => question.count(id, signal), ended: (count) => count.state !== 'counting', hidden: () => document.hidden, now: () => Date.now(),
      onRead: (count) => setCounted({ of: ask, count, ended: false }),
      onGiveUp: () => setCounted((now) => ({ of: ask, count: now?.of === ask ? now.count : null, ended: true })),
    })
    document.addEventListener('visibilitychange', poll.shown)
    return () => { document.removeEventListener('visibilitychange', poll.shown); poll.stop() }
  }, [ask])
  const facts = own?.count ? factsOf(own.count) : ask?.facts ?? null
  return { facts: facts && own?.ended && facts.state === 'counting' ? { ...facts, state: 'not_counted', why: 'too_long' } : facts, stop: own?.count?.stop ?? null }
}

/**
 * The page holds one answer of `POST /ask`. Every act sends moves with the question as it came, and the
 * page draws what comes back. A refusal, or a failed read, keeps what is on the page.
 */
export function useAsk(first: AskBody | null) {
  const router = useRouter()
  const [ask, setAsk] = useState<Ask | null>(null)
  const [opening, setOpening] = useState(first !== null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  /** The words of a first question that was refused: the box keeps them. */
  const [refusedText, setRefusedText] = useState('')
  const [cost, setCost] = useState<Readonly<{ of: Ask; amount: number }> | null>(null)
  const [starting, setStarting] = useState(false)
  const [ended, setEnded] = useState(false)
  const base = useRef<Base | null>(null)
  const pending = useRef<AbortController | null>(null)
  const sending = useRef(false)
  const key = useRef<Readonly<{ text: string; key: string }> | null>(null)

  const send = useCallback(async function send(body: AskBody): Promise<void> {
    if (pending.current || sending.current) return
    const abort = new AbortController()
    pending.current = abort
    setBusy(true)
    setNotice(null)
    try {
      const came = await question.ask(body, abort.signal)
      if (abort.signal.aborted) return
      if (came.refusal) {
        setNotice({ kind: 'refused', title: ASK.notChanged, says: REFUSAL_WORDS[came.refusal.code], retry: null })
        setRefusedText(came.title ?? body.typed ?? '')
        return
      }
      // A question about money comes without one: the last one stays, so another kind can still be picked.
      if (came.question !== null) base.current = { question: came.question, from: came.from, dropped: came.dropped }
      keepDraft(came.question === null ? body : { ...(base.current as Base), typed: null, moves: [] })
      // The address said where it began. From here on the tab has the question, so a reload opens it as it is now.
      if (window.location.search) window.history.replaceState(null, '', labHref.ask())
      setAsk(came)
    } catch (error) {
      if (abort.signal.aborted) return
      if (signedOut(error)) setEnded(true)
      else setNotice({ kind: 'failed', title: body.question === null ? ASK.notOpened : ASK.notChanged, says: wordsOf(error), retry: () => void send(body) })
    } finally {
      if (pending.current === abort) {
        pending.current = null
        setBusy(false)
        setOpening(false)
      }
    }
  }, [])

  useEffect(() => {
    const body = first ?? readDraft()
    if (!body) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft is in the tab, so the page that the server made cannot know of it.
    setOpening(true)
    void send(body)
    return () => { pending.current?.abort(); pending.current = null }
  }, [first, send])

  const act = useCallback((moves: readonly Move[]) => { void send({ ...(base.current ?? { question: null, from: null, dropped: [] }), typed: null, moves }) }, [send])
  const type = useCallback((typed: string) => { void send({ question: null, from: null, dropped: [], typed, moves: [] }) }, [send])
  const startOver = useCallback(() => {
    pending.current?.abort()
    pending.current = null
    base.current = null
    dropDraft()
    setBusy(false)
    setNotice(null)
    setRefusedText('')
    setAsk(null)
  }, [])

  const { facts, stop } = useCount(ask)
  const price: Price | null = ask?.price ? (cost?.of === ask ? { ...ask.price, amount: cost.amount } : ask.price) : null

  const run = async () => {
    if (!ask || ask.question === null || !price || sending.current || pending.current) return
    const body: RunBody = { question: ask.question as Json, from: ask.from, cost: price.amount }
    const text = JSON.stringify(body)
    // One key for one submission: the same again after a failure, a new one when anything in it changed.
    if (key.current?.text !== text) key.current = { text, key: newIdempotencyKey() }
    sending.current = true
    setStarting(true)
    setNotice(null)
    try {
      const { id } = await question.submit(body, key.current.key)
      dropDraft()
      router.push(labHref.run(id))
    } catch (error) {
      sending.current = false
      setStarting(false)
      if (signedOut(error)) return setEnded(true)
      const reason = error instanceof ModelLabError ? error.reason : null
      const now = error instanceof QuestionError ? error.detail?.cost : null
      if (reason === 'price_not_confirmed' && typeof now === 'number') setCost({ of: ask, amount: now })
      if (reason === 'key_used_for_another') key.current = null
      setNotice({ kind: 'failed', title: ASK.notRun, says: wordsOf(error), retry: null })
    }
  }

  return { ask, facts, stop: ask?.stop ?? stop, price, opening, busy, starting, notice, refusedText, ended, act, type, run: () => void run(), startOver, closeEnded: () => setEnded(false) } as const
}
export type AskState = ReturnType<typeof useAsk>
