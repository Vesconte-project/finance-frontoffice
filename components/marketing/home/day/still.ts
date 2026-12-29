import type { Answer } from './answers'
import { dice } from './past'
import { before, COARSE, hold, mix, noise, nursery, openings, pull, resting, shine, soft, streams, tangle, type Birth, type Ink, type Size, type Skein, type Strand, type Way } from './ways'

const INKS = 12
/** So many grains are laid or painted in one piece, so that no phone is held up. */
const PIECE = 400

type Grain = { of: number; way: Way | null; strand: Strand | null; birth: Birth | null; skein: Skein | null; x: number; p: number; lets: number; drift: readonly [x: number, y: number]; off: readonly [x: number, y: number]; own: number; stays: number; ink: number; won: boolean; size: number }

/**
 * How much dust the air of a row holds at a place, from 0 to 1, and ever less the further it has come (`far`): drawn out along the way in long drifts, and these are bent
 * by slower ones. Some of them hold their sand for longer, so that it thins out unevenly and has no front.
 */
function drifts(a: number, b: number, far: number) {
  const c = a + 0.8 * noise(a / 0.9 + 31, b / 0.24)
  const d = b + 0.3 * noise(a / 0.8, b / 0.7 + 17) + 0.1 * noise(a / 0.3, b / 0.3 + 71)
  return mix(soft(0.85 - 0.35 * far + (0.7 + 0.9 * far) * noise(c / 3, d / 0.21 + 5) + 0.6 * noise(c / 1.1 + 9, d / 0.12)), 1, 0.35 * (1 - far))
}

/** The sand of one day at rest, every grain on its way; laid in small pieces. */
function* lay(answers: readonly Answer[], size: Size) {
  const wide = size.width + 24 - size.edge
  const skeins = yield* tangle(size)
  yield
  const open = openings(skeins, size)
  yield
  const grains: Grain[] = []
  /** Of each skein, what the companies take from it, and up to where it is still there. */
  const taken: { skein: Skein; from: number; many: number }[] = []
  for (const [of, { way, gold, strands }] of (yield* streams(answers, size)).entries()) {
    const { rich, deep } = way
    const { flat, bell: far } = dice(of * 1000 + 2)
    // No grain so far off that it stands alone.
    const bell = () => hold(far(), -2.1, 2.1)
    // Spread without a rim.
    const wander = () => 2.1 * (flat() + flat() - 1)
    const bear = nursery(of, open, size)
    for (const one of strands) {
      const { strand, lines, places } = one
      const births = Array.from({ length: places }, () => bear(way, one))
      for (const birth of births) {
        const until = birth ? birth.skein.long - birth.shift : wide
        const held = (s: number) => (birth ? pull(birth, s) : 1)
        const many = lines / places
        if (birth) taken.push({ skein: birth.skein, from: birth.free + birth.shift, many: many * birth.loose })
        let sum = 0
        const sums = Array.from({ length: Math.ceil((deep + until) / 3) }, (_, step) => {
          const s = step * 3 + 1.5 - deep
          const k = held(s)
          if (k === 1 || !birth) return (sum += strand.weigh(s))
          if (k === 0) return (sum += birth.loose * birth.skein.quick(s + birth.shift))
          const spot = (s: number) => { const [a, b] = birth.skein.at(s + birth.shift, 0); const k = held(s); return [mix(a, s, k), mix(b, strand.y(0, s), k)] }
          const [[ax, ay], [bx, by]] = [spot(s - 2), spot(s + 2)]
          return (sum += (mix(birth.loose, 1, k) * Math.hypot(bx - ax, by - ay)) / 4)
        })
        const count = Math.round(many * sum * 3)
        // Some of it runs in fine threads, one grain behind the other.
        const threads = Array.from({ length: 3 + Math.round(9 * rich) }, () => flat() * 2 - 1)
        let step = 0
        for (let one = 0; one < count; one++) {
          if (one % PIECE === 0) yield
          // One after the other along the way, so that a thin stream has no holes.
          const next = ((one + 0.5 + (flat() - 0.5) * mix(0.5, 1, rich)) / count) * sum
          while (step < sums.length - 1 && sums[step] < next) step++
          const x = (step + flat()) * 3 - deep
          const k = held(x)
          const thread = flat() < 0.35
          const across = () => (thread ? threads[Math.floor(threads.length * flat() ** 1.4)] : hold((flat() * 2 - 1) * 0.92 + 0.07 * bell(), -1.15, 1.15))
          const won = flat() < mix(before(), gold, k ** 3)
          // Each lets go of its strand at a place of its own, some at the window's edge and some late in the row.
          const leave = () => mix(0.05, -0.4 * strand.late, flat()) * deep
          const come = way.come(x)
          const chance = flat()
          const stray = chance < 0.03 * (1 - come)
          const slack = mix(1, 3, come)
          const tight = stray ? 4 : slack * (thread ? 0.4 : chance < 0.25 ? mix(1, 2, rich) : mix(0.5, 0.7, rich))
          // In the past it spreads like all the sand there.
          const near = mix(birth ? birth.skein.body * birth.slim : tight, tight, k)
          const lit = (thread ? mix(0.75, 1.05, flat()) : mix(0.45, 0.9, flat())) * mix(1.25, 1, rich) * (stray ? 0.6 : 1) * (won ? 1 : mix(1, 0.85, k))
          const p = across()
          const grain: Grain = {
            of, way, strand, birth, skein: null, x, p, lets: leave(), won, drift: [wander(), wander()], off: [near * bell(), near * bell()],
            own: (chance < 0.12 ? 22 : 5) * bell() * (birth ? birth.slim : 1), stays: won === gold > 0.5 ? 0 : 0.3 + 0.5 * flat() ** 2,
            ink: mix(lit * (birth ? birth.skein.lit * shine(p) : 1), lit * mix(1, 1.25, come), k), size: size.grain * mix(COARSE, mix(0.85, 1, rich), k) * mix(1, 0.38, hold(1.15 * come + 0.08 * wander())),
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
  }
  // The past is the same on every day: what no company asks for stays in it.
  const { flat, bell: far } = dice(77)
  const bell = () => hold(far(), -2.1, 2.1)
  for (const [at, all] of resting(skeins, size).entries()) {
    const skein = skeins[at]
    const gone = taken.filter((one) => one.skein === skein)
    for (let s = 0; s < skein.long; s += 3) {
      if (s % 90 === 0) yield
      const here = 3 * skein.quick(s) * Math.max(0.2 * all, gone.reduce((rest, { from, many }) => rest - (s > from ? many : 0), all))
      for (let one = flat(); one < here; one++) {
        const [won, p] = [flat() < before(), hold((flat() * 2 - 1) * 0.94 + 0.06 * bell(), -1.15, 1.15)]
        const near = skein.body
        grains.push({ of: -1, way: null, strand: null, birth: null, skein, x: s + 3 * flat(), p, lets: 0, drift: [0, 0], off: [near * bell(), near * bell()], own: 0, stays: 0, ink: mix(0.55, 1, flat()) * skein.lit * shine(p), won, size: COARSE * size.grain })
      }
    }
  }
  return grains
}

/** Where a grain is. */
function place({ way, strand, birth, skein, x: s, p, lets, drift, off, own, stays }: Grain) {
  if (skein || !way || !strand) {
    const [x, y] = skein!.at(s, p)
    return [x + off[0], y + off[1]] as const
  }
  const held = birth ? pull(birth, s - own) : 1
  // What the company does not ask for gives way to the pull later.
  const k = held * (1 - stays * (1 - held))
  let [along, y] = [s, 0]
  const { rich, deep, air, long, unit, home } = way
  if (k > 0) {
    y = strand.y(p, s)
    // In the row the whole of it sways a little and draws away from the lines, so that it has no straight rim.
    if (s < 0) y = mix(y, home + 0.35 * unit * noise(s / (1.2 * long) + air, 90), 0.2 * soft(-s / (0.4 * deep)))
    // Once it has let go, the air takes it: a little to a height of its own, and with all that is near it up and down.
    const free = lets - s
    if (free > 0) {
      const go = soft(free / (0.65 * deep))
      y = mix(y, home + 0.23 * unit * drift[1], 0.85 * rich * go)
      const [a, b] = [s / long + air, (y - home) / unit]
      y += 0.24 * unit * mix(0.3, 1, rich) * go * (1 - hold(2.5 * b * b)) * (noise(a / 1.6, b / 0.6) + 0.6 * noise(a / 0.6 + 40, b / 0.3))
      along += 0.05 * drift[0] * unit * go * (1 + s / deep)
    }
  }
  if (birth && k < 1) {
    const [a, b] = birth.skein.at(s + birth.shift, p * birth.slim)
    along = mix(a, along, k)
    y = mix(b, y, k)
  }
  along += off[0]
  y += off[1]
  // In the window it floats in its own row and touches no line.
  const high = Math.abs(y - home) / unit - 0.33
  const room = 0.09 + 0.025 * drift[0]
  if (s < 0.2 * unit && high > 0) y -= Math.sign(y - home) * unit * soft(0.5 - s / (0.4 * unit)) * (high - room * (1 - Math.exp(-high / room)))
  return [along, y] as const
}

export function* still(answers: readonly Answer[], size: Size) {
  const grains = yield* lay(answers, size)
  const places: (readonly [x: number, y: number])[] = []
  for (const [index, grain] of grains.entries()) {
    if (index % PIECE === 0) yield
    places.push(place(grain))
  }
  return {
    /** Paints all of it once, in pieces too; with a row chosen (or else -1) the others are quiet. */
    *draw(pen: CanvasRenderingContext2D, ink: Ink, dots: number, chosen: number) {
      // What was painted before may have been stopped half way.
      pen.globalAlpha = 1
      pen.fillStyle = ink.bg
      pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height)
      const piles = Array.from({ length: 2 * (INKS + 1) }, (): number[] => [])
      for (const [index, { of, won, ink: strong }] of grains.entries()) piles[2 * Math.round(hold(strong * (chosen < 0 || of === chosen ? 1 : 0.3)) * INKS) + (won ? 1 : 0)].push(index)
      for (const [pile, indexes] of piles.entries()) {
        // The two colours take turns, so that neither covers the other where the past is thick.
        pen.fillStyle = pile % 2 ? ink.won : ink.lost
        pen.globalAlpha = Math.floor(pile / 2) / INKS
        for (const [at, index] of indexes.entries()) {
          if (at % PIECE === 0) yield
          const [x, y] = places[index]
          // Grains are of different sizes, and each is whole dots of the screen.
          const side = Math.max(1, Math.floor(grains[index].size * dots + ((index * 0.618) % 1)))
          pen.fillRect(Math.round((size.edge + x) * dots), Math.round(y * dots), side, side)
        }
      }
    },
  }
}
