import { ENTER, type Answer } from './answers'
import { figure, type Figure, type Point } from './figure'
import { dice, past } from './past'

/** How much sand comes to a company: about 8% more for every point that the model is surer; and from the site's own 55% on, where it is in, so many times as much. */
const POINT = 13
const OPEN = 3
/** How much of the sand that arrives beat SPY: most of it over this answer, little under it. The rest stays behind on the way. */
const EVEN = 54.75
const TURN = 0.2
const [LEAST, MOST] = [0.1, 0.9]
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

/** In pixels of the page: how wide the drawing is; where the window's right edge stands in it, up to which the rows are open from the left; the top of each row, and how high a row is; where the past comes in at the right, or null where there is no room to see it, and each stream comes from the screen's edge beside its row; how many grains, and their size; the typeface of the numbers, and how far left of the window's edge they end. */
export type Size = { width: number; edge: number; ends: number; tops: readonly number[]; row: number; from: readonly [top: number, bottom: number] | null; many: number; grain: number; family: string }
/** `wonRead`, `lostRead`: the same colours where they have to be read, in the numbers; `row`: laid thinly over the ground of the chosen row. */
export type Ink = { bg: string; row: string; won: string; lost: string; wonRead: string; lostRead: string }

/**
 * The way of one company's sand: from the past to its row, where it parts, and each part runs into a stroke of the number. A
 * grain keeps its place `u` across it (from -1, the upper side, to 1); `x` is how far right of the window's edge it is, and left
 * of `gate` how far it still is from its stroke.
 */
type Way = { gate: number; join: number; mouth: (x: number) => number; at: (u: number, x: number) => Point; weigh: (x: number) => number }
/** A grain at rest: whose it is, how far it has come on its way, where across it, how far it has strayed; and its place in the number, if it is there already; `read`: whether it has the colour of the numbers. */
export type Grain = { of: number; way: Way; x: number; u: number; off: Point; to: Point | null; ink: number; won: boolean; read: boolean; size: number }

const INKS = 12
/** How much of its colour lies over the chosen row; the part under its words is the page's (TodaySorted.module.css). */
const ROW = 0.19
/** So far right of the window's edge a stream begins to part: its strands become strokes inside the window. */
const GATE = 16
/** The upper part of the percent sign's slash is not drawn: the stream itself comes over in a crest and runs down it. */
const CREST = 0.3
const hold = (part: number, from = 0, to = 1) => Math.max(from, Math.min(to, part))
const soft = (part: number) => { const at = hold(part); return at * at * (3 - 2 * at) }
const mix = (from: number, to: number, part: number) => from + (to - from) * part

/** Smooth noise between -1 and 1 over two directions, always the same. */
const LATTICE = Float32Array.from({ length: 65536 }, ((next) => () => next() * 2 - 1)(dice(5).flat))
function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [soft(x - i), soft(y - j)]
  const at = (right: number, down: number) => LATTICE[((i + right) & 255) * 256 + ((j + down) & 255)]
  return mix(mix(at(0, 0), at(0, 1), b), mix(at(1, 0), at(1, 1), b), a)
}

/** How heavy a number is drawn, from the share of the sand that is there to draw it; and its height with it, from 0 to 1. */
const heavy = (share: number) => 1 - Math.exp(-share / 0.1)
/** How much of a stroke's width is drawn, from its middle on. The percent sign is drawn lighter where the sand is much, so that its rings stay open. */
const thick = (share: number, percent: boolean) => (0.26 + 1.1 * heavy(share)) * (percent ? mix(1, 0.74, heavy(share)) : 1)

/** Places at even steps on a line through some points; `along`: which way it runs there, and how strongly. */
const STEPS = 64
type Knot = { at: Point; along: Point; pull: number }
function line(knots: readonly Knot[]) {
  const dense: Point[] = []
  for (let one = 0; one < knots.length - 1; one++) {
    const [from, to] = [knots[one], knots[one + 1]]
    const long = Math.hypot(to.at[0] - from.at[0], to.at[1] - from.at[1])
    for (let step = one ? 1 : 0; step <= STEPS; step++) {
      const t = step / STEPS
      const back = 1 - t
      const by = (axis: 0 | 1) => back * back * (1 + 2 * t) * from.at[axis] + t * back * back * long * from.pull * from.along[axis] + t * t * (3 - 2 * t) * to.at[axis] - t * t * back * long * to.pull * to.along[axis]
      dense.push([by(0), by(1)])
    }
  }
  let sum = 0
  const sums = dense.map(([x, y], at) => (sum += at ? Math.hypot(x - dense[at - 1][0], y - dense[at - 1][1]) : 0))
  let at = 0
  return Array.from({ length: STEPS + 1 }, (_, step): Point => {
    const next = (step / STEPS) * sum
    while (at < sums.length - 2 && sums[at + 1] < next) at++
    const part = (next - sums[at]) / (sums[at + 1] - sums[at])
    return [mix(dense[at][0], dense[at + 1][0], part), mix(dense[at][1], dense[at + 1][1], part)]
  })
}

/** The way of a company's sand on a day; `over`: the shares of those above it. It bends the same way on every day, and is only wider or thinner. */
function lead(one: number, share: number, over: number, number: Figure, [right, centre]: Point, { width, edge, row, from }: Size): Way {
  const { flat } = dice(SEED + one * 1000 + 1)
  const wide = width + 24 - edge
  // 0 for a trickle, 1 for a stream.
  const rich = soft(share / 0.14)
  const high = 1.5 + 0.98 * row * (1 - Math.exp(-4.2 * share))
  const half = 0.5 * high * mix(0.32, 1, rich)
  const gate = Math.min(GATE, wide * 0.3)

  // In the past it is as wide as its share; there it gathers, and then turns to its row.
  const mouth = (x: number) => (from ? soft((x / wide - 0.7) / 0.27) : 0)
  const [top, tall] = from ? [from[0], from[1] - from[0]] : [0, 0]
  const ends = centre + mix(-0.5 * number.high - 5, -0.1 * row, rich)
  const source = from ? top + (over + share / 2) * tall : ends - 0.3 * wide
  const [near, far] = [(0.04 * flat() - 0.12) * wide, (0.89 + 0.05 * flat()) * wide]
  const middle = (x: number) => mix(ends, source, soft((x - near) / (far - near)))
  const slope = (x: number) => (from ? (middle(x + 3) - middle(x - 3)) / 6 : 0)
  const steep = (x: number) => Math.hypot(1, slope(x))

  // The sand is drawn together in some places and thin in others, and parts round dark islands.
  const [coarse, fine] = [Math.max(1.2, half / 15), Math.max(2, half / 5)]
  const count = from ? Math.round(3 * rich * Math.sqrt(wide / 430)) : 0
  const islands = Array.from({ length: count }, (_, at) => ({
    x: wide * (0.24 + (0.52 * (at + 0.7 * flat())) / count), long: (0.13 + 0.08 * flat()) * Math.sqrt(430 * wide), u: (at % 2 ? 1 : -1) * (0.1 + 0.4 * flat()), size: 0.2 + 0.3 * flat(),
  }))
  const runs = (u: number, x: number) => {
    const open = soft((x - gate) / 110)
    let side = u + mix(0.5, 1, open) * ((0.6 / coarse) * noise(u * coarse + one * 17, x / 140 + one * 9) + (0.55 / fine) * noise(u * fine + one * 31, x / 90))
    for (const island of islands) {
      const off = (x - island.x) / island.long
      if (Math.abs(off) < 1) side += Math.sign(u - island.u) * island.size * (1 - off * off) ** 2 * Math.exp(-Math.abs(u - island.u) / 0.6)
    }
    const past = mouth(x)
    // All the streams swing together, so that none comes over another.
    const swing = from ? open * soft((2 * x) / wide) * 14 * (noise(9, x / 170) + past * noise(u * share * 6 + over * 6, x / 90)) : 0
    return middle(x) + (1 - past) * (side * half * steep(x) ** 0.8 * (1 - 0.2 * soft((3 * x) / wide)) + open * 5 * noise(one * 5, x / 120)) + past * u * share * tall * 0.6 + swing
  }

  // Where it parts, from above to below: down the percent sign's slash, and into its lower ring from outside. A trickle has the slash only.
  const many = hold((rich - 0.6) / 0.4)
  const sign = number.half * thick(share, true)
  const above = -0.5 * number.high
  const [slash, foot, ring] = [number.tip(2, 0.5, 1, [0.4, -1]), number.tip(2, 0.1, 0.5, [-0.4, 1]), number.tip(2, 0.55, 1, [0.1, 1])]
  const down = Math.hypot(foot[0] - slash[0], foot[1] - slash[1])
  const parts: { much: number; from: number; to: number; knots: Knot[] }[] = [
    {
      much: 1, from: sign, to: sign, knots: [
        { at: [slash[0] + 0.2 * number.high, above + 1.15 * sign], along: [-1, 0], pull: 0.8 },
        { at: [mix(slash[0], foot[0], CREST), mix(slash[1], foot[1], CREST)], along: [(foot[0] - slash[0]) / down, (foot[1] - slash[1]) / down], pull: 1 },
      ],
    },
    { much: 0.4 * many, from: 0.8 * sign, to: 0.55 * sign, knots: [{ at: ring, along: [-1, 0.06], pull: 1.3 }] },
  ]
  const all = parts.reduce((sum, { much }) => sum + much, 0)
  let begun = -1
  const lanes = parts.filter(({ much }) => much).map(({ much, from, to, knots }) => {
    const first = begun
    begun += (2 * much) / all
    const u = (first + begun) / 2
    const start = runs(u, gate)
    const ways = line([{ at: [gate, start], along: [-1, -slope(gate)], pull: 1 }, ...knots.map((knot) => ({ ...knot, at: [right + knot.at[0], centre + knot.at[1]] as Point }))])
    return { until: begun, u, wide: (begun - first) / 2, from, to, start, ways }
  })
  const join = gate - right - mix(slash[0], foot[0], CREST)

  return {
    gate, join, mouth,
    at(u, x) {
      const lane = lanes.find(({ until }) => u < until) ?? lanes[lanes.length - 1]
      // It begins to part before it is there.
      const own = lane.u + (u - lane.u) * mix(0.6, 1, soft((x - gate) / 130))
      if (x >= gate) return [x, runs(own, x)]
      const part = hold((gate - x) / join)
      const step = Math.min(STEPS - 1, Math.floor(part * STEPS))
      const [here, next] = [lane.ways[step], lane.ways[step + 1]]
      const long = Math.hypot(next[0] - here[0], next[1] - here[1])
      const drawn = soft(part * 1.25)
      const across = (drawn * (u - lane.u) * mix(lane.from, lane.to, part)) / lane.wide / long
      return [
        mix(here[0], next[0], part * STEPS - step) + across * (next[1] - here[1]),
        mix(here[1], next[1], part * STEPS - step) - across * (next[0] - here[0]) + (runs(own, gate) - lane.start) * (1 - drawn),
      ]
    },
    weigh(x) {
      if (x < gate) return mix(0.9, 1.9, rich) * high
      // A trickle keeps its few grains for where it can be seen.
      return steep(x) * 2 * half * mix(1, mix(0.15, 1.25, rich), mouth(x / mix(0.85, 1, rich))) * mix(mix(2.2, 1.35, rich), 1, soft((x - gate) / 160))
    },
  }
}

/** The sand of one day at rest, every grain on its way. */
function lay(answers: readonly Answer[], size: Size) {
  const wide = size.width + 24 - size.edge
  const part = shares(answers)
  const all = before()
  const grains: Grain[] = []
  let over = 0
  for (const of of answers.keys()) {
    const share = part[of]
    const rich = soft(share / 0.14)
    const gold = golden(answers[of].says)
    // What stands in a number is all one colour, or nearly: it says In or Out.
    const told = gold > 0.5 ? mix(gold, 1, 0.5) : 0
    const number = figure(`${answers[of].sure}%`, size.row * mix(0.46, 0.66, heavy(share)), size.family)
    const place: Point = [-size.ends, size.tops[of] + 0.52 * size.row]
    const way = lead(of, share, over, number, place, size)
    const { flat, bell } = dice(SEED + of * 1000 + 2)
    over += share
    const many = Math.round(size.many * share)

    // The number first: dense in the middle of its strokes, in strands that run along them, and loose at their edges.
    const { dots } = number
    const [digit, sign] = [thick(share, false), thick(share, true)]
    const slash = number.tip(2, 0.5, 1, [0.4, -1])
    const fulls = dots.map(({ x, y, across, percent }) => {
      // Here the stream itself is the slash.
      if (percent && x > slash[0] - 0.3 * number.high && y < slash[1] + CREST * 0.94 * number.high && x - slash[0] > -0.62 * (y - slash[1]) - 0.16 * number.high) return 0
      const inner = across / (percent ? sign : digit)
      if (inner > 1.33) return 0
      const strand = 1 + rich * (1.1 * noise(across * 4 + of * 13, x / 26 + y / 19 + 40) + 0.4 * noise(x / 6 + 90, y / 6 + of))
      return (1 - soft((inner / (1 + 0.16 * rich * noise(x / 9 + of * 7, y / 9)) - 0.74) / 0.4)) * Math.max(0.3 * rich, strand)
    })
    const full = fulls.reduce((sum, one) => sum + one, 0)
    const grain = size.grain * hold(number.high / 58, 0.7, 1)
    const wanted = Math.min(many * (size.from ? mix(0.68, 0.48, rich) : 0.75), ((full / 4) * mix(1.5, 2.1, rich)) / grain ** 2)
    // Laid evenly, or a thin stroke falls into dots: what a place has not used of its grain goes to those beside and under it.
    let written = 0
    let [now, under] = [new Float32Array(number.wide + 2), new Float32Array(number.wide + 2)]
    for (const [dot, { x, y, at, across }] of dots.entries()) {
      if (dot && y !== dots[dot - 1].y) { [now, under] = [under, now]; under.fill(0) }
      const here = (fulls[dot] * wanted) / full + now[at + 1]
      const is = here > 0.5 + mix(0.3, 0.9, rich) * (flat() - 0.5)
      const rest = here - (is ? 1 : 0)
      now[at + 2] += (rest * 7) / 16
      under[at] += (rest * 3) / 16
      under[at + 1] += (rest * 5) / 16
      under[at + 2] += rest / 16
      if (!is) continue
      written++
      const won = flat() < told
      const loose = mix(0.12, 0.4, rich)
      // Poured and not printed: the strokes are not quite straight.
      const [right, down] = [noise(x / 15, y / 15 + of * 11), noise(x / 15 + 50, y / 15 + of * 11)].map((by) => by * 0.024 * number.high)
      const lit = mix(mix(0.92, 0.7, rich), 1, flat()) * (won || !told ? 1 : 0.6) * (1.08 - 0.25 * Math.min(1, across) ** 3)
      grains.push({ of, way, x: way.gate - way.join, u: 2 * flat() - 1, won, read: true, to: [place[0] + x + right + loose * hold(bell(), -1.4, 1.4), place[1] + y + down + loose * hold(bell(), -1.4, 1.4)], off: [0, 0], ink: lit, size: grain })
    }

    let sum = 0
    const first = way.gate - way.join
    const sums = Array.from({ length: Math.ceil((wide - first) / 3) }, (_, step) => (sum += way.weigh(step * 3 + 1.5 + first)))
    const count = many - written
    let step = 0
    for (let one = 0; one < count; one++) {
      // One after the other along the way, so that a thin stream has no holes.
      const next = ((one + 0.5 + (flat() - 0.5) * mix(0.5, 1, rich)) / count) * sum
      while (step < sums.length - 1 && sums[step] < next) step++
      const x = (step + 1 - (sums[step] - next) / (sums[step] - (sums[step - 1] ?? 0))) * 3 + first
      const u = hold((flat() - 0.5) * 1.75 + 0.09 * bell(), -1.15, 1.15)
      const mouth = way.mouth(x)
      const sorted = size.from ? 1 - soft((x / wide - 0.35) / 0.55) : 1
      const near = soft((x - way.gate) / 120)
      const won = flat() < mix(told, mix(all, gold, sorted), near)
      // What did not beat SPY falls out of a rich stream where it leaves the past.
      const falls = won ? 0 : 26 * rich * sorted * (1 - sorted) * bell()
      const chance = flat()
      // Nothing strays where the numbers stand.
      const stray = chance < 0.035 * near
      const loose = (stray ? 5 : chance < 0.22 * near ? mix(0.8, 2.3, rich) : mix(0.4, 0.8, rich) * mix(0.65, 1, near)) * mix(1, 3, mouth * rich)
      const lit = mix(0.62, 1, flat()) * mix(1.15, 1, rich) * (1 - 0.4 * Math.min(1, Math.abs(u)) ** 4) * (1 + 0.25 * noise(u * 3 + of, x / 40)) * (stray ? 0.6 : 1) * (won ? 1 : 0.85)
      grains.push({ of, way, x, u, won, read: flat() > near, to: null, off: [loose * bell() * mix(0.5, 1, rich), loose * bell() + falls], ink: mix(lit, mix(0.25, 0.42, flat()), mouth), size: size.grain })
    }
  }
  return grains
}

/** Where a grain is. */
function place({ way, x, u, off, to }: Grain): Point {
  if (to) return to
  const [right, down] = way.at(u, x)
  return [right + off[0], down + off[1]]
}

export function flow(answers: readonly Answer[], size: Size) {
  const grains = lay(answers, size)
  const places = grains.map(place)
  return {
    grains, places,
    /** Paints all of it once; with a row chosen (or else -1) the others are quiet, and less so towards their numbers, for these are still read. */
    draw(pen: CanvasRenderingContext2D, ink: Ink, dots: number, chosen: number) {
      pen.fillStyle = ink.bg
      pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
      if (chosen >= 0) {
        pen.fillStyle = ink.row
        pen.globalAlpha = ROW
        pen.fillRect(0, Math.round(size.tops[chosen] * dots), Math.round(size.edge * dots), Math.round(size.row * dots))
      }
      const piles = Array.from({ length: 4 * (INKS + 1) }, (): number[] => [])
      const inks = [ink.lost, ink.lostRead, ink.won, ink.wonRead]
      for (const [index, { of, way, x, won, read, ink: strong }] of grains.entries()) {
        const seen = chosen < 0 || of === chosen ? 1 : mix(0.8, 0.3, soft(1 - (way.gate - x) / way.join))
        piles[((won ? 2 : 0) + (read ? 1 : 0)) * (INKS + 1) + Math.round(hold(strong * seen) * INKS)].push(index)
      }
      for (const [pile, indexes] of piles.entries()) {
        pen.fillStyle = inks[Math.floor(pile / (INKS + 1))]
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
