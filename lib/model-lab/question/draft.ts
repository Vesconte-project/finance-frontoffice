import type { AskBody } from './types'

/**
 * The question that is being written stays in the tab: the address says only where it began, so the
 * person's words never reach the log of a server. Back and reload lose nothing.
 */
const KEY = 'vesconte_lab_question_v1'

export function keepDraft(body: AskBody): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(body))
  } catch {
    /* A browser that keeps nothing: the question lives while the page is open. */
  }
}

/** The draft of this tab. Nothing is trusted in it: the server reads it again whole. */
export function readDraft(): AskBody | null {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return kept && typeof kept === 'object' && 'moves' in kept && Array.isArray(kept.moves) && 'dropped' in kept && Array.isArray(kept.dropped) ? (kept as AskBody) : null
  } catch {
    return null
  }
}

export function dropDraft(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* Nothing was kept. */
  }
}

const KEY_OF_RUN = 'vesconte_lab_question_run_v1'
export type RunKey = Readonly<{ text: string; key: string }>

/**
 * One key for one submission. It waits in the tab until the run is accepted: when the answer to a press was
 * lost and the page is read again, the same question at the same price is the same run and is paid once.
 */
export function runKey(last: RunKey | null, text: string, make: () => string): RunKey {
  return last?.text === text ? last : { text, key: make() }
}
export function readRunKey(): RunKey | null {
  try {
    const kept: unknown = JSON.parse(sessionStorage.getItem(KEY_OF_RUN) ?? 'null')
    return kept && typeof kept === 'object' && 'text' in kept && typeof kept.text === 'string' && 'key' in kept && typeof kept.key === 'string' ? { text: kept.text, key: kept.key } : null
  } catch {
    return null
  }
}
export function keepRunKey(key: RunKey | null): void {
  try {
    if (key) sessionStorage.setItem(KEY_OF_RUN, JSON.stringify(key))
    else sessionStorage.removeItem(KEY_OF_RUN)
  } catch {
    /* A browser that keeps nothing: the key lives while the page is open. */
  }
}

export const EMPTY_BODY: AskBody = { question: null, from: null, dropped: [], typed: null, moves: [] }
