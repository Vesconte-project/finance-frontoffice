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
function shares(answers: readonly Answer[]) {
  const amounts = answers.map(({ says }) => Math.exp((says - ENTER) / POINT) * (says >= ENTER ? OPEN : 1))
  const all = amounts.reduce((sum, amount) => sum + amount, 0)
  return amounts.map((amount) => amount / all)
}
const golden = (says: number) => LEAST + (MOST - LEAST) / (1 + Math.exp((EVEN - says) / TURN))
let mixed = 0
/** How much of the whole past beat SPY. */
export const before = () => (mixed ||= past().beat.reduce((sum, one) => sum + one, 0) / past().count)

/** In pixels of the page: how wide the drawing is; where the window's right edge stands in it, up to which the rows are open from the left; each row's middle, and how high a row is; where the past comes in at the right, or null where there is no room to see it, and each stream comes from the screen's edge beside its row; how many grains, and their size. */
export type Size = { width: number; edge: number; middles: readonly number[]; row: number; from: readonly [top: number, bottom: number] | null; many: number; grain: number }
export type Ink = { bg: string; won: string; lost: string }

const STRANDS = 6
export const hold = (part: number, from = 0, to = 1) => Math.max(from, Math.min(to, part))
export const soft = (part: number) => { const at = hold(part); return at * at * (3 - 2 * at) }
export const mix = (from: number, to: number, part: number) => from + (to - from) * part

/** Smooth noise between -1 and 1 over two directions, always the same. */
export const LATTICE = Float32Array.from({ length: 65536 }, ((next) => () => next() * 2 - 1)(dice(5).flat))
export function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [soft(x - i), soft(y - j)]
  const at = (right: number, down: number) => LATTICE[((i + right) & 255) * 256 + ((j + down) & 255)]
  return mix(mix(at(0, 0), at(0, 1), b), mix(at(1, 0), at(1, 1), b), a)
}

/** What is asked for many thousands of grains is worked out once every few pixels of a way; between two of these places it is the mix of both. */
export const STEP = 4
function laid(from: number, to: number, spot: (at: number) => readonly number[]) {
  const spots = Array.from({ length: Math.ceil((to - from) / STEP) + 2 }, (_, at) => spot(from + at * STEP))
  const near = (at: number) => {
    const step = hold((at - from) / STEP, 0, spots.length - 1.001)
    return [spots[Math.floor(step)], spots[Math.floor(step) + 1], step % 1] as const
  }
  return { near, spots }
}

/**
 * A stream is woven of a few strands, and each is a thin bent sheet of sand that turns slowly on its way: seen from the side
 * it is now wide and thin, now narrow and bright, and brightest where it folds. `p` is a grain's place across the sheet, from
 * -1 to 1; `x` counts from the window's edge, to the right, and is under 0 inside the row. `spots`: its middle, how far its
 * sheet lies open and how far it folds, every STEP pixels from the left end of the rows on.
 */
export type Strand = { spots: readonly (readonly number[])[]; mass: number; late: number; y: (p: number, x: number) => number; weigh: (x: number) => number }
export type Way = { rich: number; deep: number; come: (x: number) => number; air: number; unit: number; long: number; home: number; strands: readonly Strand[] }
/** One of the skeins of the past: where it is at a place of its way, how fast the sand is there, how long it is, how much runs on it, how wide it is for that, how far its sand spreads, and how lit it is. None has a colour of its own: in all of them the past is mixed as it is as a whole. `spots`, every STEP of its way: its middle, across it as far as the sheet is wide, how far the sheet has turned, and how fast the sand is; `bend`: how deep the sheet is folded. */
export type Skein = { spots: readonly (readonly number[])[]; bend: number; at: (s: number, p: number) => readonly [x: number, y: number]; quick: (s: number) => number; long: number; mass: number; thin: number; body: number; lit: number }
/** Where a strand is drawn out of a skein: up to `free` pixels before the window its sand runs with all the others, and from `done` on it is a stream. One of few grains takes only a slim part of the sheet, and lies less loosely, or it would come apart into dots. */
export type Birth = { skein: Skein; shift: number; done: number; free: number; slim: number; loose: number }

/** The way of a company's sand on a day; `down`: from how far down in the past it comes, as a part of all. It bends the same way on every day, and is only wider or thinner. */
function lead(one: number, share: number, down: number, { width, edge, row, middles, from }: Size): Way {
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

  const [top, tall] = from ? [from[0] - 10, 0.92 * (from[1] - from[0])] : [0, 0]
  const source = from ? top + down * tall : middles[one]
  const [near, far] = [(0.04 * flat() - 0.06) * wide, (0.9 + 0.05 * flat()) * wide]
  const free = Math.max(0, 0.42 * row - half)
  const middle = (x: number) => mix(middles[one], source, soft((x - near) / (far - near)))
    + free * 0.55 * noise(one * 5 + 2, x / (0.8 * wave)) + (from ? 13 * soft((2 * x) / wide) * noise(9, x / 170) : 0)
  const calm = 0.25 * edge
  const steep = (x: number) => Math.hypot(1, (middle(x + 3) - middle(x - 3)) / 6)

  // A trickle is one strand; the more sand there is, the more strands come to it, and each keeps its way.
  const parts = Array.from({ length: STRANDS }, (_, at) => (mix(0.75, 1.25, flat()) / (at + 1.4)) * (at ? hold(1 + (STRANDS - 1) * rich - at) : 1))
  const all = parts.reduce((sum, part) => sum + part, 0)
  // Towards the past the strands go apart.
  const wider = Math.max(1, (0.5 * share * tall) / (1.3 * half))
  const first = 6.3 * flat()
  const strands = parts.map((part, at): Strand => {
    const mass = part / all
    const size = mix(0.14, 0.32, flat()) + 0.4 * mass + 0.25 * mass ** 4
    const [bend, phase, spin, long] = [mix(0.5, 1.1, flat()), 6.3 * flat(), (flat() < 0.5 ? -1 : 1) * mix(0.5, 1.2, flat()), mix(0.7, 1.15, flat())]
    const late = at ? mix(0.66, 1, flat()) : 1
    const own = one * 31 + at * 7
    const { near, spots } = laid(-edge, wide + 30, (x) => {
      const open = mix(1, 1.3, soft((x - 40) / 380)) * mix(1, wider, soft((x / wide - 0.5) / 0.5))
      // In the row the strands turn ever less: they give way there, and no bend may stand in the loose sand like a wave.
      const on = (x < 0 ? -calm * (1 - Math.exp(x / calm)) : x) / wave
      const turn = phase + 1.2 * spin * on + 1.3 * noise(own, on / long)
      const home = (1 - size) * Math.min(1, 2 * (1 - mass)) * Math.sin(first + at * 2.4 + 2.2 * spin * on + 1.5 * noise(own + 3, on / long))
      const over = half * steep(x) ** 0.7 * open
      return [middle(x) + over * home, over * size * Math.cos(turn), over * size * Math.sin(turn) * bend]
    })
    return {
      mass, late, spots,
      y(p, x) {
        const [a, b, part] = near(x)
        const fold = p * p - 0.35
        return mix(a[0] + a[1] * p + a[2] * fold, b[0] + b[1] * p + b[2] * fold, part)
      },
      // One long giving way, with no place where it begins or ends.
      weigh: (x) => (1 - come(x)) ** 1.7 * (1 + 2 * rich * come(x)) * steep(x),
    }
  })
  return { rich, deep, come, air: AIRS[one], unit: row, long: edge / 3.5, home: middles[one], strands }
}

/** Seen in the past, a sheet is thick at its one edge and thins out to the other. */
const veil = (p: number) => 2.4 * hold((p + 1) / 2) ** 2 - 0.8
export const shine = (p: number) => mix(1.2, 0.6, hold((p + 1) / 2))

/** Where the past begins, before the window: at about a third of the way to the screen's edge. */
const begins = (wide: number) => mix(0.33, 0.36, soft((wide - 430) / 350)) * wide
/** How many skeins it is made of, how far each goes from one of its turns to the next, and how many turn the same way round. */
const SKEINS = 27
/** Where the full body begins before anything has set out, as a part of the way to the screen's edge. */
const FRONT = 0.17
const LEG = 95
const TURNING = 0.65
/** How much looser the sand lies in the past than in a stream. */
const LOOSE = 0.42
/** And how much coarser. */
export const COARSE = 1.27

/** The two tangles, chosen by eye: for the high room beside a window at 980, and for the broad one at 1440. Another screen gets the nearer one, drawn out to its size. `past`: how much sand there is in it, as a part of all. `bay`: where the dark reaches into it, how high that is, and how deep. `steep`: a broad and low room draws all ways out level, so there they rise and fall more. */
const HIGH = { seed: 20, wide: 432, tall: 865, past: 0.33, bay: [0.56, 0.09, 0.55], steep: 0, full: 24 }
const BROAD = { seed: 26, wide: 881, tall: 620, past: 0.248, bay: [0.45, 0.1, 0.25], steep: 0.6, full: 42 }

const plan = (wide: number) => (wide < 640 ? HIGH : BROAD)

/** Keeps a height under another, softly: the past stays clear of the key's words. */
const under = (high: number, give: number, y: number) => (y > high + 9 * give ? y : high + give * Math.log(1 + Math.exp((y - high) / give)))

/**
 * The skeins of the past, the same on every day: each comes in from beyond the screen, goes round in there as it likes, and
 * goes out again. `full`: those in which the streams' sand lies before it sets out; they come further forward, have no bay, and their sand lies so loose that no bright arcs stand in it.
 */
export function* tangle({ width, edge, from }: Size, full = false): Generator<void, Skein[]> {
  if (!from) return []
  const real = width + 24 - edge
  const { wide, tall, bay, steep, ...own } = plan(real)
  const seed = full ? own.full : own.seed
  const front = full ? FRONT * wide : begins(wide)
  const reach = Math.min(110, 0.3 * (wide - front) + 40)
  const skein = (one: number): Skein => {
    const { flat } = dice(seed * 100 + one * 7919)
    const mass = mix(0.35, 2.2, flat() ** 1.7)
    // A thin one keeps to the inside, where it does not stand alone.
    const inside = 0.1 * tall * hold(1.4 - mass)
    const [top, foot] = [inside, tall - inside - 0.2 * tall * flat()]
    const half = Math.sqrt(mass) * mix(full ? 18 : 8, full ? 46 : 38, flat() ** 1.6) * (1 + 0.8 * steep)
    // The past has no straight front: here it comes further forward, there it stays back, and some of it keeps to the depth.
    const back = flat() ** 1.5
    const rim = (y: number) => front - 25 + (0.45 * back + (full ? 0.08 + 0.2 * noise(3.3 + seed, 1.1 + y / 200) : 0.25 + 0.5 * noise(3.3 + seed, 1.1 + y / 130) + bay[2] * Math.exp(-(((y / tall - bay[0]) / bay[1]) ** 2)))) * (wide - front)
    const round = flat() < TURNING ? 1 : -1
    let [x, y] = [wide + 60, mix(top, foot, 0.1 + (0.8 * (one + flat())) / SKEINS)]
    const lean = flat() - 0.5
    const turns: (readonly [number, number])[] = [[x + 200, y + 200 * steep * lean], [x + 100, y + 100 * steep * lean], [x, y]]
    let angle = Math.PI + (1 + steep) * lean
    const legs = (full ? 5 : 4) + Math.floor(3 * flat())
    for (let leg = 0; leg < legs; leg++) {
      for (let tries = 0; tries < 60; tries++) {
        const next = angle + round * mix(-0.5, 1.2, flat()) * (1 + 0.05 * tries)
        const step = LEG * mix(1.1, 2.4, flat())
        const [a, b] = [x + (step * Math.cos(next)) / (1 + 0.5 * steep), y + (1 + 0.5 * steep) * step * Math.sin(next)]
        if (Math.abs(next - angle) > 1.9 || b < top || b > foot || a < rim(b) || a > wide + reach) continue
        ;[x, y, angle] = [a, b, next]
        turns.push([x, y])
        break
      }
    }
    // No long way back in one go: it would look ruled.
    for (let way = 1; x < wide - 280; way = -way) {
      x += LEG * mix(1.2, 2, flat())
      y = hold(y + way * round * mix(40, 170, flat()), top, foot)
      turns.push([x, y])
    }
    // It goes out at a slant: a level one would look ruled.
    const slant = 130 * (1 + steep) * noise(one * 3.7 + 0.5, seed + 0.5)
    turns.push([Math.max(x, wide) + 90, y + slant], [Math.max(x, wide) + 200, y + 2 * slant], [Math.max(x, wide) + 300, y + 3 * slant])
    // Onto this screen; and it opens towards the edge, beyond which there is more of it.
    for (const [at, [x, y]] of turns.entries()) turns[at] = [(x * real) / wide, mix(from[0], from[1], 0.5 + (y / tall - 0.5) * mix(0.8, 1, (x - front) / (wide - front)))]
    const middle = (s: number) => {
      const t = s / LEG + 1
      const i = Math.max(1, Math.min(turns.length - 3, Math.floor(t)))
      const u = hold(t - i)
      const [a, b, c, d] = [(1 - u) ** 3 / 6, (3 * u ** 3 - 6 * u * u + 4) / 6, (-3 * u ** 3 + 3 * u * u + 3 * u + 1) / 6, u ** 3 / 6]
      const of = (at: 0 | 1) => a * turns[i - 1][at] + b * turns[i][at] + c * turns[i + 1][at] + d * turns[i + 2][at]
      return [of(0), of(1)] as const
    }
    const high = from[0] + 14 + 1.2 * half
    const [bend, phase, spin] = [mix(0.5, 1.1, flat()), 6.3 * flat(), (flat() < 0.5 ? -1 : 1) * mix(0.4, 0.9, flat())]
    const long = (turns.length - 3) * LEG
    // Where it is, which way its sheet lies there, and how fast it goes.
    const { near, spots } = laid(0, long, (s) => {
      const [[ax, ay], [bx, by]] = [middle(s - 2), middle(s + 2)]
      const [right, down] = [bx - ax, by - ay]
      const turn = phase + (spin * s) / 130 + 1.6 * noise(40 + one * 9, s / 140)
      const over = (half * (1 + 0.6 * noise(43 + one * 9, s / 170))) / Math.max(0.5, Math.hypot(right, down))
      return [(ax + bx) / 2, under(high, 22, (ay + by) / 2), -down * over, right * over, turn, ax + bx > 2 * real - 20 ? 0 : Math.hypot(right, down) / 4]
    })
    return {
      mass, long, spots, bend, thin: half / mass, body: (full ? 2 : 1) * (1 + 1.6 * mass), lit: mix(0.7, 1.1, flat()),
      at(s, p) {
        const [a, b, part] = near(s)
        const turn = mix(a[4], b[4], part)
        const over = veil(p) * Math.cos(turn) + (p * p - 0.35) * Math.sin(turn) * bend
        return [mix(a[0], b[0], part) + mix(a[2], b[2], part) * over, under(from[0] + 14, 9, mix(a[1], b[1], part) + mix(a[3], b[3], part) * over)]
      },
      quick(s) { const [a, b, part] = near(s); return mix(a[5], b[5], part) },
    }
  }
  const all: Skein[] = []
  for (let one = 0; one < SKEINS; one++) { all.push(skein(one)); if (one % 4 === 3) yield }
  return all
}

/** How deep in the past each company's sand is preferably born, as a part of the way to the screen's edge: at very different depths, so that the order has no one place where it begins. */
const DEPTHS = [0.3, 0.55, 0.35, 0.7, 0.6, 0.4, 0.7, 0.35]
/** The places where a strand can be born: wherever a skein comes forward on its way to the left. */
type Place = { skein: Skein; s: number; x: number; y: number; level: number }
export function openings(skeins: readonly Skein[], { width, edge }: Size): Place[] {
  const wide = width + 24 - edge
  const deepest = mix(begins(wide), wide, 0.6)
  return skeins.flatMap((skein) => Array.from({ length: Math.ceil((skein.long - 2 * LEG) / 12) }, (_, at) => {
    const s = LEG + 12 * at
    const [[x, y], [nextX, nextY]] = [skein.at(s, 0), skein.at(s + 6, 0)]
    return { skein, s, x, y, level: (nextX - x) / Math.hypot(nextX - x, nextY - y) }
  })).filter(({ x, level }) => x <= deepest && level >= 0)
}

/** How a strand lies in its skein, by how many of its grains come from there. */
export function lies(many: number) {
  const body = hold((many - 1.1) / 0.8)
  return { slim: mix(0.2, 1, body), loose: mix(0.85, LOOSE, body) }
}

/** What speaks against a place of birth: how far it is from the row, how far from the company's own depth, how upright the way out is (more than `UP` down for one across), and that the strands were there before. */
const [NEAR, DEEP, STAND, UP, AGAIN] = [0.9, 0.35, 2, 0.9, 0.12]

/** Where a strand is born: the place that has the least against it, and some chance. */
function born(open: readonly Place[], strand: Strand, home: number, depth: number, many: number, used: Skein[], flat: () => number, { width, edge, from }: Size): Birth {
  const wide = width + 24 - edge
  const tall = from![1] - from![0]
  const room = Math.min(wide, 640)
  const way = mix(0.4, 0.6, flat()) * room
  let [best, least] = [open[0], Infinity]
  for (const one of open) {
    const free = one.x + 0.12 * room
    const done = Math.max(0.1 * room, free - way)
    let upright = 0
    let [x, y] = [NaN, NaN]
    for (let step = 0; step <= 8; step++) {
      const s = mix(free, done, step / 8)
      const k = pull({ done, free }, s)
      const [a, b] = one.skein.at(s + one.s - one.x, 0)
      const [nextX, nextY] = [mix(a, s, k), mix(b, strand.y(0, s), k)]
      if (step) upright += Math.max(0, Math.abs(nextY - y) - UP * Math.max(0, x - nextX))
      ;[x, y] = [nextX, nextY]
    }
    const cost = (Math.abs(one.y - home) / tall) * NEAR + 0.35 * (1 - one.level) + 0.5 * flat() + (DEEP * Math.abs(one.x - depth)) / wide
      + (STAND * upright) / 100 + 0.01 * Math.min(60, one.skein.thin) + AGAIN * used.filter((skein) => skein === one.skein).length
    if (cost < least) [best, least] = [one, cost]
  }
  used.push(best.skein)
  const free = best.x + 0.12 * room
  return { skein: best.skein, shift: best.s - best.x, done: Math.max(0.1 * room, free - way), free, ...lies(many) }
}
export const pull = ({ done, free }: Pick<Birth, 'done' | 'free'>, s: number) => 1 - soft((s - done) / (free - done)) ** 1.15

/** How many grains of the past lie on a pixel of each skein, as long as no company takes any from it. */
export function resting(skeins: readonly Skein[], { width, edge, many }: Size) {
  const wide = width + 24 - edge
  const lengths = skeins.map((skein) => { let sum = 0; for (let s = 0; s < skein.long; s += 3) sum += 3 * skein.quick(s); return sum })
  const whole = skeins.reduce((sum, { mass }, at) => sum + mass * lengths[at], 0)
  // Less of it on a narrower screen, and on a wider one too, where the streams are longer and need more.
  const fits = plan(wide).wide / wide
  const much = plan(wide).past * Math.min(1 / fits, Math.sqrt(fits), 1) * many
  return skeins.map(({ mass }) => (much * mass) / whole)
}

/** One day's sand: each company's way, and of each of its strands how many grains lie on a pixel where it is a stream, and at how many places it is born. */
export type Stream = { way: Way; share: number; gold: number; strands: { strand: Strand; at: number; lines: number; places: number }[] }
/** `like`: the day whose streams these are to follow, so that from day to day they keep their place. Company by company, in small pieces of work. */
export function* streams(answers: readonly Answer[], size: Size, like = answers): Generator<void, Stream[]> {
  const wide = size.width + 24 - size.edge
  let over = 0
  const downs = shares(like).map((share) => (over += share) - share / 2)
  const all: Stream[] = []
  for (const [of, share] of shares(answers).entries()) {
    const way = lead(of, share, downs[of], size)
    // A strand of too few grains would be a row of dots, so the others take them.
    const thick = way.strands.map((strand, at) => ({ strand, at })).filter(({ strand, at }) => !at || !size.from || (size.many * share * strand.mass) / (wide + way.deep) > 0.55)
    const whole = thick.reduce((sum, { strand }) => sum + strand.mass, 0)
    yield
    all.push({
      way, share, gold: golden(answers[of].says),
      strands: thick.map(({ strand, at }) => {
        // As if it came straight from the screen's edge, whatever its way through the past.
        let plain = 0
        for (let s = 1.5 - way.deep; s < wide; s += 3) plain += 3 * strand.weigh(s)
        const lines = (size.many * share * strand.mass) / whole / plain
        // The more sand a strand has, the more places it comes from.
        return { strand, at, lines, places: size.from ? 1 + Math.round((way.rich * lines) / 5) : 1 }
      }),
    })
    yield
  }
  return all
}

/** Finds the places of birth of one company's strands, one after the other. */
export function nursery(of: number, open: readonly Place[], size: Size) {
  const used: Skein[] = []
  const rolls = new Map<number, () => number>()
  return ({ rich, home }: Way, { strand, at, lines, places }: Stream['strands'][number]) => {
    if (!size.from) return null
    const roll = rolls.get(at) ?? dice(of * 977 + at * 131 + 8).flat
    rolls.set(at, roll)
    // A trickle stays a thread for longer than a branch of a stream with as many grains.
    return born(open, strand, home, DEPTHS[of] * (size.width + 24 - size.edge), lines / places - 0.8 * (1 - rich), used, roll, size)
  }
}
