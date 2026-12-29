import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, unlessUnknown, withPending } from './ask'
import type { BondFunds } from './bond-funds'
import { readBondFunds, type BondKind } from './bond-funds-reader'

/** The funds that hold the bonds of a page. Null while there are too few, and from a backend that does not know the question. */
export const bondFunds = cache(async (kind: BondKind, id: string): Promise<Answer<BondFunds | null>> => {
  const read = () => ask(id, 'related', `backend.${kind}.funds`)
  const came = await answered(kind, async () => {
    const sent = await read().catch(unlessUnknown)
    return sent === null ? null : readBondFunds(await withPending(sent, read), id, kind)
  })
  // Still not worked out after it was asked for twice: the reader can ask again.
  return came.state === 'ready' && came.data && 'none' in came.data && came.data.none === 'pending' ? { state: 'failed' } : came
})
