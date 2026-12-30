/** Where the outlines of a map stand, for a reader who goes from one to the next with the arrow keys. Pure. */

export type Spot = { x: number; y: number }

/** The middle of the largest part of an outline: a place with islands is where most of it is. */
export function centreOf(path: string): Spot {
  let best: Spot = { x: 0, y: 0 }, most = -1, x = 0, y = 0
  for (const part of path.split(/z/i).filter(Boolean)) {
    // A part starts from the first point of the one before it, unless it says where: every one here does (`M`).
    const numbers = part.match(/-?\d+(\.\d+)?/g)!.map(Number), points: Spot[] = []
    x = 0; y = 0
    for (let at = 0; at + 1 < numbers.length; at += 2) { x += numbers[at]; y += numbers[at + 1]; points.push({ x, y }) }
    const xs = points.map((one) => one.x), ys = points.map((one) => one.y), left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys), size = (right - left) * (bottom - top)
    if (size > most) { most = size; best = { x: (left + right) / 2, y: (top + bottom) / 2 } }
  }
  return best
}

const WAYS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** How much further a place to the side counts than one straight ahead. */
const ASIDE = 2

/**
 * The next place for an arrow key: the nearest one on that side, one straight ahead before one beside it. The same one where
 * there is none. Home and End go to the first and the last of the list. Undefined for another key.
 */
export function nextPlace(key: string, at: string, spots: ReadonlyMap<string, Spot>, order: readonly string[]): string | undefined {
  if (key === 'Home') return order[0]
  if (key === 'End') return order[order.length - 1]
  const way = WAYS[key], from = spots.get(at)
  if (!way || !from) return undefined
  let best = at, least = Infinity
  for (const [id, { x, y }] of spots) {
    const ahead = (x - from.x) * way[0] + (y - from.y) * way[1], aside = Math.abs((x - from.x) * way[1]) + Math.abs((y - from.y) * way[0])
    // Within a quarter turn of the way: any other place is another key's.
    if (id === at || aside > ahead * ASIDE) continue
    const far = ahead + aside * ASIDE
    if (far < least) { least = far; best = id }
  }
  return best
}
