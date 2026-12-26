import { alike, learn, reasons, TREES } from './model'
import { ASKS, past, spread, way, WAYS, type Reading } from './past'
import { ENTER } from './answers'

const STAGES = TREES + 1
/** The places along the drawing for which the shape of the stream is worked out once a picture. */
const STEPS = 640
/** A grain for so many square pixels of the page, each one example of the past; and never more of them than every third. */
const ROOM = 130
const LEAST = 3
/** Ways whose answers end no farther apart than this lie on one thread: a part of the way to the window's edge, and never less than so many pixels of the page. */
const APART = [0.042, 14]
/** How much wider than at its end the stream may lie on its way, while the model parts it. */
const SWELLS = 0.15
/** The curve that lays the stream as dense in all places, however far it is parted: its values, and how wide its own grains lie. */
const FINE = 256
const FAR = 6
const CURVE = Float32Array.from({ length: 2 * FAR * FINE + 2 }, (_, at) => Math.tanh(at / FINE - FAR))
const curve = (at: number) => CURVE[((at < -FAR ? 0 : at > FAR ? 2 * FAR : at + FAR) * FINE + 0.5) | 0]
const WIDE = Math.PI / Math.sqrt(12)
/** How soon the model alone says where a grain belongs, and no longer chance. */
const LOOSE = 2.4
/** So many grains lie side by side in the order in which the model has them; how sharply one goes before another. */
const ROW = 34
const KEEN = 20
/** From so much of the stream parted on they go over from there to their threads; and on them they lie at even distances between these two. */
const EVEN = 0.25
const KEEPS = [0.05, 0.75] as const
/** How many grains a thread may hold: they never lie closer than this, however many of the past end there; and the more there are, the quieter each is. */
const THICK = 3.7
const LIGHT = 0.18
/** So much room every grain has around it, and less on its thread; in so many rounds they find it. */
const FREE = 13
const TIGHT = 6
const ROUNDS = 24
/** How far they have run when they rest (Stream.tsx, run); and how much of what they moved aside on the way stays from one picture to the next. */
const RESTS = 0.7
const KEPT = 0.85
/** How far the border goes along with the grains, from 0 (it runs straight) to 1; and so far it keeps them off. */
const BENDS = 0.28
const GAP = 6
/** How much of the stream must be parted for the border to be seen on a wide screen. */
const SEEN = 0.13
/** The points of a company's line, and how far to both sides its small steps from tree to tree are smoothed. */
const POINTS = 96
const SMOOTH = 10
/** How far a line keeps from the others and from the border, in pixels of the page: it is drawn from where it has left them all. */
const CLEAR = 9
/** The chosen line may cross the border, but not run along it: nearer than this for so long a way, and it begins after that. */
const NEAR = 6
const ALONG = 60
/** So far to both sides of a line there are no grains; and in so many columns across the drawing that is noted. */
const LANE = 6
const COLUMNS = 480
/** A line comes out of the grains: so far on lie three of them and then begins the line, but on no more than this part of all; one shorter than that has none, and where a whole line would be shorter than the other, the square stands alone. */
const COMES = [1, 9, 15, 19] as const
const STUB = 0.2
const SHORT = 30
const ALONE = 20
/** One of the eight sets out no sooner than after this part of its time: then the lines of the day before are gone. */
const WAITS = 0.22
/** A grain is a square, like the eight and the key; its colour comes in so many strengths. */
const GRAIN = 2
const MARK = 8
const INKS = 24
/** How much ink: a grain in the mixed stream; one that ends where it belongs (did not beat SPY, did); one that does not. */
const MIXED = 0.42
const RIGHT = [0.72, 0.9] as const
const WRONG = 0.14
/** The lines of the eight are thinner and quieter than the border: out, in; and when another is chosen, only so much of that. */
const THIN = 1.25
const LINE = [0.46, 0.54] as const
const QUIET = 0.5

/** The boxes of the drawing in dots, `down` when the past runs from the top down, or else from the right to the left. */
export type Size = {
  width: number
  height: number
  dots: number
  down: boolean
  /** Across the way: where 55% stands, and the window's two edges, the one where those that are in end and the other. */
  line: number
  ends: readonly [inside: number, outside: number]
  /** The mixed stream as it comes in: from where to where across, and how long before the first question. */
  band: readonly [from: number, to: number]
  first: number
  /** Where the first grains lie, and how far on they have their full ink. */
  brim: readonly [top: number, deep: number]
  /** How long the ways run straight after the last question. */
  rest: number
}
export type Ink = { bg: string; text: string; accent: string; won: string; lost: string }
export type Pen = Pick<CanvasRenderingContext2D, 'fillRect' | 'beginPath' | 'moveTo' | 'lineTo' | 'stroke' | 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineJoin'>
type Point = readonly [x: number, y: number]
/** One of the eight: its way, where along the drawing it stands at last, how much of its time to get there is over (0 to 1), and the box of its name, seen from its square, in pixels of the page. */
export type Runner = { read: Reading; is: boolean; end: number; time: number; chosen: boolean; name: readonly [left: number, top: number, width: number, height: number] }
export type Picture = {
  /** How far the model has parted the past, how far the grains have run, how much of the border is there: from 0 to 1. */
  open: number
  gone: number
  shown: number
  /** Where the window's border stands now. */
  line: number
  runners: readonly Runner[]
  /** The ways of the examples like the chosen one, and how far the others have become quiet. */
  alike?: Uint8Array
  lit: number
  /** How far the grains have come to rest, each in its own room. */
  rests: number
  /** The eight of the day before and how much of their ink is left. */
  old?: { runners: readonly Runner[]; ink: number }
}

const hex = (colour: string) => (colour[0] === '#' ? [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16)) : colour.match(/\d+/g)!.map(Number))
/** `part` of a colour on the paper. */
const mix = (colour: string, bg: string, part: number) => { const under = hex(bg); return `rgb(${hex(colour).map((value, at) => Math.round(value * part + under[at] * (1 - part))).join()})` }
const hold = (part: number) => Math.max(0, Math.min(1, part))
/** From 0 to 1, slow at both ends. */
const soft = (part: number) => { const at = hold(part); return at * at * (3 - 2 * at) }

/** The past and the model that learned from it, in pieces, so that a page can do something else in between. */
function* work() {
  const examples = past()
  yield
  const model = yield* learn(examples)
  const { sure, many } = model
  // How far the past has been parted when so many trees have voted: from 0 to 1.
  const parted = new Float32Array(STAGES)
  // The border after every tree: the middle of the ways that end at 55%, without its small steps.
  const steps = new Float32Array(STAGES)
  const near = Array.from({ length: WAYS }, (_, one) => one).filter((one) => many[one] && Math.abs(sure[one * STAGES + TREES] - ENTER) <= 0.9)
  for (let stage = 1; stage < STAGES; stage++) {
    let all = 0
    for (let one = 0; one < WAYS; one++) all += many[one] * (sure[one * STAGES + stage] - 50) ** 2
    parted[stage] = Math.max(parted[stage - 1], Math.sqrt(all / examples.count))
    steps[stage] = near.reduce((sum, one) => sum + many[one] * (sure[one * STAGES + stage] - 50), 0)
  }
  const [most, last] = [parted[TREES], steps[TREES]]
  for (let stage = 0; stage < STAGES; stage++) { parted[stage] /= most; steps[stage] = 50 + (steps[stage] / last) * (ENTER - 50) }
  const middle = calm(steps, 24)
  return { ...examples, model, parted, middle }
}
type Known = ReturnType<typeof work> extends Generator<unknown, infer Result> ? Result : never
let known: Known | null = null
let working: ReturnType<typeof work> | null = null

/** Every value at the mean of those near it; the first and the last stay. */
function calm(values: ArrayLike<number>, wide: number) {
  const sums = new Float64Array(values.length + 1)
  for (let at = 0; at < values.length; at++) sums[at + 1] = sums[at] + values[at]
  return Float32Array.from(values, (_, at) => { const near = Math.min(at, values.length - 1 - at, wide); return (sums[at + near + 1] - sums[at - near]) / (2 * near + 1) })
}

/** Goes on learning for so many milliseconds; true when there is nothing more to learn. */
export function goOn(time: number) {
  if (known) return true
  working ??= work()
  const until = performance.now() + time
  while (performance.now() < until) {
    const { done, value } = working.next()
    if (done) { known = value as Known; working = null; return true }
  }
  return false
}
export const learned = () => { goOn(Infinity); return known! }

/** The threads and the grains of a drawing of this kind and size. */
function weave({ count, way: goes, beat, model: { sure, many }, middle }: Known, { width, height, dots, down, ends, brim }: Size) {
  // Ways that end side by side run together on one thread. Where many of the past end, the threads lie close.
  const thread = new Uint8Array(WAYS)
  const ways: number[][] = []
  const near = Math.max(...APART.map((part, at) => (at ? (2 * part * dots) / (ends[1] - ends[0]) : part)))
  const stops = Array.from({ length: WAYS }, (_, one) => spread(sure[one * STAGES + TREES], down))
  let from = -9
  for (const one of Array.from(stops, (_, at) => at).filter((at) => many[at]).sort((a, b) => stops[a] - stops[b])) {
    if (stops[one] - from > near || (from < 0 && stops[one] >= 0)) { from = stops[one]; ways.push([]) }
    thread[one] = ways.length - 1
    ways[ways.length - 1].push(one)
  }
  // How sure the model is of each thread after every tree: the mean of its ways.
  const says = ways.map((of) => {
    const mean = new Float32Array(STAGES)
    const all = of.reduce((sum, one) => sum + many[one], 0)
    for (const one of of) for (let stage = 0; stage < STAGES; stage++) mean[stage] += (many[one] / all) * sure[one * STAGES + stage]
    return mean
  })
  // Where the border stands on the curve: there it parts the examples, so that the grains are as dense on both of its sides.
  let inside = 0
  for (let one = 0; one < WAYS; one++) if (sure[one * STAGES + TREES] >= ENTER) inside += many[one]
  const share = 1 - (2 * inside) / count
  /** Where on the curve lies what is so sure after every tree. */
  const path = (says: Float32Array) => calm(says.map((says, stage) => {
    const spot = spread(says - middle[stage] + ENTER, down)
    return Math.atanh(share + spot * (spot > 0 ? 1 - share : 1 + share))
  }), 14)
  const threads = says.map(path)
  const heavy = ways.map((of) => of.reduce((sum, one) => sum + many[one], 0) / count)
  const mean = new Float32Array(STAGES)
  const broad = new Float32Array(STAGES)
  for (let stage = 0; stage < STAGES; stage++) {
    for (const [at, bends] of threads.entries()) { mean[stage] += heavy[at] * bends[stage]; broad[stage] += heavy[at] * bends[stage] ** 2 }
    broad[stage] = Math.sqrt(Math.max(0, broad[stage] - mean[stage] ** 2))
  }
  // Every so many-th example is a grain. On its thread they lie at even distances, and those that beat SPY evenly among the others.
  const every = Math.max(LEAST, Math.round((count * ROOM * dots * dots) / ((down ? width : height * 0.7) * (down ? height - brim[0] : width))))
  const kinds = ways.map((): [number[], number[]] => [[], []])
  for (let one = 0; one < count; one += every) kinds[thread[goes[one]]][beat[one]].push(one)
  const grains: { one: number; on: number; start: number }[] = []
  const most = (down ? height - brim[0] : width) / dots / THICK
  /** So many of them, evenly out of all. */
  const some = (of: number[], many: number) => Array.from({ length: many }, (_, at) => of[Math.floor(((at + 0.5) * of.length) / many)])
  const inks = new Float32Array(ways.length)
  for (const [on, kind] of kinds.entries()) {
    const whole = kind[0].length + kind[1].length
    const part = whole ? (most * (1 - Math.exp(-whole / most))) / whole : 0
    const [lost, won] = kind.map((of) => some(of, Math.round(of.length * part)))
    const all = lost.length + won.length
    inks[on] = Math.min(1, Math.sqrt((LIGHT * THICK * most) / (all * GRAIN)))
    for (let at = 0, wins = 0; at < all; at++) {
      const is = Math.floor(((at + 1) * won.length) / all + 1e-6) > wins
      grains.push({ one: is ? won[wins++] : lost[at - wins], on, start: ((at + 0.5) / all + on * 0.6180339887) % 1 })
    }
  }
  // While they are mixed they lie in an even weave over the whole stream: along it by their start, across it by the golden ratio.
  grains.sort((a, b) => a.start - b.start)
  const values = (each = 1) => new Float32Array(grains.length * each)
  return {
    share, path, threads, mean, broad, inks, many: grains.length,
    /** Where each thread ends, of the way from the border to the edge of its side. */
    stops: threads.map((bends) => { const off = curve(bends[TREES]) - share; return off / (off > 0 ? 1 - share : 1 + share) }),
    start: Float32Array.from(grains, ({ start }) => start),
    free: Float32Array.from(grains, (_, at) => Math.atanh((((at * 0.6180339887) % 1) * 2 - 1) * 0.9995)),
    thread: Uint8Array.from(grains, ({ on }) => on),
    goes: Uint16Array.from(grains, ({ one }) => goes[one]),
    won: Uint8Array.from(grains, ({ one }) => beat[one]),
    // Whether it ends on the side where it belongs.
    right: Uint8Array.from(grains, ({ one }) => (sure[goes[one] * STAGES + TREES] >= ENTER ? 1 : 0) === beat[one] ? 1 : 0),
    // For every picture: where along the way each is, in dots and in steps; where on the curve it leans, the order of those beside it, where it lies; how far it still keeps even with them.
    alongs: values(), steps: new Uint16Array(grains.length), leans: values(), order: Uint16Array.from(grains, (_, at) => at), lies: values(), evens: values(),
    // Where it is, in pixels of the page, and how far it has moved from its place to keep off the others while all run; the grid that finds those near it.
    xs: values(), ys: values(), shoves: values(2), after: new Int16Array(grains.length),
    cells: new Int16Array((Math.ceil((down ? width : height) / dots / FREE) + 3) * (Math.ceil((down ? height : width) / dots / FREE) + 3)),
    // How far it moves aside, on the curve, and ahead, in dots, to have its own room at rest.
    asides: values(), aheads: values(),
    // The places kept free for lines and names: for every step so many columns.
    taken: new Uint8Array((STEPS + 1) * COLUMNS),
    // Its corner on the drawing, and the next grain of the same ink.
    places: values(2), next: new Int16Array(grains.length),
  }
}
type Woven = ReturnType<typeof weave>

/** The shape of the stream at every step along the way, when the model has parted the past so far (0 to 1). */
function shape({ parted }: Known, { share, mean, broad }: Woven, { width, height, down, line, ends, band, first, rest, brim }: Size, open: number) {
  const long = down ? height : width
  const [opens, whole, part, loose, keeps, fill, shift, bend, over, under, parts] = Array.from({ length: 11 }, () => new Float32Array(STEPS + 1))
  let stage = 0
  for (let step = 0; step <= STEPS; step++) {
    const along = (step / STEPS) * long
    const wants = opens[step] = soft((along - first) / (long - first - rest)) * open
    while (stage < TREES - 1 && parted[stage + 1] < wants) stage++
    const room = parted[stage + 1] - parted[stage]
    const at = part[step] = room > 0 ? hold((wants - parted[stage]) / room) : 0
    whole[step] = stage
    loose[step] = (1 - wants * wants) ** LOOSE
    // The more it is parted, the more a grain keeps its distance to those on its thread, not to those around it.
    keeps[step] = soft((wants - KEEPS[0]) / (KEEPS[1] - KEEPS[0]))
    // How much wider all is drawn to fill the stream; it is moved so that it lies even while it is mixed. `parts`: where on the curve the border then stands.
    fill[step] = (WIDE * (1 - wants) + broad[TREES] * wants) * (1 + SWELLS * wants * (1 - wants)) / Math.hypot(broad[stage] + (broad[stage + 1] - broad[stage]) * at, WIDE * loose[step])
    shift[step] = (mean[stage] + (mean[stage + 1] - mean[stage]) * at) * (1 - wants)
    parts[step] = Math.tanh((Math.atanh(share) - shift[step]) * fill[step])
    // It comes in over the whole band and goes over to the window's two edges; the border bends a little to where the mixed grains would have it.
    const nears = soft((along - brim[0]) / (long - brim[0] - rest))
    over[step] = band[0] + (ends[0] - band[0]) * nears
    under[step] = band[1] + (ends[1] - band[1]) * nears
    bend[step] = line - BENDS * (line - over[step] - ((1 - parts[step]) / 2) * (under[step] - over[step])) * (1 - wants)
  }
  const move = calm(bend, 16)
  for (let step = 0; step <= STEPS; step++) {
    over[step] = (move[step] - over[step]) / (1 - parts[step])
    under[step] = (under[step] - move[step]) / (1 + parts[step])
  }
  return { long, opens, whole, part, loose, keeps, fill, shift, move, over, under, parts }
}
type Shape = ReturnType<typeof shape>

/** Where on the curve something is that stands at `bends` after every tree. */
function lean({ whole, part, loose, fill, shift }: Shape, bends: Float32Array, step: number, free: number) {
  const stage = whole[step]
  return (bends[stage] + (bends[stage + 1] - bends[stage]) * part[step] - shift[step] + free * loose[step]) * fill[step]
}
/** The place across the drawing, in dots, of what the curve lays at `at` (-1 to 1): over the border those that are in, under it the others. */
const across = ({ move, over, under, parts }: Shape, at: number, step: number) => { const lies = at - parts[step]; return move[step] - lies * (lies > 0 ? over[step] : under[step]) }

export function flow() {
  const all = learned()
  const { model } = all
  let size: Size | null = null
  let woven: Woven | null = null
  /** The shape of the stream when the past is parted. */
  let ended: Shape | null = null
  let inks: { bg: string; text: string; accent: string; /** the same two colours in every strength: did not beat SPY, and did */ grains: [string[], string[]] } | null = null
  const courses = new Map<number, Float32Array>()
  /** The lines of the eight for these ways and this place of the border: they stay as long as both do. */
  let laid: { key: string; ways: Float32Array[]; lasts: number[]; firsts: number[]; wholes: number[] } = { key: '', ways: [], lasts: [], firsts: [], wholes: [] }
  /** The picture at rest for this place of the border: while only lines move, the grains stay where they are. */
  let lying: { level: number; form: Shape } | null = null
  /** Where the first question is asked, as a part of the whole way. */
  let from = 0
  const ranks = new Float32Array(ROW)

  /** On a small drawing the lines stand closer together. */
  const small = () => hold(size!.width / size!.dots / 800)
  /** Where along the drawing the points of a line lie. */
  const on = (at: number) => Math.round((from + ((1 - from) * at) / POINTS) * STEPS)
  /** The way of one of the eight, from where the first question is asked to the window, when the past is parted. */
  const course = (read: Reading) => {
    const one = way(read)
    let made = courses.get(one)
    if (made) return made
    const path = woven!.path(model.sure.subarray(one * STAGES, (one + 1) * STAGES))
    const form = ended!
    made = Float32Array.from({ length: POINTS + 1 }, (_, at) => curve(lean(form, path, on(at), 0)))
    courses.set(one, made)
    return made
  }

  /** The lines of the eight, where each ends, and from which point on it keeps clear of the others and of the border. */
  const lay = (form: Shape, runners: readonly Runner[], level: number) => {
    const key = `${level} ${runners.map(({ read, end }) => `${way(read)} ${end}`).join()}`
    if (laid.key === key) return laid
    const { dots } = size!
    const ways = runners.map(({ read }) => {
      let points = course(read).map((lies, at) => across(form, lies, on(at)))
      for (let times = 0; times < 3; times++) points = calm(points, SMOOTH)
      return points
    })
    const lasts = runners.map(({ end }) => (Math.max(0, end - from) / (1 - from)) * POINTS)
    const limit = Float32Array.from({ length: POINTS + 1 }, (_, at) => form.move[on(at)])
    const clear = CLEAR * small() * dots
    /** So many points of a line are so many pixels of the page. */
    const points = (pixels: number) => (pixels * dots * POINTS) / ((1 - from) * form.long)
    // One that would run through another's square begins after it, and leaves that one its line.
    const passes = (one: number, other: number) => lasts[other] < lasts[one] && Math.abs(ways[one][Math.round(lasts[other])] - ways[other][Math.round(lasts[other])]) < MARK * dots
    const firsts = ways.map((own, one) => {
      const last = Math.floor(lasts[one])
      const leaves = (other: Float32Array) => {
        // Two that end closer than that have left each other when they are nearly as far apart as at the end.
        const least = Math.min(clear, 0.6 * Math.abs(own[last] - other[last]))
        let first = last
        while (first > 0 && Math.abs(own[first] - other[first]) >= least) first--
        return first
      }
      return Math.min(last - 1, Math.max(leaves(limit), ...ways.map((way, other) => (other === one || passes(other, one) ? 0 : passes(one, other) ? lasts[other] + points(MARK) : leaves(way)))))
    })
    // Its whole way, but for the part that lies on the border.
    const wholes = ways.map((own) => {
      for (let at = POINTS, near = 0; at >= 0; at--) {
        near = Math.abs(own[at] - limit[at]) < NEAR * dots ? near + 1 : 0
        if (near > points(ALONG)) return Math.min(POINTS, at + near)
        if (!at) return near
      }
      return 0
    })
    return (laid = { key, ways, lasts, firsts, wholes })
  }

  /** Lays every grain where it is when they have run so far: across on the curve, along in dots; `evens`: how far it still keeps even with those beside it. */
  const place = (form: Shape, gone: number) => {
    const { many, start, free, thread, threads, stops, alongs, steps, leans, order, lies, evens } = woven!
    const top = size!.brim[0]
    const path = form.long - top
    const scale = STEPS / form.long
    const off = gone % 1
    for (let grain = 0; grain < many; grain++) {
      const even = (grain + 0.5) / many
      const run = even + off
      const mixed = top + (run < 1 ? run : run - 1) * path
      const along = alongs[grain] = Math.min(form.long, mixed + (start[grain] - even) * path * form.keeps[(mixed * scale) | 0])
      const step = steps[grain] = (along * scale) | 0
      leans[grain] = lean(form, threads[thread[grain]], step, free[grain])
    }
    for (let first = 0, row = 0; first < many; first += ROW, row++) {
      const end = Math.min(many, first + ROW)
      const phase = (row * 0.6180339887) % 1
      // Those side by side keep the same distance from each other in the order in which the model has them, until each lies on its thread.
      for (let at = first + 1; at < end; at++) {
        const grain = order[at]
        const own = leans[grain]
        let to = at
        for (; to > first && leans[order[to - 1]] > own; to--) order[to] = order[to - 1]
        order[to] = grain
      }
      // Two that change places pass each other slowly.
      for (let at = first; at < end; at++) ranks[at - first] = 2 * (at - first) + 1 - (end - first)
      for (let at = first; at < end; at++) for (let other = at + 1; other < end; other++) {
        const near = 1 + curve((leans[order[at]] - leans[order[other]]) * KEEN)
        if (near < 0.002) break
        ranks[at - first] += near
        ranks[other - first] -= near
      }
      for (let at = first; at < end; at++) {
        const grain = order[at]
        const step = steps[grain]
        const [stop, limit] = [stops[thread[grain]], form.parts[step]]
        const own = limit + stop * (stop > 0 ? 1 - limit : 1 + limit)
        const even = evens[grain] = 1 - hold((form.opens[step] - EVEN) / (1 - EVEN)) ** 1.6
        lies[grain] = own + ((ranks[at - first] - 1 + 2 * phase) / (end - first) - own) * even
      }
    }
  }

  /** Grains too close to each other move apart, one on its thread hardly; none goes over the ends, and none lies on the border. In pixels of the page. */
  const apart = (form: Shape, x: Float32Array, y: Float32Array, free: Float32Array) => {
    const { many, thread, cells, after } = woven!
    const { width, height, dots, down, brim: [top] } = size!
    const [wide, long, first] = [(down ? width : height) / dots, form.long / dots, top / dots]
    const columns = Math.ceil(wide / FREE) + 3
    cells.fill(-1)
    for (let one = 0; one < many; one++) {
      const at = (Math.floor(y[one] / FREE) + 1) * columns + Math.floor(Math.max(0, Math.min(wide, x[one])) / FREE) + 1
      const own = free[one]
      for (let row = -columns; row <= columns; row += columns) for (let cell = at + row - 1; cell < at + row + 2; cell++) for (let other = cells[cell]; other >= 0; other = after[other]) {
        const dx = x[one] - x[other]
        const dy = y[one] - y[other]
        const far = dx * dx + dy * dy
        if (far >= FREE * FREE) continue
        const both = own + free[other]
        const room = both < 0.2 && thread[one] === thread[other] ? THICK : TIGHT + (FREE - TIGHT) * Math.sqrt(both / 2)
        if (far >= room * room) continue
        const push = 0.45 * (room / Math.sqrt(far || 1) - 1)
        x[one] += dx * push * own
        x[other] -= dx * push * free[other]
        y[one] = hold((y[one] + dy * push * (0.2 + 0.8 * own)) / long) * long
        y[other] = hold((y[other] - dy * push * (0.2 + 0.8 * free[other])) / long) * long
      }
      after[one] = cells[at]
      cells[at] = one
    }
    for (let one = 0; one < many; one++) {
      y[one] = Math.max(first, y[one])
      const limit = form.move[Math.round((y[one] / long) * STEPS)] / dots
      if (Math.abs(x[one] - limit) < GAP) x[one] = limit + (x[one] < limit ? -GAP : GAP)
    }
  }

  /** The place of every grain at rest, worked out in pieces while nothing else is to be done. */
  function* settle() {
    const { dots } = size!
    const { evens, steps, lies, alongs, asides, aheads } = woven!
    const form = ended!
    place(form, RESTS)
    // Pictures are drawn in between, so these are its own.
    const [free, step, lay, ahead] = [evens.slice(), steps.slice(), lies.slice(), alongs.slice()]
    const x = Float32Array.from(lay, (at, grain) => across(form, at, step[grain]) / dots)
    const y = ahead.map((along) => along / dots)
    for (let round = 0; round < ROUNDS; round++) { yield; apart(form, x, y, free) }
    for (let grain = 0; grain < x.length; grain++) {
      const off = form.move[step[grain]] - x[grain] * dots
      asides[grain] = form.parts[step[grain]] + off / (off > 0 ? form.over : form.under)[step[grain]] - lay[grain]
      aheads[grain] = y[grain] * dots - ahead[grain]
    }
  }
  let settling: Generator | null = null
  /** Goes on with that for so many milliseconds; true when every grain has its place. */
  const settled = (time: number) => {
    for (const until = performance.now() + time; settling && performance.now() < until;) if (settling.next().done) settling = null
    return !settling
  }

  /** A point of a line, also between two of them. */
  const point = (own: Float32Array, at: number): Point => {
    const { width, height, down } = size!
    const low = Math.min(POINTS - 1, at | 0)
    const along = (from + ((1 - from) * at) / POINTS) * (down ? height : width)
    const place = own[low] + (own[low + 1] - own[low]) * (at - low)
    return down ? [place, along] : [width - along, place]
  }
  /** The lines of these eight as far as each has come: it sets out where its line begins, and one with less of a way sets out later. */
  const come = (form: Shape, of: readonly Runner[], level: number) => {
    const { ways, lasts, firsts, wholes } = lay(form, of, level)
    const longs = lasts.map((last, one) => last - firsts[one])
    const longest = Math.max(...longs)
    return of.map(({ read, is, chosen, time, name }, one) => {
      const wait = Math.max(WAITS, 0.8 * (1 - longs[one] / longest))
      const part = 1 - (1 - hold((time - wait) / (1 - wait))) ** 1.6
      const last = firsts[one] + longs[one] * part
      return { of: read, is, chosen, part, own: ways[one], first: chosen ? wholes[one] : firsts[one], last, at: point(ways[one], last), name, alone: (longs[one] / POINTS) * (1 - from) * form.long < ALONE * size!.dots }
    }).filter(({ part }) => part)
  }
  type Line = ReturnType<typeof come>[number]

  /** Notes where these lines and their names lie: there will be no grains. */
  const take = (lines: readonly Line[], kind: number) => {
    const { taken } = woven!
    const { width, height, dots, down } = size!
    const [long, broad] = down ? [height, width] : [width, height]
    const row = (step: number, left: number, right: number) => taken.fill(kind, step * COLUMNS + ((hold(left / broad) * (COLUMNS - 1)) | 0), step * COLUMNS + ((hold(right / broad) * (COLUMNS - 1)) | 0) + 1)
    for (const { own, part, first, last, name, at: [x, y] } of lines) {
      const at = (step: number) => ((step / STEPS - from) / (1 - from)) * POINTS
      for (let step = Math.ceil((from + ((1 - from) * first) / POINTS) * STEPS); at(step) <= last; step++) {
        const middle = point(own, at(step))[down ? 0 : 1]
        row(step, middle - LANE * dots, middle + LANE * dots)
      }
      if (part < 1) continue
      const [left, right] = [x + (Math.min(name[0], -MARK) - 2) * dots, x + (Math.max(name[0] + name[2], MARK) + 2) * dots]
      const [above, below] = [y + (name[1] - 1) * dots, y + (name[1] + name[3] + 1) * dots]
      const [start, end] = down ? [above, below] : [width - right, width - left]
      for (let step = Math.max(0, Math.floor((start / long) * STEPS)); step <= Math.min(STEPS, (end / long) * STEPS); step++) row(step, down ? left : above, down ? right : below)
    }
  }

  /** Where every grain is on this picture, in pixels of the page. */
  const move = (form: Shape, gone: number, rests: number) => {
    const { many, alongs, steps, lies, evens, xs, ys, shoves, asides, aheads } = woven!
    const { dots } = size!
    place(form, gone)
    for (let grain = 0; grain < many; grain++) {
      xs[grain] = across(form, lies[grain] + asides[grain] * rests, steps[grain]) / dots
      ys[grain] = (alongs[grain] + aheads[grain] * rests) / dots
    }
    if (rests === 1) return
    // While they run they keep off each other too, and go back slowly from where they moved aside.
    const [kept, long] = [KEPT * (1 - rests), form.long / dots]
    for (let grain = 0; grain < many; grain++) {
      const x = xs[grain]
      const y = ys[grain]
      xs[grain] = x + shoves[grain * 2] * kept
      ys[grain] = hold((y + shoves[grain * 2 + 1] * kept) / long) * long
      shoves[grain * 2] = x
      shoves[grain * 2 + 1] = y
    }
    apart(form, xs, ys, evens)
    for (let grain = 0; grain < many; grain++) {
      shoves[grain * 2] = xs[grain] - shoves[grain * 2]
      shoves[grain * 2 + 1] = ys[grain] - shoves[grain * 2 + 1]
    }
  }

  const draw = (pen: Pen, { open, gone, shown, line: level, runners, alike: like, lit, rests, old }: Picture): (readonly [x: number, y: number, part: number] | null)[] => {
    if (!size || !woven || !inks) return []
    if (rests) settled(Infinity)
    const { width, height, dots, down, brim: [top, deep] } = size
    const { bg, text, accent } = inks
    const still = rests === 1 && lying?.level === level ? lying : null
    const form = still?.form ?? shape(all, woven, { ...size, line: level }, open)
    pen.fillStyle = bg
    pen.fillRect(0, 0, width, height)

    // What the lines of the day before have taken they give back as they go.
    const lines = open < 1 ? [] : come(form, runners, level)
    const gones = old ? come(form, old.runners, level) : []
    woven.taken.fill(0)
    take(gones, 1)
    take(lines, 2)

    // The grains, those of one ink together. Mixed, all are quiet; parted, those are clearer that end on the side where they belong.
    if (!still) move(form, gone, rests)
    lying = rests === 1 ? { level, form } : null
    const { many, thread, goes, won, right, steps, xs, ys, taken, places, next } = woven
    const heads = new Int16Array(INKS * 2).fill(-1)
    const wide = Math.round(GRAIN * dots)
    const broad = down ? width : height
    for (let grain = 0; grain < many; grain++) {
      const place = xs[grain] * dots
      const along = ys[grain] * dots
      let part = MIXED + ((right[grain] ? RIGHT[won[grain]] * woven.inks[thread[grain]] : WRONG) - MIXED) * form.opens[steps[grain]]
      if (like) part += ((like[goes[grain]] ? 0.95 : 0.17) - part) * lit
      if (down) part *= hold((along - top) / deep)
      const kind = taken[Math.round((along / form.long) * STEPS) * COLUMNS + ((hold(place / broad) * (COLUMNS - 1)) | 0)]
      if (kind) part *= kind === 2 ? 0 : 1 - old!.ink
      const ink = (part * (INKS - 1) + 0.5) | 0
      if (!ink) continue
      places[grain * 2] = ((down ? place : width - along) - wide / 2 + 0.5) | 0
      places[grain * 2 + 1] = ((down ? along : place) - wide / 2 + 0.5) | 0
      const head = won[grain] * INKS + ink
      next[grain] = heads[head]
      heads[head] = grain
    }
    for (let kind = 0; kind < heads.length; kind++) {
      pen.fillStyle = inks.grains[kind < INKS ? 0 : 1][kind % INKS]
      for (let grain = heads[kind]; grain >= 0; grain = next[grain]) pen.fillRect(places[grain * 2], places[grain * 2 + 1], wide, wide)
    }

    pen.lineJoin = 'round'
    const trace = (points: readonly Point[], colour: string, thick: number) => {
      pen.beginPath()
      for (const [at, [x, y]] of points.entries()) if (at) pen.lineTo(x, y); else pen.moveTo(x, y)
      pen.strokeStyle = colour
      pen.lineWidth = thick * dots
      pen.stroke()
    }
    const square = ([x, y]: Point, side: number, colour: string) => {
      pen.fillStyle = colour
      pen.fillRect(Math.round(x - side / 2), Math.round(y - side / 2), side, side)
    }
    /** A line that begins with three grains, closer and closer. */
    const comes = (points: readonly Point[], colour: string, thick: number) => {
      const longs = points.map(([x, y], at) => (at ? Math.hypot(x - points[at - 1][0], y - points[at - 1][1]) : 0))
      const long = longs.reduce((sum, one) => sum + one, 0)
      if (long < SHORT * dots) { trace(points, colour, thick); return }
      const each = Math.min(dots, (long * STUB) / COMES[COMES.length - 1])
      let [at, gone] = [1, 0]
      for (const [one, stop] of COMES.entries()) {
        while (at < points.length - 1 && gone + longs[at] < stop * each) gone += longs[at++]
        const part = hold((stop * each - gone) / (longs[at] || 1))
        const [[x, y], [toX, toY]] = [points[at - 1], points[at]]
        const spot = [x + (toX - x) * part, y + (toY - y) * part] as const
        if (one < COMES.length - 1) square(spot, wide, colour); else trace([spot, ...points.slice(at)], colour, thick)
      }
    }
    const points = ({ own, first, last }: Line) => [...Array.from({ length: Math.max(0, Math.ceil((last - first) / 2)) }, (_, at) => point(own, first + at * 2)), point(own, last)]
    const colour = ({ is }: Line, ink: number) => mix(is ? accent : text, bg, ink)

    for (const line of gones) {
      if (line.chosen) trace(points(line), mix(text, bg, old!.ink), 2)
      else if (!line.alone) comes(points(line), colour(line, LINE[line.is ? 1 : 0] * (old!.runners.some(({ chosen }) => chosen) ? QUIET : 1) * old!.ink), THIN)
      square(line.at, Math.round(MARK * dots), colour(line, old!.ink))
    }
    const quiet = runners.some(({ chosen }) => chosen) ? QUIET : 1
    for (const line of lines) if (!line.chosen && !line.alone) comes(points(line), colour(line, LINE[line.is ? 1 : 0] * quiet), THIN)
    // The border the model draws, from the first question to its end at 55%, between In and Out.
    const limit: Point[] = []
    for (let step = Math.round(from * STEPS); step < STEPS * (from + (1 - from) * shown); step += 6) limit.push(down ? [form.move[step], (step / STEPS) * form.long] : [width - (step / STEPS) * form.long, form.move[step]])
    if (shown >= 1) limit.push(down ? [form.move[STEPS], height] : [0, form.move[STEPS]])
    if (limit.length > 1) { trace(limit, bg, 7); comes(limit, accent, 2) }
    // The chosen way lies over all, and is whole also where it crosses the border.
    for (const line of lines) if (line.chosen) { trace(points(line), bg, 4); trace(points(line), text, 2) }
    return runners.map(({ read }) => { const line = lines.find(({ of }) => of === read); return line ? [line.at[0] / dots, line.at[1] / dots, line.part] as const : null })
  }

  return {
    asks: ASKS,
    sure: (reading: Reading) => model.sure[way(reading) * STAGES + TREES],
    reasons: (reading: Reading, side: 1 | -1) => reasons(model, way(reading), side),
    /** The examples that came to the same end as this reading in most of the trees. */
    alike: (reading: Reading) => alike(model, way(reading)),
    /** Draws a picture, and says where each of the eight is on it, in pixels of the page, and how much of its way is over; nothing of one that has not set out. */
    draw,
    settled,
    fit(now: Size, { bg, text, accent, won, lost }: Ink) {
      const other = !size || size.width !== now.width || size.height !== now.height || size.down !== now.down
      size = now
      if (other) {
        courses.clear()
        laid.key = ''
        woven = weave(all, now)
        ended = shape(all, woven, now, 1)
        settling = settle()
        lying = null
      }
      from = Math.max(0, ended!.opens.findIndex((wants) => wants >= (now.down ? 0.004 : SEEN))) / STEPS
      const strengths = (colour: string) => Array.from({ length: INKS }, (_, at) => mix(colour, bg, at / (INKS - 1)))
      inks = { bg, text, accent, grains: [strengths(lost), strengths(won)] }
    },
  }
}
