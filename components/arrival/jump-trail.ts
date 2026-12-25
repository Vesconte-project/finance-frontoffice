import type { CompanyKind } from '../../lib/destinations'

/** Where the reader was before a jump, and the address the jump left them at. */
export type JumpStep = { from: string; top: number; to: string }

/** What a page says of itself to the parts of the site outside its own layout. */
export type PageFacts = {
  company: { ticker: string; kind: CompanyKind | null; name: string } | null
  /** The fund on the page, once its filings are known to have something to show. */
  filedBy: string | null
  /** The page has tabs of its own at a company's kind of address: none of a company's places are on it. */
  ownTabs: boolean
}
type JumpState = PageFacts & { trail: readonly JumpStep[] }

let state: JumpState = { company: null, filedBy: null, ownTabs: false, trail: [] }
let facts: PageFacts = state
const listeners = new Set<() => void>()

export const readJumpState = () => state
/** The same object until the page says something else of itself, wherever the reader jumps. */
export const readPageFacts = () => facts
export function subscribeJumpState(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function setJumpState(change: Partial<JumpState>) {
  state = { ...state, ...change }
  if (!change.trail) facts = state
  listeners.forEach((listener) => listener())
}

/** Gives the address the place of a jump: the router opened the page without it (`openPage` of usePageJump.ts). */
export function writePlace(to: string) {
  const { pathname, search, hash } = window.location
  if (`${pathname}${search}${hash}` === to) return
  window.history.replaceState(null, '', to)
  setJumpState({ trail: state.trail })
}

// The address a jump is on its way to: it places itself there, late or not.
let onItsWay: { path: string; hash: string; to: string; late: boolean } | null = null
const parts = (to: string) => new URL(to, window.location.origin)
export const setJumpOnItsWay = (to: string, late = false) => { onItsWay = { path: parts(to).pathname, hash: parts(to).hash, to, late } }
/** Whether a jump is opening this page at this place. One that is late may be asked for again. */
export const jumpIsOnItsWay = (to: string) => onItsWay !== null && !onItsWay.late && onItsWay.path === parts(to).pathname && onItsWay.hash === parts(to).hash

/** The whole address of the jump arriving at the page just opened, if one is. Any page opened ends the wait for it. */
export function jumpArrivingAt(path: string): string | null {
  const to = onItsWay?.path === path ? onItsWay.to : null
  onItsWay = null
  return to
}
