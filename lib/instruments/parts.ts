/**
 * The geometry of the charts of parts and wholes. Pure, in pixels or in the chart's own
 * unit, with no imports so that the unit tests compile it alone.
 */

export type Rect = { x: number; y: number; width: number; height: number }

/**
 * Squarified tiles: rows laid along the shorter side, each closed when one more item would
 * make its tiles longer and thinner. Areas are exact; the order given is kept.
 */
export function squarify(values: readonly number[], box: Rect): Rect[] {
  const total = values.reduce((sum, value) => sum + value, 0)
  if (total <= 0 || box.width <= 0 || box.height <= 0) return values.map(() => ({ x: box.x, y: box.y, width: 0, height: 0 }))
  const scale = (box.width * box.height) / total
  const areas = values.map((value) => value * scale)
  const tiles: Rect[] = []
  let { x, y, width, height } = box
  let start = 0
  const worst = (from: number, to: number, side: number) => {
    let sum = 0, most = 0, least = Infinity
    for (let index = from; index < to; index += 1) {
      sum += areas[index]
      most = Math.max(most, areas[index])
      least = Math.min(least, areas[index])
    }
    return Math.max((side * side * most) / (sum * sum), (sum * sum) / (side * side * least))
  }
  while (start < areas.length) {
    const side = Math.min(width, height)
    let end = start + 1
    while (end < areas.length && worst(start, end + 1, side) <= worst(start, end, side)) end += 1
    const sum = areas.slice(start, end).reduce((all, area) => all + area, 0)
    const deep = side > 0 ? sum / side : 0
    let along = 0
    for (let index = start; index < end; index += 1) {
      const long = deep > 0 ? areas[index] / deep : 0
      tiles.push(width >= height
        ? { x, y: y + along, width: deep, height: long }
        : { x: x + along, y, width: long, height: deep })
      along += long
    }
    if (width >= height) { x += deep; width = Math.max(0, width - deep) } else { y += deep; height = Math.max(0, height - deep) }
    start = end
  }
  return tiles
}

/** How a tile writes itself: what fits of its name, its code and its figure. */
export type TileLabel = { text: 'name' | 'code' | null; lines: number; figure: boolean }

/** `figure` is the length of the figure. Character widths are those of 13 px Plex Sans; a label that would be cut is not written. */
export function tileLabel(name: string, code: string | undefined, width: number, height: number, figure = 5, charWidth = 7): TileLabel {
  const room = (width - 16) / charWidth
  const lines = Math.max(0, Math.floor((height - 10) / 17))
  const longest = Math.max(...name.split(' ').map((word) => word.length))
  const needed = wrappedLines(name, room)
  if (lines >= 1 && longest <= room && needed <= Math.min(3, Math.max(1, lines - 1))) return { text: 'name', lines: needed, figure: lines > needed && room >= figure + 0.5 }
  if (code && lines >= 1 && code.length + 0.5 <= room) return { text: 'code', lines: 1, figure: lines > 1 && room >= figure + 0.5 }
  return { text: null, lines: 0, figure: false }
}

/** Lines a text takes when it breaks between words, in a width of `room` characters. */
export function wrappedLines(text: string, room: number): number {
  let lines = 1, used = 0
  for (const word of text.split(' ')) {
    if (used > 0 && used + 1 + word.length > room) { lines += 1; used = word.length } else used += (used > 0 ? 1 : 0) + word.length
  }
  return lines
}

/**
 * The fall that weighs as much as a gain of `strong` percent: what undoes it. A gain of 100%
 * is undone by a fall of 50%, so no key ever asks for a fall of everything. Small moves are
 * as good as equal, and keep the same figure.
 */
export const fallOf = (strong: number): number => (strong < 50 ? strong : Math.round(100 - 100 / (1 + strong / 100)))

/** The return over one year from which a share takes the full shade, on every map of shares. */
export const SHARES_IN_A_YEAR = 30

/**
 * The step of shade a signed value takes, −4 to 4. A full step is `strong` or more up,
 * `fallOf(strong)` or more down; three equal ones lead to it, so 4% and 10% of a full 10 are
 * told apart. A value written as zero is 0.
 */
export function signedStep(value: number, strong: number): number {
  if (Math.abs(value) < 0.05) return 0
  const reached = Math.min(4, 1 + Math.floor((Math.abs(value) / (value > 0 ? strong : fallOf(strong))) * 3 + 1e-9))
  return value > 0 ? reached : -reached
}

/** Places labels of known widths on one line, as near as possible to where they point, without touching. */
export function spreadLabels(labels: readonly { at: number; width: number }[], from: number, to: number, gap: number): number[] {
  const order = labels.map((_, index) => index).sort((a, b) => labels[a].at - labels[b].at)
  const centres = labels.map((label) => label.at)
  let edge = from
  for (const index of order) {
    const half = labels[index].width / 2
    centres[index] = Math.max(centres[index], edge + half)
    edge = centres[index] + half + gap
  }
  edge = to
  for (const index of [...order].reverse()) {
    const half = labels[index].width / 2
    centres[index] = Math.min(centres[index], edge - half)
    edge = centres[index] - half - gap
  }
  return centres
}

/** What is left between the parts and the total; zero when the difference is only rounding. */
export function unexplained(values: readonly number[], total: number, decimals: number): number {
  const difference = total - values.reduce((sum, value) => sum + value, 0)
  // Each figure, the total included, can be half a last digit off.
  const rounding = (values.length + 1) * 0.5 * 10 ** -decimals
  return Math.abs(difference) <= rounding + 1e-9 ? 0 : difference
}

export type Span = { from: number; to: number }

/** Signed parts stacked away from zero: gains to the right, losses to the left, in the order given. */
export function splitSpans(values: readonly number[]): { spans: Span[]; low: number; high: number } {
  let low = 0, high = 0
  const spans = values.map((value) => {
    const span = value < 0 ? { from: low + value, to: low } : { from: high, to: high + value }
    if (value < 0) low += value
    else high += value
    return span
  })
  return { spans, low, high }
}

/** Each step from where the last one ended. `low` and `high` cover every stop, and zero when there is no start. */
export function waterfallSpans(steps: readonly number[], start: number | null, end: number): { spans: Span[]; low: number; high: number } {
  let at = start ?? 0
  let low = Math.min(at, end), high = Math.max(at, end)
  const spans = steps.map((step) => {
    const from = at
    at += step
    low = Math.min(low, at)
    high = Math.max(high, at)
    return { from, to: at }
  })
  return { spans, low, high }
}

type FlowLike = { path: readonly string[]; value: number }
type NodeLike = { key: string; stage: string; value: number }

export type RiverBox = Rect & { key: string }
export type RiverBand = { key: string; from: string; to: string; value: number; x0: number; x1: number; y0: number; y1: number; thick: number }

export const bandKey = (from: string, to: string) => `${from}>${to}`

/** One scale for every stage, the largest that leaves each node `pitch` of room for its label. */
export function riverScale(stages: readonly (readonly number[])[], height: number, gap: number, pitch: number): number {
  const needs = (scale: number) => Math.max(...stages.map((values) => values.reduce((sum, value) => sum + Math.max(value * scale + gap, pitch), -gap)))
  let low = 0, high = height / Math.max(1e-9, ...stages.map((values) => values.reduce((sum, value) => sum + value, 0)))
  if (needs(high) <= height) return high
  for (let round = 0; round < 40; round += 1) {
    const middle = (low + high) / 2
    if (needs(middle) <= height) low = middle
    else high = middle
  }
  return low
}

/** Nodes in columns and the bands between them, each band leaving and arriving in the order of the nodes. */
export function riverLayout(
  stages: readonly string[],
  nodes: readonly NodeLike[],
  flows: readonly FlowLike[],
  box: Rect,
  { node = 10, gap = 8, pitch = 20 }: { node?: number; gap?: number; pitch?: number } = {},
): { boxes: Map<string, RiverBox>; bands: RiverBand[]; scale: number } {
  const columns = stages.map((stage) => nodes.filter((item) => item.stage === stage))
  const scale = riverScale(columns.map((column) => column.map((item) => item.value)), box.height, gap, pitch)
  const boxes = new Map<string, RiverBox>()
  columns.forEach((column, index) => {
    const x = box.x + (stages.length > 1 ? (index / (stages.length - 1)) * (box.width - node) : 0)
    const slots = column.map((item) => Math.max(item.value * scale + gap, pitch))
    // A stage with few nodes sits in the middle of the height the fullest one needs.
    let y = box.y + (box.height - (slots.reduce((sum, slot) => sum + slot, 0) - gap)) / 2
    column.forEach((item, order) => {
      const height = item.value * scale
      boxes.set(item.key, { key: item.key, x, y: y + (slots[order] - gap - height) / 2, width: node, height })
      y += slots[order]
    })
  })
  const rank = new Map(nodes.map((item, index) => [item.key, index]))
  const bands: RiverBand[] = []
  for (let stage = 0; stage < stages.length - 1; stage += 1) {
    const sums = new Map<string, { from: string; to: string; value: number }>()
    for (const { path, value } of flows) {
      const from = path[stage], to = path[stage + 1]
      const sum = sums.get(bandKey(from, to))
      if (sum) sum.value += value
      else if (boxes.has(from) && boxes.has(to)) sums.set(bandKey(from, to), { from, to, value })
    }
    const pairs = [...sums.values()]
    const left = new Map<string, number>(), right = new Map<string, number>()
    const order = (a: string, b: string) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
    const leaving = [...pairs].sort((a, b) => order(a.from, b.from) || order(a.to, b.to))
    const starts = new Map(leaving.map((pair) => {
      const offset = left.get(pair.from) ?? 0
      left.set(pair.from, offset + pair.value * scale)
      return [bandKey(pair.from, pair.to), boxes.get(pair.from)!.y + offset]
    }))
    const arriving = [...pairs].sort((a, b) => order(a.to, b.to) || order(a.from, b.from))
    for (const pair of arriving) {
      const offset = right.get(pair.to) ?? 0
      right.set(pair.to, offset + pair.value * scale)
      const key = bandKey(pair.from, pair.to)
      const source = boxes.get(pair.from)!, target = boxes.get(pair.to)!
      bands.push({ key, ...pair, x0: source.x + source.width, x1: target.x, y0: starts.get(key)!, y1: target.y + offset, thick: pair.value * scale })
    }
  }
  return { boxes, bands, scale }
}

/** A band's outline, `thick` pixels of it from the top. */
export function bandPath({ x0, x1, y0, y1 }: Pick<RiverBand, 'x0' | 'x1' | 'y0' | 'y1'>, thick: number): string {
  const middle = ((x0 + x1) / 2).toFixed(1)
  const at = (value: number) => value.toFixed(1)
  return `M${at(x0)} ${at(y0)}C${middle} ${at(y0)} ${middle} ${at(y1)} ${at(x1)} ${at(y1)}V${at(y1 + thick)}C${middle} ${at(y1 + thick)} ${middle} ${at(y0 + thick)} ${at(x0)} ${at(y0 + thick)}Z`
}

/** How much of every node and band belongs to the flows that pass through one node. */
export function litThrough(flows: readonly FlowLike[], node: string): { nodes: Map<string, number>; bands: Map<string, number> } {
  const nodes = new Map<string, number>(), bands = new Map<string, number>()
  for (const { path, value } of flows) {
    if (!path.includes(node)) continue
    path.forEach((key, stage) => {
      nodes.set(key, (nodes.get(key) ?? 0) + value)
      const next = path[stage + 1]
      if (next !== undefined) bands.set(bandKey(key, next), (bands.get(bandKey(key, next)) ?? 0) + value)
    })
  }
  return { nodes, bands }
}

/** Lower and upper edge of each part at each date, stacked from the first part at the top (100) down. */
export function stackShares(points: readonly { shares: readonly (number | null)[] }[], count: number): Span[][] {
  const parts: Span[][] = Array.from({ length: count }, () => [])
  for (const { shares } of points) {
    let top = 100
    for (let part = 0; part < count; part += 1) {
      const share = shares[part] ?? 0
      parts[part].push({ from: top - share, to: top })
      top -= share
    }
  }
  return parts
}

/** What each date's parts leave short of 100, one decimal; null when that is rounding on every date. */
export function openShares(points: readonly { shares: readonly (number | null)[] }[]): number[] | null {
  const open = points.map(({ shares }) => Math.max(0, Math.round((100 - shares.reduce<number>((sum, share) => sum + (share ?? 0), 0)) * 10) / 10))
  const rounding = (points[0]?.shares.length ?? 0) * 0.05 + 0.05
  return open.some((share) => share > rounding) ? open : null
}

/**
 * Where a band can carry its own name: the middle of the stretch, `length` wide, where it is
 * thickest at its thinnest point. Null when it is never `thick` enough.
 */
export function bandLabelSpot(xs: readonly number[], edges: readonly { top: number; bottom: number }[], length: number, thick: number): { x: number; y: number } | null {
  let best: { x: number; y: number; room: number } | null = null
  for (let start = 0; start < xs.length; start += 1) {
    let top = -Infinity, bottom = Infinity, end = start
    while (end < xs.length) {
      top = Math.max(top, edges[end].top)
      bottom = Math.min(bottom, edges[end].bottom)
      if (xs[end] - xs[start] >= length) break
      end += 1
    }
    if (end >= xs.length) break
    const room = bottom - top
    if (room >= thick && (!best || room > best.room)) best = { x: (xs[start] + xs[end]) / 2, y: (top + bottom) / 2, room }
  }
  return best && { x: best.x, y: best.y }
}

/** The index of the date in force on `date`: the last one not after it, or the first. */
export function indexAt(dates: readonly string[], date: string): number {
  let found = 0
  for (let index = 0; index < dates.length; index += 1) if (dates[index] <= date) found = index
  return found
}

const DECIMALS: Record<string, number> = { money: 2, points: 2, rate: 4, count: 0 }

/** Decimals a unit is written with, by its kind; one for the kinds not listed. */
export const unitDecimals = (kind: string): number => DECIMALS[kind] ?? 1

/**
 * The parts with the difference to the reported total, when it is more than rounding. The
 * total is never adjusted to its parts: a gap is drawn and named.
 */
export function checkedParts<T extends { value: number }>(parts: readonly T[], total: number, unitKind: string): (T | { key: string; name: string; value: number; kind: 'unknown'; href?: undefined })[] {
  const gap = unexplained(parts.map((part) => part.value), total, unitDecimals(unitKind))
  return gap === 0 ? [...parts] : [...parts, { key: 'unexplained', name: 'Not explained', value: gap, kind: 'unknown' }]
}

/**
 * The shades of parts that have an order of their own, a grade or an age: one colour from
 * light to strong, spread over the seven steps `s0` to `s6` of `PartShades.module.css`.
 */
export const orderedShades = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `s${count < 2 ? 6 : Math.round((index * 6) / (count - 1))}`)

/** The members with the rest at the end, whatever its size: it is read after the names. */
export const restLast = <T extends { kind?: 'rest' | 'unknown' }>(members: readonly T[]): readonly T[] =>
  [...members.filter((member) => member.kind !== 'rest'), ...members.filter((member) => member.kind === 'rest')]

/** Which shade of `PartShades.module.css` a part takes, by its place among the named parts. */
export function partShades(parts: readonly { kind?: 'rest' | 'unknown' }[], first = 0): string[] {
  let named = first
  return parts.map((part) => part.kind ?? String(named++ % 10))
}
