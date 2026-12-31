import { INSTRUMENT_KINDS, type InstrumentKind } from '../../../lib/instruments/kinds'

/** The blocks of a tab, by what fetches each: all of them are in one file. */
const KNOWN = new Map<string, (() => Promise<unknown>)[]>()

/** What is here already, in the shape `dynamic()` asks for: React then draws it at once, and does not leave the tab to come back to it. */
function here<Value>(value: Value) {
  return { then: (next: (value: Value) => unknown) => here(next(value)) } as unknown as Promise<Value>
}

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
  const tab = `${kind}/${key}`, blocks = KNOWN.get(tab) ?? []
  let came: { block: Block } | null = null
  const ask = () => (came ? here(came.block) : fetch().then((block) => { came = { block }; return block }))
  KNOWN.set(tab, [...blocks, ask])
  if (isOpened(kind, key)) void ask().catch(() => undefined)
  return ask
}

/** Fetches the code of a tab the reader is about to open. One that does not come is asked for again when the tab is drawn. */
export function fetchTab(kind: InstrumentKind, key: string): void {
  for (const ask of KNOWN.get(`${kind}/${key}`) ?? []) Promise.resolve(ask()).catch(() => undefined)
}
