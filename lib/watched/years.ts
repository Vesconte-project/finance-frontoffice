/**
 * The price and the past year of each company on the watchlist, asked for as its row comes near
 * the screen: a few at a time, and none while the backend says to wait. A row that could not be
 * read says so; it is never shown as a company without a price.
 */
import type { CompanyYear } from '../ranking-company'

export type YearRead = { status: 'loading' } | { status: 'ready'; year: CompanyYear } | { status: 'failed' }
/** `waitMs`: the answer refused for now, and for how long. */
export type YearAnswer = { status: 'ready'; year: CompanyYear } | { status: 'failed' } | { status: 'refused'; waitMs: number }

const AT_ONCE = 3
const LOADING: YearRead = { status: 'loading' }
const FAILED: YearRead = { status: 'failed' }

/** Until when the backend refuses. The pages of a visit share it: leaving the list and coming back is no reason to ask again. */
const VISIT = { refusedUntil: 0 }

type Clock = { now: () => number; /** Returns what stops it. */ later: (run: () => void, ms: number) => () => void }

const BROWSER: Clock = {
  now: () => Date.now(),
  later(run, ms) {
    const timer = setTimeout(run, ms)
    return () => clearTimeout(timer)
  },
}

export type CompanyYears = ReturnType<typeof createYears>

export function createYears(ask: (ticker: string) => Promise<YearAnswer>, { now, later }: Clock = BROWSER, visit = VISIT) {
  const reads = new Map<string, YearRead>()
  const listeners = new Set<() => void>()
  let waiting: string[] = []
  let running = 0
  let isStopped = false
  /** Asked for while the backend refuses: they are asked for again when it no longer does. */
  const refused = new Set<string>()
  let stopTimer: (() => void) | null = null

  function put(ticker: string, read: YearRead) {
    reads.set(ticker, read)
    listeners.forEach((listener) => listener())
  }

  function askLater(ticker: string) {
    refused.add(ticker)
    put(ticker, FAILED)
    stopTimer ??= later(() => {
      stopTimer = null
      const again = [...refused]
      refused.clear()
      again.forEach(want)
    }, visit.refusedUntil - now())
  }

  async function next() {
    if (running >= AT_ONCE) return
    const ticker = waiting.shift()
    if (!ticker) return
    running += 1
    const answer = await ask(ticker)
    running -= 1
    if (answer.status !== 'refused') put(ticker, answer)
    else {
      visit.refusedUntil = Math.max(visit.refusedUntil, now() + answer.waitMs)
      const left = [ticker, ...waiting]
      waiting = []
      if (!isStopped) left.forEach(askLater)
    }
    void next()
  }

  /** Its row is near the screen, or its card was opened: one that failed is asked for again. */
  function want(ticker: string) {
    isStopped = false
    const status = reads.get(ticker)?.status
    if (status === 'loading' || status === 'ready') return
    if (now() < visit.refusedUntil) {
      if (!refused.has(ticker)) askLater(ticker)
      return
    }
    put(ticker, LOADING)
    waiting.push(ticker)
    void next()
  }

  return {
    want,
    /** The list is gone: what was not asked for yet is not asked for any more. */
    stop() {
      isStopped = true
      stopTimer?.()
      stopTimer = null
      refused.clear()
      waiting.forEach((ticker) => reads.delete(ticker))
      waiting = []
    },
    read: (ticker: string): YearRead => reads.get(ticker) ?? LOADING,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
