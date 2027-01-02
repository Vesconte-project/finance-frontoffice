'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { describeError, newIdempotencyKey } from '@/lib/model-lab/client'
import { ModelLabError } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { QuestionError, type RunBody } from '@/lib/model-lab/question/api'
import { question } from '@/lib/model-lab/question/client'
import { countPoll } from '@/lib/model-lab/question/count-poll'
import { dropDraft, keepDraft, keepRunKey, readDraft, readRunKey, runKey, type RunKey } from '@/lib/model-lab/question/draft'
import type { Ask, AskBody, Count, Facts, Json, Move, Price, Stop } from '@/lib/model-lab/question/types'
import { ASK_ERRORS, REFUSAL_WORDS } from '@/lib/model-lab/question/words'
import type { AskState as AskNoticeId } from './AskNotice'

export type Notice = Readonly<{ id: AskNoticeId; says: string; retry: (() => void) | null }>
type Base = Pick<AskBody, 'question' | 'from' | 'dropped'>

const wordsOf = (error: unknown): string => (error instanceof ModelLabError && error.reason && ASK_ERRORS[error.reason]) || describeError(error)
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
  /** What is on its way, and one other change pressed meanwhile: it goes after it, on the question that comes back. */
  const going = useRef('')
  const waiting = useRef<readonly Move[] | null>(null)
  const key = useRef<RunKey | null>(null)

  const send = useCallback(async function send(body: AskBody): Promise<void> {
    if (sending.current) return
    if (pending.current) {
      if (body.moves.length && JSON.stringify(body.moves) !== going.current) waiting.current = body.moves
      return
    }
    going.current = JSON.stringify(body.moves)
    const abort = new AbortController()
    pending.current = abort
    setBusy(true)
    setNotice(null)
    let after: readonly Move[] | null = null
    try {
      const came = await question.ask(body, abort.signal)
      if (abort.signal.aborted) return
      if (came.refusal) {
        setNotice({ id: 'lab.question.ask-refused', says: REFUSAL_WORDS[came.refusal.code], retry: null })
        setRefusedText(came.title ?? body.typed ?? '')
        return
      }
      // A question about money comes without one: the last one stays, so another kind can still be picked.
      if (came.question !== null) base.current = { question: came.question, from: came.from, dropped: came.dropped }
      keepDraft(came.question === null ? body : { ...(base.current as Base), typed: null, moves: [] })
      // The address said where it began. From here on the tab has the question, so a reload opens it as it is now.
      if (window.location.search) window.history.replaceState(null, '', labHref.ask())
      setAsk(came)
      after = waiting.current
    } catch (error) {
      if (abort.signal.aborted) return
      if (signedOut(error)) setEnded(true)
      else setNotice({ id: body.question === null ? 'lab.question.ask-not-opened' : 'lab.question.ask-failed', says: wordsOf(error), retry: () => void send(body) })
    } finally {
      if (pending.current === abort) {
        pending.current = null
        waiting.current = null
        setBusy(false)
        setOpening(false)
        if (after && base.current) void send({ ...base.current, typed: null, moves: after })
      }
    }
  }, [])

  useEffect(() => {
    const body = first ?? readDraft()
    if (!body) return
    setOpening(true)
    void send(body)
    return () => { pending.current?.abort(); pending.current = null }
  }, [first, send])

  const act = useCallback((moves: readonly Move[]) => {
    const now = base.current ?? { question: null, from: null, dropped: [] }
    // Once the person writes the sentence, its words are theirs and no more the ones of our question.
    const own = now.from && 'starter' in now.from && moves.some((move) => move.do === 'said')
    void send({ ...now, ...(own ? { from: null } : {}), typed: null, moves })
  }, [send])
  /** One of our questions: `from` says that its title is not the words of the person, so nothing is looked for in them. */
  const begin = useCallback((starter: string, moves: readonly Move[]) => { void send({ question: null, from: { starter }, dropped: [], typed: null, moves }) }, [send])
  const type = useCallback((typed: string) => { void send({ question: null, from: null, dropped: [], typed, moves: [] }) }, [send])
  const startOver = useCallback(() => {
    pending.current?.abort()
    pending.current = null
    waiting.current = null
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
    key.current = runKey(key.current ?? readRunKey(), text, newIdempotencyKey)
    keepRunKey(key.current)
    sending.current = true
    setStarting(true)
    setNotice(null)
    try {
      const { id } = await question.submit(body, key.current.key)
      dropDraft()
      keepRunKey(null)
      router.push(labHref.run(id))
    } catch (error) {
      sending.current = false
      setStarting(false)
      if (signedOut(error)) return setEnded(true)
      const reason = error instanceof ModelLabError ? error.reason : null
      const now = error instanceof QuestionError ? error.detail?.cost : null
      if (reason === 'price_not_confirmed' && typeof now === 'number') setCost({ of: ask, amount: now })
      if (reason === 'key_used_for_another') { key.current = null; keepRunKey(null) }
      setNotice({ id: 'lab.question.ask-not-run', says: wordsOf(error), retry: null })
    }
  }

  return { ask, facts, stop: ask?.stop ?? stop, price, opening, busy, starting, notice, refusedText, ended, act, begin, type, run: () => void run(), startOver, dismiss: () => setNotice(null), closeEnded: () => setEnded(false) } as const
}
export type AskState = ReturnType<typeof useAsk>
