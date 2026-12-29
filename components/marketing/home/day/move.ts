import type { Answer } from './answers'
import { dice } from './past'
import { inPieces, pause } from './pieces'
import { HEIGHTS } from './body'
import { AHEAD, BACK, BEAT, FADE, FORTH, LATER, MASS, ROUND, sand, SPAN, TAKES, type Sand, type Sheet } from './sand'
import { FRAGMENT, VERTEX } from './shaders'
import { hold, LATTICE, mix, soft, type Ink, type Size } from './ways'

/** The streams set out one after the other, the strongest first, and at last the threads, which are closer together. */
const [NEXT, SOON] = [0.27, 0.12]
/** Before that the confusion is seen alone for so long, where there is room for it. */
const ALONE = 0.75
/** Where there is no room for it, on a phone, the streams come in from the edge, so many times as fast and so much closer behind each other. */
const [PACE, CLOSER] = [2.5, 0.62]
/** While a stream is drawn out the body leans after it, so many pixels at the most. */
const LEANS = 34
/** As long as the body is full its sand goes round so much faster, and while a stream is drawn out of it, it hurries. */
const [STIR, HURRY] = [1.2, 1.2]
/** At the day's change the widths follow within a second, softly at both ends, and are settled after so long. */
const [FOLLOW, SETTLED] = [0.22, 3]
/** The body answers over a longer time: it leans after sand that is called out of it, and gives way before sand that comes back. */
const YIELDS = 0.45
/** What a press on a day asks for is done in shares of so many milliseconds, one in each picture. */
const SHARE = 3
/** What is drawn back is in the body and gone after so long. */
const RETURNS = SPAN / BACK
/** What is let go of goes out within this time, one grain after the other. */
const LEAVES = 0.6

type Pen = WebGL2RenderingContext

/** Lays the sand of all days. */
export const laid = (days: readonly (readonly Answer[])[], day: number, size: Size, signal: AbortSignal) => inPieces(sand(days, day, size), signal)

/** The program; null where the graphics card cannot do it. To ask before it is ready would hold up the page. */
export async function compiled(gl: Pen, signal: AbortSignal) {
  const program = gl.createProgram()
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  const aside = gl.getExtension('KHR_parallel_shader_compile')
  while (aside && !gl.isContextLost() && !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)) await pause(signal, 30)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** What the graphics card holds of the sand. */
function card(gl: Pen, sand: Sand) {
  const buffers: WebGLBuffer[] = []
  const textures: WebGLTexture[] = []
  const vertices = gl.createVertexArray()
  gl.bindVertexArray(vertices)
  const buffer = (at: number, size: number, data: Float32Array | Uint32Array, use: number) => {
    const made = gl.createBuffer()
    buffers.push(made)
    gl.bindBuffer(gl.ARRAY_BUFFER, made)
    gl.bufferData(gl.ARRAY_BUFFER, data, use)
    gl.enableVertexAttribArray(at)
    if (data instanceof Uint32Array) gl.vertexAttribIPointer(at, size, gl.UNSIGNED_INT, 0, 0)
    else gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0)
    return (from: number, to: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, made)
      gl.bufferSubData(gl.ARRAY_BUFFER, 4 * size * from, data, size * from, size * (to - from))
    }
  }
  buffer(0, 4, sand.fixed, gl.STATIC_DRAW)
  buffer(1, 2, sand.ends, gl.STATIC_DRAW)
  const told = [buffer(2, 1, sand.seeds, gl.DYNAMIC_DRAW), buffer(3, 4, sand.run, gl.DYNAMIC_DRAW), buffer(4, 4, sand.turn, gl.DYNAMIC_DRAW)]
  const list = gl.createBuffer()
  buffers.push(list)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, list)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sand.order.byteLength, gl.DYNAMIC_DRAW)
  let count = 0
  const texture = (at: number, { width, height, data }: Sheet, four: boolean) => {
    const made = gl.createTexture()
    textures.push(made)
    gl.activeTexture(gl.TEXTURE0 + at)
    gl.bindTexture(gl.TEXTURE_2D, made)
    for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, side, gl.NEAREST)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, four ? gl.RGBA32F : gl.R32F, width, height, 0, four ? gl.RGBA : gl.RED, gl.FLOAT, data)
  }
  const form = sand.forms[0]
  texture(0, form, true)
  texture(1, sand.about, true)
  texture(2, sand.folds, true)
  texture(3, sand.places, false)
  texture(4, { width: 256, height: 256, data: LATTICE }, false)
  texture(5, { width: HEIGHTS, height: 2, data: Float32Array.of(...new Float32Array(4 * HEIGHTS), ...sand.body.form) }, true)
  return {
    tell: (from: number, to: number) => { for (const one of told) one(from, to) },
    /** Which grains are painted, and in what order. */
    list(these: Uint32Array) { count = these.length; gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, these) },
    paint: () => gl.drawElements(gl.POINTS, count, gl.UNSIGNED_INT, 0),
    form(data: Float32Array) {
      gl.activeTexture(gl.TEXTURE0)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, form.width, form.height, gl.RGBA, gl.FLOAT, data)
    },
    /** How the body lies. */
    gives(data: Float32Array) {
      gl.activeTexture(gl.TEXTURE5)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HEIGHTS, 1, gl.RGBA, gl.FLOAT, data)
    },
    release() {
      gl.deleteVertexArray(vertices)
      for (const one of buffers) gl.deleteBuffer(one)
      for (const one of textures) gl.deleteTexture(one)
    },
  }
}

/** Of #rrggbb, or of #rgb: a build writes the shorter one where it can. */
const rgb = (colour: string) => {
  const digits = colour.length < 7 ? colour.slice(1, 4).replace(/./g, '$&$&') : colour.slice(1)
  return [0, 2, 4].map((at) => parseInt(digits.slice(at, at + 2), 16) / 255) as [number, number, number]
}

/** The moving sand on a canvas. `gate`: the streams are still to come. */
export function moving(gl: Pen, program: WebGLProgram, sand: Sand, { unit, high, grain, day: first, gate: closed }: { unit: number; high: number; grain: number; day: number; gate: boolean }) {
  const { many, order, there, seeds, run, turn, ranks, on, groups, starts, forms, edge, fixed, ends, body, rich } = sand
  let [day, time, chosen, changed] = [first, 0, -1, -Infinity]
  /** When each company's stream is drawn out of the body. */
  const from = rich[first].map(() => (closed ? Infinity : -Infinity))
  /** How much each company asks for on the day, from a thread, 0, to a stream, 1; and how that follows. */
  const asks = Float32Array.from(rich[first])
  const nearlyAsks = asks.slice()
  const answered = asks.slice()
  /** So much further than by the time alone the sand of the body has gone and its skeins have turned. */
  let ahead = closed ? 0 : AHEAD
  const [alone, pace, apart] = high ? [ALONE, 1, 1] : [0, PACE, CLOSER]
  /** For how many seconds a company's stream has been drawn out, up to where all of it is. */
  const out = (of: number) => Math.max(0, Math.min(SPAN, pace * (time - from[of])))
  const light = new Float32Array(MASS + 1).fill(1)
  const form = forms[day].data.slice()
  const nearly = form.slice()
  const { flat } = dice(31)
  /** Of each group: the day it was told of last. The queue has those that are still to be told. */
  const told = new Uint8Array(groups.length).fill(day)
  let queue: number[] = []
  /** The days whose sand is painted, a bit for each: also what is only just going out. */
  let days = 1 << day
  const these = new Uint32Array(many)

  const lit = (of: number) => (chosen < 0 || of === chosen ? 1 : 0.3)

  let own: ReturnType<typeof card>
  let at: Record<string, WebGLUniformLocation | null>
  const list = () => {
    let count = 0
    for (let one = 0; one < many; one++) if (there[one] & days) these[count++] = order[one]
    own.list(these.subarray(0, count))
  }
  /** Gives the graphics card all that it needs, as things stand now. */
  const load = (program: WebGLProgram) => {
    own = card(gl, sand)
    at = Object.fromEntries(['about', 'places', 'folds', 'form', 'lattice', 'time', 'dots', 'edge', 'unit', 'grain', 'high', 'ahead', 'full', 'pace', 'set', 'body', 'gives', 'strands', 'groups', 'sheets', 'paper', 'light', 'won', 'lost', 'rim'].map((name) => [name, gl.getUniformLocation(program, name)]))
    gl.useProgram(program)
    for (const [unit, name] of ['form', 'about', 'folds', 'places', 'lattice', 'gives'].entries()) gl.uniform1i(at[name], unit)
    gl.uniform1f(at.edge, edge)
    gl.uniform1f(at.pace, pace)
    gl.uniform1f(at.unit, unit)
    gl.uniform1f(at.high, high)
    gl.uniform1f(at.grain, grain)
    gl.uniform1i(at.strands, sand.strands)
    gl.uniform1i(at.groups, groups.length)
    gl.uniform1i(at.sheets, sand.sheets)
    gl.uniform3f(at.body, body.wide, body.top, body.tall)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    own.form(form)
    list()
  }
  load(program)

  /** How far a grain has gone, counted from the time it was last told. */
  const gone = (i: number) => run[4 * i] + time - run[4 * i + 1] + (groups[fixed[4 * i]].of === MASS ? ahead : 0)
  /** How far on its way it is. */
  const along = (i: number) => fixed[4 * i + 1] + (gone(i) % fixed[4 * i + 2])
  /** After how many seconds of the drawing out it is at its place. */
  const settles = (i: number) => {
    const { free, mouth, path } = groups[fixed[4 * i]]
    const [far, end] = [along(i) - free, sand.paths[path].places.length * BEAT]
    return LATER * (1 - hold(far / (end - free))) * mix(0.4, 1, hold(far / Math.max(0.01, mouth - free))) + 0.25 * ends[2 * i] + TAKES
  }
  /** For how many seconds it has been drawn out of the body; told off, this runs back. The same in shaders.ts. */
  const turns = (i: number) => {
    const [was, to] = [run[4 * i + 2], run[4 * i + 3]]
    const since = Math.max(0, time - run[4 * i + 1])
    return to >= was ? Math.min(to, was + FORTH * pace * since) : Math.max(0, was - BACK * pace * since)
  }
  const level = (i: number) => turn[4 * i] + (turn[4 * i + 1] - turn[4 * i]) * soft((time - turn[4 * i + 2]) / FADE)
  const goes = (i: number, was: number, to: number) => { run[4 * i] = round(i) - (groups[fixed[4 * i]].of === MASS ? ahead : 0); run[4 * i + 1] = time; run[4 * i + 2] = was; run[4 * i + 3] = to }
  const fades = (i: number, to: number, from: number, now = level(i)) => { turn[4 * i] = now; turn[4 * i + 1] = to; turn[4 * i + 2] = from }
  /** How far it is in this round; the rounds it has gone are kept in its seed, so that it does not come back the same. */
  const round = (i: number) => {
    const [far, life] = [gone(i), fixed[4 * i + 2]]
    const times = Math.max(0, Math.floor(far / life))
    seeds[i] += Math.imul(times, 0x9e3779b1)
    return far - times * life
  }
  /** Tells a group what the day asks of it: some of its sand is let go of and some is called; the rest goes on as it was. */
  const tell = (at: number) => {
    const { of, flux } = groups[at]
    const stream = of !== MASS
    for (let i = starts[at]; i < starts[at + 1]; i++) {
      const wants = ranks[i] < flux[day] ? 1 : 0
      if (wants === on[i]) continue
      on[i] = wants
      if (!stream) fades(i, wants, time + LEAVES * flat())
      else if (wants) {
        // It is drawn out of the body, or, if it has not gone yet, out again.
        const seen = level(i) > 0.02
        if (!seen) turn[4 * i + 3] = sand.lair(groups[at], along(i))
        goes(i, seen ? turns(i) : 0, SPAN)
        fades(i, 1, time + LEAVES * mix(0.5, 1.7, flat()))
      } else {
        // It is drawn back into the body, and goes out there.
        const was = Math.min(out(of), turns(i))
        if (was >= settles(i)) turn[4 * i + 3] = sand.lair(groups[at], along(i))
        goes(i, was, 0)
        fades(i, 0, time + (RETURNS / pace) * mix(0.15, 0.75, flat()))
      }
    }
    told[at] = day
  }
  /** Asks all groups that have something to be told; what was asked before and is not done yet is asked anew. */
  const ask = () => {
    changed = time
    queue = [...groups.keys()].filter((at) => groups[at].flux[day] !== groups[at].flux[told[at]]).reverse()
  }
  const work = () => {
    const begun = performance.now()
    let [from, to] = [many, 0]
    while (queue.length && (!to || performance.now() - begun < SHARE)) {
      const group = queue.pop()!
      tell(group)
      from = Math.min(from, starts[group])
      to = Math.max(to, starts[group + 1])
    }
    // Told in one go: the card would copy all of it again for each group.
    if (to > from) own.tell(from, to)
    changed = time
  }

  const [shut, leans] = [new Float32Array(asks.length), new Float32Array(asks.length)]
  /** How full the body still is, from 1, where nothing has left it, to 0. */
  let full = closed ? 1 : 0
  let lying = body.lies(shut, leans)
  /** The body gives way where a stream is drawn out of it, and closes again where one is let go. */
  const lie = (passed: number) => {
    let [hurry, left, all] = [0, 0, 0]
    for (const of of from.keys()) {
      const since = out(of)
      const gives = soft((since - 0.25) / (SPAN - 0.6))
      const pulls = soft((since - 0.15) / 0.9) * (1 - soft((since - 1.1) / (SPAN - 1.1)))
      shut[of] = 1 - gives
      const calls = 2 * (asks[of] - answered[of]) * gives
      leans[of] = LEANS * (asks[of] * pulls + calls)
      hurry = Math.max(hurry, pulls * asks[of], Math.abs(calls))
      left += (0.2 + asks[of]) * (1 - gives)
      all += 0.2 + asks[of]
    }
    full = left / all
    ahead += (HURRY * hurry + STIR * full) * passed
    lying = body.lies(shut, leans, lying)
    own.gives(lying)
  }

  return {
    get time() { return time },
    /** Whether all is at its place and goes its slow way. */
    get calm() { return !queue.length && time - changed > SETTLED && from.every((_, of) => out(of) === SPAN) },
    /** Lets the streams come; says when each reaches its row. */
    arrive() {
      let next = time + alone
      for (const of of sand.ranked) { from[of] = next; next += apart * mix(SOON, NEXT, rich[day][of]) }
      return from.map((from, of) => {
        const { path, free, mouth } = groups.find((one) => one.of === of && !one.behind)!
        const { places, when } = sand.paths[path]
        const deep = sand.deep[day][of]
        // It is not told by its first few grains, which go furthest, but by what comes a little behind them.
        const [to, way] = [when(-0.5 * deep), when(-0.15 * deep)]
        const part = (to - free) / (places.length * BEAT - free)
        const begins = free && mix(free, mouth, 0.5 + 0.5 * part)
        let since = 0
        while (since < TAKES && mix(begins, to, soft((since / TAKES) ** 0.85)) < way) since += 0.05
        return from + (LATER * (1 - part) + 0.1 + since) / pace
      })
    },
    /** All is there at once, and nothing hurries any more. */
    finish(next = day) {
      day = next
      days = 1 << day
      queue = []
      told.fill(day)
      from.fill(-Infinity)
      ahead = AHEAD
      asks.set(rich[day])
      nearlyAsks.set(asks)
      answered.set(asks)
      for (let i = 0; i < many; i++) {
        on[i] = ranks[i] < groups[fixed[4 * i]].flux[day] ? 1 : 0
        turn[4 * i] = turn[4 * i + 1] = on[i]
        run[4 * i + 2] = run[4 * i + 3] = SPAN
      }
      own.tell(0, many)
      form.set(forms[day].data)
      nearly.set(form)
      own.form(form)
      list()
    },
    turn(next: number) {
      day = next
      days |= 1 << day
      list()
      ask()
    },
    choose(of: number, atOnce = false) {
      chosen = of
      if (atOnce) for (let one = 0; one <= MASS; one++) light[one] = lit(one)
    },
    /** One picture, so many seconds after the last. */
    draw(passed: number, ink: Ink, dots: number) {
      if (queue.length) work()
      const since = time - changed
      if (since < SETTLED) {
        const part = 1 - Math.exp(-passed / FOLLOW)
        const goal = forms[day].data
        for (let one = 0; one < form.length; one++) { nearly[one] += (goal[one] - nearly[one]) * part; form[one] += (nearly[one] - form[one]) * part }
        own.form(form)
        for (const [of, goal] of rich[day].entries()) { nearlyAsks[of] += (goal - nearlyAsks[of]) * part; asks[of] += (nearlyAsks[of] - asks[of]) * part; answered[of] += (asks[of] - answered[of]) * (1 - Math.exp(-passed / YIELDS)) }
      }
      if (days !== 1 << day && since > RETURNS + FADE) { days = 1 << day; list() }
      time += passed
      lie(passed)
      if (time > ROUND) {
        // Nobody has to see the numbers grow: all of it is counted from here on.
        for (let i = 0; i < many; i++) { goes(i, turns(i), run[4 * i + 3]); run[4 * i + 1] -= ROUND; turn[4 * i + 2] -= ROUND }
        time -= ROUND
        changed -= ROUND
        for (const of of from.keys()) from[of] -= ROUND
        own.tell(0, many)
      }
      for (let of = 0; of <= MASS; of++) light[of] += (lit(of) - light[of]) * (1 - Math.exp(-passed / 0.07))
      const { width, height } = gl.canvas
      const ground = rgb(ink.bg)
      gl.viewport(0, 0, width, height)
      gl.clearColor(...ground, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(at.time, time)
      gl.uniform1f(at.ahead, ahead)
      gl.uniform1f(at.full, full)
      gl.uniform1fv(at.set, from.map((_, of) => out(of)))
      gl.uniform1f(at.dots, dots)
      gl.uniform1f(at.rim, ground[1] < 0.5 ? 0.65 : 1.2)
      gl.uniform2f(at.paper, width, height)
      gl.uniform1fv(at.light, light)
      gl.uniform3f(at.won, ...rgb(ink.won))
      gl.uniform3f(at.lost, ...rgb(ink.lost))
      own.paint()
    },
    /** The graphics card has lost everything and is there again: with a new program it goes on from where it was. */
    load,
    release: () => own.release(),
  }
}
