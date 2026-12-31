import { INSTRUMENT_KINDS, type InstrumentKind } from '../../../lib/instruments/kinds'

const KNOWN = new Map<string, () => Promise<unknown>>()

/** The tab the page was opened on: the end of its address, or the first one. A ticker can be a company, which has none of a fund's. */
const isOpened = (kind: InstrumentKind, key: string) => {
  const [, place, , tab = 'overview'] = typeof window === 'undefined' ? [] : window.location.pathname.split('/')
  return kind !== 'fund' && tab === key && `/${place}` === INSTRUMENT_KINDS[kind].basePath
}

/**
 * Remembers how a block of a tab is fetched, and gives it back for `dynamic()`: that is how the code of the tab is fetched ahead too.
 * The `import()` is the same one, because another of the same file is packed anew and the reader would be sent the tab twice.
 *
 * The tab the page was opened on is fetched here, with the first scripts of the page. React asks for it only when it comes to
 * it, and until then what the reader sees would not answer them.
 */
export function ofTab<Block>(kind: InstrumentKind, key: string, fetch: () => Promise<Block>): () => Promise<Block> {
  const first = !KNOWN.has(`${kind}/${key}`)
  KNOWN.set(`${kind}/${key}`, fetch)
  if (first && isOpened(kind, key)) fetchTab(kind, key)
  return fetch
}

/** Fetches the code of a tab the reader is about to open. One that does not come is asked for again when the tab is drawn. */
export function fetchTab(kind: InstrumentKind, key: string): void {
  void KNOWN.get(`${kind}/${key}`)?.().catch(() => undefined)
}
