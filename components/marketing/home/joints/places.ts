import type { Circle } from './flight'

/**
 * The plates a point of the field can become, known by the names of their files, so that the sections say nothing about
 * it. A circle is counted from the top and the middle of the plate, in the units the plate was cut in: `wide` for the cut
 * of a wide screen, `narrow` for the others, which show less or more of the same drawing. A place whose plate is cut
 * again needs its circle here changed with it.
 */
type Place = {
  /** The name of the file up to its cut. */
  file: string
  /** What the field writes beside the point: a company's symbol. */
  mark: string
  wide: Circle
  narrow: Circle
}

/** How many units each cut is wide. */
const APPLE = { desk: 1920, tablet: 640, phone: 420 }

const PLACES: readonly (Place & { cuts: Record<string, number> })[] = [
  { file: 'apple-park', mark: 'AAPL', cuts: APPLE, wide: { x: 0, y: 372, r: 333 }, narrow: { x: 0, y: 188, r: 151.5 } },
]

/** The place in a picture, by its file: its mark, and its circle in widths of the picture, from its top left corner. */
export function placeIn(picture: HTMLImageElement): { mark: string; at: Circle } | null {
  const file = picture.currentSrc || picture.src
  for (const { file: name, mark, cuts, wide, narrow } of PLACES) {
    const cut = new RegExp(`/${name}-([a-z]+)-(?:light|dark)\\.avif`).exec(file)?.[1]
    if (!cut || !cuts[cut]) continue
    const { x, y, r } = cut === 'desk' ? wide : narrow
    return { mark, at: { x: 0.5 + x / cuts[cut], y: y / cuts[cut], r: r / cuts[cut] } }
  }
  return null
}
