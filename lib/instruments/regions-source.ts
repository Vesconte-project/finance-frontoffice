import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, notFound, unsupportedMoney } from './ask'
import { NOT_YET, type Known } from './country-figures'
import { knownOn, onDay } from './country-figures-source'
import { ranked, type PlaceFigure, type PlaceLine, type PlacesView, type RegionsOpening } from './regions'
import { readPlaceLine, readPlaces } from './regions-reader'

/** Asks for the regions of a country, on the past day `known` when there is one: a measure of all of them, and the line of one. */
export const placesBy = async (id: string, figure: PlaceFigure | null, known: string | null): Promise<Known<PlacesView>> => {
  const asked = [...(figure ? [`figure=${figure}`] : []), ...(known ? [`known_on=${encodeURIComponent(known)}`] : [])].join('&')
  return readPlaces(await ask(id, `places${asked ? `?${asked}` : ''}`, 'backend.country.places'), id)
}
export const placeLine = async (id: string, place: string, figure: PlaceFigure, known: string | null): Promise<PlaceLine> =>
  readPlaceLine(await ask(id, `study?place=${place}&line=${figure}${knownOn(known)}`, 'backend.country.place'), id, place, figure)

/** What the block opens on. A backend that does not know the question has it as a country without regions has: still to come. */
export const countryRegions = cache((id: string, known: string | null): Promise<Answer<Known<RegionsOpening>>> => onDay<Known<RegionsOpening>>('regions', known, async () => {
  const view = await placesBy(id, null, known).catch((error): typeof NOT_YET => { if (unsupportedMoney(error) || (known === null && notFound(error))) return NOT_YET; throw error })
  if (view === null) return null
  if (view === NOT_YET) return NOT_YET
  return { view, line: await answered('regions', () => placeLine(id, ranked(view.places)[0].id, view.figure, known)) }
}))
