/**
 * The changes of the reader's list made in this tab, on the list itself or with the star of a
 * company's page. A list on the screen shows each one as it ends, and a list that the server read
 * before some of them gets them when it arrives. The star is on every company's page, so this file
 * imports nothing but types.
 */
import type { WatchWork } from './keep'
import type { SavedCompany } from './order'

/** What the watchlist keeps in this tab (`keep.ts`). */
export const WORK_KEY = 'vesconte:watchlist-work'

export type ListChange = {
  act: 'save' | 'remove'
  company: SavedCompany
  /** Pressed on the company's page, and not on the list. */
  byStar?: boolean
}

let underway: readonly ListChange[] = []
/** The last change made of each company, by the server's time, the oldest first. */
let made: readonly (ListChange & { at: number })[] = []
let onScreen: ((change: ListChange, isMade: boolean, wasPressedHere: boolean) => void) | null = null

/** The list after a change of it: a company saved is the last one added. */
export function withChange(tickers: readonly string[], { act, company: { ticker } }: ListChange): string[] {
  const others = tickers.filter((one) => one !== ticker)
  return act === 'save' ? [ticker, ...others] : others
}

/** The list this tab keeps, of the page that was left or of a later one, has the change too. */
function keepListChange(change: ListChange): void {
  try {
    const work = JSON.parse(window.sessionStorage.getItem(WORK_KEY) ?? 'null') as WatchWork | null
    if (!work?.list) return
    const tickers = withChange(work.list.tickers, change)
    // A company alone on the list is open.
    const open = tickers.length === 1 ? tickers[0]! : work.open
    const kept: WatchWork = { ...work, open, list: { ...work.list, tickers } }
    window.sessionStorage.setItem(WORK_KEY, JSON.stringify(kept))
  } catch {
    // A browser that blocks its storage, or a text that is not ours: nothing is kept.
  }
}

export function beginChange(change: ListChange): void {
  underway = [...underway, change]
}

/** `at` is when the server says it was made, null when it was not; `wasPressedHere` when the list that sent it is still on the screen. */
export function endChange(change: ListChange, at: number | null, wasPressedHere = false): void {
  underway = underway.filter((one) => one !== change)
  if (at !== null) {
    made = [...made, { ...change, at }]
      .sort((one, other) => one.at - other.at)
      .filter(({ company }, index, all) => !all.slice(index + 1).some((later) => later.company.ticker === company.ticker))
    if (!wasPressedHere) keepListChange(change)
  }
  onScreen?.(change, at !== null, wasPressedHere)
}

/** The last change that is on its way. */
export const changeUnderway = () => underway.at(-1)

/** The changes that a list the server read at `readAt` can miss, the oldest first. */
export const missedBy = (readAt: string): readonly ListChange[] => made.filter(({ at }) => Date.parse(readAt) < at)

/** A list that comes empty is about to have a company. */
export const isComingBack = (readAt: string) => [...underway, ...missedBy(readAt)].some(({ act }) => act === 'save')

/** The list on the screen hears how each change ends. */
export function showChanges(show: NonNullable<typeof onScreen>): () => void {
  onScreen = show
  return () => {
    if (onScreen === show) onScreen = null
  }
}
