import { ModelLabError } from './contract'

/*
 * When the run page reads its run again: every 2 s while the reads land and the tab is in view. Each
 * failure in a row waits twice as long, never less than the server's Retry-After, and a hidden tab
 * reads nothing. A read that asking again cannot get past stops it (`PollStop`). Kept out of the
 * component so every step has a test (`tests/model-lab-run-poll.test.ts`).
 */

const POLL_MS = 2000
const FAILED_MS = 6000
const FAILED_MAX_MS = 60_000

/** The wait before the next read, after this many failures in a row. */
export function pollDelay(failures: number, retryAfter: number | null = null): number {
  if (failures === 0) return POLL_MS
  return Math.max(Math.min(FAILED_MS * 2 ** (failures - 1), FAILED_MAX_MS), (retryAfter ?? 0) * 1000)
}

/** Why the page stopped reading: the session ended, or this account no longer reads the run (deleted, or refused). */
export type PollStop = 'signed-out' | 'gone'

export function pollStop(error: unknown): PollStop | null {
  if (!(error instanceof ModelLabError)) return null
  if (error.code === 'unauthenticated') return 'signed-out'
  return error.code === 'forbidden' || error.code === 'not-found' ? 'gone' : null
}

export type RunPoll = Readonly<{
  /** The tab came back into view: a read it missed is made now, and one more after the session ended, since the reader may have signed in; one still waited for keeps its time. */
  shown(): void
  stop(): void
}>

/**
 * Reads from the first delay on, until `stop` or a failure that stops it, which `onFail` is told. A
 * session counts as ended at the second refusal in a row: a tab that slept can send its old token once,
 * while the sign-in service renews it.
 */
export function runPoll<T>(deps: Readonly<{ read: () => Promise<T>; hidden: () => boolean; onRead: (value: T) => void; onFail: (stopped: PollStop | null) => void }>): RunPoll {
  let live = true
  let failures = 0
  let refused = 0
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
        refused = 0
        deps.onRead(value)
        if (live) again()
      },
      (error: unknown) => {
        if (!live) return
        failures += 1
        const why = pollStop(error)
        refused = why === 'signed-out' ? refused + 1 : 0
        const stopped = why === 'signed-out' && refused < 2 ? null : why
        // Signed out, the read waits for the tab to come back; gone, nothing is read again.
        if (stopped === 'gone') live = false
        else if (stopped) missed = true
        deps.onFail(stopped)
        if (live && !stopped) again(error instanceof ModelLabError ? error.retryAfter : null)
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

/** The poll on this browser tab, for an effect: it starts now, and the function given back ends it. */
export function pollTab<T>(deps: Readonly<{ read: () => Promise<T>; onRead: (value: T) => void; onFail: (stopped: PollStop | null) => void }>): () => void {
  const poll = runPoll({ ...deps, hidden: () => document.hidden })
  document.addEventListener('visibilitychange', poll.shown)
  return () => {
    document.removeEventListener('visibilitychange', poll.shown)
    poll.stop()
  }
}
