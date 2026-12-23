import { ModelLabError } from './contract'

/*
 * When the run page reads its run again: every 2 s while the reads land and the tab is in view. Each
 * failure in a row waits twice as long, never less than the server's Retry-After, and a hidden tab
 * reads nothing. Kept out of the component so every step has a test (`tests/model-lab-run-poll.test.ts`).
 */

const POLL_MS = 2000
const FAILED_MS = 6000
const FAILED_MAX_MS = 60_000

/** The wait before the next read, after this many failures in a row. */
export function pollDelay(failures: number, retryAfter: number | null = null): number {
  if (failures === 0) return POLL_MS
  return Math.max(Math.min(FAILED_MS * 2 ** (failures - 1), FAILED_MAX_MS), (retryAfter ?? 0) * 1000)
}

export type RunPoll = Readonly<{
  /** The tab came back into view: a read it missed is made now; one still waited for keeps its time. */
  shown(): void
  stop(): void
}>

/** Reads from the first delay on, until `stop`. */
export function runPoll<T>(deps: Readonly<{ read: () => Promise<T>; hidden: () => boolean; onRead: (value: T) => void; onFail: () => void }>): RunPoll {
  let live = true
  let failures = 0
  let missed = false
  let timer: ReturnType<typeof setTimeout>
  const again = (retryAfter: number | null = null) => {
    timer = setTimeout(tick, pollDelay(failures, retryAfter))
  }
  function tick() {
    missed = deps.hidden()
    if (missed) return
    deps.read().then(
      (value) => {
        if (!live) return
        failures = 0
        deps.onRead(value)
        again()
      },
      (error: unknown) => {
        if (!live) return
        failures += 1
        deps.onFail()
        again(error instanceof ModelLabError ? error.retryAfter : null)
      }
    )
  }
  again()
  return {
    shown() {
      if (missed) tick()
    },
    stop() {
      live = false
      missed = false
      clearTimeout(timer)
    },
  }
}
