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
  /** What the field writes beside the point: a company's symbol, or the name of a city. */
  mark: string
  wide: Circle
  narrow: Circle
}

/** How many units each cut is wide. */
const APPLE = { desk: 1920, tablet: 640, phone: 420 }
const CITY = { desk: 1920, tab: 720, phone: 430 }

const PLACES: readonly (Place & { cuts: Record<string, number> })[] = [
  { file: 'one-apple-(?:laser|county|naip)', mark: 'AAPL', cuts: APPLE, wide: { x: 0, y: 372, r: 333 }, narrow: { x: 0, y: 188, r: 151.5 } },
  // The loop of the railway, the pit, the bend of the roof, and one of the tanks.
  { file: 'next-atlas-up', mark: 'UNP', cuts: APPLE, wide: { x: -42, y: 330, r: 203 }, narrow: { x: 0, y: 200, r: 177 } },
  { file: 'next-atlas-fcx', mark: 'FCX', cuts: APPLE, wide: { x: -130, y: 400, r: 360 }, narrow: { x: -5, y: 157, r: 140 } },
  { file: 'next-atlas-uhr', mark: 'UHR', cuts: APPLE, wide: { x: -70, y: 500, r: 270 }, narrow: { x: 38, y: 340, r: 150 } },
  { file: 'next-atlas-bp', mark: 'BP', cuts: APPLE, wide: { x: -28.6, y: 319.6, r: 62.8 }, narrow: { x: 42.6, y: 226.8, r: 34.8 } },
  // The middle of each city with its water.
  { file: 'next-city-new-york', mark: 'New York', cuts: CITY, wide: { x: -130, y: 580, r: 250 }, narrow: { x: 22, y: 322, r: 150 } },
  { file: 'next-city-paris', mark: 'Paris', cuts: CITY, wide: { x: 68, y: 330, r: 270 }, narrow: { x: 34, y: 225, r: 142 } },
  { file: 'next-city-london', mark: 'London', cuts: CITY, wide: { x: 60, y: 270, r: 240 }, narrow: { x: -21, y: 195, r: 150 } },
  { file: 'next-city-tokyo', mark: 'Tokyo', cuts: CITY, wide: { x: -92, y: 260, r: 240 }, narrow: { x: 34, y: 180, r: 142 } },
  { file: 'next-city-seoul', mark: 'Seoul', cuts: CITY, wide: { x: -30, y: 300, r: 250 }, narrow: { x: -10, y: 150, r: 142 } },
  { file: 'next-city-hong-kong', mark: 'Hong Kong', cuts: CITY, wide: { x: 40, y: 390, r: 250 }, narrow: { x: 10, y: 230, r: 150 } },
  { file: 'next-city-singapore', mark: 'Singapore', cuts: CITY, wide: { x: 130, y: 380, r: 240 }, narrow: { x: 55, y: 190, r: 135 } },
  { file: 'next-city-abu-dhabi', mark: 'Abu Dhabi', cuts: CITY, wide: { x: -60, y: 320, r: 270 }, narrow: { x: -5, y: 200, r: 150 } },
  { file: 'next-city-sao-paulo', mark: 'São Paulo', cuts: CITY, wide: { x: -170, y: 300, r: 250 }, narrow: { x: 10, y: 180, r: 142 } },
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
