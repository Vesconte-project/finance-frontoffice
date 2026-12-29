/** Pure geometry of the charts in `charts-time.ts`. It places values; it derives none. */

export type Place = { x: number; y: number }
export type Box = { left: number; right: number; top: number; bottom: number }

/** A straight scale from a domain to pixels. An empty domain sits in the middle. */
export function scaleOf(from: number, to: number, start: number, end: number): (value: number) => number {
  return (value) => (to === from ? (start + end) / 2 : start + ((value - from) / (to - from)) * (end - start))
}

/** The least that a scale of percent spans where it does not start at zero, in points: a tenth of a point is not to look like a swing. */
export const LEAST_POINTS = 1
/** Lowest and highest, widened by a share of their distance. They stand in the middle of a scale that spans `least`. */
export function domainOf(values: readonly number[], pad = 0.08, least = 0): [number, number] {
  let low = Infinity, high = -Infinity
  for (const value of values) {
    if (!Number.isFinite(value)) continue
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  if (low > high) return [0, 1]
  if (high - low < least) [low, high] = [(low + high - least) / 2, (low + high + least) / 2]
  const spread = high - low || Math.max(1, Math.abs(low) * 0.05)
  return [low - spread * pad, high + spread * pad]
}

/** Round values inside the domain, at most `limit` of them. */
export function niceTicks(from: number, to: number, limit: number): number[] {
  const span = to - from
  if (!(span > 0) || limit < 1) return []
  const size = 10 ** Math.floor(Math.log10(span / limit))
  for (const unit of [1, 2, 2.5, 5, 10, 20, 50, 100]) {
    const step = unit * size
    const ticks: number[] = []
    for (let index = Math.ceil(from / step - 1e-9); index * step <= to + step * 1e-9; index += 1) ticks.push(Number((index * step).toPrecision(12)))
    if (ticks.length <= limit) return ticks
  }
  return []
}

/** Strength of a tint, 0 to 1, never past the scale's end. */
export function strengthOf(value: number, full: number): number {
  return full > 0 ? Math.min(1, Math.abs(value) / full) : 0
}

const apart = (a: Box, b: Box) => a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top

/**
 * Labels that compete for room, the more important first: each is kept only if it covers
 * none of those already kept, nothing in `taken`, and stays inside `within`.
 */
export function keepClear<T extends Box>(boxes: readonly T[], taken: readonly Box[] = [], within?: Box): T[] {
  const kept: T[] = []
  for (const box of boxes) {
    if (within && (box.left < within.left || box.right > within.right || box.top < within.top || box.bottom > within.bottom)) continue
    if (kept.every((other) => apart(box, other)) && taken.every((other) => apart(box, other))) kept.push(box)
  }
  return kept
}

/** Whether a line passes through a box, also between two of its points. */
export const crossesBox = (line: readonly Place[], { left, right, top, bottom }: Box): boolean => line.some((to, index) => {
  const from = line[Math.max(0, index - 1)]
  // The part of the piece that is inside all four sides, from 0 at its start to 1 at its end.
  let enters = 0, leaves = 1
  for (const [step, room] of [[from.x - to.x, from.x - left], [to.x - from.x, right - from.x], [from.y - to.y, from.y - top], [to.y - from.y, bottom - from.y]]) {
    if (step === 0) { if (room < 0) return false } else if (step < 0) enters = Math.max(enters, room / step)
    else leaves = Math.min(leaves, room / step)
  }
  return enters <= leaves
})

/** A value to stand beside its mark: where the mark is, how far it reaches to each side, how wide the words are. */
export type ValuedMark = Place & { key: string; reach: number; wide: number }

/** The least room between two values side by side, in pixels, so that they read as two. */
const BETWEEN = 5
/**
 * Values beside their marks, at the height of each: on the right, else on the left, moved up or down only as far as the
 * mark still touches them. Each covers no line, no other mark and no value already placed, and keeps `BETWEEN` from those, inside `within`; with no free
 * place it is left out, for the reading to say.
 */
export function valuesBeside(marks: readonly ValuedMark[], lines: readonly (readonly Place[])[], taken: readonly Box[], within: Box): (Box & { key: string })[] {
  const kept: (Box & { key: string })[] = []
  for (const { key, x, y, reach, wide } of marks) {
    const free = [x + reach + 2, x - reach - 2 - wide].flatMap((left) => [0, -8, 8].map((moved) => ({ key, left, right: left + wide, top: y + moved - 6, bottom: y + moved + 6 })))
      .find((box) => keepClear([box], [...taken, ...kept.map((one) => ({ ...one, left: one.left - BETWEEN, right: one.right + BETWEEN }))], within).length > 0 && !lines.some((line) => crossesBox(line, box)))
    if (free) kept.push(free)
  }
  return kept
}

/** Names under their columns, in reading order: the first and those of `ends` always, then the others from the left, each where it keeps clear. */
export function namesUnder<T extends { x: number; wide: number }>(names: readonly T[], ends: readonly number[], left: number, right: number): T[] {
  const boxes = names.map((name, index) => { const x = Math.max(left + name.wide / 2, Math.min(right - name.wide / 2, name.x)); return { name: { ...name, x }, index, left: x - name.wide / 2 - BETWEEN / 2, right: x + name.wide / 2 + BETWEEN / 2, top: 0, bottom: 1 } })
  const first = [0, ...ends], order = [...first.flatMap((index) => boxes[index] ?? []), ...boxes.filter(({ index }) => !first.includes(index))]
  return keepClear(order).sort((a, b) => a.index - b.index).map(({ name }) => name)
}

/** A name to stand beside its mark: the mark's middle, how far it reaches, how wide the words are. */
export type NamedMark = Place & { key: string; label: string; reach: number; wide: number }

/**
 * Names beside their marks, the more important first. Each takes the first free place of
 * eight around its mark, covering no other mark, no name already placed and nothing in
 * `taken`, inside `within`; with no free place it is left out, for the reading to say.
 */
export function namesBeside(marks: readonly NamedMark[], dots: readonly (Place & { r: number })[], taken: readonly Box[], within: Box): (Box & { key: string; label: string })[] {
  const kept: (Box & { key: string; label: string })[] = []
  const covers = (box: Box, dot: Place & { r: number }) =>
    Math.hypot(dot.x - Math.max(box.left, Math.min(box.right, dot.x)), dot.y - Math.max(box.top, Math.min(box.bottom, dot.y))) < dot.r + 1
  for (const { key, label, x, y, reach, wide } of marks) {
    const beside = reach + 5, slant = reach * 0.7 + 3
    const spots: [left: number, middle: number][] = [
      [x + beside, y], [x - beside - wide, y], [x - wide / 2, y - reach - 10], [x - wide / 2, y + reach + 10],
      [x + slant, y - slant - 6], [x + slant, y + slant + 6], [x - slant - wide, y - slant - 6], [x - slant - wide, y + slant + 6],
    ]
    const box = spots
      .map(([left, middle]) => ({ key, label, left, right: left + wide, top: middle - 7, bottom: middle + 7 }))
      .find((spot) => keepClear([spot], [...taken, ...kept], within).length > 0 && !dots.some((dot) => covers(spot, dot)))
    if (box) kept.push(box)
  }
  return kept
}

/**
 * A curve as solid stretches, joined by dashed ones across the terms that have no value (`across`) and up to each that is `open`: an estimate or a projection.
 * A term that is `apart` is not of the same thing as those before it: nothing joins them, also where it is the one without a value.
 */
export function curveStretches(points: readonly (Place & { open?: boolean; apart?: boolean } | { apart: boolean } | null)[]): { points: Place[]; dashed: boolean; across?: true }[] {
  const stretches: { points: Place[]; dashed: boolean; across?: true }[] = []
  let run: Place[] = []
  let skipped = false
  for (const point of points) {
    if (point?.apart && run.length > 0) {
      stretches.push({ points: run, dashed: false })
      run = []
      skipped = false
    }
    if (!point || !('x' in point)) {
      skipped = run.length > 0
      continue
    }
    if (skipped || (point.open && run.length > 0)) {
      stretches.push({ points: run, dashed: false }, { points: [run[run.length - 1], point], dashed: true, ...(skipped ? { across: true } : {}) })
      run = []
      skipped = false
    }
    run.push(point)
  }
  if (run.length > 0) stretches.push({ points: run, dashed: false })
  return stretches
}

/** Steps that touch are one line; one without a value leaves its stretch empty. For `pathOf` with `stepped`. */
export function stepRuns(steps: readonly { from: number; to: number; y: number | null }[]): Place[][] {
  const runs: Place[][] = []
  steps.forEach(({ from, to, y }, index) => {
    if (y === null) return
    const run = index > 0 && steps[index - 1].y !== null ? runs[runs.length - 1] : (runs.push([]), runs[runs.length - 1])
    run.push({ x: from, y })
    if ((steps[index + 1]?.y ?? null) === null) run.push({ x: to, y })
  })
  return runs
}

/** `stepped` holds each value until the next one: a rate set on a date. */
export function pathOf(points: readonly Place[], stepped = false): string {
  return points.map(({ x, y }, index) => {
    if (index === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`
    return stepped ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`
  }).join('')
}

/** The nearest of some places to a pointer, or -1 when all are farther than `reach`. */
export function nearestPlace(places: readonly Place[], x: number, y: number, reach = Infinity): number {
  let best = -1, distance = reach
  places.forEach((place, index) => {
    const away = Math.hypot(place.x - x, place.y - y)
    if (away <= distance) {
      best = index
      distance = away
    }
  })
  return best
}

/** The index of the number nearest to `value` in an ascending list. */
export function nearestOf(sorted: readonly number[], value: number): number {
  let best = 0
  sorted.forEach((item, index) => { if (Math.abs(item - value) < Math.abs(sorted[best] - value)) best = index })
  return best
}

/** Every nth item, counted back from the last, which always stays: a week's days for one. */
export function everyNth<T>(items: readonly T[], limit: number): T[] {
  if (items.length <= limit || limit < 1) return [...items]
  const step = Math.ceil(items.length / limit)
  return items.filter((_, index) => (items.length - 1 - index) % step === 0)
}

export type LanePlace = { key: string; x: number; row: number; labelled: boolean; /** Its title stands before the mark, where there was no room after it. */ before?: true }

/**
 * Events of one lane, in date order, on as few rows as hold them. Each takes the first row
 * where its mark and its title are clear. Past the rows allowed the mark stands alone and
 * its title waits for the reading; a mark is never dropped. A `major` event is named first:
 * the title of a lesser one gives way to its own. Titles left over then take whatever room is
 * still free, after or before their mark, on their own row or another: the major ones first.
 * With a `line` (today) a title runs across it only where there is no other room.
 */
export function stackLane(
  events: readonly { key: string; x: number; width: number; major?: boolean }[],
  { mark, gap, rows, end, line: across = Infinity }: { mark: number; gap: number; rows: number; end: number; line?: number },
): LanePlace[] {
  /** For each row: where it is free from, and where its last mark ends. */
  const lines: { free: number; mark: number; last: LanePlace; major: boolean }[] = []
  const places = events.map((event) => {
    const start = event.x - mark / 2
    if (event.x < across && event.x + mark / 2 + event.width > across) {
      const free = lines.findIndex((line) => line.free <= start - event.width)
      const row = free === -1 && lines.length < rows && start >= event.width ? lines.length : free
      if (row !== -1) {
        const place: LanePlace = { key: event.key, x: event.x, row, labelled: true, before: true }
        lines[row] = { free: event.x + mark / 2 + gap, mark: event.x + mark / 2 + gap, last: place, major: Boolean(event.major) }
        return place
      }
    }
    const markEnd = event.x + mark / 2 + gap
    const labelled = event.x + mark / 2 + event.width <= end
    let row = lines.findIndex((line) => line.free <= start)
    if (row === -1 && lines.length < rows) row = lines.length
    const place: LanePlace = { key: event.key, x: event.x, row, labelled: labelled && row !== -1 }
    if (row === -1) {
      // It would stand on a title: that title gives way, never the mark.
      const cost = (line: (typeof lines)[number]) => (line.major && line.last.labelled ? 1e6 : 0) + line.mark
      place.row = lines.reduce((best, line, index) => (cost(line) < cost(lines[best]) ? index : best), 0)
      lines[place.row].last.labelled = false
      place.labelled = Boolean(event.major) && labelled && lines[place.row].mark <= start
    }
    lines[place.row] = { free: place.labelled ? markEnd + event.width : markEnd, mark: markEnd, last: place, major: Boolean(event.major) }
    return place
  })
  const reach = (index: number, before: boolean | null): [number, number] => {
    const { x, width } = events[index]
    return [x - mark / 2 - (before === true ? width : 0), x + mark / 2 + (before === false ? width : 0)]
  }
  const clear = (index: number, row: number, before: boolean) => {
    const [from, to] = reach(index, before)
    return from >= 0 && to <= end && places.every((other, at) => {
      if (at === index || other.row !== row) return true
      const [left, right] = reach(at, other.labelled ? Boolean(other.before) : null)
      return right + gap <= from || left >= to + gap
    })
  }
  const waiting = places.map((_, index) => index).filter((index) => !places[index].labelled).sort((a, b) => Number(Boolean(events[b].major)) - Number(Boolean(events[a].major)))
  for (const index of waiting) {
    const spots = [places[index].row, ...lines.keys()].flatMap((row) => [false, true].map((before) => ({ row, before })))
    const { x, width } = events[index], runsAcross = (before: boolean) => (before ? x > across && x - mark / 2 - width < across : x < across && x + mark / 2 + width > across)
    const free = spots.filter(({ row, before }) => clear(index, row, before)), spot = free.find(({ before }) => !runsAcross(before)) ?? free[0]
    if (spot) places[index] = { key: places[index].key, x: places[index].x, row: spot.row, labelled: true, ...(spot.before ? { before: true } : {}) }
  }
  return places
}

/** The next cell that exists that way in a grid with holes, the same one at an edge, or null for another key. */
export function stepInGrid(at: { r: number; c: number }, key: string, exists: (r: number, c: number) => boolean, rows: number, columns: number): { r: number; c: number } | null {
  if (key === 'Home' || key === 'End') {
    const across = Array.from({ length: columns }, (_, c) => c).filter((c) => exists(at.r, c))
    return across.length ? { r: at.r, c: key === 'Home' ? across[0] : across[across.length - 1] } : at
  }
  const by = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[key]
  if (!by) return null
  for (let r = at.r + by[0], c = at.c + by[1]; r >= 0 && c >= 0 && r < rows && c < columns; r += by[0], c += by[1]) if (exists(r, c)) return { r, c }
  return at
}

/** Places in their order, those less than `room` from the first of their mark on one mark with it, so that marks stay apart. */
export function marksApart(places: readonly number[], room: number): number[][] {
  const marks: number[][] = []
  places.forEach((place, index) => { const mark = marks.at(-1); if (mark && place - places[mark[0]] < room) mark.push(index); else marks.push([index]) })
  return marks
}
