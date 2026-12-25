import type { Circle } from '../../../next/joints/flight'

/** Apple's ring in the two plates of this page, in their own units, from the top and the middle. */
const CUTS: Record<string, { wide: number; at: Circle }> = {
  desk: { wide: 1920, at: { x: 0, y: 372, r: 333 } },
  narrow: { wide: 640, at: { x: 0, y: 188, r: 151.5 } },
}

/** The place in a picture, by its file: its mark, and its circle in widths of the picture, from its top left corner. */
export function placeIn(picture: HTMLImageElement): { mark: string; at: Circle } | null {
  const cut = CUTS[/\/front-a-apple-([a-z]+)-(?:light|dark)\.avif/.exec(picture.currentSrc || picture.src)?.[1] ?? '']
  return cut ? { mark: 'AAPL', at: { x: 0.5 + cut.at.x / cut.wide, y: cut.at.y / cut.wide, r: cut.at.r / cut.wide } } : null
}
