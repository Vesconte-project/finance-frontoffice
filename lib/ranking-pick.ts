/**
 * On a ranking a reader can see, the site search finds the company in the list instead of
 * opening its page, as it does on the atlas (`lib/atlas-ticker-pick.ts`).
 *
 * The board says when it can answer: a locked, failed or empty ranking never registers, so
 * there the search opens the company page as everywhere else and asks for no ranking data.
 */
export const RANKING_PICK_TICKER = 'vesconte:ranking-pick-ticker'

const listeners = new Set<() => void>()
let answering = 0

export function announceRankingPick(symbol: string) {
  window.dispatchEvent(new CustomEvent<string>(RANKING_PICK_TICKER, { detail: symbol }))
}

/** The board answers picks until the returned function runs. */
export function answerRankingPicks(onPick: (symbol: string) => void): () => void {
  const handle = (event: Event) => {
    if (event instanceof CustomEvent && typeof event.detail === 'string') onPick(event.detail)
  }
  window.addEventListener(RANKING_PICK_TICKER, handle)
  answering += 1
  listeners.forEach((listener) => listener())
  return () => {
    window.removeEventListener(RANKING_PICK_TICKER, handle)
    answering -= 1
    listeners.forEach((listener) => listener())
  }
}

export function rankingAnswersPicks(): boolean {
  return answering > 0
}

export function onRankingAnswersChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
