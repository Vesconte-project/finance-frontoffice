/**
 * What the reader's browser keeps, and nothing else does: the work of this tab
 * (`sessionStorage`, so a refresh and Back find it) and one saved ranking (`localStorage`).
 */
import { readWeight, type Choice, type ChosenFigure, type Slot } from './choice'
import { FIGURE_KEYS, type FigureKey } from './contract'

const WORK_KEY = 'vesconte:companies-work'
export const SAVED_KEY = 'vesconte:companies-saved'

export type Work = {
  choice: Choice
  /** Below 1200 px: the figures are folded away and the list is open. */
  folded: boolean
  /** The company whose card is open. */
  open: string | null
}

/** Where the reader was in the list, for a refresh and for Back. */
export type Place = {
  /** The entry of the browser's history it belongs to: a new visit starts at the top. */
  visit: string
  /** Empty when none was on screen. */
  company: string
  /** How far down the screen its row stood; without a company, how far down the page the reader was. */
  top: number
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null
const isKey = (value: unknown): value is FigureKey => (FIGURE_KEYS as readonly unknown[]).includes(value)
const keysIn = (value: unknown): FigureKey[] => (Array.isArray(value) ? value.filter(isKey) : [])

/** Figures as this page wrote them. What does not read, or repeats a figure or a colour, is left out. */
function figuresIn(value: unknown): ChosenFigure[] {
  const figures: ChosenFigure[] = []
  for (const raw of Array.isArray(value) ? value : []) {
    if (!isFields(raw) || !isKey(raw.key) || ![1, 2, 3, 4, 5].includes(raw.slot as number)) continue
    if (figures.some((figure) => figure.key === raw.key || figure.slot === raw.slot)) continue
    const typed = typeof raw.typed === 'string' ? raw.typed : ''
    figures.push({
      key: raw.key,
      slot: raw.slot as Slot,
      direction: raw.direction === 'high' || raw.direction === 'low' ? raw.direction : null,
      typed,
      weight: readWeight(typed),
      lastWeight: typeof raw.lastWeight === 'number' ? readWeight(String(raw.lastWeight)) : null,
    })
  }
  return figures
}

const placeIn = (value: unknown): Place | null =>
  isFields(value) && typeof value.visit === 'string' && typeof value.company === 'string' && typeof value.top === 'number'
    ? { visit: value.visit, company: value.company, top: value.top }
    : null

/** A browser that blocks its storage, or a text that is not ours, reads as nothing kept. */
function read(store: () => Store, key: string): unknown {
  try {
    return JSON.parse(store().getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(store: () => Store, key: string, value: unknown): boolean {
  try {
    store().setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function readWork(store: () => Store = () => window.sessionStorage): (Work & { place: Place | null }) | null {
  const kept = read(store, WORK_KEY)
  if (!isFields(kept)) return null
  return {
    choice: { chosen: figuresIn(kept.chosen), counted: keysIn(kept.counted) },
    folded: kept.folded === true,
    open: typeof kept.open === 'string' ? kept.open : null,
    place: placeIn(kept.place),
  }
}

export function keepWork({ choice, folded, open }: Work, place: Place | null, store: () => Store = () => window.sessionStorage): void {
  write(store, WORK_KEY, { ...choice, folded, open, place })
}

/** Null when nothing is saved. */
export function readSaved(store: () => Store = () => window.localStorage): ChosenFigure[] | null {
  const figures = figuresIn(read(store, SAVED_KEY))
  return figures.length > 0 ? figures : null
}

/** The same figures, directions and weights. One figure alone has no weight to compare. */
export function sameRanking(one: readonly ChosenFigure[], other: readonly ChosenFigure[]): boolean {
  return one.length === other.length && one.every(({ key, direction, weight }) => {
    const twin = other.find((figure) => figure.key === key)
    return twin !== undefined && twin.direction === direction && (one.length === 1 || twin.weight === weight)
  })
}

/** False when the browser refuses to save. */
export const saveRanking = (figures: readonly ChosenFigure[], store: () => Store = () => window.localStorage) => write(store, SAVED_KEY, figures)

export function forgetSaved(store: () => Store = () => window.localStorage): void {
  try {
    store().removeItem(SAVED_KEY)
  } catch {
    // Nothing was saved in a browser that blocks its storage.
  }
}
