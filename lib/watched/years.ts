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

export type CompanyYears = ReturnType<typeof createYears>

export function createYears(ask: (ticker: string) => Promise<YearAnswer>, later: (run: () => void, ms: number) => void = (run, ms) => void setTimeout(run, ms)) {
  const reads = new Map<string, YearRead>()
  const listeners = new Set<() => void>()
  let waiting: string[] = []
  let running = 0
  /** Asked for while the backend refuses: they are asked for again when it no longer does. */
  let refused: string[] | null = null

  function put(ticker: string, read: YearRead) {
    reads.set(ticker, read)
    listeners.forEach((listener) => listener())
  }

  function refuse(tickers: readonly string[], waitMs: number) {
    if (!refused) {
      refused = []
      later(() => {
        const again = refused ?? []
        refused = null
        again.forEach(want)
      }, waitMs)
    }
    refused.push(...tickers)
    tickers.forEach((ticker) => put(ticker, FAILED))
  }

  async function next() {
    if (running >= AT_ONCE) return
    const ticker = waiting.shift()
    if (!ticker) return
    running += 1
    const answer = await ask(ticker)
    running -= 1
    if (answer.status === 'refused') {
      refuse([ticker, ...waiting], answer.waitMs)
      waiting = []
    } else put(ticker, answer)
    void next()
  }

  /** Its row is near the screen, or its card was opened: one that failed is asked for again. */
  function want(ticker: string) {
    const status = reads.get(ticker)?.status
    if (status === 'loading' || status === 'ready') return
    if (refused) {
      if (!refused.includes(ticker)) refuse([ticker], 0)
      return
    }
    put(ticker, LOADING)
    waiting.push(ticker)
    void next()
  }

  return {
    want,
    read: (ticker: string): YearRead => reads.get(ticker) ?? LOADING,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
