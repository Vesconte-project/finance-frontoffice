import { ENTER, type Answer } from './answers'
import { dice, past } from './past'

/** How much sand comes to a company: about 15% more for every point that the model is surer; and from the site's own 55% on, where it is in, so many times as much. */
const POINT = 7
const OPEN = 3.5
/** How much of the sand that arrives beat SPY: most of it over this answer, little under it. The rest stays behind on the way. */
const EVEN = 54.75
const TURN = 0.2
const [LEAST, MOST] = [0.07, 0.9]
const SEED = 47

/** The share of all the sand that comes to each company on a day. The whole is the same on every day. */
export function shares(answers: readonly Answer[]) {
  const amounts = answers.map(({ says }) => Math.exp((says - ENTER) / POINT) * (says >= ENTER ? OPEN : 1))
  const all = amounts.reduce((sum, amount) => sum + amount, 0)
  return amounts.map((amount) => amount / all)
}
const golden = (says: number) => LEAST + (MOST - LEAST) / (1 + Math.exp((EVEN - says) / TURN))
let mixed = 0
/** How much of the whole past beat SPY. */
const before = () => (mixed ||= past().beat.reduce((sum, one) => sum + one, 0) / past().count)

/** In pixels of the page: how wide the drawing is; where the window's right edge stands in it, up to which the rows are open from the left; the middle of each row, how high a row is, and how far before the edge its line ends; where the past comes in at the right, or null where there is no room to see it, and each stream comes from the screen's edge beside its row; how many grains, and their size. */
export type Size = { width: number; edge: number; rows: readonly number[]; row: number; pad: number; from: readonly [top: number, bottom: number] | null; many: number; grain: number }
export type Ink = { bg: string; line: string; chosen: string; won: string; lost: string }

/**
 * The way of one company's sand, from the past into its row. `at` says where the grain is that runs at `u` across it (from
 * -1, the upper side where it comes in, to 1) and has come to `x`: pixels right of the window's edge, and left of it under 0.
 * Where the stream turns over, x goes on as the length of the way. `weigh`: how much of the sand is at x; `curl`: where it begins to turn.
 */
type Way = { last: number; curl: number; at: (u: number, x: number) => readonly [x: number, y: number]; weigh: (x: number) => number; mouth: (x: number) => number }
/** A grain at rest: whose it is, how far it has come on its way, where across it, and how far it has strayed. */
export type Grain = { of: number; way: Way; x: number; u: number; off: readonly [x: number, y: number]; ink: number; won: boolean; size: number }

const INKS = 12
const hold = (part: number, from = 0, to = 1) => Math.max(from, Math.min(to, part))
const soft = (part: number) => { const at = hold(part); return at * at * (3 - 2 * at) }
const mix = (from: number, to: number, part: number) => from + (to - from) * part

/** A smooth way from one place to the next: at x, y, with so much slope; level outside of them. */
function bend(at: number, [x0, y0, m0]: readonly [number, number, number], [x1, y1, m1]: readonly [number, number, number]) {
  const [t, long] = [hold((at - x0) / (x1 - x0)), x1 - x0]
  return mix(y0, y1, soft(t)) + long * t * (1 - t) * (m0 * (1 - t) - m1 * t)
}

/** Smooth noise between -1 and 1 over two directions, always the same. */
const LATTICE = Float32Array.from({ length: 65536 }, ((next) => () => next() * 2 - 1)(dice(5).flat))
function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [soft(x - i), soft(y - j)]
  const at = (right: number, down: number) => LATTICE[((i + right) & 255) * 256 + ((j + down) & 255)]
  return mix(mix(at(0, 0), at(0, 1), b), mix(at(1, 0), at(1, 1), b), a)
}

/**
 * How each company's sand turns over, in the order of the rows, the same on every day: from which side of the row (1: it comes
 * in at the top and rolls down), how often, how much smaller it gets on the way, how long it is for its height, how much of its
 * height the sand itself takes, how wide it still is at the end, how far in the row it stands, and
 * its strands: up to where across the stream each is, and how far it goes.
 */
type Turn = { side: 1 | -1; turns: number; tight: number; long: number; thick: number; end: number; at: number; strands: readonly (readonly [to: number, goes: number])[] }
const TURNS: readonly Turn[] = [
  { side: -1, turns: 1.3, tight: 0.4, long: 3.2, thick: 0.16, end: 0.5, at: 0.52, strands: [[0.27, 0.74], [0.72, 1], [1, 0.86]] },
  { side: 1, turns: 1.7, tight: 0.45, long: 1.5, thick: 0.16, end: 0.3, at: 0.27, strands: [[0.6, 1], [1, 0.86]] },
  { side: 1, turns: 1.75, tight: 0.38, long: 2.7, thick: 0.17, end: 0.42, at: 0.6, strands: [[0.4, 0.74], [0.63, 0.9], [1, 1]] },
  { side: 1, turns: 1.3, tight: 0.42, long: 1.4, thick: 0.17, end: 0.3, at: 0.17, strands: [[1, 1]] },
  { side: -1, turns: 1.2, tight: 0.32, long: 2, thick: 0.18, end: 0.8, at: 0.36, strands: [[0.24, 0.7], [0.6, 0.9], [1, 1]] },
  { side: -1, turns: 2.1, tight: 0.42, long: 1.3, thick: 0.14, end: 0.3, at: 0.4, strands: [[0.58, 1], [1, 0.84]] },
  { side: -1, turns: 1.4, tight: 0.42, long: 1.7, thick: 0.17, end: 0.3, at: 0.2, strands: [[1, 1]] },
  { side: -1, turns: 0.95, tight: 0.12, long: 2.6, thick: 0.19, end: 1.1, at: 0.46, strands: [[0.25, 0.6], [0.55, 0.84], [1, 1]] },
]

/** The middle line of a curl, with the direction across it, at even steps of the turn; the way in is from the right, along the x axis. */
const STEP = 0.02
function roll({ side, turns, tight, long }: Turn) {
  const points: { x: number; y: number; s: number; over: number; down: number }[] = [{ x: 0, y: 0, s: 0, over: 0, down: 1 }]
  let [x, y, s] = [0, 0, 0]
  for (let turn = STEP / 2; turn < turns * 2 * Math.PI; turn += STEP) {
    // It bends little at first and then ever more; the long ones are long outside and rounder within.
    const step = STEP * Math.exp((-tight * turn) / 3) * (1 + 2.2 * Math.exp(-turn / 0.3))
    const [right, down] = [-step * Math.cos(turn) * (1 + (long - 1) * Math.exp(-turn / 9)), side * step * Math.sin(turn)]
    const far = Math.hypot(right, down)
    x += right
    y += down
    s += far
    points.push({ x, y, s, over: down / far, down: -right / far })
  }
  return points
}

/** The way of a company's sand on a day; `slotTop` and `slot`: where its place in the past begins and how large it is, as parts of the whole. It bends the same way on every day, and is only wider or thinner. */
function lead(one: number, share: number, [slotTop, slot]: readonly [number, number], middleOfRow: number, { width, edge, row, from }: Size): Way {
  const { flat } = dice(SEED + one * 1000 + 1)
  const wide = width + 24 - edge
  // 0 for a trickle, 1 for a stream.
  const rich = soft(share / 0.14)
  const half = 0.5 * (1.5 + 1.08 * row * (1 - Math.exp(-4.2 * share))) * mix(0.62, 1, rich)

  // The curl: how high it is follows the sand, and it always stays in its row.
  const kind = TURNS[one]
  const tall = 17 + (row - 28) * (1 - Math.exp(-8.6 * share))
  const thin = Math.min(half, mix(0.05, kind.thick, rich) * tall)
  // Where the rows are long for their height, so is it.
  const points = roll({ ...kind, long: kind.long * (edge / row / 3.5) ** 0.4 })
  const all = points.length - 1
  const wane = (part: number) => mix(1, kind.end, part)
  const sides = points.map(({ y }) => y)
  const [low, up] = [sides.indexOf(Math.max(...sides)), sides.indexOf(Math.min(...sides))]
  const scale = (tall - thin * (wane(low / all) + wane(up / all))) / (sides[low] - sides[up])
  const left = Math.min(...points.map(({ x }) => x)) * scale - thin
  // It is entered this high, and begins to turn here.
  const enter = middleOfRow - 0.5 * tall + (kind.side > 0 ? thin : tall - thin)
  const right = Math.max(...points.slice(Math.round(Math.PI / STEP)).map(({ x }) => x)) * scale
  const curl = Math.max(-kind.at * edge - (left + right) / 2, 12 - edge - left)
  const long = points[all].s * scale

  // In the past it is as wide as its share; there it gathers and turns to its row. All of them bend alike, so that none comes
  // over another, and pass the window's edge near the middle of their rows; from there each falls into its curl, or rises to it like a wave.
  const mouth = (x: number) => (from ? soft((x / wide - 0.7) / 0.27) : 0)
  const [top, high] = from ? [from[0], from[1] - from[0]] : [0, 0]
  const source = from ? top + (slotTop + slot / 2) * high : middleOfRow - 0.3 * wide
  const [pass, far] = [0.06 * wide, 0.92 * wide]
  const slope = (0.75 * (source - middleOfRow)) / (far - pass)
  const middle = (x: number) => (x < pass ? bend(x, [curl, enter, 0], [pass, middleOfRow, slope]) : bend(x, [pass, middleOfRow, slope], [far, source, 0]))
  const steep = (x: number) => (from ? Math.hypot(1, (middle(x + 3) - middle(x - 3)) / 6) : 1)
  const held = (x: number) => 1 - soft((x - curl) / (pass + 0.35 * edge - curl))
  const spread = (x: number) => mix(half, thin, held(x))

  // The sand is drawn together in some places and thin in others, and parts round dark islands.
  const [coarse, fine] = [Math.max(1.2, half / 15), Math.max(2, half / 5)]
  const count = Math.round((from ? 4 * Math.sqrt(wide / 430) : 2) * rich)
  const islands = Array.from({ length: count }, (_, at) => ({
    x: mix(0.6 * curl, 0.75 * wide, (at + 0.7 * flat()) / count), long: (0.13 + 0.08 * flat()) * Math.sqrt(430 * wide), u: (at % 2 ? 1 : -1) * (0.1 + 0.4 * flat()), size: 0.2 + 0.3 * flat(),
  }))
  const strand = (u: number) => kind.strands.findIndex(([to]) => u <= to * 2 - 1)

  /** Where across the stream a grain runs, from -1 to 1. */
  const across = (u: number, x: number) => {
    let side = u + (0.6 / coarse) * noise(u * coarse + one * 17, x / 140 + one * 9) + (0.55 / fine) * noise(u * fine + one * 31, x / 90)
    for (const island of islands) {
      const off = (x - island.x) / island.long
      if (Math.abs(off) < 1) side += Math.sign(u - island.u) * island.size * (1 - off * off) ** 2 * Math.exp(-Math.abs(u - island.u) / 0.6)
    }
    // As it turns over, it parts into a few strands with dark ground between them.
    const apart = soft((curl + 0.25 * long - x) / (0.5 * long))
    if (!apart) return side
    const of = strand(u)
    const [begins, ends] = [of ? kind.strands[of - 1][0] * 2 - 1 : -1, kind.strands[of][0] * 2 - 1]
    const own = hold((u - begins) / (ends - begins), 0.01, 0.99) * 2 - 1
    const loose = (Math.log((1 + own) / (1 - own)) / 5.2) * (0.8 + 0.35 * noise(of * 7 + one * 3, x / 40))
    const sways = 0.16 * noise(of * 5 + one * 13, x / 60)
    return mix(side, (begins + ends) / 2 + ((ends - begins) / 2) * loose + sways, 0.88 * apart)
  }

  return {
    last: curl - long, curl, mouth,
    at(u, x) {
      const side = across(u, x)
      if (x < curl) {
        // Every strand goes its own part of the turn.
        const s = ((curl - x) * kind.strands[strand(u)][1]) / scale
        let [a, b] = [0, all]
        while (b - a > 1) { const mid = (a + b) >> 1; if (points[mid].s <= s) a = mid; else b = mid }
        const part = hold((s - points[a].s) / (points[b].s - points[a].s))
        const out = side * thin * wane((a + part) / all)
        return [curl + mix(points[a].x, points[b].x, part) * scale + out * mix(points[a].over, points[b].over, part), enter + mix(points[a].y, points[b].y, part) * scale + out * mix(points[a].down, points[b].down, part)]
      }
      const past = mouth(x)
      const open = soft(x / 110)
      const runs = middle(x) + (1 - past) * (side * spread(x) * steep(x) ** 0.8 * (1 - 0.2 * soft((3 * x) / wide)) + open * 5 * noise(one * 5, x / 120)) + past * u * slot * high * 0.6
      // All the streams swing together, so that none comes over another.
      return [x, runs + (from ? open * soft((2 * x) / wide) * 14 * (noise(9, x / 170) + past * noise(u * share * 6 + slotTop * 6, x / 90)) : 0)]
    },
    weigh(x) {
      const inside = hold((curl - x) / long)
      return (1 + mix(2, 0.8, rich) * held(x)) * steep(x) * 2 * mix(half, thin, 0.8 * held(x)) * (1 - soft((inside - mix(0.75, 0.62, rich)) / mix(0.25, 0.38, rich))) * mix(1, mix(0.25, 1.25, rich), mouth(x / mix(0.85, 1, rich)))
    },
  }
}

/** The sand of one day at rest, every grain on its way. */
function lay(answers: readonly Answer[], size: Size) {
  const wide = size.width + 24 - size.edge
  const part = shares(answers)
  const all = before()
  const grains: Grain[] = []
  // Thin streams have a little more room in the past than their share, so that there is dark ground on both sides of them.
  const slots = part.map((share) => 0.8 * share + 0.2 / part.length)
  for (const of of answers.keys()) {
    const share = part[of]
    const rich = soft(share / 0.14)
    const gold = golden(answers[of].says)
    const way = lead(of, share, [slots.slice(0, of).reduce((sum, slot) => sum + slot, 0), slots[of]], size.rows[of], size)
    const { flat, bell } = dice(SEED + of * 1000 + 2)

    let sum = 0
    const sums = Array.from({ length: Math.ceil((wide - way.last) / 3) }, (_, step) => (sum += way.weigh(step * 3 + 1.5 + way.last)))
    const count = Math.round(size.many * share)
    let step = 0
    for (let one = 0; one < count; one++) {
      // One after the other along the way, so that a thin stream has no holes.
      const next = ((one + 0.5 + (flat() - 0.5) * mix(0.5, 1, rich)) / count) * sum
      while (step < sums.length - 1 && sums[step] < next) step++
      const x = (step + flat()) * 3 + way.last
      const u = hold((flat() - 0.5) * 1.75 + 0.09 * bell(), -1, 1)
      const mouth = way.mouth(x)
      const sorted = size.from ? 1 - soft((x / wide - 0.35) / 0.55) : 1
      const won = flat() < mix(all, gold, sorted)
      // What did not beat SPY falls out of a rich stream where it leaves the past.
      const falls = won ? 0 : 26 * rich * sorted * (1 - sorted) * bell()
      const chance = flat()
      // None strays where the sand turns over, so that the ground between its strands is dark.
      const free = soft((x - way.curl) / (0.6 * size.edge))
      const stray = chance < 0.035 * free
      const loose = stray ? 5 : mix(0.007 * size.row, 1, free) * (chance < 0.22 ? mix(1.3, 2.3, rich * free) : mix(0.6, 1.35, rich)) * mix(1, 3, mouth * rich)
      const lit = mix(0.62, 1, flat()) * mix(1.15, 1, rich) * (1 - 0.4 * Math.min(1, Math.abs(u)) ** 4) * (1 + 0.25 * noise(u * 3 + of, x / 40)) * (stray ? 0.6 : 1) * (won ? 1 : 0.85)
      grains.push({ of, way, x, u, won, off: [loose * bell() * mix(0.5, 1, rich), loose * bell() + falls], ink: mix(lit, mix(0.25, 0.42, flat()), mouth), size: size.grain * mix(0.85, 1, rich) })
    }
  }
  return grains
}

/** Where a grain is. */
function place({ way, x, u, off }: Grain) {
  const [right, down] = way.at(u, x)
  return [right + off[0], down + off[1]] as const
}

export function flow(answers: readonly Answer[], size: Size) {
  const grains = lay(answers, size)
  const places = grains.map(place)
  return {
    grains, places,
    /** Paints all of it once; with a row chosen (or else -1) the others are quiet. */
    draw(pen: CanvasRenderingContext2D, ink: Ink, dots: number, chosen: number) {
      pen.fillStyle = ink.bg
      pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
      // The lines of the rows and the ground of the chosen one, so that the sand runs over them and not under.
      if (chosen >= 0) {
        pen.fillStyle = ink.chosen
        pen.globalAlpha = 0.19
        pen.fillRect(0, Math.round((size.rows[chosen] - size.row / 2) * dots), Math.round(size.edge * dots), Math.round(size.row * dots))
        pen.globalAlpha = 1
      }
      pen.fillStyle = ink.line
      for (const [at, middle] of size.rows.entries()) if (at !== chosen) pen.fillRect(0, Math.round((middle - size.row / 2) * dots), Math.round((size.edge - size.pad) * dots), Math.max(1, Math.floor(dots)))
      const piles = Array.from({ length: 2 * (INKS + 1) }, (): number[] => [])
      for (const [index, { of, won, ink: strong }] of grains.entries()) piles[(won ? INKS + 1 : 0) + Math.round(hold(strong * (chosen < 0 || of === chosen ? 1 : 0.3)) * INKS)].push(index)
      for (const [pile, indexes] of piles.entries()) {
        pen.fillStyle = pile > INKS ? ink.won : ink.lost
        pen.globalAlpha = (pile % (INKS + 1)) / INKS
        for (const index of indexes) {
          const [x, y] = places[index]
          // Grains are of different sizes, and each is whole dots of the screen.
          const side = Math.max(1, Math.floor(grains[index].size * dots + ((index * 0.618) % 1)))
          pen.fillRect(Math.round((size.edge + x) * dots), Math.round(y * dots), side, side)
        }
      }
      pen.globalAlpha = 1
    },
  }
}
