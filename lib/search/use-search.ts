'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { SearchFailure, askSearch } from './ask'
import type { SearchAnswer } from './question'

/** Keys closer together than this are asked as one. */
const BETWEEN_MS = 200
/** Answers a field keeps while it is on the page, so that a word rubbed out is not asked again. */
const KEPT = 40

type Options = {
  words: string
  /** Ids last opened in this browser, the newest first. */
  recent?: readonly string[]
  among?: 'listings'
  /** Whether the field is in use. Nothing is asked before. */
  on: boolean
}

export type Search = {
  /** The answer to the words as they are now. */
  answer: SearchAnswer | null
  /** The answer to show: this one, or while it is on its way the last one, if these words continue those. */
  shown: SearchAnswer | null
  loading: boolean
  /** The words as they are now could not be answered. */
  failed: boolean
  /** Seconds the reader was told to wait, when they asked too often. The search goes on by itself after them. */
  pausedFor: number | null
  retry: () => void
  /** The answer to the words as they are now, for who presses Enter before it is here. Null when there is none. */
  settle: () => Promise<SearchAnswer | null>
}

const continues = (words: string, before: string) => before.trim() !== '' && words.trim() !== '' && (words.startsWith(before) || before.startsWith(words))

/** One field's conversation with the search of the site's server: fast keys grouped, late answers dropped. */
export function useSearch({ words, recent, among, on }: Options): Search {
  const typed = words.trim() ? words : ''
  const key = JSON.stringify([typed, recent ?? []])
  const [answers, setAnswers] = useState<ReadonlyMap<string, SearchAnswer>>(new Map())
  const [last, setLast] = useState<{ words: string; answer: SearchAnswer } | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [pause, setPause] = useState<{ until: number; seconds: number } | null>(null)
  const sent = useRef({ at: 0, turn: 0, shown: 0 })
  const underway = useRef(new Map<string, Promise<SearchAnswer | null>>())

  const answer = answers.get(key) ?? null
  const failed = !answer && failure === key
  const waiting = on && !answer && !failed

  function send(): Promise<SearchAnswer | null> {
    const same = underway.current.get(key)
    if (same) return same
    const turn = ++sent.current.turn
    sent.current.at = Date.now()
    const work = askSearch(among ? { words: typed, among } : { words: typed, recent: recent ?? [] }).then((next) => {
      setAnswers((all) => new Map([...all, [key, next] as const].slice(-KEPT)))
      // An answer that arrives after a later one is kept for its words, and not shown.
      if (turn > sent.current.shown) { sent.current.shown = turn; setLast({ words: typed, answer: next }) }
      return next
    }, (problem: unknown) => {
      const waitMs = problem instanceof SearchFailure ? problem.waitMs : null
      if (waitMs) setPause({ until: Date.now() + waitMs, seconds: Math.ceil(waitMs / 1000) })
      else setFailure(key)
      return null
    }).finally(() => { underway.current.delete(key) })
    underway.current.set(key, work)
    return work
  }

  const sendNow = useEffectEvent(() => { void send() })
  useEffect(() => {
    if (!waiting) return
    const now = Date.now(), timer = setTimeout(() => {
      // Once the wait is over this runs again, for the words as they then are.
      if (pause) setPause(null)
      else sendNow()
    }, Math.max(0, pause ? pause.until - now : typed ? sent.current.at + BETWEEN_MS - now : 0))
    return () => clearTimeout(timer)
  }, [waiting, key, typed, pause])

  return {
    answer,
    shown: answer ?? (waiting && !pause && last && continues(typed, last.words) ? last.answer : null),
    loading: waiting && !pause,
    failed,
    pausedFor: waiting && pause ? pause.seconds : null,
    retry: () => setFailure(null),
    settle: async () => answer ?? (pause ? null : send()),
  }
}
