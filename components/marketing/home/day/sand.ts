import type { Answer } from './answers'
import { body } from './body'
import { gathered, neck, type Neck } from './lairs'
import { dice } from './past'
import { before, hold, lies, mix, nursery, openings, pull, resting, soft, STEP, streams, tangle, type Birth, type Size, type Skein, type Strand, type Stream, type Way } from './ways'

/** How fast the sand runs, in pixels a second: in the past, in a stream, and where it is about to be gone. */
export const [SLOW, RUN, LAST] = [25, 34, 15]
/** The places of a way are told a quarter of a second apart. */
export const BEAT = 0.25
/** For so many seconds before it is drawn out, a stream gathers its sand in the past. */
const GATHER = 6
/**
 * A stream is drawn out of the body in so many seconds: what lies nearest sets out at once, what lies deepest by so much later, and
 * each is at its place after so long. Told off, its sand goes the same way back.
 */
export const [LATER, TAKES] = [1.1, 2]
export const SPAN = LATER + TAKES + 0.25
/** On a change of day all of this goes so many times as fast, out of the body and back into it. */
export const [FORTH, BACK] = [1.5, 1.9]
/** So many seconds the body is ahead of the time when all streams are out: it is stirred before. Its skeins have turned by so much less then, so that at rest they lie as in the still picture. */
export const AHEAD = 6
/** So long a grain takes to come up or to go out when the day asks for more or less. */
export const FADE = 0.45
/** Each grain has its own end, and before it gets finer and paler over such a part of the row. */
export const GOES = 0.11
/** The mass is one more to be lit, after the eight companies. */
export const MASS = 8
/** Everything that goes round comes round after so many seconds, for the sake of the graphics card's numbers: also the noise, which repeats every 256 steps of 25 or 50 seconds. */
export const ROUND = 12800
/** Where a grain lies in the body is told in one number: its skein, times this, and how far on the skein's way it is, in seconds before its own way and from the middle of this on. */
export const LANE = 1024
/** What of the wrong colour still comes in at the edge of a screen that has no room for the past. */
const STRAY = 0.5

/** How much of a stream is still there at a place: it thins out grain by grain, and is slower and so denser towards its end. */
const remains = ({ rich, come, long }: Way, s: number) => (1 - come(s)) ** 1.7 * (1 + 2 * rich * come(s)) * mix(1, LAST / RUN, soft(-s / (0.6 * 3.5 * long)))

/** Texels of four numbers each, in rows. */
export type Sheet = { width: number; height: number; data: Float32Array }
const sheet = (width: number, height: number): Sheet => ({ width, height, data: new Float32Array(4 * width * height) })

/** How far the outer edges of a sheet go from one place to another, as far as that counts for its pace. */
const around = (a: readonly number[], b: readonly number[]) => (a.length && b.length ? 0.6 * Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(b[2] - a[2], b[3] - a[3])) : 0)

/** Where a grain is on its way at every beat: a place s, by the time since the way began. */
type Path = { places: number[]; when: (s: number) => number }
/** `rims`: the outer edges of the sheet; in a narrow bend they have a longer way than its middle, and nothing may race there. */
function path(from: number, to: number, spot: (s: number) => readonly [number, number], rims: (s: number) => readonly number[], fast: (s: number) => number, width: number): Path {
  const [ss, us] = [[from], [0]]
  let [x, y] = spot(from)
  let rim = rims(from)
  for (let s = from - 2; s > to; s -= 2) {
    const [nextX, nextY] = spot(s)
    const next = rims(s)
    const way = Math.max(Math.hypot(nextX - x, nextY - y), around(rim, next))
    // What nobody sees is soon over.
    const out = Math.min(x, nextX, ...next.filter((_, at) => at % 2 === 0)) > width + 12
    ss.push(s)
    us.push(us[us.length - 1] + way / fast(s) / (out ? 15 : 1))
    ;[x, y] = [nextX, nextY]
    rim = next
  }
  const places: number[] = []
  let at = 0
  for (let u = 0; at < us.length - 1; u += BEAT) {
    while (at < us.length - 1 && us[at + 1] <= u) at++
    if (at < us.length - 1) places.push(mix(ss[at], ss[at + 1], (u - us[at]) / (us[at + 1] - us[at])))
  }
  return { places, when: (s) => us[Math.max(0, Math.min(us.length - 1, Math.round((from - s) / 2)))] }
}

function rims({ spots }: Skein, s: number) {
  const at = hold(s / STEP, 0, spots.length - 1.001)
  const [a, b, part] = [spots[Math.floor(at)], spots[Math.floor(at) + 1], at % 1]
  const [x, y, right, down] = [0, 1, 2, 3].map((one) => mix(a[one], b[one], part))
  return [x + 1.3 * right, y + 1.3 * down, x - 1.3 * right, y - 1.3 * down]
}

/**
 * Grains of one colour that go one way. `flux`: how many of them come by in a second, on each day; `even`: up to this many
 * they are the sand of a thread, which has no holes; `mouth`: where on its way the foremost of it sets out from.
 */
type Group = { of: number; path: number; skein: number; strand: number; birth: number; won: boolean; flux: number[]; even: number; start: number; life: number; full: number; free: number; mouth: number; behind: boolean }

export type Sand = ReturnType<typeof sand> extends Generator<unknown, infer All> ? All : never

/**
 * The moving sand of all days at once, laid in small pieces of work. A grain goes its way again and again, each time with
 * another place across; how many go is a matter of the day.
 */
export function* sand(days: readonly (readonly Answer[])[], day: number, size: Size) {
  // The last of the days is the one that most readers see, and the others follow it.
  const first = days.length - 1
  const { width, edge } = size
  const wide = width + 24 - edge
  const right = width - edge
  const skeins = yield* tangle(size)
  const full = yield* tangle(size, true)
  yield
  const open = openings(skeins, size)
  yield
  const each: Stream[][] = []
  for (const answers of days) each.push(yield* streams(answers, size, days[first]))

  const paths: Path[] = []
  const groups: Group[] = []
  const strands: { of: number; at: number; late: number }[] = []
  const births: { birth: Birth | null; skein: number; of: number; slim: number[] }[] = []
  /** What the companies take from the skeins, on each day. */
  const taken: { skein: number; from: number; many: number[] }[] = []
  const past = before()
  const necks: Neck[] = []
  const dusty = (x: number) => mix(RUN, LAST, soft(-x / (0.6 * edge)))

  for (let of = 0; of < each[0].length; of++) {
    const bear = nursery(of, open, size)
    const deepest = Math.max(...each.map((day) => day[of].way.deep))
    const rows = new Map<number, { row: number; births: number; strand: Strand }>()
    const out: Parameters<typeof neck>[0][number][] = []
    // It finds its places first; another one with more sand opens new ones beside them.
    for (const day of [first, ...days.keys()]) {
      const { way, strands: those } = each[day][of]
      for (const one of those) {
        const { at, strand } = one
        let row = rows.get(at)
        if (!row) { rows.set(at, row = { row: strands.length, births: 0, strand }); strands.push({ of, at, late: strand.late }) }
        while (row.births < one.places) {
          const index = row.births++
          const birth = bear(way, one)
          yield
          const skein = birth ? skeins.indexOf(birth.skein) : -1
          const amounts = each.map((now) => {
            const same = now[of].strands.find((other) => other.at === at)
            const lines = same && index < same.places ? same.lines / same.places : 0
            return { lines, gold: now[of].gold, ...lies(lines - 0.8 * (1 - now[of].way.rich)) }
          })
          const way2 = path(birth ? birth.skein.long - birth.shift : wide, -deepest - 8 - 0.5 * GOES * edge, (s) => {
            const k = birth ? pull(birth, s) : 1
            if (!birth || k === 1) return [s, strand.y(0, s)]
            const [a, b] = birth.skein.at(s + birth.shift, 0)
            return [mix(a, s, k), mix(b, strand.y(0, s), k)]
          }, (s) => (birth && s > birth.free ? rims(birth.skein, s + birth.shift) : []), (s) => (birth ? mix(SLOW, dusty(s), pull(birth, s)) : dusty(s)), right)
          const number = paths.push(way2) - 1
          yield
          births.push({ birth, skein, of, slim: amounts.map(({ slim }) => slim) })
          if (birth) {
            taken.push({ skein, from: birth.free + birth.shift, many: amounts.map(({ lines, loose }) => lines * loose) })
            out.push({ birth, strand: row.strand, lines: amounts[first].lines })
          }
          const end = way2.places.length * BEAT
          const free = birth ? way2.when(birth.free) : 0
          const full = birth ? way2.when(birth.done) : 0
          for (const won of [true, false]) {
            // How much of this colour comes along in the skein, and how much of it the stream wants: the smaller of both goes all the way. What is missing gathers near the birth, and what nobody asks for falls behind.
            const flows = amounts.map(({ lines, gold, loose }) => {
              const [mixed, wants] = [won ? past : 1 - past, (won ? gold : 1 - gold) * RUN]
              const brings = birth ? loose * mixed * SLOW : wants + STRAY * Math.max(0, mixed * RUN - wants)
              return { through: lines * Math.min(brings, wants), late: lines * Math.max(0, wants - brings), behind: lines * Math.max(0, brings - wants) }
            })
            const group = { of, path: number, skein, strand: row.row, birth: births.length - 1, won, free, mouth: birth ? way2.when(mix(birth.free, birth.done, 1.2)) : 0, behind: false }
            const thread = (flux: number[]) => Math.max(...flux.map((one, day) => (each[day][of].way.rich < 0.5 ? one : 0)))
            const through = flows.map(({ through }) => through)
            const late = flows.map(({ late }) => late)
            groups.push({ ...group, flux: through, even: thread(through), start: 0, full: 0, life: end })
            const gathers = Math.max(0, free - GATHER)
            groups.push({ ...group, flux: late, even: thread(late), start: gathers, full, life: end - gathers })
            groups.push({ ...group, flux: flows.map(({ behind }) => behind), even: Infinity, start: 0, full: 0, life: birth ? full + 1 : way2.when(-0.4 * edge), behind: true })
          }
          yield
        }
      }
    }
    necks.push(neck(out))
  }

  const bodies = [...skeins, ...full]
  /** The first of the skeins' own ways. */
  const inside = paths.length
  for (const skein of bodies) { paths.push(path(skein.long, 0, (s) => skein.at(s, 0), (s) => rims(skein, s), () => SLOW, right)); yield }
  const lanes = paths.slice(inside)
  // Before anything has set out, the sand of the streams lies in the full body.
  const whole = body(skeins, size)
  yield
  const wants = necks.map(() => 0)
  for (const { of, flux, path, start, free } of groups) wants[of] += flux[first] * (paths[path].places.length * BEAT - Math.max(start, free))
  const lying = full.length ? yield* gathered(full, lanes.slice(skeins.length), necks, wants, size) : null
  /** And from here it is drawn when another day asks for more of it: out of the body as it is at rest. */
  const near = full.length ? yield* gathered(skeins, lanes, necks, necks.map(() => 1), size, 180) : null
  const { flat: chance } = dice(616)
  /** Where a grain lies that is so far on its way: what goes furthest lies nearest, and what has not left its skein yet runs on in there. `early`: as long as nothing has set out. */
  const lair = ({ of, path, skein, birth, free }: Group, u: number, early = false) => {
    const find = early ? lying : near
    const { birth: born } = births[birth]
    if (!find || !born) return 0
    if (u < free) return LANE * (skein + 0.5) + lanes[skein].when(born.free + born.shift) - free
    const end = paths[path].places.length * BEAT
    const part = Math.abs((end - u) / (end - free) + 0.12 * (chance() + chance() - 1))
    const { at, beat } = find(of, part < 1 ? part : 2 - part)
    return LANE * ((early ? skeins.length + at : at) + 0.5) + BEAT * (beat + chance()) - u
  }

  /** For a grain with its two chances: from when on it can be seen on its way, and until when, on whichever day it goes furthest. The same as in shaders.ts. */
  const sight = ({ of, path, birth, start, life, full, free }: Group) => {
    const { places } = paths[path]
    const { birth: born } = births[birth]
    const end = start + life
    const up: number[] = []
    const left: number[] = []
    for (let u = 0; u < places.length; u++) {
      const s = places[u]
      up.push(full > start ? 1.3 * (0.25 * soft((u * BEAT - start) / (free - start)) + 0.75 * (born ? pull(born, s) : 1) ** 1.3) : Infinity)
      left.push(Math.max(...each.map((day) => remains(day[of].way, s + 0.5 * GOES * edge))))
    }
    const first = (list: number[], is: (one: number) => boolean) => { let [low, high] = [0, list.length]; while (low < high) { const half = (low + high) >> 1; if (is(list[half])) high = half; else low = half + 1 } return low }
    return (chance: number, last: number): [number, number] => [
      full > start ? hold((first(up, (one) => one > chance) - 1) * BEAT, start, end - 1) : start,
      hold((first(left, (one) => one <= last) + 1) * BEAT, start + 1, end),
    ]
  }

  // The past: less of it where the companies take from it, and more again after that.
  const stays = resting(skeins, size)
  yield
  for (const [at, all] of stays.entries()) {
    const number = inside + at
    const way = paths[number]
    const end = way.places.length * BEAT
    const gone = taken.filter((one) => one.skein === at).sort((a, b) => b.from - a.from)
    const rest = days.map((_, day) => gone.reduce((left, { many }) => left - many[day], all))
    const lie = () => rest.map((left) => Math.max(0.2 * all, left) * SLOW)
    const lay = (flux: number[], start: number, full: number) => {
      for (const won of [true, false]) groups.push({ of: MASS, path: number, skein: at, strand: -1, birth: -1, won, flux: flux.map((one) => one * (won ? past : 1 - past)), even: Infinity, start, full, life: end - start, free: end, mouth: end, behind: false })
    }
    let now = lie()
    lay(now, 0, 0)
    for (const { from, many } of gone) {
      for (const day of days.keys()) rest[day] += many[day]
      const next = lie()
      const here = way.when(from)
      lay(next.map((one, day) => one - now[day]), Math.max(0, here - 3), here + 3)
      now = next
    }
    yield
  }

  // The grains, group by group.
  const { flat } = dice(4242)
  const most = groups.map(({ flux }) => Math.max(...flux))
  const room = groups.reduce((sum, { life }, at) => sum + Math.round(most[at] * life), 0)
  const [fixed, ends, seeds, run, turn] = [new Float32Array(4 * room), new Float32Array(2 * room), new Uint32Array(room), new Float32Array(4 * room), new Float32Array(4 * room)]
  /** `wanted`: the days on which it is there, a bit for each. */
  const [ranks, on, wanted] = [new Float32Array(room), new Uint8Array(room), new Uint8Array(room)]
  const starts = [0]
  let many = 0
  for (const [at, group] of groups.entries()) {
    const { life, flux, start, even } = group
    const shift = flat()
    const count = Math.round(most[at] * life)
    const seen = even < most[at] ? sight(group) : null
    for (let one = 0; one < count; one++) {
      const rank = ((one * 0.6180339887 + shift) % 1) * most[at]
      // One after the other, so that a thin stream has no holes.
      const now = start + ((one + 0.75 * flat()) / count) * life
      const [first, last] = [flat(), flat()]
      // What would come up later or be gone by now is left out, and the others come again as soon as they are gone: so there is as much to see and less to draw.
      const [from, to] = seen && rank >= even ? seen(first, last) : [start, start + life]
      if (now < from || now >= to) continue
      const i = many++
      fixed[4 * i] = at
      fixed[4 * i + 1] = from
      fixed[4 * i + 2] = to - from
      ends[2 * i] = first
      ends[2 * i + 1] = last
      seeds[i] = flat() * 4294967296
      // Those of one day are spread evenly among those of all days.
      ranks[i] = rank
      on[i] = rank < flux[day] ? 1 : 0
      for (const one of days.keys()) if (rank < flux[one]) wanted[i] |= 1 << one
      run[4 * i] = now - from
      turn[4 * i] = turn[4 * i + 1] = on[i]
      turn[4 * i + 2] = -FADE
      if (group.of < MASS) turn[4 * i + 3] = lair(group, now, true)
      run[4 * i + 2] = run[4 * i + 3] = SPAN
      if (one % 4096 === 4095) yield
    }
    starts.push(many)
    if (at % 2) yield
  }
  // They are painted all mixed, the bright ones last, so that neither colour covers the other.
  const apart = (a: number, b: number): boolean => (b ? apart(b, a % b) : a === 1)
  const order = new Uint32Array(many)
  const there = new Uint8Array(many)
  let stride = Math.round(many * 0.6180339887)
  while (!apart(stride, many)) stride++
  for (let one = 0, i = 0; one < many; one++, i = (i + stride) % many) {
    order[one] = i
    there[one] = wanted[i]
    fixed[4 * i + 3] = one / many
    if (one % 32768 === 32767) yield
  }
  yield
  // ---- What the graphics card reads ----
  // Each sheet of the past turns round in a minute and a half to two and a half, some this way and some the other.
  const { flat: turns } = dice(88)
  const spins = bodies.map(() => ((turns() < 0.5 ? -1 : 1) * 2 * Math.PI * Math.round(ROUND / mix(90, 150, turns()))) / ROUND)
  const about = sheet(4, groups.length + bodies.length)
  for (const [at, { of, path, skein, strand, birth, won, start, full, free, mouth, behind }] of groups.entries()) {
    const born = birth < 0 ? null : births[birth].birth
    about.data.set([
      path, skein, strand, birth,
      of, won ? 1 : 0, behind ? 1 : 0, strand < 0 ? 0 : strands[strand].late,
      born ? born.shift : 0, born ? born.done : -0.4 * edge, born ? born.free : wide, free,
      start, full, mouth, paths[path].places.length * BEAT,
    ], 16 * at)
  }
  for (const [at, spin] of spins.entries()) about.data.set([spin, inside + at], 16 * (groups.length + at))
  yield
  const long = Math.max(...paths.map(({ places }) => places.length))
  const places = { width: long, height: paths.length, data: new Float32Array(long * paths.length) }
  for (const [at, path] of paths.entries()) for (let u = 0; u < long; u++) places.data[at * long + u] = path.places[Math.min(u, path.places.length - 1)]
  yield
  const folds = bodies.length ? sheet(Math.max(...bodies.map(({ spots }) => spots.length)), 2 * bodies.length) : sheet(1, 1)
  for (const [at, skein] of bodies.entries()) {
    const { spots } = skein
    // Where it turns round on the spot its middle hardly moves on and its sand gets crowded: there it lies looser and paler, or it would be a hard knot.
    const crowds = spots.map(([x, y], one) => {
      const [nextX, nextY] = spots[Math.min(one + 1, spots.length - 1)]
      const way = Math.hypot(nextX - x, nextY - y)
      return 1 - Math.min(1, (way + 0.01) / (around(rims(skein, one * STEP), rims(skein, (one + 1) * STEP)) + 0.01))
    })
    for (let one = 0; one < folds.width; one++) {
      const here = Math.min(one, spots.length - 1)
      const [x, y, right, down, turn] = spots[here]
      const near = crowds.slice(Math.max(0, here - 4), here + 5)
      const crowd = soft((near.reduce((sum, one) => sum + one, 0) / near.length) * 1.4 - 0.4)
      folds.data.set([x, y, right, down], 4 * (2 * at * folds.width + one))
      folds.data.set([turn, skein.bend, skein.body * (1 + 3 * crowd), skein.lit * (1 - 0.6 * crowd)], 4 * ((2 * at + 1) * folds.width + one))
    }
    if (at % 4 === 3) yield
  }
  yield
  // What is wider or thinner from day to day: the strands, how slim each birth is, and the companies' ways.
  const spots = Math.ceil((edge + wide + 30) / STEP) + 2
  const forms: Sheet[] = []
  for (const day of each) {
    const form = sheet(Math.max(spots, births.length, 2 * day.length), strands.length + 2)
    for (const [row, { of, at }] of strands.entries()) for (const [one, spot] of day[of].way.strands[at].spots.entries()) form.data.set(spot, 4 * (row * form.width + one))
    for (const [at, { slim }] of births.entries()) form.data[4 * (strands.length * form.width + at)] = slim[forms.length]
    for (const [of, { way, gold }] of day.entries()) form.data.set([way.deep, 0.45 * way.deep * (1 - way.rich), way.rich, way.home, soft((gold - 0.4) / 0.2), way.air, 0, 0], 4 * ((strands.length + 1) * form.width + 2 * of))
    forms.push(form)
    yield
  }
  const ranked = [...each[first].keys()].sort((a, b) => each[day][b].share - each[day][a].share)
  return { many, fixed: fixed.subarray(0, 4 * many), ends: ends.subarray(0, 2 * many), seeds: seeds.subarray(0, many), run: run.subarray(0, 4 * many), turn: turn.subarray(0, 4 * many), ranks, on, order, there, groups, starts, about, places, folds, forms, strands: strands.length, sheets: skeins.length, ranked, edge, body: whole, lair, deep: each.map((day) => day.map(({ way }) => way.deep)), rich: each.map((day) => day.map(({ way }) => way.rich)), paths }
}
