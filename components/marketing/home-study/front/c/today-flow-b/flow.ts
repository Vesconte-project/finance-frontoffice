import { ENTER, type Answer } from './answers'
import { dice, past } from './past'

/** How much sand comes to a company: about 15% more for every point that the model is surer; and from the site's own 55% on, where it is in, so many times as much. */
const POINT = 7
const OPEN = 3.5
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

/** In pixels of the page: how wide the drawing is; where the window's right edge stands in it, up to which the rows are open from the left; each row's floor, and how high a row is; where the past comes in at the right, or null where there is no room to see it, and each stream comes from the screen's edge beside its row; how many grains, and their size. */
export type Size = { width: number; edge: number; floors: readonly number[]; row: number; from: readonly [top: number, bottom: number] | null; many: number; grain: number }
export type Ink = { bg: string; won: string; lost: string }

/**
 * The way of one company's sand, from the past to its place in the row. A grain keeps its place `u` across it (from -1, the
 * upper side, to 1), and `y` says how high it runs `x` pixels right of the window's edge; left of the edge `x` is under 0.
 * `weigh`: how much of the sand is at x.
 */
type Way = { floor: number; deep: number; y: (u: number, x: number) => number; weigh: (x: number) => number; mouth: (x: number) => number }
/** A grain at rest: whose it is, how far it has come on its way, where across it, and how far it has strayed. */
export type Grain = { of: number; way: Way; x: number; u: number; off: readonly [x: number, y: number]; ink: number; won: boolean; size: number }

const INKS = 12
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

/** How high a company's drift is, from 0 to 1, so far inside the window: highest a little way in, at a place of its own, with an uneven back and a thin end. */
function drift(one: number, deep: number) {
  const { flat } = dice(SEED + one * 1000)
  const crest = (30 + 50 * ((0.55 + one * 0.618) % 1)) * Math.min(1, deep / 170)
  const [falls, second, broad, lift] = [0.72 + 0.3 * flat(), 0.42 + 0.3 * flat(), 0.1 + 0.06 * flat(), 0.05 + 0.15 * flat()]
  const shape = (inside: number) => {
    const back = hold((inside - crest) / (deep - crest))
    const rough = 1 + (0.075 * noise(one * 7 + 3, inside / 40) + 0.03 * noise(one * 7 + 5, inside / 13)) * soft(inside / 20)
    return rough * (inside < crest ? mix(0.78, 1, soft(inside / crest)) : 0.8 * (1 - soft(back ** falls)) + 0.2 * (1 - back) + lift * Math.exp(-(((back - second) / broad) ** 2)))
  }
  // Measured by its broad top and not by one peak, so that a drift of less sand never looks the higher one.
  const top = Array.from({ length: 80 }, (_, step) => shape((step / 80) * deep)).sort((a, b) => b - a).slice(0, 14).reduce((sum, high) => sum + high / 14, 0) * 1.02
  return (inside: number) => shape(inside) / top
}

/** The way of a company's sand on a day; `over`: the shares of those above it. It bends the same way on every day, and is only wider or thinner. */
function lead(one: number, share: number, over: number, floor: number, { width, edge, row, from }: Size): Way {
  const { flat } = dice(SEED + one * 1000 + 1)
  const wide = width + 24 - edge
  // 0 for a trickle, 1 for a stream.
  const rich = soft(share / 0.14)
  const high = 1.5 + 1.08 * row * (1 - Math.exp(-4.2 * share))
  const deep = Math.min(edge, 5.6 * row) * Math.min(1, 2.9 * share ** 0.75)
  const surface = drift(one, deep)
  const half = 0.5 * high * mix(0.62, 1, rich)

  // In the past it is as wide as its share; there it gathers, and then turns to its row.
  const mouth = (x: number) => (from ? soft((x / wide - 0.7) / 0.27) : 0)
  const [top, tall] = from ? [from[0], from[1] - from[0]] : [0, 0]
  const source = from ? top + (over + share / 2) * tall : floor - 0.45 * high - 0.3 * wide
  const [near, far] = [(0.04 * flat() - 0.09) * wide, (0.89 + 0.05 * flat()) * wide]
  const middle = (x: number) => mix(floor - 0.42 * high, source, soft((x - near) / (far - near)))
  const steep = (x: number) => (from ? Math.hypot(1, (middle(x + 3) - middle(x - 3)) / 6) : 1)

  // The sand is drawn together in some places and thin in others, and parts round dark islands.
  const [coarse, fine] = [Math.max(1.2, half / 15), Math.max(2, half / 5)]
  const count = from ? Math.round(3 * rich * Math.sqrt(wide / 430)) : 0
  const islands = Array.from({ length: count }, (_, at) => ({
    x: wide * (0.2 + (0.55 * (at + 0.7 * flat())) / count), long: (0.13 + 0.08 * flat()) * Math.sqrt(430 * wide), u: (at % 2 ? 1 : -1) * (0.1 + 0.4 * flat()), size: 0.2 + 0.3 * flat(),
  }))

  return {
    floor, deep, mouth,
    y(u, x) {
      const open = soft(x / 110)
      let side = u + mix(0.16, 1, open) * ((0.6 / coarse) * noise(u * coarse + one * 17, x / 140 + one * 9) + (0.55 / fine) * noise(u * fine + one * 31, x / 90))
      const lies = open < 1 ? floor - high * surface(Math.max(0, -x)) * hold((1 - side) / 2, 0, 1.1) : 0
      if (x <= 0) return lies
      for (const island of islands) {
        const off = (x - island.x) / island.long
        if (Math.abs(off) < 1) side += Math.sign(u - island.u) * island.size * (1 - off * off) ** 2 * Math.exp(-Math.abs(u - island.u) / 0.6)
      }
      const past = mouth(x)
      const runs = middle(x) + (1 - past) * (side * half * steep(x) ** 0.8 * (1 - 0.2 * soft((3 * x) / wide)) + open * 5 * noise(one * 5, x / 120)) + past * u * share * tall * 0.6
      // All the streams swing together, so that none comes over another.
      const swing = from ? open * soft((2 * x) / wide) * 14 * (noise(9, x / 170) + past * noise(u * share * 6 + over * 6, x / 90)) : 0
      return mix(lies, runs, open) + swing
    },
    weigh(x) {
      // Ever denser towards the drift, from well outside the window to well inside; loose at its end.
      const dense = 1 + mix(3, 0.7, rich) * soft((mix(60, 120, rich) - x) / 180)
      if (x < 0) return dense * high * surface(-x) * mix(1, 0.4, soft((-x / deep - 0.5) / 0.5))
      // A trickle keeps its few grains for where it can be seen.
      return dense * steep(x) * mix(0.78 * high, 2 * half * mix(1, mix(0.25, 1.25, rich), mouth(x / mix(0.85, 1, rich))), soft(x / 110))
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
  for (const of of answers.map((_, one) => one).sort((a, b) => answers[a].at - answers[b].at)) {
    const share = part[of]
    const rich = soft(share / 0.14)
    const gold = golden(answers[of].says)
    const way = lead(of, share, over, size.floors[of], size)
    const { flat, bell } = dice(SEED + of * 1000 + 2)
    over += share

    let sum = 0
    const sums = Array.from({ length: Math.ceil((way.deep + wide) / 3) }, (_, step) => (sum += way.weigh(step * 3 + 1.5 - way.deep)))
    const count = Math.round(size.many * share)
    let step = 0
    for (let one = 0; one < count; one++) {
      // One after the other along the way, so that a thin stream has no holes.
      const next = ((one + 0.5 + (flat() - 0.5) * mix(0.5, 1, rich)) / count) * sum
      while (step < sums.length - 1 && sums[step] < next) step++
      const x = (step + flat()) * 3 - way.deep
      const u = hold((flat() - 0.5) * 1.75 + 0.09 * bell(), -1.15, 1.15)
      const mouth = way.mouth(x)
      const sorted = size.from ? 1 - soft((x / wide - 0.35) / 0.55) : 1
      const won = flat() < mix(all, gold, sorted)
      // What did not beat SPY falls out of a rich stream where it leaves the past.
      const falls = won ? 0 : 26 * rich * sorted * (1 - sorted) * bell()
      const chance = flat()
      const stray = chance < 0.035
      const loose = stray ? 5 : (chance < 0.22 ? mix(1.3, 2.3, rich) : mix(0.6, 0.8, rich)) * mix(1, 3, mouth * rich)
      const lit = mix(0.62, 1, flat()) * mix(1.15, 1, rich) * (1 - 0.4 * Math.min(1, Math.abs(u)) ** 4) * (1 + 0.25 * noise(u * 3 + of, x / 40)) * (stray ? 0.6 : 1) * (won ? 1 : 0.85)
      grains.push({ of, way, x, u, won, off: [loose * bell() * mix(0.5, 1, rich), loose * bell() + falls], ink: mix(lit, mix(0.25, 0.42, flat()), mouth), size: size.grain * mix(0.85, 1, rich) })
    }
  }
  return grains
}

/** Where a grain is. In the row nothing falls through the floor. */
function place({ way: { y, floor }, x, u, off }: Grain) {
  const down = y(u, x) + off[1]
  const under = down - floor + 1.5
  return [x + off[0], x < 6 && under > 0 ? floor - 1.5 - 0.8 * under : down] as const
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
