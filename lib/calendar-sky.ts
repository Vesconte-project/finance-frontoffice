import { tickerIsNumber, type BoardDay, type BoardEvent } from './calendar-board'

/**
 * A day of the calendar as a constellation: each company a circle whose area is its market
 * value, packed around the largest. Pure geometry; the components only draw it.
 *
 * The server and the browser both run this, and their engines may disagree on the last digit
 * of a sine. The spiral is therefore turned by multiplication from fixed constants, never by
 * `Math.cos`, so both arrive at the same circles.
 */
type Placed = { x: number; y: number; r: number; event: BoardEvent }

type Packing = {
  /** The smallest dot: small companies share it, so none disappears. */
  min: number
  gap: number
  /** How far the field spreads sideways and downwards. */
  spreadX: number
  spreadY: number
  /** The largest circle, as a share of the half height. */
  top?: number
}

const GOLDEN_COS = -0.7373688780783197
const GOLDEN_SIN = 0.6754902942615239
export const SPIRAL_STEPS = 4200

/** Unit directions and square-root distances of the golden spiral, built once. */
export const SPIRAL = (() => {
  const x = new Float64Array(SPIRAL_STEPS), y = new Float64Array(SPIRAL_STEPS)
  let cos = 1, sin = 0
  for (let i = 0; i < SPIRAL_STEPS; i += 1) {
    const distance = Math.sqrt(i / SPIRAL_STEPS)
    x[i] = distance * cos
    y[i] = distance * sin
    const next = cos * GOLDEN_COS - sin * GOLDEN_SIN
    sin = sin * GOLDEN_COS + cos * GOLDEN_SIN
    cos = next
  }
  return { x, y }
})()

/** One day's circles, largest first; `whole` is false when the last of them found no place. */
function place(day: ReadonlyArray<{ event: BoardEvent; size: number }>, { width, height, reach, spreadX, spreadY }: { width: number; height: number; reach: number; spreadX: number; spreadY: number }, scale: number, dot: number, gap: number): { put: Placed[]; whole: boolean } {
  const cx = width / 2, cy = height / 2
  const put: Placed[] = []
  let from = 0, previous = -1
  for (const { event, size } of day) {
    const r = Math.max(dot, scale * Math.sqrt(size))
    // Places already refused to a circle of this radius stay refused.
    if (r !== previous) { from = 0; previous = r }
    const roomX = Math.max(0.1, cx - r), roomY = Math.max(0.1, cy - r)
    let done = false
    for (let i = from; i < SPIRAL_STEPS; i += 1) {
      const dx = reach * SPIRAL.x[i] * spreadX, dy = reach * SPIRAL.y[i] * spreadY
      if (i > 0 && (dx / roomX) * (dx / roomX) + (dy / roomY) * (dy / roomY) > 1) continue
      const x = cx + dx, y = cy + dy
      let free = true
      for (const other of put) {
        const apart = other.r + r + gap
        if ((other.x - x) * (other.x - x) + (other.y - y) * (other.y - y) < apart * apart) { free = false; break }
      }
      if (!free) continue
      put.push({ x, y, r, event })
      from = i + 1
      done = true
      break
    }
    if (!done) return { put, whole: false }
  }
  return { put, whole: true }
}

/** Packs every day given on one scale, so circles compare across the week. */
function pack(days: readonly BoardDay[], width: number, height: number, { min, gap, spreadX, spreadY, top = 1 }: Packing): Placed[][] {
  const ordered = days.map((day) => day.companies
    .map((event) => ({ event, size: event.size ?? 0 }))
    .sort((a, b) => b.size - a.size))
  const largest = Math.max(1, ...ordered.flatMap((day) => day.map((item) => item.size)))
  const field = { width, height, spreadX, spreadY, reach: Math.max(width / 2 / spreadX, height / 2 / spreadY) * 1.02 }
  // The fullest day decides the scale: it is tried first, and the rest only once it fits.
  const fullest = [...ordered].sort((a, b) => b.length - a.length)
  let scale = top * (Math.min(width, height) / 2 - 2) / Math.sqrt(largest)
  let dot = min, room = gap
  // Shrink until every company has a place.
  for (let pass = 0; pass < 90 && !fullest.every((day) => place(day, field, scale, dot, room).whole); pass += 1) {
    scale *= 0.95
    dot = Math.max(min * 0.4, dot * 0.975)
    room = Math.max(gap * 0.4, room * 0.985)
  }
  // Past what the field can hold, each day keeps what fits it: a full day is never drawn empty.
  return ordered.map((day) => place(day, field, scale, dot, room).put)
}

const n = (value: number) => value.toFixed(1)
/** Two half turns across the rounded radius itself: a chord rounded apart from it would draw an oval. */
const circlePath = ({ x, y, r }: Placed) => {
  const radius = n(r), across = n(2 * Number(radius))
  return `M${n(x - r)} ${n(y)}a${radius} ${radius} 0 1 0 ${across} 0a${radius} ${radius} 0 1 0 -${across} 0`
}

/** Circles that carry no name are one path per colour and weight, not one element each. */
export type SkyPath = {
  sector: BoardEvent['sector']
  tone: 'own' | 'ring' | 'dot'
  /** A dividend: the outline alone, as its mark in the list. */
  hollow: boolean
  d: string
}

function joinPaths(circles: readonly Placed[], ringFrom: number): SkyPath[] {
  const paths = new Map<string, SkyPath>()
  for (const circle of circles) {
    const tone = circle.event.own ? 'own' : circle.r >= ringFrom ? 'ring' : 'dot'
    const hollow = circle.event.kind === 'dividends'
    const key = `${circle.event.sector} ${tone} ${hollow}`
    const path = paths.get(key) ?? { sector: circle.event.sector, tone, hollow, d: '' }
    path.d += circlePath(circle)
    paths.set(key, path)
  }
  return [...paths.values()]
}

/** The two sizes a miniature is drawn at: under a phone's day, and beside a computer's. */
export const MINIATURES = {
  small: { width: 46, height: 30, packing: { min: 1.35, gap: 0.5, spreadX: 1.4, spreadY: 1 } },
  large: { width: 116, height: 74, packing: { min: 1.9, gap: 0.9, spreadX: 1.5, spreadY: 1 } },
} as const satisfies Record<string, { width: number; height: number; packing: Packing }>

export function miniatures(days: readonly BoardDay[], size: keyof typeof MINIATURES): SkyPath[][] {
  const { width, height, packing } = MINIATURES[size]
  return pack(days, width, height, packing).map((circles) => joinPaths(circles, 4.5))
}

export type SkyNode = { event: BoardEvent; x: number; y: number; r: number; font: number; lines: string[] }
export type DaySky = { width: number; height: number; paths: SkyPath[]; nodes: SkyNode[] }

const FONTS = [18, 16, 14, 12.5, 11] as const
/** A circle smaller than this is a dot of the field; it cannot be pointed at. */
const NODE_FROM = 7

/** The words that fit inside a circle: the name on one or two lines, else the ticker, else none. */
function circleLabel(event: BoardEvent, r: number): { font: number; lines: string[] } {
  const words = event.name.split(' ')
  const half = Math.ceil(words.length / 2)
  const two = [words.slice(0, half).join(' '), words.slice(half).join(' ')]
  for (const font of FONTS) {
    if (font > r * 0.62) continue
    const wide = (text: string) => text.length * font * 0.55
    if (wide(event.name) < r * 1.78) return { font, lines: [event.name] }
    if (words.length > 1 && r > 19 && Math.max(...two.map(wide)) < r * 1.62) return { font, lines: two }
  }
  const symbol = event.symbol ?? ''
  if (r > 14 && symbol && !tickerIsNumber(symbol) && symbol.length * 11 * 0.6 < r * 1.8) return { font: 11, lines: [symbol] }
  return { font: 0, lines: [] }
}

/** Where the open day's field stands: above a phone's list, or beside the list on a middling or a wide screen. */
export type SkyShape = 'band' | 'column' | 'field'

export function daySky(day: BoardDay, shape: SkyShape): DaySky {
  const count = day.companies.length
  const [width, height] = shape === 'band' ? [340, 130] : shape === 'column' ? [340, count < 20 ? 230 : 330] : [430, count < 20 ? 230 : 390]
  const circles = pack([day], width, height, {
    min: 2.6,
    gap: count > 60 ? 1.3 : 2,
    spreadX: shape === 'band' ? 2.2 : 1.15,
    spreadY: shape === 'band' ? 0.85 : 1,
    top: count < 4 ? 0.72 : 0.92,
  })[0]
  const nodes = circles.filter((circle) => circle.r >= NODE_FROM)
  return {
    width,
    height,
    paths: joinPaths(circles.filter((circle) => circle.r < NODE_FROM), NODE_FROM),
    nodes: nodes.map(({ x, y, r, event }) => ({ event, x: Number(n(x)), y: Number(n(y)), r: Number(n(r)), ...circleLabel(event, r) })),
  }
}
