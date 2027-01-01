/**
 * What one block of a page got from the backend, in the five ways a page can say it. The words of
 * each stand in `lib/state-copy.ts`; `components/instruments/Answered.tsx` draws them.
 */
export type Answer<T> =
  | { state: 'ready'; data: T }
  /** It did not come, came too late or is not what the contract says. */
  | { state: 'failed' }
  /** Nothing of it is kept from the past day the page is read on. */
  | { state: 'unkept'; day: string }
  /** The prices are being checked and may not be shown. */
  | { state: 'refused' }
  /** The reader reached a limit, and when it frees up: "in about 5 minutes". */
  | { state: 'limit'; wait: string; signedIn: boolean }

export const ready = <T,>(data: T): Answer<T> => ({ state: 'ready', data })

/** The same answer, seen another way. */
export const mapAnswer = <T, U>(answer: Answer<T>, view: (data: T) => U): Answer<U> => (answer.state === 'ready' ? ready(view(answer.data)) : answer)

/** Whether an answer is here and has nothing: its block then stays as it waits. One that is still to come is null. */
export const hasNothing = <T,>(here: Answer<T | null> | null): boolean => here !== null && (here.state !== 'ready' || here.data === null)

/** The same of one that came: an answer that failed may have had something, and its block says so. */
export const hasNone = (here: Answer<unknown> | null): boolean => here?.state === 'ready' && here.data === null
