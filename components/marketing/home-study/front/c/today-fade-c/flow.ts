import { ENTER, type Answer } from './answers'
import { dice, past } from './past'

/** How much sand comes to a company: about 15% more for every point that the model is surer; and from the site's own 55% on, where it is in, so many times as much. */
const POINT = 7
const OPEN = 3.5
/** How much of the sand that arrives beat SPY: most of it over this answer, little under it. The rest stays behind on the way. */
const EVEN = 54.75
const TURN = 0.2
const [LEAST, MOST] = [0.1, 0.9]
/** How each company's strands wind, chosen by eye. */
const SEEDS = [3, 3, 11, 3, 3, 3, 3, 3]
/** Which piece of the air each row has, chosen by eye; the same on every screen. */
const AIRS = [4, 5.1, 35.7, 12, 51, 0, 25, 45.9]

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

/** In pixels of the page: how wide the drawing is; where the window's right edge stands in it, up to which the rows are open from the left; each row's middle, and how high a row is; where the past comes in at the right, or null where there is no room to see it, and each stream comes from the screen's edge beside its row; how many grains, and their size. */
export type Size = { width: number; edge: number; middles: readonly number[]; row: number; from: readonly [top: number, bottom: number] | null; many: number; grain: number }
export type Ink = { bg: string; won: string; lost: string }

const INKS = 12
const STRANDS = 6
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

/**
 * How much dust the air of a row holds at a place, from 0 to 1, and ever less the further it has come (`far`): drawn out along the way in long drifts, and these are bent
 * by slower ones. Some of them hold their sand for longer, so that it thins out unevenly and has no front.
 */
function drifts(a: number, b: number, far: number) {
  const c = a + 0.8 * noise(a / 0.9 + 31, b / 0.24)
  const d = b + 0.3 * noise(a / 0.8, b / 0.7 + 17) + 0.1 * noise(a / 0.3, b / 0.3 + 71)
  return mix(soft(0.85 - 0.35 * far + (0.7 + 0.9 * far) * noise(c / 3, d / 0.21 + 5) + 0.6 * noise(c / 1.1 + 9, d / 0.12)), 1, 0.35 * (1 - far))
}

/**
 * A stream is woven of a few strands, and each is a thin bent sheet of sand that turns slowly on its way: seen from the side
 * it is now wide and thin, now narrow and bright, and brightest where it folds. `p` is a grain's place across the sheet, from
 * -1 to 1; `x` counts from the window's edge, to the right, and is under 0 inside the row.
 */
type Strand = { mass: number; late: number; y: (p: number, x: number) => number; weigh: (x: number) => number }
type Way = { rich: number; deep: number; come: (x: number) => number; air: number; unit: number; long: number; home: number; mouth: (x: number) => number; past: (q: number, x: number) => number; strands: readonly Strand[] }
/** A grain at rest: whose it is, how far it has come on its way, where it runs across its strand, where in the past it began, where it lets go of its strand, how far it strays then, and how far it always is from its place. */
export type Grain = { of: number; way: Way; strand: Strand; x: number; p: number; q: number; lets: number; drift: readonly [x: number, y: number]; off: readonly [x: number, y: number]; ink: number; won: boolean; size: number }

/** The way of a company's sand on a day; `over`: the shares of those above it. It bends the same way on every day, and is only wider or thinner. */
function lead(one: number, share: number, over: number, { width, edge, row, middles, from }: Size): Way {
  const { flat } = dice(SEEDS[one] + one * 1000 + 1)
  const wide = width + 24 - edge
  // 0 for a trickle, 1 for a stream.
  const rich = soft(share / 0.14)
  const half = 1 + 0.47 * row * (1 - Math.exp(-8 * share))
  // How far into the row the last of its grains come; the most of them stop a little before the words.
  const deep = 0.89 * edge * Math.min(1, 0.06 + (1.1 * share) / (share + 0.065))
  // How much of its last way it has behind it, from 0 to 1. A trickle has little room in its row, so it begins a bit before the window.
  const start = 0.45 * deep * (1 - rich)
  const come = (x: number) => hold((start - x) / (start + deep))
  const wave = Math.sqrt(row * width)

  // In the past it is as wide as its share; there it gathers, and then turns to its row.
  const dust = Math.min(0.22 * wide, 130)
  const mouth = (x: number) => (from ? soft((x - wide + dust) / (1.35 * dust)) : 0)
  const [top, tall] = from ? [from[0], from[1] - from[0]] : [0, 0]
  const source = from ? top + (over + share / 2) * tall : middles[one]
  const [near, far] = [(0.04 * flat() - 0.06) * wide, (0.9 + 0.05 * flat()) * wide]
  const free = Math.max(0, 0.42 * row - half)
  const middle = (x: number) => mix(middles[one], source, soft((x - near) / (far - near)))
    + free * 0.55 * noise(one * 5 + 2, x / (0.8 * wave)) + (from ? 13 * soft((2 * x) / wide) * noise(9, x / 170) : 0)
  const calm = 0.25 * edge
  const steep = (x: number) => Math.hypot(1, (middle(x + 3) - middle(x - 3)) / 6)

  // A trickle is one strand; the more sand there is, the more strands come to it, and each keeps its way.
  const parts = Array.from({ length: STRANDS }, (_, at) => (mix(0.75, 1.25, flat()) / (at + 1.4)) * (at ? hold(1 + (STRANDS - 1) * rich - at) : 1))
  const all = parts.reduce((sum, part) => sum + part, 0)
  // Towards the past the strands go apart, until the stream is as wide as its share of it.
  const wider = Math.max(1, (0.5 * share * tall) / (1.3 * half))
  const first = 6.3 * flat()
  const strands = parts.map((part, at): Strand => {
    const mass = part / all
    const size = mix(0.14, 0.32, flat()) + 0.4 * mass + 0.25 * mass ** 4
    const [bend, phase, spin, long] = [mix(0.5, 1.1, flat()), 6.3 * flat(), (flat() < 0.5 ? -1 : 1) * mix(0.5, 1.2, flat()), mix(0.7, 1.15, flat())]
    const late = at ? mix(0.66, 1, flat()) : 1
    const own = one * 31 + at * 7
    return {
      mass, late,
      y(p, x) {
        const open = mix(1, 1.3, soft((x - 40) / 380)) * mix(1, wider, soft((x / wide - 0.5) / 0.5))
        // In the row the strands turn ever less: they give way there, and no bend may stand in the loose sand like a wave.
        const on = (x < 0 ? -calm * (1 - Math.exp(x / calm)) : x) / wave
        const turn = phase + 1.2 * spin * on + 1.3 * noise(own, on / long)
        const home = (1 - size) * Math.min(1, 2 * (1 - mass)) * Math.sin(first + at * 2.4 + 2.2 * spin * on + 1.5 * noise(own + 3, on / long))
        const across = size * (Math.cos(turn) * p + Math.sin(turn) * bend * (p * p - 0.35))
        return middle(x) + half * steep(x) ** 0.7 * (home + across) * open
      },
      // One long giving way, with no place where it begins or ends.
      weigh: (x) => (1 - come(x)) ** 1.7 * (1 + 2 * rich * come(x)) * steep(x) * mix(1, mix(0.4, 0.65, rich), mouth(x)),
    }
  })
  return { rich, deep, come, air: AIRS[one], unit: row, long: edge / 3.5, home: middles[one], mouth, past: (q, x) => top + (over + share * q) * tall + 14 * noise((over + share * q) * 7, x / 90), strands }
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
    const way = lead(of, share, over, size)
    const { deep } = way
    const { flat, bell: far } = dice(of * 1000 + 2)
    // No grain so far off that it stands alone.
    const bell = () => hold(far(), -2.1, 2.1)
    // Spread without a rim.
    const wander = () => 2.1 * (flat() + flat() - 1)
    over += share

    for (const strand of way.strands) {
      let sum = 0
      const sums = Array.from({ length: Math.ceil((deep + wide) / 3) }, (_, step) => (sum += strand.weigh(step * 3 + 1.5 - deep)))
      const count = Math.round(size.many * share * strand.mass)
      // Some of it runs in fine threads, one grain behind the other.
      const threads = Array.from({ length: 3 + Math.round(9 * rich) }, () => flat() * 2 - 1)
      let step = 0
      for (let one = 0; one < count; one++) {
        // One after the other along the way, so that a thin stream has no holes.
        const next = ((one + 0.5 + (flat() - 0.5) * mix(0.5, 1, rich)) / count) * sum
        while (step < sums.length - 1 && sums[step] < next) step++
        const x = (step + flat()) * 3 - deep
        const thread = flat() < 0.35
        const across = () => (thread ? threads[Math.floor(threads.length * flat() ** 1.4)] : hold((flat() * 2 - 1) * 0.92 + 0.07 * bell(), -1.15, 1.15))
        const mouth = way.mouth(x)
        const sorted = size.from ? 1 - soft((x / wide - 0.5) / 0.48) : 1
        const won = flat() < mix(all, gold, sorted)
        // What did not beat SPY falls out of a rich stream where it leaves the past.
        const falls = won ? 0 : 20 * rich * sorted * (1 - sorted) * bell()
        // Each lets go of its strand at a place of its own, some at the window's edge and some late in the row.
        const leave = () => mix(0.05, -0.4 * strand.late, flat()) * deep
        const come = way.come(x)
        const chance = flat()
        const stray = chance < 0.03 * (1 - come)
        const slack = mix(1, 3, come)
        const near = (stray ? 4 : slack * (thread ? 0.4 : chance < 0.25 ? mix(1, 2, rich) : mix(0.5, 0.7, rich))) * mix(1, 3, mouth * rich)
        const lit = (thread ? mix(0.75, 1.05, flat()) : mix(0.45, 0.9, flat())) * mix(1.25, 1, rich) * (stray ? 0.6 : 1) * (won ? 1 : 0.85)
        const grain: Grain = {
          of, way, strand, x, p: across(), q: flat(), lets: leave(), won, drift: [wander(), wander()], off: [near * bell(), near * bell() + falls],
          ink: mix(lit * mix(1, 1.25, come), mix(0.25, 0.42, flat()), mouth), size: size.grain * mix(0.85, 1, rich) * mix(1, 0.38, hold(1.15 * come + 0.08 * wander())),
        }
        // The dust is thick in some places and thin in others: what would float in a thin one mostly comes to another height. So all of a company's sand is there.
        const uneven = rich * soft(come / 0.35)
        for (let tries = 0; uneven > 0 && tries < 6; tries++) {
          const [a, b] = place(grain)
          if (flat() < mix(1, drifts(a / way.long + way.air, (b - way.home) / size.row + 3.85, come), uneven)) break
          Object.assign(grain, { p: across(), lets: leave(), drift: [wander(), wander()] })
        }
        grains.push(grain)
      }
    }
  }
  return grains
}

/** Where a grain is. */
function place({ way, strand, x, p, q, lets, drift, off }: Grain) {
  const mouth = way.mouth(x)
  let y = mouth < 1 ? strand.y(p, x) : 0
  let along = x + off[0]
  const { rich, deep, air, long, unit, home } = way
  // In the row the whole of it sways a little and draws away from the lines, so that it has no straight rim.
  if (x < 0) y = mix(y, home + 0.35 * unit * noise(x / (1.2 * long) + air, 90), 0.2 * soft(-x / (0.4 * deep)))
  // Once it has let go, the air takes it: a little to a height of its own, and with all that is near it up and down.
  const free = lets - x
  if (free > 0) {
    const go = soft(free / (0.65 * deep))
    y = mix(y, home + 0.23 * unit * drift[1], 0.85 * rich * go)
    const [a, b] = [x / long + air, (y - home) / unit]
    y += 0.24 * unit * mix(0.3, 1, rich) * go * (1 - hold(2.5 * b * b)) * (noise(a / 1.6, b / 0.6) + 0.6 * noise(a / 0.6 + 40, b / 0.3))
    along += 0.05 * drift[0] * unit * go * (1 + x / deep)
  }
  y = (mouth > 0 ? mix(y, way.past(q, x), mouth) : y) + off[1]
  // In the window it floats in its own row and touches no line.
  const high = Math.abs(y - home) / unit - 0.33
  const room = 0.09 + 0.025 * drift[0]
  if (x < 0.2 * unit && high > 0) y -= Math.sign(y - home) * unit * soft(0.5 - x / (0.4 * unit)) * (high - room * (1 - Math.exp(-high / room)))
  return [along, y] as const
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
