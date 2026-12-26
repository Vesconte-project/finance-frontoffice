/** Dots of the hidden drawing for each pixel of the page. */
const FINE = 2
const FAR = 1e4
/** What is added between two signs, by the height. */
const AIR = 0.05

export type Point = readonly [x: number, y: number]
/**
 * A number in the site's typeface as places for sand, measured from the middle of its right end. `across` is 0 in the middle of
 * a stroke and 1 at its edge, and goes on growing outside; so one drawing serves for a thin number and for a heavy one.
 */
export type Figure = {
  high: number
  /** half the width of a stroke */
  half: number
  /** row by row, each row from the left; `at` counts them along a row */
  dots: readonly { x: number; y: number; at: number; across: number; percent: boolean }[]
  /** how many places a row has */
  wide: number
  /** the middle of a stroke that is furthest to one side, in a part of one sign's width */
  tip: (sign: number, from: number, to: number, side: Point) => Point
}

/** How far every dot is from the nearest one that `is` (two sweeps, near enough). The rim of the drawing is empty and left out. */
function reach(count: number, wide: number, is: (at: number) => boolean) {
  const far = new Float32Array(count)
  for (let at = 0; at < count; at++) far[at] = is(at) ? 0 : FAR
  const look = (at: number, side: number) => {
    far[at] = Math.min(far[at], far[at - side] + 1, far[at - side * wide] + 1, far[at - side * (wide + 1)] + 1.414, far[at - side * (wide - 1)] + 1.414)
  }
  for (let at = wide + 1; at < count - wide - 1; at++) look(at, 1)
  for (let at = count - wide - 2; at > wide; at--) look(at, -1)
  return far
}

/** `high`: the height of the digits. */
export function figure(text: string, high: number, family: string): Figure {
  const sheet = document.createElement('canvas')
  const pen = sheet.getContext('2d', { willReadFrequently: true })!
  const font = `500 ${(high * FINE) / 0.698}px ${family}`
  pen.font = font
  const edge = 12 * FINE
  // A little air between the signs, for sand spreads.
  const ends = Array.from(text, (_, at) => pen.measureText(text.slice(0, at + 1)).width + at * AIR * high * FINE)
  const [wide, tall] = [Math.ceil(ends.at(-1)!) + 2 * edge, Math.ceil(high * FINE) + 2 * edge]
  sheet.width = wide
  sheet.height = tall
  pen.font = font
  const begin = (sign: number) => (sign ? ends[sign - 1] + AIR * high * FINE : 0)
  for (const [at, sign] of Array.from(text).entries()) pen.fillText(sign, edge + begin(at), tall - edge)
  const paint = pen.getImageData(0, 0, wide, tall).data
  const count = wide * tall
  const ink = (at: number) => paint[at * 4 + 3] > 127
  const inside = reach(count, wide, (at) => !ink(at))
  const outside = reach(count, wide, ink)
  const half = inside.reduce((most, far) => Math.max(most, far), 0) * 0.86

  // The middle of a stroke is where the way to its edge grows to no side.
  const slope = (at: number, by: number) => (inside[at + by] - inside[at - by] + inside[at + 2 * by] - inside[at - 2 * by]) / 6
  const mid = (at: number) => inside[at] > half * 0.4 && Math.hypot(slope(at, 1), slope(at, wide)) < 0.55
  const middle = reach(count, wide, mid)

  const place = (at: number): Point => [((at % wide) + 0.5 - (wide - edge)) / FINE, (Math.floor(at / wide) + 0.5 - tall / 2) / FINE]
  const dots: Figure['dots'][number][] = []
  const spine: Point[] = []
  for (let at = 0; at < count; at++) {
    const across = inside[at] ? middle[at] / (middle[at] + inside[at]) : 1 + outside[at] / half
    if (across >= 1.8) continue
    const [x, y] = place(at)
    dots.push({ x, y, at: at % wide, across, percent: at % wide > edge + begin(text.length - 1) })
    if (middle[at] === 0) spine.push([x, y])
  }
  return {
    high, half: half / FINE, dots, wide,
    tip(sign, from, to, [right, down]) {
      const [left, end] = [begin(sign), ends[sign]].map((x) => (x - ends.at(-1)!) / FINE)
      const far = ([x, y]: Point) => (x >= left + (end - left) * from && x <= left + (end - left) * to ? x * right + y * down : -FAR)
      return spine.reduce((one, next) => (far(next) > far(one) ? next : one))
    },
  }
}
