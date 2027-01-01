/**
 * The ways of changing one address take turns. A choice that is asked of the server changes the address when its page is drawn; one the
 * browser holds is written at once. One page is on its way at a time: the router does not call off the one before, and when that one fails
 * late it opens the whole page on its address, over whatever was chosen since. So a choice made meanwhile waits, shown as chosen.
 *
 * A request that fails opens its address as a whole new page, and nothing in memory lives through that: what waits is kept in the tab
 * too, and goes on from there. On any other address the reader has gone back, or to another page: what waited is not of it.
 *
 * A turn ends when the address becomes that of its page, and also when the router is done with it and the address did not: a link to
 * the page that is open, or a move to one of its chapters, calls the other one off. So no page is ever waited for that will not come.
 *
 * A control hears the reader a moment before it knows a way to an address, when React takes the page over. What is chosen then is shown as
 * chosen, and goes with the first way there is.
 */

/** What a choice changes in the address: null takes the name out. */
type Changes = Readonly<Record<string, string | null>>
/** A step to go back through: the new page is read from its top, or stays where the reader is. Null adds none, and stays. */
export type Step = 'top' | 'here' | null
type Turn = {
  id: number
  /** The address that asked, and the one of the page on its way. */
  from: string
  ahead: string
  /** The step that one of what is asked adds. */
  step: Step
  /** Chosen since: what the browser holds, and what is asked of the server. */
  held: Changes
  asked: Changes
}
/** `id`: of the turn, to say with `turnEnded` that the router is done with it. */
type Going = (address: string, id: number, step: Step) => void

const KEPT = 'vesconte:address-turn'
/** A page that did not come is opened whole at once: a choice older than this is of an earlier visit. */
const KEPT_MS = 60_000
let turns = 0
let turn: Turn | null = null
/** The address with all that was chosen, while a page is on its way. */
let wanted: string | null = null
/** What was asked before there was a way to go. */
let unsent: { address: string; id: number; step: Step } | null = null
const drops = new Map<string, () => void>(), listeners = new Set<() => void>(), routes = new Set<Going>()

/** The same page with the same choices, at whichever of its chapters. */
function isSame(one: string, other: string): boolean {
  const [a, b] = [new URL(one), new URL(other)]
  return a.pathname === b.pathname && a.search === b.search
}
function changed(address: string, changes: Changes): string {
  const next = new URL(address)
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) next.searchParams.delete(name)
    else next.searchParams.set(name, value)
  }
  return next.href
}
function between(before: string, after: string): Changes {
  const from = new URL(before).searchParams, to = new URL(after).searchParams
  return Object.fromEntries([...new Set([...from.keys(), ...to.keys()])].filter((name) => from.get(name) !== to.get(name)).map((name) => [name, to.get(name)]))
}

/** The tab's own memory, which a browser can refuse: a choice that waits is then lost with the page, and nothing else is. */
function keep(value: Turn | null) {
  try {
    if (value) window.sessionStorage.setItem(KEPT, JSON.stringify({ ...value, at: Date.now() }))
    else window.sessionStorage.removeItem(KEPT)
  } catch { /* It goes on in memory. */ }
}
function kept(): Turn | null {
  try {
    const found = JSON.parse(window.sessionStorage.getItem(KEPT) ?? 'null') as Turn & { at: number } | null
    if (!found || Date.now() - found.at < KEPT_MS) return found
    keep(null)
    return null
  } catch {
    return null
  }
}

function set(next: Turn | null) {
  turn = next
  wanted = next && changed(changed(next.ahead, next.held), next.asked)
  keep(next && Object.keys({ ...next.held, ...next.asked }).length ? next : null)
  for (const say of listeners) say()
}
const write = (changes: Changes) => window.history.replaceState(null, '', changed(window.location.href, changes))
/** `whole`: as a new page, for one that has only just come. The router would hold back all of it that does not answer yet until the next one is here. */
function go(next: string, step: Step, whole = false) {
  if (isSame(next, window.location.href)) return
  const id = turns += 1
  set({ id, from: window.location.href, ahead: next, step: null, held: {}, asked: {} })
  if (whole) {
    // A page that leaves before it has come whole leaves no step behind: the step is made first. Not with the router's own, which would read the page too.
    if (step) History.prototype.pushState.call(window.history, null, '', next)
    return window.location.replace(next)
  }
  const { pathname, search, hash } = new URL(next)
  unsent = { address: `${pathname}${search}${hash}`, id, step }
  send()
}
function send() {
  // The control that has stood longest: one in a menu or a list goes when that closes, and would not hear that its page has come.
  const [route] = routes
  if (!route || !unsent) return
  const { address, id, step } = unsent
  unsent = null
  // Of a turn that has ended since, the reader has gone elsewhere.
  if (turn?.id === id) route(address, id, step)
}

/** Asks the server for the page of a changed address, now or once the one on its way is drawn. `change` is given the query with all that was chosen so far. `step`: for a choice to go back through. */
export function askInTurn(change: (query: string) => string, step: Step = null): void {
  const now = wanted ?? window.location.href, next = new URL(change(new URL(now).search), now).href
  if (turn) set({ ...turn, step: step ?? turn.step, asked: { ...turn.asked, ...between(now, next) } })
  else go(next, step)
}

/** Writes now, or once no page is on its way. The last write of a name is the one that counts; `drop` is called for one that has no place any more. */
export function writeInTurn(changes: Changes, drop?: () => void): void {
  if (!turn) return write(changes)
  if (drop) for (const name of Object.keys(changes)) drops.set(name, drop)
  set({ ...turn, held: { ...turn.held, ...changes } })
}

function drop() {
  const dropped = [...drops.values()]
  drops.clear()
  set(null)
  for (const one of dropped) one()
}
/** Ends the turn at the address that is here, and lets what waited go on: from its page, or from this one if the other was called off. */
function settle(found: Turn, again: boolean) {
  const here = window.location.href, drawn = isSame(here, found.ahead)
  if (!routes.size || !(drawn || (!again && isSame(here, found.from)))) return drop()
  // A move to a chapter calls off a page that the reader still wants. One that never comes, as an address that leads back here, is not asked for again.
  const lost = !drawn && new URL(here).hash !== new URL(found.from).hash ? between(found.from, found.ahead) : {}
  drops.clear()
  set(null)
  if (Object.keys(found.held).length) write(found.held)
  go(changed(window.location.href, { ...lost, ...found.asked }), found.step, again)
}

/** The address may have changed: the page on its way is drawn, or the reader is on another. The first look of a new page finds what waited in the one before it. */
export function lookAtAddress(): void {
  if (turn) {
    if (!isSame(window.location.href, turn.from)) settle(turn, false)
    return
  }
  const found = kept()
  if (found) settle(found, true)
}
/** The router is done with the page of a turn, whether or not it came. */
export function turnEnded(id: number): void {
  if (turn?.id === id) settle(turn, false)
}

/** The page has something that asks: `route` goes to an address. With the last one gone the reader has left, unless others take its place in the same step, as on a page that is drawn. */
export function takeTurns(route: Going): () => void {
  routes.add(route)
  // After the start of the one that brings it, which would take the turn for one that the router is done with.
  queueMicrotask(send)
  return () => {
    routes.delete(route)
    queueMicrotask(() => { if (!routes.size && turn) drop() })
  }
}
export const wantedAddress = () => wanted
export function onWanted(say: () => void): () => void {
  listeners.add(say)
  return () => listeners.delete(say)
}
