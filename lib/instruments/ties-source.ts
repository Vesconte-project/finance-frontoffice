import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { reading } from './ask'
import type { CountryLinks } from './countries'
import { readCountryLinks } from './country-reader'

/** What an instrument of any kind is tied to. A backend that knows of none, this read included, is no failure: there is no tie to draw. */
export const tiesOf = cache(async (id: string): Promise<Answer<CountryLinks>> => {
  const came = await reading(id.split(':')[0], id, 'links', readCountryLinks)
  return came.state === 'ready' ? { ...came, data: came.data ?? { links: [] } } : came
})
