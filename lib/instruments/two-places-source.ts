import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { currencyUsers } from './currency-source'
import { listedOfKind } from './listed-funds'
import type { YieldStudy } from './rates'
import { bankIfAny, yieldStudy } from './rates-source'
import { tiesOf } from './ties-source'
import { twoPlaces, type Place, type TwoPlaces } from './two-places'

/**
 * Finds the central bank of a currency by the ties the backend says, and reads the two that a page sets side by side. A
 * currency is tied to the countries that use it, and a country to its bank: some of those that share one have no tie to it.
 */
type Tied = { bank: string; /** The page of the country's bonds, if it has one. */ yields: string | null }

/** What a currency was found tied to does not change in a day: it stays in this server's memory for an hour, and one tied to no bank is asked again. */
const FRESH_MS = 60 * 60_000
const held = new Map<string, Tied & { at: number }>()
/** For tests: a server that has just started. */
export const forgetTies = () => held.clear()

const tiedTo = cache(async (currency: string): Promise<Answer<Tied | null>> => {
  const known = held.get(currency)
  if (known && Date.now() - known.at < FRESH_MS) return ready(known)
  const users = await currencyUsers(currency)
  if (users.state !== 'ready') return users
  let failed: Answer<never> | null = null
  for (const { id } of users.data) {
    const ties = await tiesOf(id)
    if (ties.state === 'limit') return ties
    if (ties.state !== 'ready') { failed ??= ties; continue }
    const of = (kind: string) => ties.data.links.find(({ key }) => key.startsWith(`${kind}:`))?.key ?? null, bank = of('central-bank')
    if (!bank) continue
    const found = { bank, yields: of('yields') }
    held.set(currency, { ...found, at: Date.now() })
    return ready(found)
  }
  return failed ?? ready(null)
})

type Side = { place: Place; yields: string | null }
async function sideOf(id: string, code: string): Promise<Answer<Side | null>> {
  const tied = await tiedTo(id)
  if (tied.state !== 'ready' || !tied.data) return tied as Answer<null>
  const bank = await bankIfAny(tied.data.bank)
  return bank.state === 'ready' ? ready(bank.data && { place: { code, bank: bank.data }, yields: tied.data.yields }) : bank
}

/** The rates of two currencies, by their codes. Null where one of the two has no central bank here. */
export const ratesOfTwo = cache(async (own: string | null, other: string): Promise<Answer<TwoPlaces | null>> => {
  const all = await listedOfKind('currency')
  if (!all || own === null) return { state: 'failed' }
  const ids = [own, other].map((code) => all.find((one) => one.code === code)?.id)
  if (!ids[0] || !ids[1]) return ready(null)
  const [one, two] = await Promise.all([sideOf(ids[0], own), sideOf(ids[1], other)])
  if ([one, two].some((side) => side.state === 'ready' && !side.data)) return ready(null)
  if (one.state !== 'ready') return one
  if (two.state !== 'ready') return two
  const sides = [one.data!, two.data!]
  return ready(twoPlaces(sides[0].place, sides[1].place, await gapBetween(sides)))
})

/** Only two yields that do not count a year alike need their gap worked out: it is on the page of the bonds of one of the two. */
async function gapBetween(sides: readonly Side[]): Promise<YieldStudy | null> {
  const [own, other] = sides.map(({ place }) => place.bank.bonds)
  if (!own || !other || (own.counted !== null && own.counted === other.counted)) return null
  for (const { yields } of sides) {
    const curve = yields ? await yieldStudy(yields, null) : null
    if (curve?.state === 'ready' && curve.data.gap) return curve.data
  }
  return null
}
