/**
 * What the watchlist keeps in this tab, so a refresh and Back find it: the figures, the order and
 * the open company. It is not the ranking of `/companies`, and never changes it.
 */
import { SLOTS, type Slot } from '../companies/choice'
import { FIGURE_KEYS, type FigureKey } from '../companies/contract'
import type { WatchedFigure } from './figures'
import type { ListOrder } from './order'

const WORK_KEY = 'vesconte:watchlist-work'

export type WatchWork = {
  /** Null while the reader has not changed them: they are those of the ranking. */
  figures: readonly WatchedFigure[] | null
  order: ListOrder
  open: string | null
  /** The list as it was left, for the same answer of the server: Back shows the page as it came, with what was removed since. */
  list: { readAt: string; tickers: readonly string[] } | null
}

export const NO_WORK: WatchWork = { figures: null, order: { by: 'name' }, open: null, list: null }

type Store = Pick<Storage, 'getItem' | 'setItem'>
type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null
const isKey = (value: unknown): value is FigureKey => (FIGURE_KEYS as readonly unknown[]).includes(value)
const isSlot = (value: unknown): value is Slot => (SLOTS as readonly unknown[]).includes(value)

function figuresIn(value: unknown): WatchedFigure[] | null {
  if (!Array.isArray(value)) return null
  const figures: WatchedFigure[] = []
  for (const raw of value) {
    if (!isFields(raw) || !isKey(raw.key) || !isSlot(raw.slot)) continue
    const { key, slot } = raw
    if (!figures.some((figure) => figure.key === key || figure.slot === slot)) figures.push({ key, slot })
  }
  return figures
}

function orderIn(value: unknown): ListOrder {
  if (!isFields(value)) return NO_WORK.order
  const { by, key, direction } = value
  if (by === 'figure' && isKey(key) && (direction === 'high' || direction === 'low')) return { by, key, direction }
  return by === 'added' || by === 'ranking' ? { by } : NO_WORK.order
}

function listIn(value: unknown): WatchWork['list'] {
  if (!isFields(value) || typeof value.readAt !== 'string' || !Array.isArray(value.tickers)) return null
  return { readAt: value.readAt, tickers: value.tickers.filter((ticker) => typeof ticker === 'string') }
}

/** A browser that blocks its storage, or a text that is not ours, reads as nothing kept. */
export function readWatchWork(store: () => Store = () => window.sessionStorage): WatchWork {
  try {
    const kept: unknown = JSON.parse(store().getItem(WORK_KEY) ?? 'null')
    if (!isFields(kept)) return NO_WORK
    return {
      figures: figuresIn(kept.figures),
      order: orderIn(kept.order),
      open: typeof kept.open === 'string' ? kept.open : null,
      list: listIn(kept.list),
    }
  } catch {
    return NO_WORK
  }
}

export function keepWatchWork({ figures, order, open, list }: WatchWork, store: () => Store = () => window.sessionStorage): void {
  try {
    store().setItem(WORK_KEY, JSON.stringify({ figures, order, open, list }))
  } catch {
    // The page works the same without it.
  }
}

/** A company saved or removed after its page was left: the list this tab keeps, of that page or of a later one, has the change too. */
export function keepListChange(act: 'save' | 'remove', ticker: string): void {
  const work = readWatchWork()
  if (!work.list || work.list.tickers.includes(ticker) === (act === 'save')) return
  const { readAt } = work.list
  const tickers = act === 'save' ? [ticker, ...work.list.tickers] : work.list.tickers.filter((kept) => kept !== ticker)
  // A company alone on the list is open.
  keepWatchWork({ ...work, open: tickers.length === 1 ? tickers[0]! : work.open, list: { readAt, tickers } })
}
