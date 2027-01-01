import 'server-only'
import { cache } from 'react'
import { ask, reading } from './ask'
import { linesOf, openingOf, type National, type NationalLines } from './commodity-national'
import { readNational } from './commodity-national-reader'
import type { Supply } from './commodity-supply'
import { readSupply } from './commodity-supply-reader'
import { apart } from './contract'

/** One answer has the years of the world and the weeks of one country. What is wrong in one of them leaves the other. */
const answerOf = cache((id: string) => reading('supply', id, 'supply', (payload) => ({ supply: apart('supply', () => readSupply(payload, id)), national: apart('supply', () => readNational(payload)) })))

/**
 * Each is null where there is none, from a backend that does not know the question, and when it did not come: its blocks
 * then keep saying what they will show. A failure is told to the log.
 */
async function partOf<K extends 'supply' | 'national'>(id: string, part: K) {
  const came = await answerOf(id), own = came.state === 'ready' ? came.data?.[part] ?? null : came
  if (own && own.state !== 'ready') console.error('[supply]', `${id} did not come: ${own.state}`)
  return own?.state === 'ready' ? own.data as (K extends 'supply' ? Supply : National) | null : null
}
/** What the world makes, uses, stores and trades of a commodity. */
export const supplyOf = cache((id: string): Promise<Supply | null> => partOf(id, 'supply'))
/** What one country keeps, makes and uses of it, by week and by month, without the long lines: the page reads those once it is open. */
export const nationalOf = cache(async (id: string): Promise<National | null> => { const own = await partOf(id, 'national'); return own && openingOf(own) })
/** And those. */
export const nationalLines = async (id: string, part: 'stocks' | 'flows'): Promise<NationalLines> => {
  const own = readNational(await ask(id, 'supply', 'backend.supply.national'))
  if (!own) throw new Error('The backend has no weeks of one country')
  return linesOf(own, part)
}
