import { alike, learn, reasons, TREES } from './model'
import { ASKS, dice, past, spread, way, WAYS, type Reading } from './past'
import { ENTER } from './answers'

/** The grains are laid in rounds, one of every example each time: so many on the largest drawing when nothing moves any more. */
export const ROUNDS = 44
/** As dense on a small drawing as on a large one: grains of a round for so many dots of paper; where they lie over all of it, for fewer. */
const PAPER = 60000
const FULL = 52000
/** The part of its grains that a moving picture has: fewer the more dots it must fill, and more when it goes over from one at rest. */
const MOVES = 0.3
const FALLS = 0.23
const SLIDES = 0.42
/** One picture goes over into the next grain by grain, in so many turns. */
const TURNS = 32
/** How much of the stream must be parted for the border to be seen, and for the first question to be asked. */
const SEEN = 0.13
/** The places along the drawing for which the shape of the stream is worked out once a picture. */
const STEPS = 2048
/** The curve that lays the narrow stream as dense in all places, however far it is parted, and what is read of it at once. */
const FINE = 512
const FAR = 6
const CURVE = Float32Array.from({ length: 2 * FAR * FINE + 2 }, (_, at) => Math.tanh(at / FINE - FAR))
const curve = (at: number) => CURVE[(Math.max(-FAR, Math.min(FAR, at)) * FINE + FAR * FINE + 0.5) | 0]
/** How wide the curve's own grains lie. */
const WIDE = Math.PI / Math.sqrt(12)
export const STAGES = TREES + 1
/** From the top down: how soon the sand gathers on its ways; how many steps a grain may be before or after the others, and a way, 32 times this. */
const LOOSE = 2
const LATE = 192
const LATER = 2
/** How far the border goes along with the sand, from 0 (it runs straight down) to 1. */
const BENDS = 0.35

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
  /** From the top down: where the first grains lie, and how far under them the sand is as dense as it gets. */
  brim: readonly [top: number, deep: number]
  /** How long the ways run straight after the last question. */
  rest: number
}
export type Ink = { accent: string; bg: string; won: string; lost: string; /** how much of its ink a grain keeps that is not like the chosen one */ quiet: number }

/** A colour as the picture's data has it, `part` of it on the paper. */
const ink = (hex: string, part = 1, bg = hex) => {
  const [red, green, blue] = [1, 3, 5].map((at) => Math.round(parseInt(hex.slice(at, at + 2), 16) * part + parseInt(bg.slice(at, at + 2), 16) * (1 - part)))
  return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0
}

/** From 0 to 1, slow at both ends. */
const soft = (part: number) => { const at = Math.max(0, Math.min(1, part)); return at * at * (3 - 2 * at) }

/** The past and the model that learned from it, in pieces, so that a page can do something else in between. */
function* work() {
  const { count, way: ways, beat } = past()
  yield
  const model = yield* learn({ count, way: ways, beat })
  const { sure, many } = model
  // How far the past has been parted when so many trees have voted: from 0 to 1.
  const parted = new Float32Array(STAGES)
  for (let stage = 1; stage < STAGES; stage++) {
    let all = 0
    for (let one = 0; one < WAYS; one++) all += many[one] * (sure[one * STAGES + stage] - 50) ** 2
    parted[stage] = Math.max(parted[stage - 1], Math.sqrt(all / count))
  }
  for (let stage = 0; stage < STAGES; stage++) parted[stage] /= parted[TREES]
  // The border after every tree: the middle of the ways that end at 55%, and the same without its small steps.
  const steps = new Float32Array(STAGES)
  let heavy = 0
  for (let one = 0; one < WAYS; one++) {
    if (!many[one] || Math.abs(sure[one * STAGES + TREES] - ENTER) > 0.9) continue
    heavy += many[one]
    for (let stage = 0; stage < STAGES; stage++) steps[stage] += many[one] * (sure[one * STAGES + stage] - 50)
  }
  const last = steps[TREES] / heavy
  for (let stage = 0; stage < STAGES; stage++) steps[stage] = 50 + (steps[stage] / heavy / last) * (ENTER - 50)
  const middle = steps.map((_, stage) => {
    const wide = Math.min(stage, TREES - stage, 24)
    let all = 0
    for (let near = stage - wide; near <= stage + wide; near++) all += steps[near]
    return all / (2 * wide + 1)
  })
  for (let stage = 0; stage < STAGES; stage++) steps[stage] = (steps[stage] - middle[stage]) * 0.06
  // Without what is finer than the line is thick.
  for (let times = 0; times < 6; times++) for (let stage = 1, before = steps[0]; stage < TREES; stage++) { const now = steps[stage]; steps[stage] = (before + 2 * now + steps[stage + 1]) / 4; before = now }
  yield
  // Where each way stands after every tree: 0 on the border, 1 at the window's one edge and -1 at its other.
  const spots = new Float32Array(WAYS * STAGES)
  for (let one = 0; one < WAYS; one++) {
    for (let stage = 0; stage < STAGES; stage++) spots[one * STAGES + stage] = spread(sure[one * STAGES + stage] - middle[stage] + ENTER)
    if (one % 150 === 149) yield
  }
  // The same on the curve of a narrow drawing: there the border stands where it parts the examples, not halfway, so that the
  // sand is as dense on both of its sides. A way's place is the mean over a few trees, or its thread would shake.
  let inside = 0
  for (let one = 0; one < WAYS; one++) if (sure[one * STAGES + TREES] >= ENTER) inside += many[one]
  const share = 1 - (2 * inside) / count
  const bends = new Float32Array(WAYS * STAGES)
  const mean = new Float32Array(STAGES)
  const broad = new Float32Array(STAGES)
  const own = new Float32Array(STAGES + 1)
  for (let one = 0; one < WAYS; one++) {
    if (one % 60 === 59) yield
    for (let stage = 0; stage < STAGES; stage++) {
      const spot = spread(sure[one * STAGES + stage] - middle[stage] + ENTER, true)
      own[stage + 1] = own[stage] + Math.atanh(share + spot * (spot > 0 ? 1 - share : 1 + share))
    }
    for (let stage = 0; stage < STAGES; stage++) {
      const near = Math.min(stage, TREES - stage, 14)
      const bend = bends[one * STAGES + stage] = (own[stage + near + 1] - own[stage - near]) / (2 * near + 1)
      mean[stage] += (many[one] * bend) / count
      broad[stage] += (many[one] * bend ** 2) / count
    }
  }
  for (let stage = 0; stage < STAGES; stage++) broad[stage] = Math.sqrt(broad[stage] - mean[stage] ** 2)

  // The examples in the order of their ways, the ways in no order, so that no colour lies over the other.
  const { flat, bell } = dice(7)
  const turn = Float32Array.from({ length: WAYS }, () => flat())
  const order = Uint32Array.from({ length: count }, (_, one) => one).sort((a, b) => turn[ways[a]] - turn[ways[b]] || a - b)
  const of = Uint16Array.from(order, (one) => ways[one])
  const won = Uint8Array.from(order, (one) => beat[one])
  yield
  // Every grain's lane in the stream before the first question, where its place says nothing, and where along it is drawn.
  const lane = new Float32Array(count * ROUNDS)
  const start = new Float32Array(count * ROUNDS)
  const begin = Float32Array.from({ length: count }, () => flat())
  for (let round = 0; round < ROUNDS; round++) {
    for (let one = 0, grain = round * count; one < count; one++, grain++) {
      lane[grain] = (flat() * 2 - 1) * 0.86 + bell() * 0.1
      start[grain] = (begin[one] + round * 0.6180339887 + flat() * 0.01) % 1
    }
    if (round % 5 === 4) yield
  }
  const free = new Float32Array(count * ROUNDS)
  for (let grain = 0; grain < free.length; grain++) {
    free[grain] = Math.atanh((flat() * 2 - 1) * 0.9995)
    if (grain % 60000 === 59999) yield
  }
  return { count, of, won, model, spots, parted, steps, lane, start, share, bends, mean, broad, free }
}
export type Known = ReturnType<typeof work> extends Generator<unknown, infer Result> ? Result : never
let known: Known | null = null
let working: ReturnType<typeof work> | null = null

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

/** From the top down: where the sand begins, a little uneven, and how deep under that each of so many grains may lie at first. */
let last: { width: number; height: number; top: number; begins: Float32Array; deep: Float32Array; least: number; ends: number } | null = null
export function ground({ width, height, down, brim: [top, deep] }: Size) {
  if (last?.width === width && last.height === height && last.top === (down ? top : -1)) return last
  if (!down) return (last = { width, height, top: -1, begins: new Float32Array(0), deep: new Float32Array(0), least: 0, ends: 0 })
  const begins = Float32Array.from({ length: width }, (_, across) => {
    const at = across / width
    return (top + deep * 0.035 * (Math.sin(9 * at + 4.6) + Math.sin(23 * at + 0.4) + Math.sin(57 * at + 1))) / height
  })
  const depths = Float32Array.from({ length: 256 }, (_, one) => ((0.45 * one / 255 + 0.55 * (0.5 - Math.sin(Math.asin(1 - (2 * one) / 255) / 3))) * deep) / height)
  return (last = { width, height, top, begins, deep: depths, least: Math.min(...begins), ends: Math.max(...begins) + Math.max(...depths) })
}

/** The shape of the stream at every step along the way, when the model has parted the past so far (0 to 1). */
export function shape(all: Known, size: Size, open: number) {
  const { parted, share, mean, broad } = all
  const { width, height, dots, down, line, ends, band, first, rest, brim } = size
  const long = down ? height : width
  const [inside, outside] = [line - ends[0], ends[1] - line]
  const middle = (band[0] + band[1]) / 2
  const half = (band[1] - band[0]) / 2
  const whole = new Uint16Array(STEPS + 1)
  const part = new Float32Array(STEPS + 1)
  const move = new Float32Array(STEPS + 1)
  const loose = new Float32Array(STEPS + 1)
  const opens = new Float32Array(STEPS + 1)
  // From the top down: how much wider all is drawn to fill the paper, and what the two sides of the border take of it.
  const fill = new Float32Array(down ? STEPS + 1 : 0)
  const over = new Float32Array(fill.length)
  const under = new Float32Array(fill.length)
  const shift = new Float32Array(fill.length)
  const spill = new Float32Array(fill.length)
  const parts = new Float32Array(fill.length)
  const row = new Float32Array(fill.length * 8)
  let stage = 0
  for (let step = 0; step <= STEPS; step++) {
    const wants = opens[step] = soft((step / STEPS - first / long) / (1 - (first + rest) / long)) * open
    while (stage < TREES - 1 && parted[stage + 1] < wants) stage++
    const room = parted[stage + 1] - parted[stage]
    const at = room > 0 ? Math.max(0, Math.min(1, (wants - parted[stage]) / room)) : 0
    whole[step] = stage
    part[step] = at
    if (down) {
      loose[step] = (1 - wants ** 2) ** LOOSE
      // While it is loose its sides are too, so that one sees none.
      spill[step] = (2 * (ends[0] - band[0]) * loose[step] + 0.6 * dots) / 255
      const wide = broad[stage] + (broad[stage + 1] - broad[stage]) * at
      fill[step] = (WIDE * (1 - wants) + broad[TREES] * wants) * (1 + 0.6 * wants * (1 - wants)) / Math.hypot(wide, WIDE * loose[step])
      // The sand is moved so that it lies even while it is mixed; `parts`: where on the curve the border then stands.
      shift[step] = (mean[stage] + (mean[stage + 1] - mean[stage]) * at) * (1 - wants)
      parts[step] = Math.tanh((Math.atanh(share) - shift[step]) * fill[step])
      // It comes in over all the paper and goes over to the window's two edges; the border bends a little to where the mixed sand would have it.
      const nears = soft((step / STEPS - brim[0] / long) / (1 - (brim[0] + rest) / long))
      const [from, to] = [0, 1].map((side) => band[side] + (ends[side] - band[side]) * nears)
      move[step] = line - BENDS * (line - from - ((1 - parts[step]) / 2) * (to - from)) * (1 - wants)
      over[step] = (move[step] - from) / (1 - parts[step])
      under[step] = (to - move[step]) / (1 + parts[step])
      // What every grain asks for at its step lies together, or most of the time goes by in fetching it.
      row.set([stage, at, shift[step], fill[step], parts[step], move[step], (over[step] + under[step]) / 2, (over[step] - under[step]) / 2], step * 8)
      continue
    }
    // The stream comes in where there is room for it, and goes over to the window's middle as it parts.
    move[step] = (middle - line) * (1 - wants)
    loose[step] = half * (1 - wants) ** 1.5 + 0.5 * dots
  }
  return { long, inside, outside, whole, part, move, loose, opens, fill, over, under, shift, spill, parts, row }
}

type Shape = ReturnType<typeof shape>

/** Where a way stands across the drawing at this step. */
function stand({ spots, bends }: Known, { down, line }: Size, { inside, outside, whole, part, move, fill, over, under, shift, parts }: Shape, step: number, goes: number) {
  const [stage, along] = [whole[step], part[step]]
  const at = goes * STAGES + stage
  if (!down) {
    const spot = spots[at] + (spots[at + 1] - spots[at]) * along
    return line - spot * (spot > 0 ? inside : outside) + move[step]
  }
  const lies = Math.tanh((bends[at] + (bends[at + 1] - bends[at]) * along - shift[step]) * fill[step]) - parts[step]
  return move[step] - lies * (lies > 0 ? over[step] : under[step])
}

/** Those that stay in their ink when the others become quieter. */
export type Alike = Uint8Array

/** Lays the grains of these rounds. `large`: how many in four are a little larger, so that the sand has a grain. */
export function lay(pixels: Uint32Array, all: Known, size: Size, form: Shape, gone: number, rounds: readonly [from: number, to: number], inks: readonly [won: number, lost: number], large: number, only?: { alike: Alike; is: 0 | 1 }) {
  const { count, of, won, spots, lane, start, bends, free } = all
  const { width, down, line } = size
  const wide = (down ? width : size.height) - 2
  const { inside, outside, whole, part, move, loose, spill, row } = form
  const { begins, deep, least, ends } = ground(size)
  const reach = form.long - 1
  const colours = Uint32Array.of(inks[1], inks[0])
  const most = pixels.length - width - 1
  const off = gone - Math.floor(gone)
  for (let round = rounds[0]; round < rounds[1]; round++) {
    const grains = round * count
    for (let one = 0; one < count; one++) {
      const goes = of[one]
      if (only && only.alike[goes] !== only.is) continue
      const grain = grains + one
      let run = start[grain] + off
      if (run >= 1) run -= 1
      if (run < least) continue
      const step = (run * STEPS) | 0
      const along = (run * reach) | 0
      let to: number
      if (down) {
        // Some grains find their way sooner than others, and some ways have all of theirs sooner: the threads come out one by one.
        const any = Math.imul(grain + 1, 0x9e3779b1) >>> 8
        const wants = step - (((any & 255) * LATE) >> 7) + LATE - ((((goes * 97) & 63) - 32) * LATER)
        const late = wants < 0 ? 0 : wants > STEPS ? STEPS : wants
        const here = step * 8
        const at = (goes * STAGES + row[here]) | 0
        const bend = bends[at] + (bends[at + 1] - bends[at]) * row[here + 1]
        const lies = curve((bend - row[here + 2] + free[grain] * loose[late]) * row[here + 3]) - row[here + 4]
        const across = (row[here + 5] - lies * row[here + 6] - Math.abs(lies) * row[here + 7] + (((any >> 8) & 255) - 127.5) * spill[late]) | 0
        if (across < 1 || across > wide || (run < ends && run < begins[across] + deep[any >>> 16])) continue
        to = along * width + across
      } else {
        const at = goes * STAGES + whole[step]
        const low = spots[at]
        const spot = low + (spots[at + 1] - low) * part[step]
        const across = (line - spot * (spot > 0 ? inside : outside) + move[step] + lane[grain] * loose[step]) | 0
        if (across < 1 || across > wide) continue
        to = across * width + width - 2 - along
      }
      if (to < 0 || to >= most) continue
      const colour = colours[won[one]]
      pixels[to] = colour
      if (((one + round) & 3) < large) { pixels[to + 1] = colour; pixels[to + width] = colour; pixels[to + width + 1] = colour }
    }
  }
}

/** The border the model draws, in points of the drawing: from the first question to its end at 55%, between In and Out. */
export function border(all: Known, size: Size, form: Shape) {
  const { width, down, line } = size
  const { long, inside, outside, whole, part, move, opens } = form
  const points: [number, number][] = []
  const from = opens.findIndex((wants) => wants >= (down ? 0.004 : SEEN))
  if (from < 0) return points
  for (let step = from; ; step = Math.min(STEPS, step + 8)) {
    const low = all.steps[whole[step]]
    const at = low + (all.steps[whole[step] + 1] - low) * part[step]
    const across = (down ? 0 : line) - at * (at > 0 ? inside : outside) + move[step]
    const along = (step / STEPS) * long
    points.push(down ? [across, along] : [width - along, across])
    if (step === STEPS) break
  }
  // Calm: every point at the mean of those near it, its end where it is, and its beginning in the direction in which it goes on.
  const calm = points.map((point, at): [number, number] => {
    const near = Math.min(at, points.length - 1 - at, 9)
    const mean = points.slice(at - near, at + near + 1).reduce((all, one) => all + one[down ? 0 : 1], 0) / (2 * near + 1)
    return down ? [mean, point[1]] : [point[0], mean]
  })
  const across = down ? 0 : 1
  if (calm.length > 27) for (let at = 0; at < 9; at++) calm[at][across] = calm[9][across] + ((9 - at) / 9) * (calm[9][across] - calm[18][across])
  return calm
}

export function flow(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext('2d', { alpha: false })
  const all = learned()
  const { model } = all
  let size: Size | null = null
  let inks: Ink | null = null
  let sheet: ImageData | null = null
  let pixels = new Uint32Array(0)
  /** The next picture, while the one before it stands. */
  let coming = new Uint32Array(0)
  let form: Shape | null = null
  let fresh = true

  /** The border as far as it is `shown`, from 0 to 1. */
  const rule = (shown: number, shapes: Shape, now: Size) => {
    if (!pen || !inks || shown <= 0) return
    const points = border(all, now, shapes)
    const to = Math.ceil(points.length * Math.min(1, shown))
    const trace = (colour: string, wide: number) => {
      pen.beginPath()
      for (let at = 0; at < to; at++) pen.lineTo(points[at][0], points[at][1])
      pen.strokeStyle = colour
      pen.lineWidth = wide * now.dots
      pen.stroke()
    }
    pen.lineJoin = 'round'
    // A thin edge of the ground's colour keeps it apart from grains of its own colour.
    trace(inks.bg, 4.5)
    trace(inks.accent, 2)
  }
  const show = (shown: number, shapes: Shape, now = size) => {
    if (!sheet || !now) return
    // What is over the sand stays as it is.
    const top = fresh || !size?.down ? 0 : Math.floor(ground(size).least * size.height) - 8
    pen?.putImageData(sheet, 0, 0, 0, top, sheet.width, sheet.height - top)
    fresh = false
    rule(shown, shapes, now)
  }
  /** Takes the dots of these turns from the next picture. */
  const take = (from: number, to: number) => {
    if (!size) return
    for (let row = 0; row < size.height; row++) {
      const own = Math.imul(row + 1, 0x9e3779b1) >>> 27
      const end = (row + 1) * size.width
      for (let turn = from; turn < to; turn++) for (let at = row * size.width + ((own + turn * 7) % TURNS); at < end; at += TURNS) pixels[at] = coming[at]
    }
  }
  /** Lays the grains of a picture, a piece with each call; if there are chosen ones, the others in little ink and these over them. */
  const strew = function* (paper: Uint32Array, now: Size, shapes: Shape, gone: number, most: number, large: number, chosen?: Alike) {
    const { bg, won, lost, quiet } = inks!
    paper.fill(ink(bg))
    for (const only of chosen ? [{ alike: chosen, is: 0 as const }, { alike: chosen, is: 1 as const }] : [undefined]) {
      const colours = [won, lost].map((colour) => ink(colour, only?.is === 0 ? quiet : 1, bg)) as [number, number]
      for (let round = 0; round < most; round += 8) {
        lay(paper, all, now, shapes, gone, [round, Math.min(most, round + 8)], colours, large, only)
        if (only?.is !== 1) yield
      }
    }
  }
  const whole = (pieces: Generator<undefined, void>) => { while (!pieces.next().done); }
  const rounds = () => (size ? Math.max(8, Math.min(ROUNDS, Math.round((size.width * size.height) / (size.down ? FULL : PAPER)))) : 0)

  return {
    asks: ASKS,
    sure: (reading: Reading) => model.sure[way(reading) * STAGES + TREES],
    reasons: (reading: Reading, side: 1 | -1) => reasons(model, way(reading), side),
    /** The examples that came to the same end as this reading in most of the trees. */
    alike: (reading: Reading) => alike(model, way(reading)),
    /** The picture while it moves: fewer grains, larger ones. `line`: where the window's border stands now. */
    move(open: number, gone: number, shown: number, line = size?.line ?? 0) {
      if (!size || !inks) return
      const now = { ...size, line }
      const shapes = shape(all, now, open)
      whole(strew(pixels, now, shapes, gone, Math.round(rounds() * (size.down ? FALLS : MOVES)), 4))
      show(shown, shapes, now)
    },
    /** The picture at rest while its border goes elsewhere: it stands at `line` now, and so much of the paper, from 0 to 1, has the moving picture. */
    slide(gone: number, part: number, chosen?: Alike, line = size?.line ?? 0) {
      if (!size || !inks) return
      const now = { ...size, line }
      const shapes = shape(all, now, 1)
      whole(strew(part < 1 ? coming : pixels, now, shapes, gone, Math.round(rounds() * SLIDES), 4, chosen))
      if (part < 1) take(0, Math.round(part * TURNS))
      show(1, shapes, now)
    },
    /** The picture at rest, laid in pieces, one with each call; then it takes the place of the one that stands, in so many steps. */
    *rest(gone: number, chosen: Alike | undefined, steps: number): Generator<undefined, void> {
      if (!size || !inks || !form) return
      yield* strew(coming, size, form, gone, rounds(), 1, chosen)
      const over = fresh ? 1 : steps
      for (let step = 0; step < over; step++) {
        take(Math.round((step / over) * TURNS), Math.round(((step + 1) / over) * TURNS))
        show(1, form)
        if (step < over - 1) yield
      }
    },
    /** Where a reading stands so far along the drawing (0 where it comes in, 1 at the window), in pixels of the page. */
    place(reading: Reading, along: number): [number, number] {
      if (!size || !form) return [0, 0]
      const { width, dots, down } = size
      const across = stand(all, size, form, Math.round(Math.max(0, Math.min(1, along)) * STEPS), way(reading)) / dots
      return down ? [across, (along * form.long) / dots] : [(width - along * form.long) / dots, across]
    },
    /** Where the first question is asked, as a part of the whole way. */
    begins: () => (form ? Math.max(0, form.opens.findIndex((wants) => wants >= (size?.down ? 0.004 : SEEN))) / STEPS : 0),
    fit(next: Size, colours: Ink) {
      size = next
      inks = colours
      fresh = true
      form = shape(all, next, 1)
      if (canvas.width === next.width && canvas.height === next.height && sheet) return
      canvas.width = next.width
      canvas.height = next.height
      sheet = pen?.createImageData(next.width, next.height) ?? null
      pixels = sheet ? new Uint32Array(sheet.data.buffer) : new Uint32Array(0)
      coming = new Uint32Array(pixels.length)
    },
  }
}
