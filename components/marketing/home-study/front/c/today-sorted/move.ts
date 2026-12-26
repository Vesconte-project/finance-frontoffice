import type { Answer } from './answers'
import { dice } from './past'
import { inPieces, pause } from './pieces'
import { FADE, lag, MASS, ROUND, sand, type Sand, type Sheet } from './sand'
import { FRAGMENT, VERTEX } from './shaders'
import { LATTICE, soft, type Ink, type Size } from './ways'

/** The streams set out one after the other, the strongest first, and at last the threads. */
const NEXT = 0.17
/** Before that the confusion is seen alone for so long, where there is room for it. */
const ALONE = 0.35
/** How much of its whole way a grain catches up in a second at the most, on the first way in and on a change of day. */
const [FIRST, QUICK] = [0.37, 0.5]
/** At the day's change the widths follow within a second, softly at both ends, and are settled after so long. */
const [FOLLOW, SETTLED] = [0.22, 3]
/** What a press on a day asks for is done in shares of so many milliseconds, one in each picture. */
const SHARE = 3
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
  const told = [buffer(2, 1, sand.seeds, gl.DYNAMIC_DRAW), buffer(3, 4, sand.run, gl.DYNAMIC_DRAW), buffer(4, 3, sand.turn, gl.DYNAMIC_DRAW)]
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
  return {
    tell: (from: number, to: number) => { for (const one of told) one(from, to) },
    /** Which grains are painted, and in what order. */
    list(these: Uint32Array) { count = these.length; gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, these) },
    paint: () => gl.drawElements(gl.POINTS, count, gl.UNSIGNED_INT, 0),
    form(data: Float32Array) {
      gl.activeTexture(gl.TEXTURE0)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, form.width, form.height, gl.RGBA, gl.FLOAT, data)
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
  const { many, order, there, seeds, run, turn, ranks, on, groups, starts, forms, edge, fixed } = sand
  let [day, time, chosen, changed] = [first, 0, -1, -Infinity]
  /** 1 as long as no stream has set out; then it goes to 0. */
  let gate = closed ? 1 : 0
  /** When each company's streams set out after they have been asked for; null before that. */
  let waits: number[] | null = closed ? null : []
  /** Asked for, but the first of them sets out only at this time. */
  let coming: { at: number; waits: number[] } | null = null
  const alone = high ? ALONE : 0
  const light = new Float32Array(MASS + 1).fill(1)
  const form = forms[day].data.slice()
  const nearly = form.slice()
  const { flat } = dice(31)
  /** Of each group: the day it was told of last, and whether its streams have set out. The queue has those that are still to be told. */
  const told = new Uint8Array(groups.length).fill(day)
  const out = new Uint8Array(groups.length).fill(closed ? 0 : 1)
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
    at = Object.fromEntries(['about', 'places', 'folds', 'form', 'lattice', 'time', 'dots', 'edge', 'unit', 'grain', 'high', 'gate', 'strands', 'paper', 'light', 'won', 'lost', 'rim'].map((name) => [name, gl.getUniformLocation(program, name)]))
    gl.useProgram(program)
    for (const [unit, name] of ['form', 'about', 'folds', 'places', 'lattice'].entries()) gl.uniform1i(at[name], unit)
    gl.uniform1f(at.edge, edge)
    gl.uniform1f(at.unit, unit)
    gl.uniform1f(at.high, high)
    gl.uniform1f(at.grain, grain)
    gl.uniform1i(at.strands, sand.strands)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    own.form(form)
    list()
  }
  load(program)

  /** How far a grain has gone, counted from the time it was last told. */
  const gone = (i: number) => { const since = time - run[4 * i + 1]; return run[4 * i] + since - (run[4 * i + 2] ? lag(run[4 * i + 2], run[4 * i + 3], Math.max(0, since)) : 0) }
  const level = (i: number) => turn[3 * i] + (turn[3 * i + 1] - turn[3 * i]) * soft((time - turn[3 * i + 2]) / FADE)
  const goes = (i: number, far: number, from: number, behind = 0, top = 0) => { run[4 * i] = far; run[4 * i + 1] = from; run[4 * i + 2] = behind; run[4 * i + 3] = top }
  const fades = (i: number, to: number, from: number, now = level(i)) => { turn[3 * i] = now; turn[3 * i + 1] = to; turn[3 * i + 2] = from }
  /** How far it is in this round; the rounds it has gone are kept in its seed, so that it does not come back the same. */
  const round = (i: number) => {
    const [far, life] = [gone(i), fixed[4 * i + 2]]
    const times = Math.max(0, Math.floor(far / life))
    seeds[i] += Math.imul(times, 0x9e3779b1)
    return far - times * life
  }
  /** What has yet to pass `root` sets out from there, in a hurry; the rest comes behind it, and is not to be seen before. */
  const release = (i: number, root: number, wait: number, quick: number) => {
    const { start, life, strand } = groups[fixed[4 * i]]
    let far = round(i)
    if (fixed[4 * i + 1] + far > root) { far -= fixed[4 * i + 2]; seeds[i] += 0x51ed270b }
    const way = start + life - root
    const behind = way * (1.06 - 0.45 * flat() ** 2)
    // Loose heads, not a line that comes on; and of a stream's strands one is ahead of the other.
    const late = wait ? wait + 0.12 * ((3 * strand) % 5) : 0
    goes(i, far + late + behind, time + late, behind, way * quick * (0.8 + 0.4 * flat()))
  }
  /** Tells a group what the day asks of it: some of its sand is let go of and some is called; the rest goes on as it was. */
  const tell = (at: number) => {
    const { of, flux, behind, free, root, skein } = groups[at]
    // Where there is no past to be seen, all sand comes in with the streams, also what falls behind.
    const stream = of !== MASS && (!behind || skein < 0)
    const sets = stream && waits !== null && !out[at]
    for (let i = starts[at]; i < starts[at + 1]; i++) {
      const wants = ranks[i] < flux[day] ? 1 : 0
      if (sets && wants) {
        // It takes over from the gate where that has begun to hide it.
        const seen = on[i] * (1 - soft((fixed[4 * i + 1] + (gone(i) % fixed[4 * i + 2]) - free) / 0.8 + 1))
        release(i, free, 0.01 + waits![of], FIRST)
        fades(i, 1, time, seen)
      } else if (wants !== on[i]) {
        // What is on its way runs on and goes out there, one after the other.
        if (!wants) fades(i, 0, time + LEAVES * flat())
        else if (level(i) > 0.02 && gone(i) > 0) fades(i, 1, time)
        else {
          if (stream && out[at]) release(i, root, 0, QUICK)
          else goes(i, round(i), time)
          fades(i, 1, time + (stream ? 0 : LEAVES * flat()))
        }
      }
      on[i] = wants
    }
    told[at] = day
    if (waits) out[at] = 1
  }
  /** Asks all groups that have something to be told; what was asked before and is not done yet is asked anew. */
  const ask = () => {
    changed = time
    queue = [...groups.keys()].filter((at) => groups[at].flux[day] !== groups[at].flux[told[at]] || (waits && !out[at])).reverse()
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

  return {
    get time() { return time },
    /** Whether all is at its place and goes its slow way. */
    get calm() { return !queue.length && time - changed > SETTLED && gate === 0 },
    /** Lets the streams come; says when each reaches its row. */
    arrive() {
      const turns = sand.ranked.reduce<number[]>((all, of, turn) => { all[of] = turn * NEXT; return all }, [])
      coming = { at: time + alone, waits: turns }
      return turns.map((wait, of) => {
        const { path, free, start, life } = groups.find((one) => one.of === of && !one.behind)!
        const way = sand.paths[path].when(-0.3 * sand.deep[day][of]) - free
        const all = start + life - free
        let part = 0
        while (part < 6 && part + all - lag(all, FIRST * all, part) < way) part += 0.05
        return time + alone + wait + part
      })
    },
    /** All is there at once, and nothing hurries any more. */
    finish(next = day) {
      day = next
      days = 1 << day
      gate = 0
      queue = []
      waits = []
      coming = null
      told.fill(day)
      out.fill(1)
      for (let i = 0; i < many; i++) {
        on[i] = ranks[i] < groups[fixed[4 * i]].flux[day] ? 1 : 0
        turn[3 * i] = turn[3 * i + 1] = on[i]
        run[4 * i + 2] = 0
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
      if (coming && time >= coming.at) { waits = coming.waits; coming = null; ask() }
      if (queue.length) work()
      else if (gate === 1 && waits) gate = 0.99
      const since = time - changed
      if (since < SETTLED) {
        const part = 1 - Math.exp(-passed / FOLLOW)
        const goal = forms[day].data
        for (let one = 0; one < form.length; one++) { nearly[one] += (goal[one] - nearly[one]) * part; form[one] += (nearly[one] - form[one]) * part }
        own.form(form)
      }
      if (days !== 1 << day && since > LEAVES + FADE) { days = 1 << day; list() }
      time += passed
      if (gate < 1) gate = Math.max(0, gate - passed / 1.5)
      if (time > ROUND) {
        time -= ROUND
        changed -= ROUND
        for (let i = 0; i < many; i++) { run[4 * i + 1] -= ROUND; turn[3 * i + 2] -= ROUND; if (time - run[4 * i + 1] > 20) goes(i, round(i), time) }
        own.tell(0, many)
      }
      for (let of = 0; of <= MASS; of++) light[of] += (lit(of) - light[of]) * (1 - Math.exp(-passed / 0.07))
      const { width, height } = gl.canvas
      const ground = rgb(ink.bg)
      gl.viewport(0, 0, width, height)
      gl.clearColor(...ground, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(at.time, time)
      gl.uniform1f(at.gate, gate)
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
