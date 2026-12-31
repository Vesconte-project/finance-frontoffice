/**
 * The ways of changing one address take turns. A choice that is asked of the server changes the address when its page is drawn; one the
 * browser holds is written at once. A choice made while a page is on its way starts from the address of that page, and one the browser
 * holds waits for it: written before, it would call the page off, and its choice with it.
 */
let coming = 0
/** The address of the page that is on its way. */
let ahead: string | null = null
const waiting = new Map<string, { from: string; write: () => void; drop: () => void }>()

/** A page of this address is asked for. Returns what says that it is drawn, or will not be. */
export function pageAsked(): () => void {
  let done = false
  coming += 1
  return () => {
    if (done) return
    done = true
    coming -= 1
    if (coming) return
    const here = window.location.href, writes = [...waiting.values()], drawn = here === ahead
    ahead = null
    waiting.clear()
    // On any other address the reader has gone back, or to another page: what waited is not of it.
    for (const { from, write, drop } of writes) (drawn || here === from ? write : drop)()
  }
}

/** The address that changes the one on its way, or the one that is here, and is then the one on its way. */
export function nextAddress(change: (query: string) => string): string {
  const here = window.location.href, next = change(new URL(ahead ?? here).search)
  ahead = new URL(next, here).href
  return next
}

/** Writes now, or once no page is on its way. The last write of a name is the one that counts; `drop` is called for one that has no place any more. */
export function writeInTurn(name: string, write: () => void, drop: () => void = () => undefined): void {
  if (coming) waiting.set(name, { from: window.location.href, write, drop })
  else write()
}
