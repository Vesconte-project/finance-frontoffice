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
  change?: InstrumentChange
  /** Why it has none, in the few words of an empty place. */
  why?: string
  /** Its last 12 months, oldest first. */
  mini?: readonly (number | null)[]
}
/** The companies of an industry that have no plot of their own, together. */
export type MapOthers = { count: number; weight: number; change?: InstrumentChange }
/** An industry: its territory on the map. Its weight is that of its companies and its others together. */
export type MapIndustry = { key: string; name: string; weight: number; change?: InstrumentChange; companies: readonly MapCompany[]; others?: MapOthers; /** The companies of no industry, together. */ none?: true }

/**
 * The map of a market: one round land, a territory for each industry, divided in a plot for
 * each company. Every area is a share of the market, on one scale for the whole map. What is
 * left of an industry is one more plot, its others: no part of a territory is empty.
 *
 * Pure geometry in the coordinates of `box`; the same input gives the same map.
 */

type Point = { x: number; y: number }
/** What a plot says and where: all of it fits inside the plot. */
export type PlotLabel = Point & { code: boolean | 'small'; name: readonly string[]; /** The industry's name, over the largest plot of a territory that has no coast to stand at. */ industry: readonly string[] }
export type MapPlot = { key: string; /** The others of the industry, not one company. */ others?: true; points: readonly Point[]; label: PlotLabel | null }
export type Territory = {
  key: string
  path: string
  /** Where the name stands outside the land, and the way it leans from there: 1 to the right or down, −1 to the left or up. */
  name: (Point & { across: number; down: number }) | null
  /** Largest first, the others last. */
  plots: readonly MapPlot[]
  others: MapOthers | null
}
export type MarketMapGeometry = { box: PlotBox; centre: Point; radius: number; territories: readonly Territory[] }

/** Everything where `x·nx + y·ny` is at most `d`, with a normal of length 1. */
type Side = { nx: number; ny: number; d: number }

const RIM = 120
/** Between two territories, and between two plots of one. */
const GAP = 7, SEAM = 2.5
/** Room around the land for the names of the industries. */
const NAMES = 28
/** A company whose plot would be smaller than this, in square pixels, goes with the others: it could not be pointed at. */
const SMALLEST = 480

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

/** Divides a convex land so that each part's area is its share. With `coast` a part left in the middle of a round land moves out until it reaches the edge. */
function divide(shares: readonly number[], land: readonly Point[], coast = false): Side[][] {
  const whole = measure(land), size = Math.sqrt(whole.area / Math.PI)
  const sites = shares.map((_, index) => {
    const away = size * 0.72 * Math.sqrt((index + 0.4) / shares.length), angle = index * 2.4 + 2.5
    return { x: whole.x + away * Math.cos(angle), y: whole.y + away * Math.sin(angle), weight: 0 }
  })
  for (let step = 0; step < 400; step += 1) {
    const outlines = bordersOf(sites).map((sides) => sides.reduce(clip, [...land])), parts = outlines.map(measure)
    const off = Math.max(...parts.map(({ area }, index) => Math.abs(area / whole.area / shares[index] - 1)))
    if (step > 60 && off < 0.004) break
    sites.forEach((site, index) => {
      const { area, x, y } = parts[index]
      if (area > 0 && step < 60) {
        const from = Math.hypot(site.x, site.y) || 1, inland = coast && outlines[index].filter((point) => Math.hypot(point.x, point.y) > size - 1).length < RIM * 0.08
        const out = inland ? (size * 0.04) / from : 0
        site.x += (x - site.x) * 0.5 + site.x * out; site.y += (y - site.y) * 0.5 + site.y * out
      }
      site.weight += ((shares[index] * whole.area - area) / Math.PI) * 0.5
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

/** A name in one line, or in two of about the same length. */
function wrapped(name: string): string[][] {
  const words = name.split(' ')
  if (words.length < 2) return [[name]]
  const cuts = words.slice(1).map((_, index) => [words.slice(0, index + 1).join(' '), words.slice(index + 1).join(' ')])
  return [[name], cuts.sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0]]
}

/** The change of several together, each by its size before it. Those with no change yet are left out. */
function together(members: readonly { weight: number; change?: InstrumentChange }[]): InstrumentChange | undefined {
  const known = members.flatMap(({ weight, change }) => (change ? [{ weight, change }] : []))
  if (known.length < 2) return known[0]?.change
  const now = known.reduce((sum, { weight }) => sum + weight, 0), before = known.reduce((sum, { weight, change }) => sum + weight / (1 + change.value / 100), 0)
  return { ...known[0].change, value: round((now / before - 1) * 100) }
}

type Written = Omit<PlotLabel, 'x' | 'y'> & { width: number; height: number; clear: number }
const CODE = { width: 8, height: 17 }, SMALL = { width: 6.4, height: 12 }, NAME = { width: 5.9, height: 14 }, INDUSTRY = { width: 6, height: 11 }
/** What a plot could say, from the most to the least. */
function sayings(code: string, name: string | null, industry: string | null): Written[] {
  const lines = (texts: readonly string[], letter: number) => Math.max(0, ...texts.map((text) => text.length)) * letter
  const said = (names: readonly string[], over: readonly string[], small = false): Written => ({
    code: small ? 'small' : true, name: names, industry: over, clear: small ? 1 : 5,
    width: Math.max(code.length * (small ? SMALL : CODE).width, lines(names, NAME.width), lines(over, INDUSTRY.width)),
    height: (small ? SMALL : CODE).height + names.length * NAME.height + over.length * INDUSTRY.height,
  })
  const names = name ? wrapped(name) : [], over = industry ? wrapped(industry) : []
  if (!name) return ([[true, 5.8, 13, 3], ['small', 5.1, 10, 0.5]] as const).map(([size, letter, height, clear]) => ({ code: size, name: [], industry: [], width: code.length * letter, height, clear }))
  return [...over.flatMap((text) => [...names.map((lines) => said(lines, text)), said([], text)]), ...names.map((lines) => said(lines, [])), said([], []), said([], [], true)]
}

/** The first thing said that fits inside an outline, as near its middle as it can stand. */
function written(outline: readonly Point[], choices: readonly Written[]): PlotLabel | null {
  const middle = measure(outline), xs = outline.map((point) => point.x), ys = outline.map((point) => point.y)
  const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys), step = Math.max(3, Math.min(right - left, bottom - top) / 14)
  const places: Point[] = [{ x: middle.x, y: middle.y }]
  for (let x = left; x <= right; x += step) for (let y = top; y <= bottom; y += step) places.push({ x, y })
  // Only a place with room above and below it can hold a line: the rest are not tried.
  const open = places.map((place) => ({ ...place, room: inward(outline, place.x, place.y).room })).filter(({ room }) => room >= 5)
    .sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))
  for (const { width, height, clear, ...said } of choices) {
    if (width > right - left || height > bottom - top) continue
    const place = open.find(({ x, y, room }) => room >= height / 2 + clear && [-1, 0, 1].every((across) => [-1, 1].every((down) => inward(outline, x + (across * width) / 2, y + (down * height) / 2).room >= clear)))
    if (place) return { ...said, x: place.x, y: place.y }
  }
  return null
}

/** The names around the land: each at the middle of its own coast, or beside it where another name stands. */
function around(coasts: readonly (readonly number[])[], names: readonly string[], radius: number, box: PlotBox): (Territory['name'])[] {
  const taken: { left: number; right: number; top: number; bottom: number }[] = [], placed: Territory['name'][] = names.map(() => null)
  const order = names.map((_, index) => index).sort((a, b) => coasts[a].length - coasts[b].length)
  for (const index of order) {
    const coast = coasts[index], width = names[index].length * 8.4 + 16
    const angles = coast.map((angle, at) => ({ angle, away: Math.abs(at - (coast.length - 1) / 2) })).sort((a, b) => a.away - b.away)
    for (const { angle } of angles) {
      const across = Math.cos(angle), down = Math.sin(angle)
      // Along a slanted coast a wide name stands further out: no corner of it may touch the land.
      let x = 0, y = 0, area = { left: 0, right: 0, top: 0, bottom: 0 }
      for (let away = radius + 9; Math.hypot(Math.max(area.left, -area.right, 0), Math.max(area.top, -area.bottom, 0)) < radius + 7; away += 1) {
        x = away * across; y = away * down
        area = { left: x + ((across - 1) * width) / 2, right: x + ((across + 1) * width) / 2, top: y + (down - 1) * 7, bottom: y + (down + 1) * 7 }
      }
      if (area.left < -box.width / 2 || area.right > box.width / 2 || taken.some((other) => area.left < other.right + 10 && other.left < area.right + 10 && area.top < other.bottom + 4 && other.top < area.bottom + 4)) continue
      taken.push(area)
      placed[index] = { x, y, across, down }
      break
    }
  }
  return placed
}

/** With `named` the industries' names stand around the land, which leaves them room. */
export function marketMap(industries: readonly MapIndustry[], box: PlotBox, named = false): MarketMapGeometry {
  const centre = { x: box.width / 2, y: box.height / 2 }, radius = Math.min(box.width, box.height) / 2 - (named ? NAMES : 2)
  const kept = industries.filter((industry) => industry.weight > 0), whole = kept.reduce((sum, industry) => sum + industry.weight, 0)
  if (!kept.length) return { box, centre, radius, territories: [] }
  const land = disc(radius), area = Math.PI * radius * radius

  // The land's own unevenness: borders shared by two parts bend together, and the coast stays round.
  const sway = radius * 0.03, wave = (2 * Math.PI) / (radius * 0.62)
  const bend = ({ x, y }: Point): Point => {
    const calm = 1 - Math.min(1, Math.hypot(x, y) / radius) ** 5
    return { x: x + sway * calm * (Math.sin(y * wave + 1.3) + 0.5 * Math.sin((x + y) * wave * 1.7)), y: y + sway * calm * (Math.sin(x * wave + 0.4) + 0.5 * Math.sin((x - y) * wave * 1.9 + 2)) }
  }
  /** An outline as it is drawn: bent with the land, its corners rounded. */
  const drawn = (outline: readonly Point[], times: number) => eased(outline.flatMap((point, at) => {
    const next = outline[(at + 1) % outline.length], steps = Math.max(1, Math.round(Math.hypot(next.x - point.x, next.y - point.y) / 4))
    return Array.from({ length: steps }, (_, step) => bend({ x: point.x + ((next.x - point.x) * step) / steps, y: point.y + ((next.y - point.y) * step) / steps }))
  }), times)
  const inside = (sides: readonly Side[], outline: readonly Point[], gap: number) => sides.map((side) => ({ ...side, d: side.d - gap / 2 })).reduce(clip, [...outline])
  const placed = ({ x, y }: Point) => ({ x: round(centre.x + x), y: round(centre.y + y) })

  /** The industries on the land, and where each name stands. */
  const settled = (coast: boolean) => {
    const parts = divide(kept.map((industry) => industry.weight / whole), land, coast)
    const lands = parts.map((sides) => inside(sides, land, GAP)), grounds = parts.map((sides) => inside(sides, land, 2))
    const coasts = lands.map((outline) => {
      const angles = outline.filter((point) => Math.hypot(point.x, point.y) > radius - 1).map((point) => Math.atan2(point.y, point.x)).sort((a, b) => a - b)
      // A coast that crosses the end of the circle is read as one.
      const cut = angles.findIndex((angle, at) => at > 0 && angle - angles[at - 1] > 0.6)
      return cut < 1 ? angles : [...angles.slice(cut), ...angles.slice(0, cut).map((angle) => angle + 2 * Math.PI)]
    })
    return { lands, grounds, names: named ? around(coasts, kept.map((industry) => industry.name), radius, box) : kept.map(() => null) }
  }
  // An industry with no coast has nowhere to be named but on one of its companies: the land is then divided again, with a coast for each.
  const first = settled(false), { lands, grounds, names } = named && !first.names.every(Boolean) ? settled(true) : first

  return {
    box, centre, radius,
    territories: kept.map((industry, index): Territory => {
      const outline = lands[index], name = names[index]
      const listed = industry.companies.filter((company) => company.weight > 0).sort((a, b) => b.weight - a.weight)
      const small = listed.filter((company) => (area * company.weight) / whole < SMALLEST)
      // One small company alone keeps its own plot: calling it "others" would only hide its name.
      const hidden = small.length > 1 || industry.others ? small : [], shown = listed.filter((company) => !hidden.includes(company))
      const others = hidden.length || industry.others ? {
        count: (industry.others?.count ?? 0) + hidden.length, weight: hidden.reduce((sum, company) => sum + company.weight, industry.others?.weight ?? 0), change: together([...(industry.others ? [industry.others] : []), ...hidden]),
      } : null
      const members = [...shown.map((company) => ({ key: company.key, name: company.name as string | null, weight: company.weight })), ...(others ? [{ key: 'Others', name: null, weight: others.weight }] : [])]
      const sum = members.reduce((total, member) => total + member.weight, 0), own = divide(members.map((member) => member.weight / sum), grounds[index])
      return {
        key: industry.key, others,
        path: pathOf(drawn(outline, Math.round((Math.sqrt(industry.weight / whole) * radius) / 6)).map(placed)),
        name: name && { ...placed(name), across: round(name.across), down: round(name.down) },
        plots: members.map((member, at): MapPlot => {
          // A plot runs on under the coast, which cuts it: its borders meet the coast at their full width.
          const shape = drawn(inside(own[at], grounds[index], SEAM), 1)
          const label = written(drawn(inside(own[at], outline, SEAM), 1).filter((_, point) => point % 3 === 0), sayings(member.key, member.name, at === 0 && !name ? industry.name : null))
          return { key: member.key, ...(others && at === members.length - 1 ? { others: true as const } : {}), points: shape.map(placed), label: label && { ...label, ...placed(label) } }
        }),
      }
    }),
  }
}

export const pathOf = (points: readonly Point[]) => (points.length ? `M${points.map((point) => `${point.x} ${point.y}`).join('L')}Z` : '')
