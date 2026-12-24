/**
 * One figure as a cloud: one dot for each company that has it, at its value, on a scale whose
 * ends come with the figures. Only the height of a dot is free. Companies strictly beyond an
 * end stand apart in a round group, past a break in the line; so do the exact zeros of a figure
 * that many companies do not pay at all (yield, payout).
 *
 * Pure geometry: `components/companies` draws it.
 */
import type { Figure, FigureKey } from './contract'
import { writeTick } from './format'

export type Seat = readonly [x: number, y: number]
/** A label of the scale: where its value is, and which side of that point the text takes. */
export type Tick = { x: number; label: string; side: -1 | 0 | 1; zero: boolean }
export type Cloud = {
  /** By the company's place in the list. */
  seats: ReadonlyMap<number, Seat>
  /** Companies that found no free height at their value and moved sideways. */
  moved: number
  /** Both ends first, then what stands between them, most useful first. */
  ticks: readonly Tick[]
  /** The line the dots stand around. */
  line: readonly [from: number, to: number]
}

type Point = { index: number; value: number }

/** A repeatable order that no value of the company decides, so a full column does not favour one letter. */
function shuffled(points: readonly Point[]): Point[] {
  let seed = 9176
  return points
    .map((point) => {
      seed = (seed * 48271) % 2147483647
      return { point, at: seed }
    })
    .sort((a, b) => a.at - b.at)
    .map(({ point }) => point)
}

const ballRadius = (count: number, pitch: number) => (count ? pitch * 0.56 * Math.sqrt(count) + pitch * 0.1 : 0)
const GOLDEN_ANGLE = 2.399963

/** Seats dots of one size along the scale, each at its own height, as near the line as there is room. */
function seatsAlong(pitch: number, half: number) {
  const bins = new Map<number, Seat[]>()
  const binOf = (x: number) => Math.floor(x / pitch)
  const heightAt = (x: number): number | undefined => {
    const bin = binOf(x)
    const near = [bin - 1, bin, bin + 1].flatMap((key) => bins.get(key) ?? []).filter((seat) => Math.abs(seat[0] - x) < pitch)
    const isFree = (y: number) =>
      Math.abs(y) <= half && near.every((seat) => (seat[0] - x) ** 2 + (seat[1] - y) ** 2 >= pitch * pitch - 0.01)
    if (isFree(0)) return 0
    return near
      .flatMap((seat) => {
        const reach = Math.sqrt(pitch * pitch - (seat[0] - x) ** 2)
        return [seat[1] + reach, seat[1] - reach]
      })
      .sort((a, b) => Math.abs(a) - Math.abs(b))
      .find(isFree)
  }
  const take = (x: number, y: number) => {
    const bin = binOf(x)
    const seats = bins.get(bin)
    if (seats) seats.push([x, y])
    else bins.set(bin, [[x, y]])
  }
  return { heightAt, take }
}

const SIDESTEPS = 40

/**
 * The seats of one figure at one size. `pitch` is the room a dot takes, `values` the figure of each company or null.
 * The company `first` sits before the others: on the line at its value, or in the middle of its group.
 * With more than `mostMoved` beside their value the dot is too large to be used, and the rest are left out.
 */
export function seatCloud(figure: Figure, values: readonly (number | null)[], width: number, height: number, pitch: number, first: number | null = null, mostMoved = Infinity): Cloud {
  const { key, low, high } = figure
  const firstToFront = (group: readonly Point[]) => [...group].sort((a, b) => Number(b.index === first) - Number(a.index === first))
  const points = firstToFront(values.flatMap((value, index) => (value === null ? [] : [{ index, value }])))
  const zeros = figure.zerosApart ? points.filter((point) => point.value === 0) : []
  const under = points.filter((point) => point.value < low)
  const over = points.filter((point) => point.value > high)

  const zeroRadius = ballRadius(zeros.length, pitch)
  const underRadius = ballRadius(under.length, pitch)
  const overRadius = ballRadius(over.length, pitch)
  const gap = pitch * 2.4 + 2
  const from = zeros.length ? zeroRadius * 2 + gap + 2 : under.length ? underRadius * 2 + gap : pitch / 2
  const to = width - (over.length ? overRadius * 2 + gap : pitch / 2)
  const share = figure.logarithmic
    ? (value: number) => Math.log(value / low) / Math.log(high / low)
    : (value: number) => (value - low) / (high - low)
  const xOf = (value: number) => from + share(value) * (to - from)

  const middle = height / 2
  const seats = new Map<number, Seat>()
  const seatRound = (group: readonly Point[], centre: number) =>
    group.forEach((point, turn) => {
      const radius = point.index === first ? 0 : pitch * 0.56 * Math.sqrt(turn + 0.5)
      const angle = turn * GOLDEN_ANGLE
      seats.set(point.index, [centre + radius * Math.cos(angle), middle + radius * Math.sin(angle)])
    })
  seatRound(zeros, zeroRadius + 0.5)
  seatRound(under, underRadius)
  seatRound(over, width - overRadius)

  let moved = 0
  const { heightAt, take } = seatsAlong(pitch, middle - pitch / 2)
  for (const point of firstToFront(shuffled(points.filter(({ index }) => !seats.has(index))))) {
    const at = xOf(point.value)
    let x = at
    let y = heightAt(x)
    if (y === undefined) moved += 1
    if (moved > mostMoved) break
    for (let step = 1; y === undefined && step < SIDESTEPS; step += 1) {
      for (const side of [1, -1]) {
        const beside = at + side * step * pitch * 0.5
        if (beside < from || beside > to) continue
        y = heightAt(beside)
        if (y === undefined) continue
        x = beside
        break
      }
    }
    take(x, y ?? 0)
    seats.set(point.index, [x, middle + (y ?? 0)])
  }

  const label = (value: number) => writeTick(key, value)
  const tick = (x: number, text: string, side: Tick['side'], zero = false): Tick => ({ x, label: text, side, zero })
  const ticks = [
    zeros.length ? tick(zeroRadius + 0.5, label(0), 0) : under.length ? tick(underRadius, `under ${label(low)}`, -1) : tick(from, label(low), -1),
    over.length ? tick(width - overRadius, `over ${label(high)}`, 1) : tick(to, label(high), 1),
    ...between(figure).map((value) => tick(xOf(value), label(value), 0, value === 0)),
  ]
  return { seats, moved, ticks, line: [zeros.length ? zeroRadius * 2 + 3 : from - 2, to + 2] }
}

/** Round numbers in each power of ten, from a small fraction to the largest company. */
const ROUND_NUMBERS = Array.from({ length: 22 }, (_, index) => index - 6)
  .flatMap((power) => [1, 1.2, 1.5, 2, 2.5, 5].map((first) => Number(`${first}e${power}`)))

const MOST_STEPS = 5

/** The round numbers inside the scale: zero first, then those nearest its middle. */
function between({ logarithmic, low, high }: Figure): number[] {
  if (logarithmic) {
    return byDistance(ROUND_NUMBERS.filter((value) => value > low && value < high), (value) => Math.log(value), Math.log(low), Math.log(high))
  }
  const step = ROUND_NUMBERS.find((size) => (high - low) / size <= MOST_STEPS + 1e-9) ?? high - low
  const values: number[] = []
  for (let turn = Math.floor(low / step + 1e-9) + 1; turn * step < high - step * 1e-9; turn += 1) {
    values.push(turn === 0 ? 0 : Number((turn * step).toPrecision(12)))
  }
  return byDistance(values, (value) => value, low, high).sort((a, b) => Number(b === 0) - Number(a === 0))
}

/** Nearest the middle first. Two at the same distance keep their order, smaller first. */
function byDistance(values: readonly number[], place: (value: number) => number, low: number, high: number): number[] {
  const off = (value: number) => Number(Math.abs((place(value) - low) / (high - low) - 0.5).toFixed(9))
  return [...values].sort((a, b) => off(a) - off(b))
}

export type AxisLabel = { left: number; mark: number; text: string }

/** The room between two labels. */
const AIR = 10
/** The room a zero keeps from its neighbours, where nothing asks for more. */
const LEAST_AIR = 4

/**
 * The labels that fit under a cloud, without touching. Zero is always marked when it is on the
 * scale: the ends are shortened first ("<−20%", ">30%"). `airs` is the room it keeps: the next
 * one counts when it found no place with the one before.
 */
export function axisLabels(ticks: readonly Tick[], width: number, characterWidth: number, airs: readonly number[] = [LEAST_AIR]): AxisLabel[] {
  const [first, last] = ticks
  if (!first || !last) return []
  const tight = (first.label.length + last.label.length) * characterWidth + AIR > width
  const hasZero = ticks.some((tick) => tick.zero)
  let labels: AxisLabel[] = []
  for (const [short, air] of [...(tight ? [] : [[false, airs[0]!] as const]), ...airs.map((air) => [true, air] as const)]) {
    const fitted = fitLabels(ticks, width, characterWidth, short, air)
    labels = fitted.labels
    if (fitted.hasZero || !hasZero) break
  }
  return labels
}

function fitLabels(ticks: readonly Tick[], width: number, characterWidth: number, short: boolean, zeroAir: number) {
  const taken: (readonly [number, number])[] = []
  const labels: AxisLabel[] = []
  let hasZero = false
  for (const { x, label, side, zero } of ticks) {
    const text = short ? label.replace('under ', '<').replace('over ', '>') : label
    const room = text.length * characterWidth
    let left = side < 0 ? 0 : side > 0 ? width - room : Math.max(0, Math.min(width - room, x - room / 2))
    const air = zero ? zeroAir : AIR
    if (zero && short) left += nudge(left, left + room, taken, air + 1)
    if (taken.some(([from, to]) => left < to + air && left + room > from - air)) continue
    taken.push([left, left + room])
    labels.push({ left, mark: x - left, text })
    hasZero ||= zero
  }
  return { labels, hasZero }
}

const MOST_NUDGE = 7

/** How far a zero steps aside for the label of an end, while its mark stays at the value. */
function nudge(left: number, right: number, [start, end]: readonly (readonly [number, number])[], room: number): number {
  const toTheRight = start ? Math.max(0, start[1] + room - left) : 0
  const toTheLeft = end ? Math.max(0, right + room - end[0]) : 0
  return Math.min(MOST_NUDGE, toTheRight) - Math.min(MOST_NUDGE, toTheLeft)
}

const LARGEST_PITCH = { wide: 4.6, narrow: 3 } as const
const SMALLEST_PITCH = 1.2
const WIDE = 600
/** Drawn together, at most this many dots of a cloud may leave their value. */
const MOST_MOVED = 2

export type Clouds = ReturnType<typeof cloudsOf>
export type SizedCloud = Cloud & { pitch: number }

/** More sizes than the page draws at once; a window being resized asks for a new one at every pixel. */
const SIZES_KEPT = 12

type Sized = { clouds: Map<string, Cloud>; pitches: Map<string, number> }

/** The clouds of one answer, each worked out once for each size in use. The company `first` takes its seat before the others. */
export function cloudsOf(figures: readonly Figure[], values: Readonly<Record<string, readonly (number | null)[]>>, first: number | null = null) {
  /** By size, the one asked for last at the end. */
  const sizes = new Map<string, Sized>()
  const byKey = new Map(figures.map((figure) => [figure.key, figure]))

  function sized(width: number, height: number): Sized {
    const id = [width, height].join()
    const size = sizes.get(id) ?? { clouds: new Map(), pitches: new Map() }
    sizes.delete(id)
    sizes.set(id, size)
    if (sizes.size > SIZES_KEPT) sizes.delete(sizes.keys().next().value!)
    return size
  }

  /** Tried with `mostMoved`, only a size that fits is asked for again. */
  const seated = ({ clouds }: Sized, key: FigureKey, width: number, height: number, pitch: number, mostMoved?: number): Cloud => {
    const id = [key, pitch].join()
    const known = clouds.get(id)
    if (known) return known
    const cloud = seatCloud(byKey.get(key)!, values[key]!, width, height, pitch, first, mostMoved)
    clouds.set(id, cloud)
    return cloud
  }

  /**
   * The largest dot with which every cloud drawn together keeps its companies at their values.
   * It tries one cloud a step, so that whoever asks can pause between two.
   */
  function* pitchFor(size: Sized, keys: readonly FigureKey[], width: number, height: number): Generator<void, number> {
    const id = keys.join()
    const known = size.pitches.get(id)
    if (known) return known
    const top = width > WIDE ? LARGEST_PITCH.wide : LARGEST_PITCH.narrow
    const pitchAt = (step: number) => Number((top - step * 0.1).toFixed(1))
    let low = 0
    let high = Math.round((top - SMALLEST_PITCH) * 10)
    while (low < high) {
      const middle = (low + high) >> 1
      let fits = true
      for (const key of keys) {
        fits = seated(size, key, width, height, pitchAt(middle), MOST_MOVED).moved <= MOST_MOVED
        if (!fits) break
        yield
      }
      if (fits) high = middle
      else low = middle + 1
    }
    size.pitches.set(id, pitchAt(low))
    return pitchAt(low)
  }

  return {
    /** One cloud, with the size of dot that `together` can share. */
    cloud(key: FigureKey, width: number, height: number, together: readonly FigureKey[] = [key]): SizedCloud {
      const size = sized(width, height)
      const pitch = finish(pitchFor(size, together, width, height))
      return { ...seated(size, key, width, height, pitch), pitch }
    },
    /** All of `keys` with one size of dot, a cloud a step. */
    *together(keys: readonly FigureKey[], width: number, height: number): Generator<void, ReadonlyMap<FigureKey, SizedCloud>> {
      const size = sized(width, height)
      const pitch = yield* pitchFor(size, keys, width, height)
      const clouds = new Map<FigureKey, SizedCloud>()
      for (const key of keys) {
        clouds.set(key, { ...seated(size, key, width, height, pitch), pitch })
        yield
      }
      return clouds
    },
  }
}

function finish<T>(work: Generator<void, T>): T {
  let step = work.next()
  while (!step.done) step = work.next()
  return step.value
}

/** The radius a dot is drawn with in the room it has. */
export const dotRadius = (pitch: number) => pitch * (pitch < 1.9 ? 0.47 : 0.4)

/** The company, by its place in the list, whose dot is nearest a point and no further than `reach`. */
export function seatNear({ seats }: Pick<Cloud, 'seats'>, x: number, y: number, reach: number): number | null {
  let nearest: number | null = null
  let least = reach * reach
  for (const [place, [seatX, seatY]] of seats) {
    const far = (seatX - x) ** 2 + (seatY - y) ** 2
    if (far >= least) continue
    least = far
    nearest = place
  }
  return nearest
}
