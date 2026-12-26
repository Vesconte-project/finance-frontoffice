import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { fundInMoneys, type FundInMoneys } from './fund-in-moneys'
import { fundMoves } from './fund-source'
import { listedFund } from './listed-funds'

/** The fund every currency's page is read with, and the currency it trades in. */
const FUND = { symbol: 'SPY', traded: 'USD' }

/** One answer has the currency it is asked in and the largest others; a second one is asked for only where the first lacks one of the two. */
export const fundInTwo = cache(async (own: string | null, other: string): Promise<Answer<(FundInMoneys & { fund: string }) | null>> => {
  // Its code comes from the search list, which did not.
  if (own === null) return { state: 'failed' }
  const { symbol, traded } = FUND, pair = [own, other] as const, asked = pair.filter((code) => code !== traded), answers = []
  for (const code of asked) {
    const came = await fundMoves(symbol, code, traded)
    if (came.state !== 'ready') return came
    answers.push(came.data)
    const found = fundInMoneys(answers, traded, pair)
    if (found) return ready({ ...found, fund: (await listedFund(symbol))?.name ?? symbol })
  }
  return ready(null)
})
