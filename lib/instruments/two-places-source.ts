import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import type { CountryLinks } from './countries'
import { listedOfKind } from './listed-funds'
import type { YieldStudy } from './rates'
import { bankIfAny, yieldStudy } from './rates-source'
import { tiesOf } from './ties-source'
import { twoPlaces, type Place, type TwoPlaces } from './two-places'

/** Reads the rates that a page sets side by side. A currency is tied to what is of its place: its central bank and the page of its bonds are both in one answer. */
const ofKind = (links: CountryLinks['links'], kind: string) => links.flatMap(({ key }) => (key.startsWith(`${kind}:`) ? [key] : []))
type Tied = { /** Null where the currency has no bank here, or more than one. */ bank: string | null; yields: readonly string[] }
const tiedTo = async (currency: string): Promise<Answer<Tied>> => {
  const ties = await tiesOf(currency)
  if (ties.state !== 'ready') return ties
  const [bank = null, ...others] = ofKind(ties.data.links, 'central-bank')
  return ready({ bank: others.length ? null : bank, yields: ofKind(ties.data.links, 'yields') })
}

type Side = { place: Place; bank: string; yields: readonly string[] }
async function sideOf(id: string, code: string): Promise<Answer<Side | null>> {
  const tied = await tiedTo(id)
  if (tied.state !== 'ready') return tied
  const { bank: of, yields } = tied.data
  if (!of) return ready(null)
  const bank = await bankIfAny(of)
  return bank.state === 'ready' ? ready(bank.data && { place: { code, bank: bank.data }, bank: of, yields }) : bank
}
/** The page of its bonds. Where its currency has several, the one of the bank's own place, or none. */
async function bondsOf({ bank, yields }: Side): Promise<string | null> {
  if (yields.length < 2) return yields[0] ?? null
  const ties = await tiesOf(bank), own = ties.state === 'ready' ? ofKind(ties.data.links, 'yields').filter((one) => yields.includes(one)) : []
  return own.length === 1 ? own[0] : null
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

/** Only two yields that do not count a year alike need their gap worked out: it is on the page of the other bonds, and only ever to the euro area's. */
async function gapBetween(sides: readonly Side[]): Promise<YieldStudy | null> {
  const [own, other] = sides.map(({ place }) => place.bank.bonds), side = sides.find(({ place }) => place.code !== 'EUR')
  if (!own || !other || !side || (own.counted !== null && own.counted === other.counted) || !sides.some(({ place }) => place.code === 'EUR')) return null
  const bonds = await bondsOf(side), curve = bonds ? await yieldStudy(bonds, null) : null
  return curve?.state === 'ready' && curve.data.gap ? curve.data : null
}
