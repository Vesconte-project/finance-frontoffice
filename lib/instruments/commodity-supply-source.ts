import 'server-only'
import { cache } from 'react'
import { reading } from './ask'
import type { Supply } from './commodity-supply'
import { readSupply } from './commodity-supply-reader'

/**
 * What the world makes, uses, stores and trades of a commodity. Null where there is none, from a backend that does not
 * know the question, and when it did not come: its blocks then keep saying what they will show. A failure is told to the log.
 */
export const supplyOf = cache(async (id: string): Promise<Supply | null> => {
  const came = await reading('supply', id, 'supply', readSupply)
  if (came.state !== 'ready') console.error('[supply]', `${id} did not come: ${came.state}`)
  return came.state === 'ready' ? came.data : null
})
