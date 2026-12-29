import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { reading, unsupportedMoney } from './ask'
import { readConsumerPrices, readInflationPart } from './consumer-prices-reader'
import { readOwners } from './owners-reader'

/**
 * The lines of `/study` that no page opens on, each asked for by its name. Ready with null where there is none, from a
 * backend that does not know the line, and when it did not come: its block then keeps saying what it will show. A failure
 * is told to the log.
 */
const lineOf = <T,>(line: string, read: (payload: unknown, id: string) => T | null) => cache(async (id: string, known: string | null = null): Promise<Answer<T | null>> => {
  const came = await reading('study', id, `study?line=${line}${known ? `&known_on=${encodeURIComponent(known)}` : ''}`, read, { none: unsupportedMoney })
  if (came.state !== 'ready') console.error('[study]', `${line} of ${id} did not come: ${came.state}`)
  return came.state === 'ready' ? came : ready(null)
})

/** Who holds the listed shares of a country's companies, on the past day `known` when there is one. */
export const ownersOf = lineOf('listed_shares', readOwners)
/** What the goods of a commodity added to the inflation of the euro area. */
export const inflationPartOf = lineOf('inflation_part_euro_area', readInflationPart)
/** What shops in the euro area charge for them, beside the price on the market. */
export const consumerPricesOf = lineOf('consumer_prices_euro_area', readConsumerPrices)
