import { INSTRUMENT_KINDS, type InstrumentKind } from '../../../lib/instruments/kinds'
import { onNavigation } from '../../../lib/navigation-start'

/** Milliseconds until a file that did not come is asked for again, and the longest that grows to. */
const AGAIN = 1_000, LONGEST = 8_000

/** The blocks of a tab, by what fetches each: all of them are in one file. */
const KNOWN = new Map<string, (() => Promise<unknown>)[]>()

/** What is here already, in the shape `dynamic()` asks for: React then draws it at once, and does not leave the tab to come back to it. */
function here<Value>(value: Value) {
  return { then: (next: (value: Value) => unknown) => here(next(value)) } as unknown as Promise<Value>
}

/** The tab that the address of an instrument is of: the end of it, or the first one. */
export const openedTab = (pathname: string) => pathname.split('/')[3] ?? 'overview'
/** False of a fund: its address is a ticker, which can be a company, and a company has no tab of a fund. */
const isOpened = (kind: InstrumentKind, key: string) => typeof window !== 'undefined' && kind !== 'fund' && window.location.pathname.startsWith(`${INSTRUMENT_KINDS[kind].basePath}/`) && openedTab(window.location.pathname) === key

/** Ends the wait of each block that waits for its code now. */
const WAITING = new Set<() => void>()
/** What the server sent of the tab is no longer on view, or no longer what the reader asks for: from here on code that does not come is said not to. */
let gone = false
export function serverTabGone(): void {
  gone = true
  for (const end of WAITING) end()
}
// Another choice for the same tab: the page that answers it waits for the code too, and the reader would wait for it without a word.
if (typeof window !== 'undefined') onNavigation((to) => { if (new URL(to, window.location.href).pathname === window.location.pathname) serverTabGone() })

/**
 * The code of a block, asked for twice before it is said not to come. That of the tab the page was `opened` on is asked for as
 * long as what the server sent is there to read: a failure would take it away. Once the reader has been at another tab, this one
 * has only its loading to show (`InstrumentLoading` calls `serverTabGone`).
 */
async function fetched<Block>(fetch: () => Promise<Block>, opened: boolean): Promise<Block> {
  for (let wait = AGAIN, asked = 1; ; wait = Math.min(wait * 2, LONGEST), asked += 1) {
    try { return await fetch() } catch (error) {
      if (asked > 1 && (gone || !opened)) throw error
      await new Promise<void>((next) => {
        const end = () => { WAITING.delete(end); clearTimeout(timer); next() }, timer = setTimeout(end, wait)
        WAITING.add(end)
      })
    }
  }
}

/**
 * Remembers how a block of a tab is fetched, and gives it back for `dynamic()`: that is how the code of the tab is fetched ahead too.
 * The `import()` is the same one, because another of the same file is packed anew and the reader would be sent the tab twice.
 *
 * The tab the page was opened on is fetched here, with the first scripts of the page. React asks for it only when it comes to
 * it, and until then what the reader sees would not answer them.
 */
export function ofTab<Block>(kind: InstrumentKind, key: string, fetch: () => Promise<Block>): () => Promise<Block> {
  const tab = `${kind}/${key}`, blocks = KNOWN.get(tab) ?? []
  const opened = isOpened(kind, key)
  let came: { block: Block } | null = null, coming: Promise<Block> | null = null
  const ask = () => (came ? here(came.block) : coming ??= fetched(fetch, opened).then((block) => { came = { block }; return block }).finally(() => { coming = null }))
  KNOWN.set(tab, [...blocks, ask])
  if (opened) void ask().catch(() => undefined)
  return ask
}

/** Fetches the code of a tab the reader is about to open. One that does not come is asked for again when the tab is drawn. */
export function fetchTab(kind: InstrumentKind, key: string): void {
  for (const ask of KNOWN.get(`${kind}/${key}`) ?? []) Promise.resolve(ask()).catch(() => undefined)
}
