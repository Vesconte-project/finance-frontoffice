import type { Dot, Frame, Link } from './field'

/** The circle of a place. */
export type Circle = { x: number; y: number; r: number }
export type Point = { x: number; y: number }

/** A point of the field and the points it is linked to, five at most, by the order the field draws them in. `light` is how much of a fund's light lies on the link. */
export type Chosen = { at: number; near: { at: number; alpha: number; light: number }[] }

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value))
export const part = (from: number, to: number, value: number) => clamp((value - from) / (to - from))
export const soft = (t: number) => t * t * (3 - 2 * t)
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount

const MOST = 5
const key = (x: number, y: number) => `${x},${y}`

/**
 * Which point becomes the place. The company's own, whenever the field names it on screen and clear of the words, with the
 * best of its links; or else one without a name, because a point that carries another company's name cannot become this
 * one. Among those: well linked, near the reader, clear of the words, and close to where the place will be, so that it has
 * more to grow than to travel.
 */
export function choose({ dots, links }: Frame, name: string, view: { width: number; height: number }, goal: Point, words: DOMRect | null): Chosen | null {
  const order = new Map(dots.map((dot, at) => [key(dot.x, dot.y), at]))
  const joined = new Map<number, Map<number, { alpha: number; light: number }>>()
  const join = (from: number, to: number, link: Link) => {
    const others = joined.get(from) ?? joined.set(from, new Map()).get(from)!
    const before = others.get(to)
    others.set(to, { alpha: Math.max(before?.alpha ?? 0, link.alpha), light: Math.max(before?.light ?? 0, link.light?.strength ?? 0) })
  }
  for (const link of links) {
    const a = order.get(key(link.ax, link.ay)), b = order.get(key(link.bx, link.by))
    if (a === undefined || b === undefined) continue
    join(a, b, link)
    join(b, a, link)
  }

  const covered = ({ x, y }: Dot) => words !== null && x > words.left - 20 && x < words.right + 20 && y > words.top - 20 && y < words.bottom + 20
  const within = ({ x, y }: Dot, edge: number, bar: number) => x > edge && x < view.width - edge && y > bar && y < view.height - edge
  let best = dots.findIndex((dot) => dot.name === name && within(dot, 8, 72) && !covered(dot))
  let least = Infinity
  if (best < 0) dots.forEach((dot, at) => {
    const count = joined.get(at)?.size ?? 0
    if (dot.name || count < 2 || count > MOST || !within(dot, 24, 90)) return
    const score = Math.hypot((dot.x - goal.x) / view.width, (dot.y - goal.y) / view.height) + (MOST - count) * 0.09 + (1 - dot.alpha) * 0.35 + (covered(dot) ? 1 : 0)
    if (score < least) { least = score; best = at }
  })
  if (best < 0) return null

  const near = [...(joined.get(best) ?? [])].map(([at, link]) => ({ at, ...link }))
  return { at: best, near: near.sort((a, b) => b.light - a.light || b.alpha - a.alpha).slice(0, MOST) }
}

/** The five ways out of the picture, clockwise from the left, and how far above it their points end. Seen from the middle of the place. */
const WAYS = [[195, 0], [219.5, 0.27], [251, 0.66], [303, 0.52], [338, 0]] as const

/** Where the links end when the place has arrived: outside the picture, above it or beside it. */
export function ends(centre: Point, width: number): Point[] {
  const rise = Math.min(360, width * 0.62)
  return WAYS.map(([degrees, above]) => {
    const angle = (degrees * Math.PI) / 180
    const dx = Math.cos(angle), dy = Math.sin(angle)
    const length = above ? (centre.y + rise * above) / -dy : dx < 0 ? (centre.x + 80) / -dx : (width + 60 - centre.x) / dx
    return { x: centre.x + dx * length, y: centre.y + dy * length }
  })
}

/** Which way each link takes, so that none crosses another and each turns as little as it can. `from` are angles, `to` the ways, both seen from the top, in turns of the clock. */
export function share(from: number[], to: number[]): number[] {
  const ordered = from.map((angle, at) => ({ angle, at })).sort((a, b) => a.angle - b.angle)
  let best: number[] = []
  let least = Infinity
  const walk = (next: number, first: number, taken: number[], turned: number) => {
    if (turned >= least) return
    if (next === ordered.length) { least = turned; best = taken; return }
    for (let way = first; way <= to.length - (ordered.length - next); way++) walk(next + 1, way + 1, [...taken, way], turned + Math.abs(ordered[next].angle - to[way]))
  }
  walk(0, 0, [], 0)
  const ways = new Array<number>(from.length)
  ordered.forEach(({ at }, order) => { ways[at] = best[order] })
  return ways
}

/** The direction from one point to another, from the top: 0 is up, -π the left way down to the bottom, π the right one. */
export function bearing(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.y - to.y)
}
