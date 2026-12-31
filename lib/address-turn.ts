/**
 * Two ways of changing one address take turns. A choice that is asked of the server changes the address when its page is drawn; one the
 * browser holds is written at once. Written while a page is on its way, that would call the page off, and its choice with it: it waits.
 */
let coming = 0
const waiting = new Map<string, () => void>()

/** A page of this address was asked for. Returns what says that it is drawn, or will not be. */
export function pageAsked(): () => void {
  let done = false
  coming += 1
  return () => {
    if (done) return
    done = true
    coming -= 1
    if (coming) return
    const writes = [...waiting.values()]
    waiting.clear()
    for (const write of writes) write()
  }
}

/** Writes now, or once no page is on its way. The last write of a name is the one that counts, and none is made on a page the reader has left for another. */
export function writeInTurn(name: string, write: () => void): void {
  if (!coming) return write()
  const { pathname } = window.location
  waiting.set(name, () => { if (window.location.pathname === pathname) write() })
}
