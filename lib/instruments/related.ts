import type { InstrumentKind } from './kinds'
import type { Connection } from './view'

/** The side of the orbit for what moves the other way: one sector, whatever the kind. */
export const AGAINST = 'against'
export type RelatedSector = { key: InstrumentKind | typeof AGAINST; items: readonly Connection[] }

const strongest = (items: readonly Connection[]) => [...items].sort((a, b) => Math.abs(b.tie!) - Math.abs(a.tie!))

/**
 * The sectors of a "Related" orbit: what moves with the instrument by kind, the fullest first,
 * and what moves against it last. A connection whose tie is not measured is left out.
 */
export function relatedSectors(connections: readonly Connection[]): readonly RelatedSector[] {
  const tied = connections.filter((item) => item.tie), together = tied.filter((item) => item.tie! > 0), against = tied.filter((item) => item.tie! < 0)
  const kinds = [...new Set(together.map((item) => item.kind))].map((key): RelatedSector => ({ key, items: strongest(together.filter((item) => item.kind === key)) }))
  return [...kinds.sort((a, b) => b.items.length - a.items.length || b.items[0].tie! - a.items[0].tie!), ...(against.length ? [{ key: AGAINST, items: strongest(against) } as const] : [])]
}
