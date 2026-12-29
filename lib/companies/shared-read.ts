/**
 * Every company with its figures, read once for all the pages of a visit. The backend counts how
 * often a reader asks, so an answer is kept for the ten minutes until the next one is prepared, a
 * request on its way serves whoever comes meanwhile, and a refusal holds until the time it gave.
 * What the reader chooses is never sent.
 */
import { retryAfterMs } from '../retry-policy'
import { parseCompanyFigures, type CompanyFigures } from './contract'

export type FiguresRead =
  | { status: 'loading' }
  | { status: 'ready'; answer: CompanyFigures }
  /** `againAt`: when it can be asked for again, if the answer said how long to wait. */
  | { status: 'failed'; againAt: number | null }

export const LOADING: FiguresRead = { status: 'loading' }

const KEPT_MS = 10 * 60_000

/** After a failure the browser's own copy is passed over: it may be the answer that did not read. */
async function readFigures(afterFailure: boolean): Promise<FiguresRead> {
  try {
    const response = await fetch('/api/companies/figures', { cache: afterFailure ? 'reload' : 'default' })
    if (!response.ok) {
      const wait = response.status === 429 ? retryAfterMs(response.headers.get('retry-after')) : null
      return { status: 'failed', againAt: wait === null ? null : Date.now() + wait }
    }
    const answer = parseCompanyFigures(await response.json())
    return answer ? { status: 'ready', answer } : { status: 'failed', againAt: null }
  } catch {
    return { status: 'failed', againAt: null }
  }
}

export function sharedFigures() {
  let read = LOADING
  let holdsUntil = 0
  let failedLast = false
  let asking = false
  const listeners = new Set<() => void>()
  const isOver = () => !asking && Date.now() >= holdsUntil

  const show = (next: FiguresRead) => {
    read = next
    listeners.forEach((changed) => changed())
  }
  const ask = async () => {
    asking = true
    show(LOADING)
    const next = await readFigures(failedLast)
    asking = false
    failedLast = next.status === 'failed'
    holdsUntil = next.status === 'failed' ? next.againAt ?? 0 : Date.now() + KEPT_MS
    show(next)
  }

  return {
    /** For a page that comes after an answer is over there is none yet: `subscribe` asks for it. */
    current: (): FiguresRead => (listeners.size === 0 && isOver() ? LOADING : read),
    subscribe(changed: () => void): () => void {
      listeners.add(changed)
      if (isOver()) void ask()
      return () => {
        listeners.delete(changed)
      }
    },
    retry() {
      if (!asking) void ask()
    },
  }
}
