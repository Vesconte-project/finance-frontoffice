import { ModelLabError } from '../contract'

/**
 * The count of the months of a question that is being written: read every second, half as often after each
 * failure in a row and never sooner than the server says, never in a tab that is out of sight, and for 30
 * seconds in all. The same way as `run-poll.ts`, which waits for a run and does not end by itself.
 */
export const COUNT_EVERY_MS = 1000
export const COUNT_ENDS_MS = 30_000
const SLOWEST_MS = 8000

export const countDelay = (failures: number, retryAfter: number | null = null): number => Math.max(Math.min(COUNT_EVERY_MS * 2 ** failures, SLOWEST_MS), (retryAfter ?? 0) * 1000)

type Deps<T> = Readonly<{ read: (signal: AbortSignal) => Promise<T>; ended: (value: T) => boolean; hidden: () => boolean; now: () => number; onRead: (value: T) => void; /** No count came in time, or none will. */ onGiveUp: () => void }>

export function countPoll<T>({ read, ended, hidden, now, onRead, onGiveUp }: Deps<T>): Readonly<{ shown(): void; stop(): void }> {
  const abort = new AbortController()
  const until = now() + COUNT_ENDS_MS
  let failures = 0
  let missed = false
  let timer: ReturnType<typeof setTimeout>
  const giveUp = () => { abort.abort(); onGiveUp() }
  const again = (retryAfter: number | null = null) => {
    const wait = countDelay(failures, retryAfter)
    if (now() + wait > until) giveUp()
    else timer = setTimeout(tick, wait)
  }
  function tick() {
    missed = hidden()
    if (missed || abort.signal.aborted) return
    read(abort.signal).then((value) => {
      if (abort.signal.aborted) return
      failures = 0
      onRead(value)
      if (!ended(value)) again()
    }, (error: unknown) => {
      if (abort.signal.aborted) return
      failures += 1
      const gone = error instanceof ModelLabError && ['unauthenticated', 'forbidden', 'not-found'].includes(error.code)
      if (gone) giveUp()
      else again(error instanceof ModelLabError ? error.retryAfter : null)
    })
  }
  again()
  return {
    /** The tab is in view again: the read that it missed is made now. */
    shown() { if (missed) tick() },
    stop() { missed = false; clearTimeout(timer); abort.abort() },
  }
}
