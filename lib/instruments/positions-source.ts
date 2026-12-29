import 'server-only'
import { cache } from 'react'
import { BackendDataError } from '../backend'
import type { Answer } from './answer'
import { answered, ask, notFound } from './ask'
import type { InstrumentKind } from './kinds'
import type { Positions } from './positions'
import { readPositions } from './positions-reader'

/** The bonds of a government have futures of some maturities, and not of each. */
const noSuchLine = (error: unknown) => error instanceof BackendDataError && error.status === 422

/** Who holds which side of the futures of any instrument. Ready with null for one whose futures nobody reports on. */
export const positionsOf = cache((id: string, line = 'positions'): Promise<Answer<Positions | null>> => {
  const kind = id.split(':')[0] as InstrumentKind
  return answered(kind, async () => {
    try { return readPositions(await ask(id, `study?line=${line}`, `backend.${kind}.positions`), id, kind) } catch (error) { if (notFound(error) || noSuchLine(error)) return null; throw error }
  })
})
