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
import { middleOf } from './order'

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
  /** Where a value stands, also one that is apart from the scale. */
  xOf: (value: number) => number
  /** How far the groups that stand apart reach: the zeros and those under the scale from the left, those over it to the right. */
  apart: { zeros: number; under: number; over: number }
}

/** The reader's own companies: larger dots, each at its exact value, that the others make room for. */
export type OwnDots = {
  /** By their place in the list. */
  places: readonly number[]
  /** The radius each one keeps free. */
  room: number
  /** The radius kept free around the middle value, where a line starts; null without one. */
  middle: number | null
}

type Point = { index: number; value: number }
const isIn = (own: OwnDots | null) => ({ index }: Point) => own !== null && own.places.includes(index)
/** A place already taken by something larger than a dot. */
type Taken = readonly [x: number, y: number, radius: number]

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

const isClear = (x: number, y: number, radius: number, taken: readonly Taken[]) =>
  taken.every((other) => (other[0] - x) ** 2 + (other[1] - y) ** 2 >= (other[2] + radius) ** 2 - 0.01)

/** The next free place of a spiral, from one of its turns on. */
function spiral(from: number, reachOf: (turn: number) => number, radius: number, taken: readonly Taken[]): { turn: number; x: number; y: number } {
  for (let turn = from; ; turn += 1) {
    const [x, y] = [reachOf(turn) * Math.cos(turn * GOLDEN_ANGLE), reachOf(turn) * Math.sin(turn * GOLDEN_ANGLE)]
    if (isClear(x, y, radius, taken)) return { turn, x, y }
  }
}

/** Between two of the reader's companies. */
const AIR = 0.9

/** A group apart from the scale: round, with the reader's own companies in the middle of it. */
function roundGroup(points: readonly Point[], pitch: number, own: OwnDots | null) {
  const seats = new Map<number, Seat>()
  const taken: Taken[] = []
  for (const { index } of points.filter(isIn(own))) {
    const { x, y } = spiral(0, (turn) => 0.8 * Math.sqrt(turn), own!.room, taken)
    taken.push([x, y, own!.room + AIR])
    seats.set(index, [x, y])
  }
  let next = 0
  for (const { index } of points.filter((point) => !isIn(own)(point))) {
    const { turn, x, y } = spiral(next, (step) => pitch * 0.56 * Math.sqrt(step + 0.5), pitch / 2, taken)
    seats.set(index, [x, y])
    next = turn + 1
  }
  const reach = Math.max(...[...seats.values()].map(([x, y]) => Math.hypot(x, y))) + pitch / 2
  return { seats, radius: taken.length ? Math.max(reach, ...taken.map(([x, y, radius]) => Math.hypot(x, y) + radius)) : ballRadius(points.length, pitch) }
}

/** Seats dots along the scale, each at its own height, as near the line as there is room. */
function seatsAlong(pitch: number, middle: number, taken: readonly Taken[], over: boolean) {
  const bins = new Map<number, Seat[]>()
  const binOf = (x: number) => Math.floor(x / pitch)
  const heightAt = (x: number, radius = pitch / 2): number | undefined => {
    const bin = binOf(x)
    const near = [bin - 1, bin, bin + 1].flatMap((key) => bins.get(key) ?? []).filter((seat) => Math.abs(seat[0] - x) < pitch)
    const isFree = (y: number) =>
      Math.abs(y) <= middle - radius
      && near.every((seat) => (seat[0] - x) ** 2 + (seat[1] - y) ** 2 >= pitch * pitch - 0.01)
      && isClear(x, y, radius, taken)
    if (isFree(0)) return 0
    const besides = (seat: readonly [number, number, ...unknown[]], room: number) => {
      const reach = Math.sqrt(room * room - (seat[0] - x) ** 2)
      return [seat[1] + reach, seat[1] - reach]
    }
    return [
      ...near.flatMap((seat) => besides(seat, pitch)),
      ...taken.filter((other) => Math.abs(other[0] - x) < other[2] + radius).flatMap((other) => besides(other, other[2] + radius)),
    ]
      .sort((a, b) => Math.abs(a) - Math.abs(b) || (over ? a - b : 0))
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

/** The seats of one figure at one size. `pitch` is the room a dot takes, `values` the figure of each company or null. */
export function seatCloud(figure: Figure, values: readonly (number | null)[], width: number, height: number, pitch: number, own: OwnDots | null = null): Cloud {
  return seated(figure, values, width, height, pitch, own, Infinity)!
}

/** Null as soon as more than `most` dots find no room at their value. */
function seated(figure: Figure, values: readonly (number | null)[], width: number, height: number, pitch: number, own: OwnDots | null, most: number): Cloud | null {
  const { key, low, high } = figure
  const points = values.flatMap((value, index) => (value === null ? [] : [{ index, value }]))
  const zeros = roundGroup(figure.zerosApart ? points.filter((point) => point.value === 0) : [], pitch, own)
  const under = roundGroup(points.filter((point) => point.value < low), pitch, own)
  const over = roundGroup(points.filter((point) => point.value > high), pitch, own)

  const gap = pitch * 2.4 + 2
  const edge = own ? own.room : pitch / 2
  const from = zeros.radius ? zeros.radius * 2 + gap + 2 : under.radius ? under.radius * 2 + gap : edge
  const to = width - (over.radius ? over.radius * 2 + gap : edge)
  const share = figure.logarithmic
    ? (value: number) => Math.log(value / low) / Math.log(high / low)
    : (value: number) => (value - low) / (high - low)
  const onScale = (value: number) => from + share(value) * (to - from)
  const xOf = (value: number) =>
    figure.zerosApart && value === 0 ? zeros.radius + 0.5 : value < low ? under.radius : value > high ? width - over.radius : onScale(value)

  const middle = height / 2
  const seats = new Map<number, Seat>()
  for (const [group, centre] of [[zeros, zeros.radius + 0.5], [under, under.radius], [over, width - over.radius]] as const) {
    for (const [index, [x, y]] of group.seats) seats.set(index, [centre + x, middle + y])
  }

  let moved = 0
  const taken: Taken[] = own?.middle && points.length > 0 ? [[xOf(middleOf(points.map(({ value }) => value))), 0, own.middle]] : []
  const { heightAt, take } = seatsAlong(pitch, middle, taken, own?.places.length === 1)
  const seatAt = (value: number, radius?: number): Seat => {
    const at = onScale(value)
    const straight = heightAt(at, radius)
    if (straight !== undefined) return [at, straight]
    if (radius === undefined) moved += 1
    for (let step = 1; step < SIDESTEPS; step += 1) {
      for (const side of [1, -1]) {
        const x = at + side * step * pitch * 0.5
        const y = x < from || x > to ? undefined : heightAt(x, radius)
        if (y !== undefined) return [x, y]
      }
    }
    return [at, 0]
  }
  const rest = points.filter(({ index }) => !seats.has(index))
  for (const { index, value } of rest.filter(isIn(own))) {
    const [x, y] = seatAt(value, own!.room)
    taken.push([x, y, own!.room + AIR])
    seats.set(index, [x, middle + y])
  }
  for (const { index, value } of shuffled(rest.filter((point) => !isIn(own)(point)))) {
    const [x, y] = seatAt(value)
    if (moved > most) return null
    take(x, y)
    seats.set(index, [x, middle + y])
  }

  const label = (value: number) => writeTick(key, value)
  const tick = (x: number, text: string, side: Tick['side'], zero = false): Tick => ({ x, label: text, side, zero })
  const ticks = [
    zeros.radius ? tick(zeros.radius + 0.5, label(0), 0) : under.radius ? tick(under.radius, `under ${label(low)}`, -1) : tick(from, label(low), -1),
    over.radius ? tick(width - over.radius, `over ${label(high)}`, 1) : tick(to, label(high), 1),
    ...between(figure).map((value) => tick(onScale(value), label(value), 0, value === 0)),
  ]
  return {
    seats,
    moved,
    ticks,
    line: [zeros.radius ? zeros.radius * 2 + 3 : from - 2, to + 2],
    xOf,
    apart: { zeros: zeros.radius * 2, under: under.radius * 2, over: width - over.radius * 2 },
  }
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

/**
 * The labels that fit under a cloud, without touching. Zero is always marked when it is on the
 * scale: the ends are shortened first ("<−20%", ">30%").
 */
export function axisLabels(ticks: readonly Tick[], width: number, characterWidth: number): AxisLabel[] {
  const [first, last] = ticks
  if (!first || !last) return []
  const tight = (first.label.length + last.label.length) * characterWidth + 10 > width
  const long = tight ? null : fitLabels(ticks, width, characterWidth, false)
  return long && (long.hasZero || !ticks.some((tick) => tick.zero)) ? long.labels : fitLabels(ticks, width, characterWidth, true).labels
}

function fitLabels(ticks: readonly Tick[], width: number, characterWidth: number, short: boolean) {
  const taken: (readonly [number, number])[] = []
  const labels: AxisLabel[] = []
  let hasZero = false
  for (const { x, label, side, zero } of ticks) {
    const text = short ? label.replace('under ', '<').replace('over ', '>') : label
    const room = text.length * characterWidth
    let left = side < 0 ? 0 : side > 0 ? width - room : Math.max(0, Math.min(width - room, x - room / 2))
    const air = zero ? 4 : 10
    if (zero && short) left += nudge(left, left + room, taken)
    if (taken.some(([from, to]) => left < to + air && left + room > from - air)) continue
    taken.push([left, left + room])
    labels.push({ left, mark: x - left, text })
    hasZero ||= zero
  }
  return { labels, hasZero }
}

const MOST_NUDGE = 7

/** How far a zero steps aside for the label of an end, while its mark stays at the value. */
function nudge(left: number, right: number, [start, end]: readonly (readonly [number, number])[]): number {
  const room = 5
  const toTheRight = start ? Math.max(0, start[1] + room - left) : 0
  const toTheLeft = end ? Math.max(0, right + room - end[0]) : 0
  return Math.min(MOST_NUDGE, toTheRight) - Math.min(MOST_NUDGE, toTheLeft)
}

const LARGEST_PITCH = { wide: 4.6, narrow: 3 } as const
const SMALLEST_PITCH = 1.2
/** The reader's own dots take the room of many others. */
const SMALLEST_BESIDE_OWN = 1
const WIDE = 600
/** Drawn together, at most this many dots of a cloud may leave their value. */
const MOST_MOVED = 2

export type Clouds = ReturnType<typeof cloudsOf>

/** More sizes than the page draws at once; a window being resized asks for a new one at every pixel. */
const SIZES_KEPT = 12

type Sized = { clouds: Map<string, Cloud>; pitches: Map<string, number> }

/** The clouds of one answer, each worked out once for each size in use. */
export function cloudsOf(figures: readonly Figure[], values: Readonly<Record<string, readonly (number | null)[]>>) {
  /** By size, the one asked for last at the end. */
  const sizes = new Map<string, Sized>()
  const byKey = new Map(figures.map((figure) => [figure.key, figure]))

  function sized(width: number, height: number, own: OwnDots | null): Sized {
    const id = [width, height, own ? [own.places.join('.'), own.room, own.middle].join() : ''].join()
    const size = sizes.get(id) ?? { clouds: new Map(), pitches: new Map() }
    sizes.delete(id)
    sizes.set(id, size)
    if (sizes.size > SIZES_KEPT) sizes.delete(sizes.keys().next().value!)
    return size
  }

  const cloudAt = ({ clouds }: Sized, key: FigureKey, width: number, height: number, pitch: number, own: OwnDots | null, most = Infinity): Cloud | null => {
    const id = [key, pitch].join()
    const known = clouds.get(id)
    if (known) return known.moved <= most ? known : null
    const cloud = seated(byKey.get(key)!, values[key]!, width, height, pitch, own, most)
    if (cloud) clouds.set(id, cloud)
    return cloud
  }

  /** The largest dot with which every cloud drawn together keeps its companies at their values. */
  const pitchFor = (size: Sized, keys: readonly FigureKey[], width: number, height: number, own: OwnDots | null): number => {
    const id = keys.join()
    const known = size.pitches.get(id)
    if (known) return known
    const top = width > WIDE ? LARGEST_PITCH.wide : LARGEST_PITCH.narrow
    const pitchAt = (step: number) => Number((top - step * 0.1).toFixed(1))
    let low = 0
    let high = Math.round((top - (own ? SMALLEST_BESIDE_OWN : SMALLEST_PITCH)) * 10)
    while (low < high) {
      const middle = (low + high) >> 1
      if (keys.every((key) => cloudAt(size, key, width, height, pitchAt(middle), own, MOST_MOVED))) high = middle
      else low = middle + 1
    }
    size.pitches.set(id, pitchAt(low))
    return pitchAt(low)
  }

  return {
    /** One cloud, with the size of dot that `together` can share. */
    cloud(key: FigureKey, width: number, height: number, together: readonly FigureKey[] = [key], own: OwnDots | null = null) {
      const size = sized(width, height, own)
      const pitch = pitchFor(size, together, width, height, own)
      return { ...cloudAt(size, key, width, height, pitch, own)!, pitch }
    },
  }
}

/** The radius a dot is drawn with in the room it has. */
export const dotRadius = (pitch: number) => pitch * (pitch < 1.9 ? 0.47 : 0.4)
