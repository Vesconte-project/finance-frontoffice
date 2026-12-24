/** The five places, in the order they take their weeks, each with the company it belongs to. */
export const PLACES = [
  { id: 'apple-park', name: 'Apple Park', symbol: 'AAPL', company: 'Apple' },
  { id: 'tehachapi-loop', name: 'Tehachapi Loop', symbol: 'UNP', company: 'Union Pacific' },
  // With its state: on its own, Bagdad would be read as the capital of Iraq.
  { id: 'bagdad-mine', name: 'Bagdad mine, Arizona', symbol: 'FCX', company: 'Freeport-McMoRan' },
  { id: 'swatch-roof', name: 'Swatch roof', symbol: 'UHR.SW', company: 'The Swatch Group' },
  { id: 'rotterdam-refinery', name: 'Rotterdam refinery', symbol: 'BP', company: 'BP' },
] as const

export type PlaceId = (typeof PLACES)[number]['id']

/**
 * Monday, December 14, 2026: a week of Apple Park. Apple Park is also what the page about one company opens with, so the
 * atlas begins with the week after it, at the Tehachapi Loop, and comes to Apple Park last. The site's days are UTC days
 * (`lib/format-date.ts`), so every week has the same length.
 */
const FIRST = Date.UTC(2026, 11, 14)
const WEEK = 7 * 24 * 60 * 60 * 1000

/** The place of the week. It changes on Mondays; the rest keeps the turns right for days before the first, too. */
export function placeOfTheWeek(at: Date): PlaceId {
  const week = Math.floor((at.getTime() - FIRST) / WEEK)
  return PLACES[((week % PLACES.length) + PLACES.length) % PLACES.length].id
}

/** What `?place=` asks for, or null. A route that shows `Places` reads it: `placeFrom(place) ?? placeOfTheWeek(at)`. */
export function placeFrom(value: unknown): PlaceId | null {
  return PLACES.find(({ id }) => id === value)?.id ?? null
}
