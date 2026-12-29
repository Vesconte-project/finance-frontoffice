/**
 * Geometry of a company's relationship orbit: the company at the centre, the
 * regions its strongest ties land in as sectors around it, and each tie as a
 * ball inside its region's sector, closer to the centre the stronger the tie.
 *
 * Only the backend's answer is drawn. A tie the reader may not see is never
 * placed by its region or strength: hidden ties share one locked sector, built
 * from their count alone, outside the weakest visible tie (they are weaker by
 * definition, because the visible ones are the strongest).
 */
import type { PlotBox } from './chart-labels'

export type OrbitTie = { symbol: string; zoneId: string | null; correlation: number }

export type OrbitInput = {
  /** The company's own region; its sector comes first, at the top. */
  zoneId: string
  ties: readonly OrbitTie[]
  /** Ties that exist but are not sent to this reader. */
  hidden: number
  /** Regions by the share of the company's ties, largest first; orders the other sectors. */
  zoneOrder?: readonly string[]
  /**
   * How distance follows a tie. `root`, a company's: most ties are weak once the market is taken
   * out, and get more room. `even`: raw ties, spread over the whole of 0 to 1, get equal room.
   */
  scale?: 'root' | 'even'
  /** What is written under the centre: names around it keep clear. */
  name?: string
}

export type OrbitGeometry = {
  box: PlotBox
  centre: { x: number; y: number }
  /** Radius of the company's own ball. */
  core: number
  /** The size from which the centre's name has room under it, 0 where it has at every one. Null without room, and what stands under the drawing names it. */
  named: number | null
  /** Inner and outer radius of the sector band. */
  inner: number
  outer: number
  sectors: OrbitSector[]
  nodes: OrbitNode[]
  ghosts: OrbitGhost[]
  /** Guide rings with the correlation each one marks. */
  rings: Array<{ radius: number; value: number; labelled: boolean }>
  /** Direction of the ring values: the gap before the company's own region, where no tie is drawn. */
  ringAngle: number
}

export type OrbitSector = {
  /** A region id, or null for the locked sector. */
  zoneId: string | null
  /** Angles in radians, clockwise from the positive x axis (screen space). */
  start: number
  end: number
  path: string
  /** The band's outer edge, drawn as the region's coastline. */
  arc: string
  /** Where the sector's name goes, just outside the band. */
  label: { x: number; y: number; anchor: 'start' | 'middle' | 'end' }
  /** Middle of the band, for an overlay control. */
  middle: { x: number; y: number }
}

export type OrbitNode = OrbitTie & {
  x: number
  y: number
  /** Direction from the centre, in radians; the ticker is written beyond the ball along it. */
  angle: number
  /** How strong the tie is drawn, 0–1 on the fixed scale (`orbitStrength`). */
  strength: number
  radius: number
  /** Where its name stands instead, where something is in the way beside the ball. */
  moved?: NamePlace
  /** No room for its name there either: it is written only while the ball is read. */
  unnamed?: boolean
  /** Where the line from the centre starts, at the edge of the company's ball. */
  from: { x: number; y: number }
}

export type OrbitGhost = { x: number; y: number; radius: number }

export const WIDE_BOX: PlotBox = { width: 1000, height: 600 }
export const COMPACT_BOX: PlotBox = { width: 600, height: 640 }

/** Gap between sectors, in radians. */
const GAP = 0.05
/** The smallest sector, in radians, so a single tie still has room for its name. */
const MIN_SPAN = 0.42
const TOP = -Math.PI / 2

function point(cx: number, cy: number, radius: number, angle: number) {
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) }
}

const round = (value: number) => Math.round(value * 10) / 10

/** An annular sector as an SVG path. */
export function sectorPath(cx: number, cy: number, inner: number, outer: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0
  const a = point(cx, cy, outer, start)
  const b = point(cx, cy, outer, end)
  const c = point(cx, cy, inner, end)
  const d = point(cx, cy, inner, start)
  return [
    `M ${round(a.x)} ${round(a.y)}`,
    `A ${outer} ${outer} 0 ${large} 1 ${round(b.x)} ${round(b.y)}`,
    `L ${round(c.x)} ${round(c.y)}`,
    `A ${inner} ${inner} 0 ${large} 0 ${round(d.x)} ${round(d.y)}`,
    'Z',
  ].join(' ')
}

/** An arc of a circle as an SVG path. */
export function arcPath(cx: number, cy: number, radius: number, start: number, end: number): string {
  const a = point(cx, cy, radius, start)
  const b = point(cx, cy, radius, end)
  return `M ${round(a.x)} ${round(a.y)} A ${radius} ${radius} 0 ${end - start > Math.PI ? 1 : 0} 1 ${round(b.x)} ${round(b.y)}`
}

function anchorFor(angle: number): 'start' | 'middle' | 'end' {
  const cos = Math.cos(angle)
  if (cos > 0.25) return 'start'
  if (cos < -0.25) return 'end'
  return 'middle'
}

/**
 * How far from the company a tie sits, on one fixed scale for every company:
 * 0 at a correlation of 1, 1 at 0. The square root gives the weak ties, where
 * most of them are, more room, so 0.15 and 0.25 stay apart while a page whose
 * ties are all weak still draws them all far out.
 */
export function orbitReach(correlation: number): number {
  const value = Number.isFinite(correlation) ? Math.max(0, Math.min(1, correlation)) : 0
  return 1 - Math.sqrt(value)
}

/** How strong a tie is drawn (line width, opacity, ball size), on the same fixed scale: full from 0.6. */
export function orbitStrength(correlation: number): number {
  return Number.isFinite(correlation) ? Math.max(0, Math.min(1, correlation / 0.6)) : 0
}

/** The guide rings, the same on every page. */
export const ORBIT_RINGS = [0.5, 0.25, 0.1] as const
/** The same for raw ties. */
export const EVEN_RINGS = [0.75, 0.5, 0.25] as const

type Group = { zoneId: string | null; ties: OrbitTie[]; units: number; weight: number }

/** The locked sector's share against the visible ties: about a third of the circle, whatever the hidden count. */
const LOCKED_WEIGHT = 0.45

function groups(input: OrbitInput): Group[] {
  const byZone = new Map<string, OrbitTie[]>()
  for (const tie of input.ties) {
    const key = tie.zoneId ?? ''
    byZone.set(key, [...(byZone.get(key) ?? []), tie])
  }
  const order = input.zoneOrder ?? []
  const rank = (zoneId: string) => {
    if (zoneId === input.zoneId) return -1
    const index = order.indexOf(zoneId)
    return index === -1 ? order.length : index
  }
  const zones = [...byZone.keys()].sort((a, b) =>
    rank(a) - rank(b) || (byZone.get(b)?.length ?? 0) - (byZone.get(a)?.length ?? 0) || a.localeCompare(b))
  const result: Group[] = zones.map((zoneId) => ({
    zoneId: zoneId || null,
    ties: [...(byZone.get(zoneId) ?? [])].sort((a, b) => b.correlation - a.correlation || a.symbol.localeCompare(b.symbol)),
    units: byZone.get(zoneId)?.length ?? 0,
    weight: byZone.get(zoneId)?.length ?? 0,
  }))
  if (input.hidden > 0) {
    // Its size never says how many are hidden beyond the count written on it.
    result.push({ zoneId: null, ties: [], units: input.hidden, weight: Math.max(1, input.ties.length * LOCKED_WEIGHT) })
  }
  return result
}

/** Spread sector angles over the circle in proportion to their weight, with a floor. */
function spans(units: readonly number[]): number[] {
  const count = units.length
  if (!count) return []
  const free = Math.PI * 2 - GAP * count
  const total = units.reduce((sum, value) => sum + value, 0) || 1
  let result = units.map((value) => (value / total) * free)
  const small = result.map((span) => span < MIN_SPAN)
  const fixed = small.filter(Boolean).length * MIN_SPAN
  const rest = units.reduce((sum, value, index) => sum + (small[index] ? 0 : value), 0)
  if (fixed > 0 && fixed < free && rest > 0) {
    result = units.map((value, index) => (small[index] ? MIN_SPAN : (value / rest) * (free - fixed)))
  }
  return result
}

/** Slots of a sector from its middle outwards, alternating sides: the strongest tie takes the middle. */
export function centreOut(count: number): number[] {
  const middle = Math.floor((count - 1) / 2)
  const order: number[] = []
  for (let step = 0; order.length < count; step += 1) {
    for (const slot of step === 0 ? [middle] : [middle + step, middle - step]) {
      if (slot >= 0 && slot < count && order.length < count) order.push(slot)
    }
  }
  return order
}

/** A deterministic scatter for hidden ties: a function of their count and index only. */
function ghostSpot(index: number, count: number, start: number, end: number, from: number, to: number) {
  const t = (index + 0.5) / count
  const wobble = ((index * 7919) % 13) / 13
  const row = index % 2 ? 0.62 + 0.3 * wobble : 0.08 + 0.3 * wobble
  return { angle: start + (end - start) * (0.12 + 0.76 * t), radius: from + (to - from) * row }
}

/** Where a name stands from the middle of its ball, in pixels on screen. */
export type NamePlace = { side: 'start' | 'middle' | 'end'; dx: number; dy: number; /** It stands away from its ball, so a line joins the two. */ joined?: boolean }

/** Where a tie's name stands. `out` is how much further along its line than beside the ball. */
export function nameFrom({ angle, radius, moved }: Pick<OrbitNode, 'angle' | 'radius' | 'moved'>, even: boolean, out = 0): NamePlace {
  if (moved) return moved
  const side = anchorFor(angle), dy = Math.sin(angle)
  // Over or under its ball, a name of the even orbit clears it whatever its size.
  return { side, dx: Math.cos(angle) * (17 + out), dy: even && side === 'middle' ? Math.sign(dy) * (radius + 11 + out) : dy * (15 + out) }
}

type Rect = { left: number; right: number; top: number; bottom: number }
const over = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
/** How much room they share. */
const shared = (a: Rect, b: Rect) => (over(a, b) ? (Math.min(a.right, b.right) - Math.max(a.left, b.left)) * (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0)
const around = (x: number, y: number, width: number, height: number): Rect => ({ left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 })

/**
 * Pixels on screen for one of the drawing: as the balls take their places, and every size at which the names have to
 * be clear of each other, from the narrowest. The names keep their size, so each is another arrangement.
 */
const SIZES = { compact: { usual: 0.56, all: [0.486, 0.52, 0.56, 0.6, 0.7] }, wide: { usual: 0.9, all: [0.52, 0.6, 0.66, 0.72, 0.8, 0.9, 1] } } as const
/** The sizes from which the centre's name can stand though it has no room at a smaller one: each has its container query in the stylesheet. */
const CENTRE_FROM = [0.72, 0.8, 0.9]
/** The furthest a name goes from its ball, and by what steps, in pixels on screen. */
const FURTHEST = 80, STEP = 8
/** How far its line may turn from the one that joins the ball to the centre, in radians. */
const TURNED = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8] as const
/** How many times a name is given a place before those still without one are left so. */
const TURNS = 200

type Centre = { x: number; y: number; core: number; name: string }

/** The room of each name, and of the centre's, when a pixel of the drawing takes `size` on screen. */
function rooms(centre: Centre, size: number) {
  const letter = 6.95 / size
  return {
    middle: around(centre.x, centre.y + centre.core + 14 + 10 / size, centre.name.length * letter * 1.15 + 10 / size, 20 / size),
    nameAt: (node: OrbitNode): Rect => {
      const { side, dx, dy } = nameFrom(node, true), wide = node.symbol.length * letter + 8 / size, x = node.x + dx / size
      return around(side === 'start' ? x + wide / 2 : side === 'end' ? x - wide / 2 : x, node.y + dy / size, wide, 15.6 / size)
    },
  }
}
const ballOf = (node: OrbitNode) => around(node.x, node.y, node.radius * 2, node.radius * 2)

/**
 * Trades places within each sector until no name covers another, a ball, the centre's name or the
 * edge, or no trade helps. Strength is the distance from the centre, so a trade changes nothing it says.
 */
function settle(nodes: OrbitNode[], seats: readonly (readonly [number, number])[], seat: (tie: OrbitTie, angle: number) => OrbitNode, { width, height }: PlotBox, centre: Centre, size: number): void {
  const { middle, nameAt } = rooms(centre, size)
  const names = nodes.map(nameAt), balls = nodes.map(ballOf)
  /** What is in the way of these, by the room it takes, each two once. */
  const cost = (of: readonly number[]) => of.reduce((sum, index, turn) => {
    const name = names[index], ball = balls[index]
    const outside = (Math.max(0, -name.left) + Math.max(0, name.right - width) + Math.max(0, -name.top) + Math.max(0, name.bottom - height)) * (17 / size)
    let all = sum + outside * 4 + shared(name, middle) * 2 + shared(ball, middle) * 2
    for (let at = 0; at < nodes.length; at += 1) {
      const said = of.indexOf(at)
      if (said < 0 || said > turn) all += (shared(name, balls[at]) + shared(names[at], ball) + shared(name, names[at])) * 2 + shared(ball, balls[at])
    }
    return all
  }, 0)
  const put = (at: number, node: OrbitNode) => { nodes[at] = node; names[at] = nameAt(node); balls[at] = ballOf(node) }
  let trades = cost(nodes.map((_, index) => index)) > 0
  for (let pass = 0; pass < 4 && trades; pass += 1) {
    trades = false
    for (const [first, end] of seats) for (let a = first; a < end; a += 1) for (let b = a + 1; b < end; b += 1) {
      // A trade changes nothing among the others.
      const one = nodes[a], other = nodes[b], now = cost([a, b])
      if (now <= 1) continue
      put(a, seat(one, other.angle)); put(b, seat(other, one.angle))
      if (cost([a, b]) < now - 1) trades = true
      else { put(a, one); put(b, other) }
    }
  }
}

/** Whether a line passes through a rectangle. */
function crosses(from: { x: number; y: number }, to: { x: number; y: number }, rect: Rect): boolean {
  if (Math.max(from.x, to.x) <= rect.left || Math.min(from.x, to.x) >= rect.right || Math.max(from.y, to.y) <= rect.top || Math.min(from.y, to.y) >= rect.bottom) return false
  let first = 0, last = 1
  for (const [start, way, low, high] of [[from.x, to.x - from.x, rect.left, rect.right], [from.y, to.y - from.y, rect.top, rect.bottom]]) {
    if (Math.abs(way) < 1e-9) { if (start <= low || start >= high) return false; continue }
    const one = (low - start) / way, two = (high - start) / way
    first = Math.max(first, Math.min(one, two)); last = Math.min(last, Math.max(one, two))
  }
  return first < last
}

type Spot = { x: number; y: number }
const turn = (a: Spot, b: Spot, c: Spot) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
/** Whether two lines cut each other. */
const cut = (a: Spot, b: Spot, c: Spot, d: Spot) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0

/** A place for a name: where it stands, and at each size its room and the line that joins it to its ball. */
type Place = NamePlace & { far: number; at: { name: Rect; from: { x: number; y: number }; to: { x: number; y: number } | null }[] }

/**
 * A place for each name, none in the way of another. One that has none left takes the place of those whom that has troubled
 * least, and they look again. Gives `best` back where it does not name more.
 */
function seatNames(waiting: OrbitNode[], placesOf: (node: OrbitNode) => Iterable<Place>, meet: (one: Place, two: Place) => boolean, astray: (place: Place) => boolean, best: Map<OrbitNode, Place>): Map<OrbitNode, Place> {
  /** The nearest that is not astray, or else the nearest. */
  const nearest = (among: Iterable<Place>, fits: (place: Place) => boolean) => {
    let last: Place | undefined
    for (const place of among) if ((!last || !astray(place)) && fits(place)) { if (!astray(place)) return place; last = place }
    return last
  }
  const taken = new Map<OrbitNode, Place>(), asked = new Map(waiting.map((node) => [node, 0]))
  for (let turn = 0; turn < TURNS && waiting.length; turn += 1) {
    const node = waiting.shift()!, against = (place: Place) => [...taken].filter(([, other]) => meet(place, other)).map(([other]) => other)
    const free = nearest(placesOf(node), (place) => ![...taken.values()].some((other) => meet(place, other)))
    if (free) taken.set(node, free)
    else {
      const price = (gone: OrbitNode[]) => gone.reduce((sum, other) => sum + 1 + asked.get(other)!, 0)
      const prices = new Map([...placesOf(node)].map((place) => [place, price(against(place))])), least = Math.min(...prices.values())
      const first = nearest(placesOf(node), (place) => prices.get(place) === least)
      if (!first) continue
      for (const other of against(first)) { taken.delete(other); waiting.push(other); asked.set(other, asked.get(other)! + 1) }
      taken.set(node, first)
    }
    if (taken.size > best.size) best = new Map(taken)
  }
  return best
}

/**
 * Gives as many names as can be a place that is clear at every size: beside the ball or, where something is in the way,
 * over it, under it or further out. The centre's name stands only where no ball is under it. Says from what size that is.
 */
function writeNames(nodes: OrbitNode[], { width, height }: PlotBox, centre: Centre, sizes: readonly number[]): number | null {
  const at = sizes.map((size) => rooms(centre, size)), balls = nodes.map(ballOf), room = at.map(({ middle }) => !balls.some((ball) => over(ball, middle)))
  const named = [0, ...CENTRE_FROM].find((from) => from <= sizes.at(-1)! && sizes.every((size, which) => size < from || room[which])) ?? null
  const inside = (name: Rect) => name.left >= 0 && name.right <= width && name.top >= 0 && name.bottom <= height
  /** What a name keeps clear of besides the other names: every ball but its own and, at each size, the centre's name. */
  const kept = nodes.map((_, index) => { const others = balls.filter((_, other) => other !== index); return at.map(({ middle }, which) => (named !== null && sizes[which] >= named ? [...others, middle] : others)) })
  // Mostly each has room beside its ball, and there is nothing to look for.
  if (at.every(({ nameAt }, which) => { const names = nodes.map(nameAt); return names.every((name, index) => inside(name) && !kept[index][which].some((other) => over(name, other)) && !names.some((other, before) => before < index && over(name, other))) })) return named
  /** The place at each size, or null where something stands in the way at one of them. */
  const clear = (node: OrbitNode, index: number, place: NamePlace & { far: number }): Place | null => {
    const found: Place['at'] = [], moved = { ...node, moved: place }
    for (const [which, size] of sizes.entries()) {
      const name = at[which].nameAt(moved), to = place.far > 1 ? { x: node.x + place.dx / size, y: node.y + place.dy / size } : null
      if (!inside(name) || kept[index][which].some((other) => over(name, other) || (to && crosses(node, to, other)))) return null
      // Away from its usual place a name never stands on its own tie, on the side of the centre: it would seem to be the centre's.
      if (place.far > 0 && crosses(centre, node, name)) return null
      found.push({ name, from: node, to })
    }
    return { ...place, at: found }
  }
  /** The places beside, over and under each ball that are clear of the balls, the centre's name and the edge. */
  const near = new Map(nodes.map((node, index) => {
    const above = node.radius + 11
    const beside = [{ ...nameFrom(node, true), far: 0 }, ...([['middle', 0, above], ['middle', 0, -above], ['start', 17, 0], ['end', -17, 0]] as const).map(([side, dx, dy]) => ({ side, dx, dy, far: 1 }))]
    return [node, beside.flatMap((place) => clear(node, index, place) ?? [])]
  }))
  const away = new Map<OrbitNode, Place[]>()
  /** Those further out, the nearest first. They are many, so they are looked for only for a name with no room by its ball. */
  const further = (node: OrbitNode): Place[] => {
    let found = away.get(node)
    if (!found) away.set(node, found = Array.from({ length: FURTHEST / STEP }, (_, step) => (step + 1) * STEP).flatMap((out) => TURNED.flatMap((turn) => {
      const place = { ...nameFrom({ ...node, angle: node.angle + turn }, true, out), far: out }
      // Two that go up side by side stand back to back.
      return place.side === 'middle' ? [place, { ...place, side: place.dx < 0 ? 'end' as const : 'start' as const }] : [place]
    })).flatMap((place) => clear(node, nodes.indexOf(node), place) ?? []))
    return found
  }
  const placesOf = function* (node: OrbitNode) { yield* near.get(node)!; yield* further(node) }
  const strays = new Map<Place, boolean>()
  /** Over another tie it would seem to be that one's, so such a place is the last to be taken. Asked only of those that could be. */
  const astray = (place: Place) => {
    let answer = strays.get(place)
    if (answer === undefined) strays.set(place, answer = place.far > 0 && place.at.some(({ name, from, to }) => nodes.some((other) => other !== from && (crosses(centre, other, name) || (to && cut(centre, other, from, to))))))
    return answer
  }
  const known = new Map<Place, Map<Place, boolean>>()
  const inTheWay = (one: Place, two: Place) => one.at.some(({ name, from, to }, which) => {
    const other = two.at[which]
    return over(name, other.name) || (to && crosses(from, to, other.name)) || (other.to && crosses(other.from, other.to, name)) || (to && other.to && cut(from, to, other.from, other.to))
  })
  // Asked again and again of the same two.
  const meet = (one: Place, two: Place) => {
    let said = known.get(one)
    if (!said) known.set(one, said = new Map())
    let answer = said.get(two)
    if (answer === undefined) said.set(two, answer = inTheWay(one, two))
    return answer
  }
  const few = (a: OrbitNode, b: OrbitNode) => near.get(a)!.length - near.get(b)!.length, close = (a: OrbitNode, b: OrbitNode) => b.correlation - a.correlation
  let best = new Map<OrbitNode, Place>()
  for (const order of [(a: OrbitNode, b: OrbitNode) => few(a, b) || close(a, b), close, (a: OrbitNode, b: OrbitNode) => close(b, a)]) {
    if (best.size < nodes.length) best = seatNames([...nodes].sort(order), placesOf, meet, astray, best)
  }
  for (const node of nodes) {
    const place = best.get(node)
    if (!place) node.unnamed = true
    else if (place.far) node.moved = { side: place.side, dx: place.dx, dy: place.dy, joined: place.far > 1 }
  }
  return named
}

export function orbitGeometry(input: OrbitInput, box: PlotBox): OrbitGeometry {
  const centre = { x: box.width / 2, y: box.height / 2 }
  const compact = box.width < 800
  const outer = Math.min(box.width, box.height) / 2 - (compact ? 74 : 70)
  const core = compact ? 18 : 20
  const inner = core + (compact ? 26 : 34)
  // One fixed scale: the same distance always means the same correlation, on every page.
  const near = inner + 6
  const far = outer - 8
  const even = input.scale === 'even'
  const radiusOf = (value: number) => near + (even ? 1 - Math.max(0, Math.min(1, value)) : orbitReach(value)) * (far - near)
  // Hidden ties are weaker than every visible one, so they sit outside the weakest visible tie.
  const weakest = input.ties.length ? Math.max(...input.ties.map((tie) => radiusOf(tie.correlation))) : near
  const ghostFrom = Math.min(weakest + 12, outer - 22)
  const ghostTo = outer - 6
  const ordered = groups(input)
  const widths = spans(ordered.map((group) => group.weight))
  let cursor = TOP - (widths[0] ?? 0) / 2
  const sectors: OrbitSector[] = []
  const nodes: OrbitNode[] = []
  const ghosts: OrbitGhost[] = []
  /** The first and the one after the last tie of each sector. */
  const seats: [number, number][] = []
  const seat = ({ symbol, zoneId, correlation }: OrbitTie, angle: number): OrbitNode => {
    const at = point(centre.x, centre.y, radiusOf(correlation), angle), from = point(centre.x, centre.y, core + 4, angle), strength = orbitStrength(correlation)
    return { symbol, zoneId, correlation, x: round(at.x), y: round(at.y), angle, strength, radius: round((compact ? 6 : 7) + strength * (compact ? 4 : 5)), from: { x: round(from.x), y: round(from.y) } }
  }
  ordered.forEach((group, index) => {
    const start = cursor
    const end = cursor + (widths[index] ?? 0)
    cursor = end + GAP
    const mid = (start + end) / 2
    const labelAt = point(centre.x, centre.y, outer + (compact ? 16 : 20), mid)
    sectors.push({
      zoneId: group.zoneId,
      start,
      end,
      path: sectorPath(centre.x, centre.y, inner, outer, start, end),
      arc: arcPath(centre.x, centre.y, outer, start, end),
      label: { x: round(labelAt.x), y: round(labelAt.y), anchor: anchorFor(mid) },
      middle: (() => {
        const at = point(centre.x, centre.y, group.ties.length ? (inner + outer) / 2 : (ghostFrom + ghostTo) / 2, mid)
        return { x: round(at.x), y: round(at.y) }
      })(),
    })
    if (!group.ties.length) {
      for (let ghost = 0; ghost < group.units; ghost += 1) {
        const spot = ghostSpot(ghost, group.units, start, end, ghostFrom, ghostTo)
        const at = point(centre.x, centre.y, spot.radius, spot.angle)
        ghosts.push({ x: round(at.x), y: round(at.y), radius: compact ? 5 : 6 })
      }
      return
    }
    const count = group.ties.length
    const slots = centreOut(count)
    seats.push([nodes.length, nodes.length + count])
    group.ties.forEach((tie, rank) => nodes.push(seat(tie, start + (end - start) * (((slots[rank] ?? rank) + 0.5) / count))))
  })
  let named: number | null = 0
  if (even) {
    const sizes = SIZES[compact ? 'compact' : 'wide'], middle = { ...centre, core, name: input.name ?? '' }
    settle(nodes, seats, seat, box, middle, sizes.usual)
    settle(nodes, seats, seat, box, middle, sizes.all[0])
    named = writeNames(nodes, box, middle, sizes.all)
  }
  // On a phone the rings sit close together: the middle one keeps its circle but not its number.
  // Raw ties sit in every direction, so their rings are read from the card, not from numbers among them.
  const rings = (even ? EVEN_RINGS : ORBIT_RINGS).map((value) => ({ radius: round(radiusOf(value)), value, labelled: !even && (!compact || value !== 0.25) }))
  const ringAngle = (sectors[0]?.start ?? TOP) - GAP / 2
  return { box, centre, core, named, inner, outer, sectors, nodes, ghosts, rings, ringAngle }
}
