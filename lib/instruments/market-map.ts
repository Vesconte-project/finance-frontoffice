import type { PlotBox } from '../chart-labels'
import type { InstrumentChange } from './view'

/** A company on the map of a market. */
export type MapCompany = {
  /** Its code: "QAE". */
  key: string
  name: string
  href?: string
  /** Share of the market, in percent. */
  weight: number
  /** What it is worth, written: "\u20ac17.9B". */
  value?: string
  change?: InstrumentChange
  /** Its last 12 months, oldest first. */
  mini?: readonly (number | null)[]
}
/** An industry: its land on the map. Its weight counts the companies too small to be drawn, `smaller` of them. */
export type MapIndustry = { key: string; name: string; weight: number; value?: string; change?: InstrumentChange; companies: readonly MapCompany[]; smaller?: number }

/**
 * The map of a market: one round land, a territory for each industry and a ball for each
 * company. A territory's area is the industry's share of the market and a ball's area the
 * company's, each on one scale for the whole map.
 *
 * Pure geometry in the coordinates of `box`; the same input gives the same map.
 */

export type MapBall = { key: string; x: number; y: number; radius: number }
export type Territory = {
  key: string
  path: string
  /** Where the name goes, in one line or two; none where it does not fit. */
  label: { x: number; y: number; lines: readonly string[] } | null
  balls: readonly MapBall[]
}
export type MarketMapGeometry = { box: PlotBox; centre: { x: number; y: number }; radius: number; territories: readonly Territory[] }

type Point = { x: number; y: number }
/** Everything where `x·nx + y·ny` is at most `d`, with a normal of length 1. */
type Side = { nx: number; ny: number; d: number }
type Body = Point & { radius: number; /** Half the length of a name, which is a lying capsule. */ half: number }

const RIM = 120
const GAP = 5
const CHARACTER = 8.1, LINE = 13
/** A territory as large as a disc of this radius carries its name. A smaller one may go without: the list beside the map has it. */
const NAMED = 64
/** The share of the land the balls cover, from the fullest tried to the emptiest. */
const COVERS = [0.45, 0.43, 0.4, 0.37, 0.34, 0.31, 0.28, 0.25, 0.22]

/** Takes the small kinks out of an outline: each point moves towards its neighbours, `times` over. */
function eased(outline: readonly Point[], times: number): readonly Point[] {
  const size = outline.length
  return times < 1 ? outline : eased(outline.map((point, at) => {
    const before = outline[(at + size - 1) % size], after = outline[(at + 1) % size]
    return { x: (before.x + 2 * point.x + after.x) / 4, y: (before.y + 2 * point.y + after.y) / 4 }
  }), times - 1)
}

const round = (value: number) => Math.round(value * 10) / 10

function clip(polygon: readonly Point[], { nx, ny, d }: Side): Point[] {
  const kept: Point[] = []
  polygon.forEach((point, index) => {
    const next = polygon[(index + 1) % polygon.length], here = point.x * nx + point.y * ny - d, there = next.x * nx + next.y * ny - d
    if (here <= 0) kept.push(point)
    if (here * there < 0) { const at = here / (here - there); kept.push({ x: point.x + (next.x - point.x) * at, y: point.y + (next.y - point.y) * at }) }
  })
  return kept
}

function measure(polygon: readonly Point[]): Point & { area: number } {
  let area = 0, x = 0, y = 0
  polygon.forEach((point, index) => {
    const next = polygon[(index + 1) % polygon.length], cross = point.x * next.y - next.x * point.y
    area += cross / 2; x += (point.x + next.x) * cross; y += (point.y + next.y) * cross
  })
  return area ? { area: Math.abs(area), x: x / (6 * area), y: y / (6 * area) } : { area: 0, x: polygon[0]?.x ?? 0, y: polygon[0]?.y ?? 0 }
}

const disc = (radius: number): Point[] => Array.from({ length: RIM }, (_, index) => ({ x: radius * Math.cos((index / RIM) * 2 * Math.PI), y: radius * Math.sin((index / RIM) * 2 * Math.PI) }))

/** The borders of each site against the others: a heavier site pushes its borders away. */
const bordersOf = (sites: readonly (Point & { weight: number })[]) => sites.map((site, index) => sites.flatMap((other, at): Side[] => {
  if (at === index) return []
  const dx = other.x - site.x, dy = other.y - site.y, length = Math.hypot(dx, dy) || 1e-6
  return [{ nx: dx / length, ny: dy / length, d: (other.x ** 2 + other.y ** 2 - site.x ** 2 - site.y ** 2 - other.weight + site.weight) / (2 * length) }]
}))

/** Divides the disc so that each part's area is its share. */
function divide(shares: readonly number[], radius: number): Side[][] {
  const land = disc(radius), whole = measure(land).area
  const sites = shares.map((_, index) => {
    const away = radius * 0.72 * Math.sqrt((index + 0.4) / shares.length), angle = index * 2.4 + 2.5
    return { x: away * Math.cos(angle), y: away * Math.sin(angle), weight: 0 }
  })
  for (let step = 0; step < 400; step += 1) {
    const parts = bordersOf(sites).map((sides) => measure(sides.reduce(clip, land)))
    sites.forEach((site, index) => {
      const { area, x, y } = parts[index]
      if (area > 0 && step < 300) { site.x += (x - site.x) * 0.5; site.y += (y - site.y) * 0.5 }
      site.weight += ((shares[index] * whole - area) / Math.PI) * 0.5
    })
  }
  return bordersOf(sites)
}

/** How far a place is inside an outline (below 0 outside), and which way is in. */
function inward(outline: readonly Point[], x: number, y: number): { room: number; nx: number; ny: number } {
  let nearest = Infinity, nx = 0, ny = 0, inside = false
  for (let index = 0, before = outline.length - 1; index < outline.length; before = index, index += 1) {
    const a = outline[before], b = outline[index], dx = b.x - a.x, dy = b.y - a.y
    if (b.y > y !== a.y > y && x < ((a.x - b.x) * (y - b.y)) / (a.y - b.y) + b.x) inside = !inside
    const along = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    const away = Math.hypot(x - a.x - dx * along, y - a.y - dy * along)
    if (away < nearest) { nearest = away; nx = x - a.x - dx * along; ny = y - a.y - dy * along }
  }
  const length = Math.hypot(nx, ny) || 1, side = inside ? 1 : -1
  return { room: nearest * side, nx: (nx / length) * side, ny: (ny / length) * side }
}

/** Settles bodies inside a territory: none over another, none over its border. Gives how far the worst still is. */
function settle(bodies: Body[], outline: readonly Point[], middle: Point, rise: number, space: number): number {
  let worst = 0
  for (let step = 0; step < 300; step += 1) {
    worst = 0
    const pull = step < 230 ? 0.015 : 0
    for (const body of bodies) {
      body.x += (middle.x - body.x) * pull
      body.y += ((body.half ? middle.y - rise : middle.y) - body.y) * pull
    }
    for (let a = 0; a < bodies.length; a += 1) for (let b = a + 1; b < bodies.length; b += 1) {
      const one = bodies[a], two = bodies[b], reach = one.half + two.half
      const apart = two.x - one.x, dx = Math.abs(apart) <= reach ? 0 : apart - Math.sign(apart) * reach, dy = two.y - one.y
      const length = Math.hypot(dx, dy), over = one.radius + two.radius + space - length
      if (over <= 0) continue
      worst = Math.max(worst, over)
      const nx = length ? dx / length : 0, ny = length ? dy / length : 1
      // The smaller of two balls gives way; a name and a ball share it.
      const share = one.half || two.half ? 0.5 : two.radius ** 2 / (one.radius ** 2 + two.radius ** 2)
      one.x -= nx * over * share; one.y -= ny * over * share
      two.x += nx * over * (1 - share); two.y += ny * over * (1 - share)
    }
    for (const body of bodies) for (const end of body.half ? [-body.half, 0, body.half] : [0]) {
      const { room, nx, ny } = inward(outline, body.x + end, body.y), over = body.radius + space - room
      if (over <= 0) continue
      worst = Math.max(worst, over)
      body.x += nx * over; body.y += ny * over
    }
  }
  return worst
}

/** A name in one line, or in two of about the same length. */
function wrapped(name: string): string[][] {
  const words = name.split(' ')
  if (words.length < 2) return [[name]]
  const cuts = words.slice(1).map((_, index) => [words.slice(0, index + 1).join(' '), words.slice(index + 1).join(' ')])
  return [[name], cuts.sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0]]
}

export function marketMap(industries: readonly MapIndustry[], box: PlotBox): MarketMapGeometry {
  const centre = { x: box.width / 2, y: box.height / 2 }, radius = Math.min(box.width, box.height) / 2 - 2
  const kept = industries.filter((industry) => industry.weight > 0), whole = kept.reduce((sum, industry) => sum + industry.weight, 0)
  if (!kept.length) return { box, centre, radius, territories: [] }
  const land = disc(radius), area = Math.PI * radius * radius, parts = divide(kept.map((industry) => industry.weight / whole), radius)

  // The land's own unevenness: borders shared by two territories bend together, and the coast stays round.
  const sway = radius * 0.03, wave = (2 * Math.PI) / (radius * 0.62)
  const bend = ({ x, y }: Point): Point => {
    const calm = 1 - Math.min(1, Math.hypot(x, y) / radius) ** 5
    return { x: x + sway * calm * (Math.sin(y * wave + 1.3) + 0.5 * Math.sin((x + y) * wave * 1.7)), y: y + sway * calm * (Math.sin(x * wave + 0.4) + 0.5 * Math.sin((x - y) * wave * 1.9 + 2)) }
  }
  const along = (outline: readonly Point[], every: number) => outline.flatMap((point, at) => {
    const next = outline[(at + 1) % outline.length], steps = Math.max(1, Math.round(Math.hypot(next.x - point.x, next.y - point.y) / every))
    return Array.from({ length: steps }, (_, step) => bend({ x: point.x + ((next.x - point.x) * step) / steps, y: point.y + ((next.y - point.y) * step) / steps }))
  })
  const shapes = kept.map((industry, index) => {
    const own = Math.sqrt(industry.weight / whole) * radius
    const drawn = eased(along(parts[index].map((side) => ({ ...side, d: side.d - GAP / 2 })).reduce(clip, land), 4), Math.round(own / 6))
    const inner = drawn.filter((_, at) => at % 4 === 0)
    return { drawn, inner, middle: measure(inner) }
  })

  const fill = (cover: number) => kept.map((industry, index) => {
    const { inner, middle } = shapes[index], space = Math.max(2, radius * 0.012)
    const companies = industry.companies.filter((company) => company.weight > 0).sort((a, b) => b.weight - a.weight)
    for (const lines of [...wrapped(industry.name), null]) {
      const bodies: Body[] = companies.map((company, at) => {
        const size = Math.sqrt((area * cover * (company.weight / whole)) / Math.PI), angle = at * 2.4 + index
        return { x: middle.x + Math.cos(angle) * at * 6, y: middle.y + Math.sin(angle) * at * 6, radius: size, half: 0 }
      })
      const high = lines ? (lines.length * LINE) / 2 : 0
      if (lines) bodies.push({ x: middle.x, y: middle.y - radius * 0.3, radius: high, half: Math.max(1, (Math.max(...lines.map((line) => line.length)) * CHARACTER) / 2 - high / 2) })
      if (settle(bodies, inner, middle, radius * 0.3, space) < 0.6) return { bodies, lines, companies }
    }
    return null
  })
  const isFull = (found: ReturnType<typeof fill>) => found.every((item, index) => item && (item.lines || Math.sqrt(kept[index].weight / whole) * radius < NAMED))
  let found = fill(COVERS[0])
  for (const cover of COVERS.slice(1)) { if (isFull(found)) break; found = fill(cover) }

  const placed = ({ x, y }: Point) => ({ x: round(centre.x + x), y: round(centre.y + y) })
  return {
    box, centre, radius,
    territories: kept.map((industry, index): Territory => {
      const { drawn } = shapes[index], inside = found[index], name = inside?.lines ? inside.bodies[inside.bodies.length - 1] : null
      return {
        key: industry.key,
        path: drawn.length ? `M${drawn.map(placed).map((point) => `${point.x} ${point.y}`).join('L')}Z` : '',
        label: name && inside?.lines ? { ...placed(name), lines: inside.lines } : null,
        balls: inside ? inside.companies.map((company, at) => ({ key: company.key, ...placed(inside.bodies[at]), radius: round(inside.bodies[at].radius) })) : [],
      }
    }),
  }
}
