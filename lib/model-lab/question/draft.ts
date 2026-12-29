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

export const EMPTY_BODY: AskBody = { question: null, from: null, dropped: [], typed: null, moves: [] }
