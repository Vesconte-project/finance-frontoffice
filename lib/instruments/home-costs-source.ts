import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, notFound, unsupportedMoney } from './ask'
import { NOT_YET, type Known } from './country-figures'
import type { HomeCosts } from './home-costs'
import { readHomeCosts } from './home-costs-reader'
import { homePrices } from './property-source'

/**
 * What buying, renting and letting a home begin with in a country, on the past day `known` when there is one. `NOT_YET` where the
 * backend does not know the question or the country has no home prices: both chapters then keep saying what they will show.
 */
export const homeCosts = cache(async (id: string, known: string | null): Promise<Answer<Known<HomeCosts>>> => {
  let unknown = false
  const came = await answered<Known<HomeCosts>>('home-costs', async () => {
    try {
      return readHomeCosts(await ask(id, `home-costs${known ? `?known_on=${encodeURIComponent(known)}` : ''}`, 'backend.country.home-costs'), id) ?? NOT_YET
    } catch (error) {
      if (!notFound(error) && !unsupportedMoney(error)) throw error
      unknown = notFound(error)
      return NOT_YET
    }
  })
  // A day before the first figures has no home prices either, and the tab says that once.
  return unknown && known && (await homePrices(id, known)).state === 'unkept' ? { state: 'unkept', day: known } : came
})
