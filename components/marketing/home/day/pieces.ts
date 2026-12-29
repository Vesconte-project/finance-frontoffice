/** So many milliseconds go into one piece. */
const PIECE = 6

export const pause = (signal: AbortSignal, wait = 0) => new Promise<void>((on) => { window.setTimeout(() => { if (!signal.aborted) on() }, wait) })

/** Does long work in pieces, each in a task of its own. It never comes to an end if it is told to stop. */
export async function inPieces<Done>(work: Generator<void, Done>, signal: AbortSignal) {
  for (;;) {
    await pause(signal)
    const from = performance.now()
    // By the clock, and by number too, for a clock that is coarse.
    for (let one = 0; one < 32 && performance.now() - from < PIECE; one++) {
      const step = work.next()
      if (step.done) return step.value
    }
  }
}

/** The same work in one go, for paper: printing waits for nothing. */
export function atOnce<Done>(work: Generator<void, Done>) {
  for (;;) {
    const step = work.next()
    if (step.done) return step.value
  }
}
