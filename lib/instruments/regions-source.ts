import 'server-only'
import { cache } from 'react'
import type { Answer } from './answer'
import { answered, ask, notFound, unsupportedMoney } from './ask'
import { NOT_YET, type Known } from './country-figures'
import { knownOn, onDay } from './country-figures-source'
import { ranked, type PlaceFigure, type PlaceLine, type PlacesView, type RegionsOpening } from './regions'
import { readOpening, readPlaceLine, readPlaces } from './regions-reader'

const placesAnswer = (id: string, figure: PlaceFigure | null, known: string | null) => {
  const asked = [...(figure ? [`figure=${figure}`] : []), ...(known ? [`known_on=${encodeURIComponent(known)}`] : [])].join('&')
  return ask(id, `places${asked ? `?${asked}` : ''}`, 'backend.country.places')
}
/** Asks for the regions of a country, on the past day `known` when there is one: a measure of all of them, and the line of one. */
export const placesBy = async (id: string, figure: PlaceFigure, known: string | null): Promise<Known<PlacesView>> => readPlaces(await placesAnswer(id, figure, known), id)
export const placeLine = async (id: string, place: string, figure: PlaceFigure, known: string | null): Promise<PlaceLine> =>
  readPlaceLine(await ask(id, `study?place=${place}&line=${figure}${knownOn(known)}`, 'backend.country.place'), id, place, figure)

/** The first measure that has figures. The ones before it are left out of the choice. */
async function firstPlaces(id: string, known: string | null): Promise<Known<PlacesView>> {
  const { view, next } = readOpening(await placesAnswer(id, null, known), id)
  if (view !== null) return view
  for (const [at, figure] of next.entries()) {
    const own = await placesBy(id, figure, known)
    if (own !== null) return own === NOT_YET ? own : { ...own, figures: own.figures.filter((one) => next.indexOf(one) >= at) }
  }
  return null
}

/** What the block opens on. A backend that does not know the question has it as a country without regions has: still to come. */
export const countryRegions = cache((id: string, known: string | null): Promise<Answer<Known<RegionsOpening>>> => onDay<Known<RegionsOpening>>('regions', known, async () => {
  const view = await firstPlaces(id, known).catch((error): typeof NOT_YET => { if (unsupportedMoney(error) || (known === null && notFound(error))) return NOT_YET; throw error })
  if (view === null) return null
  if (view === NOT_YET) return NOT_YET
  return { view, line: await answered('regions', () => placeLine(id, ranked(view.places)[0].id, view.figure, known)) }
}))
