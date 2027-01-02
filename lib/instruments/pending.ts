import { isPending, object, type Raw } from './contract'

/**
 * An answer that says a part of it is `pending` is asked for a second time, and the second one can have lost what the first one had.
 * Each part is then taken from the answer that has it.
 */

const partsOf = (raw: Raw): readonly string[] => (Array.isArray(raw.pending) ? raw.pending as string[] : [])
type Row = Raw & { instrument?: { id?: unknown } }
const rowsIn = (value: unknown): readonly Row[] => (Array.isArray(value) ? value as Row[] : [])

/** The sizes of `from` in the rows of `list`, and at its end the rows that are there for their size alone. */
function sized(list: unknown, from: unknown, others: boolean): Row[] {
  const sizes = new Map(rowsIn(from).flatMap((row) => (row.netAssets === undefined ? [] : [[row.instrument?.id, row] as const]))), here = rowsIn(list), has = new Set(here.map((row) => row.instrument?.id))
  return [
    ...here.map((row) => { const other = sizes.get(row.instrument?.id); return other ? { ...row, netAssets: other.netAssets } : row }),
    ...(others ? [...sizes].flatMap(([id, { instrument, netAssets }]) => (has.has(id) ? [] : [{ instrument, netAssets } as Row])) : []),
  ]
}

/** The parts that can be put in another answer. Any other one is what the rows of its answer are made of, and that answer is then the one that is kept. */
const MOVED: Readonly<Record<string, (to: Raw, from: Raw) => Raw>> = {
  holders: (to, { holders }) => ({ ...to, holders }),
  net_assets: (to, from) => ({
    ...to,
    // The funds of a coin come by their size, and at most so many: the whole list goes with it.
    ...(from.funds === undefined ? {} : { funds: from.funds, noFunds: from.noFunds }),
    ...(from.netAssets === undefined ? {} : { netAssets: from.netAssets }),
    ...(to.peers === undefined ? {} : { peers: sized(to.peers, from.peers, false) }),
    ...(to.compared === undefined ? {} : { compared: sized(to.compared, from.compared, true) }),
  }),
}

/** The second answer, with what only the first one has. */
export function bestOf(first: unknown, second: unknown): unknown {
  const before = object(first, 'answer'), after = object(second, 'answer'), lost = partsOf(after).filter((part) => !isPending(before, part))
  if (!lost.length) return second
  const [kept, other] = lost.every((part) => Object.hasOwn(MOVED, part)) ? [after, before] : [before, after]
  const moved = partsOf(kept).filter((part) => Object.hasOwn(MOVED, part) && !isPending(other, part))
  return { ...moved.reduce((best, part) => MOVED[part](best, other), kept), pending: partsOf(kept).filter((part) => !moved.includes(part)) }
}
