/**
 * The ways of changing one address take turns. A choice that is asked of the server changes the address when its page is drawn; one the
 * browser holds is written at once. One page is on its way at a time: the router does not call off the one before, and when that one fails
 * late it opens the whole page on its address, over whatever was chosen since. So a choice made meanwhile waits, shown as chosen.
 *
 * A request that fails opens its address as a whole new page, and nothing in memory lives through that: what waits is kept in the tab
 * too, and goes on from there. On any other address the reader has gone back, or to another page: what waited is not of it.
 */

/** What a choice changes in the address: null takes the name out. */
type Changes = Readonly<Record<string, string | null>>
type Turn = {
  /** The address that asked, and the one of the page on its way. */
  from: string
  ahead: string
  /** Chosen since: what the browser holds, and what is asked of the server. */
  held: Changes
  asked: Changes
}
type Going = (address: string) => void

const KEPT = 'vesconte:address-turn'
let turn: Turn | null = null
/** The address with all that was chosen, while a page is on its way. */
let wanted: string | null = null
const drops = new Map<string, () => void>(), listeners = new Set<() => void>(), routes = new Set<Going>()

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
    if (value) window.sessionStorage.setItem(KEPT, JSON.stringify(value))
    else window.sessionStorage.removeItem(KEPT)
  } catch { /* It goes on in memory. */ }
}
function kept(): Turn | null {
  try {
    return JSON.parse(window.sessionStorage.getItem(KEPT) ?? 'null') as Turn | null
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
function go(next: string, whole = false) {
  if (next === window.location.href) return
  set({ from: window.location.href, ahead: next, held: {}, asked: {} })
  if (whole) return window.location.replace(next)
  const { pathname, search, hash } = new URL(next)
  ;[...routes].at(-1)?.(`${pathname}${search}${hash}`)
}

/** Asks the server for the page of a changed address, now or once the one on its way is drawn. `change` is given the query with all that was chosen so far. */
export function askInTurn(change: (query: string) => string): void {
  const now = wanted ?? window.location.href, next = new URL(change(new URL(now).search), now).href
  if (turn) set({ ...turn, asked: { ...turn.asked, ...between(now, next) } })
  else go(next)
}

/** Writes now, or once no page is on its way. The last write of a name is the one that counts; `drop` is called for one that has no place any more. */
export function writeInTurn(changes: Changes, drop?: () => void): void {
  if (!turn) return write(changes)
  if (drop) for (const name of Object.keys(changes)) drops.set(name, drop)
  set({ ...turn, held: { ...turn.held, ...changes } })
}

/** The address may have changed: the page on its way is drawn, or never will be. The first look of a new page finds what waited in the one before it. */
export function lookAtAddress(): void {
  const here = window.location.href
  if (turn?.from === here) return
  const again = !turn, found = turn ?? kept(), dropped = [...drops.values()]
  if (!found) return
  drops.clear()
  set(null)
  if (found.ahead !== here) return dropped.forEach((drop) => drop())
  if (Object.keys(found.held).length) write(found.held)
  go(changed(window.location.href, found.asked), again)
}

/** The page has something that asks: `route` goes to an address. With the last one gone the reader has left, unless the page on its way is what took its place. */
export function takeTurns(route: Going): () => void {
  routes.add(route)
  return () => {
    routes.delete(route)
    if (!routes.size && turn && turn.ahead !== window.location.href) { drops.clear(); set(null) }
  }
}
export const wantedAddress = () => wanted
export function onWanted(say: () => void): () => void {
  listeners.add(say)
  return () => listeners.delete(say)
}
