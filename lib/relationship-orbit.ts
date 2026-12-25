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
  /** No room for its name among the others: it is written only while the ball is read. */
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

/** Where a tie's name stands from the middle of its ball, in pixels on screen. */
export function nameFrom({ angle, radius }: Pick<OrbitNode, 'angle' | 'radius'>, even: boolean): { side: 'start' | 'middle' | 'end'; dx: number; dy: number } {
  const side = anchorFor(angle), dy = Math.sin(angle)
  // Over or under its ball, a name of the even orbit clears it whatever its size.
  return { side, dx: Math.cos(angle) * 17, dy: even && side === 'middle' ? Math.sign(dy) * (radius + 11) : dy * 15 }
}

type Rect = { left: number; right: number; top: number; bottom: number }
const shared = (a: Rect, b: Rect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
const around = (x: number, y: number, width: number, height: number): Rect => ({ left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 })

/**
 * Trades places within each sector until no name covers another, a ball, the centre's name or the
 * edge, or no trade helps. Strength is the distance from the centre, so a trade changes nothing it says.
 */
function settle(nodes: OrbitNode[], seats: readonly (readonly [number, number])[], seat: (tie: OrbitTie, angle: number) => OrbitNode, { width, height }: PlotBox, centre: { x: number; y: number; below: number; name: string }, size: number): void {
  const letter = 7 / size, tall = 17 / size, middle = around(centre.x, centre.y + centre.below, centre.name.length * letter * 1.15 + 10 / size, 20 / size)
  const nameAt = (node: OrbitNode): Rect => {
    const { side, dx, dy } = nameFrom(node, true), wide = node.symbol.length * letter + 9 / size, x = node.x + dx / size
    return around(side === 'start' ? x + wide / 2 : side === 'end' ? x - wide / 2 : x, node.y + dy / size, wide, tall)
  }
  const cost = () => {
    const names = nodes.map(nameAt), balls = nodes.map((node) => around(node.x, node.y, node.radius * 2, node.radius * 2))
    return names.reduce((sum, name, index) => {
      const outside = (Math.max(0, -name.left) + Math.max(0, name.right - width) + Math.max(0, -name.top) + Math.max(0, name.bottom - height)) * tall
      return sum + outside * 4 + shared(name, middle) * 2 + shared(balls[index], middle) * 2 + balls.reduce((all, ball, at) => all + (at === index ? 0 : shared(name, ball) * 2 + (at > index ? shared(name, names[at]) * 2 + shared(balls[index], ball) : 0)), 0)
    }, 0)
  }
  let now = cost()
  for (let pass = 0; pass < 4 && now > 0; pass += 1) {
    const before = now
    for (const [first, end] of seats) for (let a = first; a < end; a += 1) for (let b = a + 1; b < end; b += 1) {
      const was = [nodes[a], nodes[b]]
      nodes[a] = seat(was[0], was[1].angle); nodes[b] = seat(was[1], was[0].angle)
      const then = cost()
      if (then < now - 1) now = then
      else [nodes[a], nodes[b]] = was
    }
    if (now === before) break
  }
  nameThoseWithRoom(nodes, nameAt, middle, { width, height })
}

/** Where names are still in each other's way, the closer tie is given its place first. Near the centre even that one can have no room. */
function nameThoseWithRoom(nodes: OrbitNode[], nameAt: (node: OrbitNode) => Rect, middle: Rect, { width, height }: PlotBox): void {
  const kept = [middle]
  for (const node of [...nodes].sort((a, b) => b.correlation - a.correlation)) {
    const name = nameAt(node), balls = nodes.filter((other) => other !== node).map((other) => around(other.x, other.y, other.radius * 2, other.radius * 2))
    const inside = name.left >= 0 && name.right <= width && name.top >= 0 && name.bottom <= height
    if (inside && ![...kept, ...balls].some((other) => shared(name, other) > 0)) kept.push(name)
    else node.unnamed = true
  }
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
  if (even) settle(nodes, seats, seat, box, { ...centre, below: core + 14 + 10 / (compact ? 0.56 : 0.9), name: input.name ?? '' }, compact ? 0.56 : 0.9)
  // On a phone the rings sit close together: the middle one keeps its circle but not its number.
  // Raw ties sit in every direction, so their rings are read from the card, not from numbers among them.
  const rings = (even ? EVEN_RINGS : ORBIT_RINGS).map((value) => ({ radius: round(radiusOf(value)), value, labelled: !even && (!compact || value !== 0.25) }))
  const ringAngle = (sectors[0]?.start ?? TOP) - GAP / 2
  return { box, centre, core, inner, outer, sectors, nodes, ghosts, rings, ringAngle }
}
