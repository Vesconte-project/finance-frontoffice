import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, reading, unsupportedMoney } from './ask'
import { refuse } from './contract'
import { countryOf } from './ties-source'
import type { BondsRelated, CountryGap } from './yield-gap'
import { LINE, readBondsRelated, readCountryGap } from './yield-gap-reader'

/** One government's yield less another's, both by the id of their country. Null from a backend without the question. Errors go out as they came. */
export const countryGap = async (id: string, against: string): Promise<CountryGap | null> => readCountryGap(await ask(id, `study?line=${LINE}&against=${encodeURIComponent(against)}`, 'backend.country.gap'), id, against)

/** The same for a page, which asks only for countries that the backend can compare. */
export const gapAnswer = (id: string, against: string): Promise<Answer<CountryGap>> => answered('country', async () => (await countryGap(id, against)) ?? refuse('against'))

/** The countries whose yields moved most like those of a page of bonds. Null for bonds that several countries share, and from a backend without the question. */
export const bondsRelated = cache(async (id: string): Promise<Answer<BondsRelated | null>> => {
  const country = await countryOf(id)
  return country ? reading('country', country, `related?line=${LINE}`, readBondsRelated, { none: unsupportedMoney }) : { state: 'ready', data: null }
})
