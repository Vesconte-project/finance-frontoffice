import type { InstrumentKind } from '@/lib/instruments/kinds'

const KNOWN = new Map<string, () => Promise<unknown>>()

/**
 * Remembers how a block of a tab is fetched, and gives it back for `dynamic()`: that is how the code of the tab is fetched ahead too.
 * The `import()` is the same one, because another of the same file is packed anew and the reader would be sent the tab twice.
 */
export function ofTab<Block>(kind: InstrumentKind, key: string, fetch: () => Promise<Block>): () => Promise<Block> {
  KNOWN.set(`${kind}/${key}`, fetch)
  return fetch
}

/** Fetches the code of a tab the reader is about to open. One that does not come is asked for again when the tab is drawn. */
export function fetchTab(kind: InstrumentKind, key: string): void {
  void KNOWN.get(`${kind}/${key}`)?.().catch(() => undefined)
}
