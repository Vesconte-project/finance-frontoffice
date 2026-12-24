import type { PlaceId } from './week'

/** The place the reader has just asked for in the row, until its sheet is there. */
let asked: PlaceId | null = null

export const ask = (place: PlaceId) => { asked = place }

export function answered(place: PlaceId): boolean {
  if (asked !== place) return false
  asked = null
  return true
}
