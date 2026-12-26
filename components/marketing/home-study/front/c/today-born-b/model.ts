import { dice, SIDE, WAYS, yes, type Past } from './past'

export const TREES = 300
/** How much of what is still wrong each tree puts right. */
const RATE = 0.016
const CALM = 8
/** No answer rests on fewer examples than this. */
const FEWEST = 120
const GAIN = 0.5

/** Seven questions as [reading, ask], each way's place after them, and the vote of every place. */
export type Tree = { asks: (readonly [reading: number, ask: number] | null)[]; votes: number[]; /** the mean vote under each question */ means: number[] }
export type Model = { trees: Tree[]; /** by way and tree: the place it came to in that tree */ places: Uint8Array; /** by way and tree: how sure, in percent, when so many trees have voted */ sure: Float32Array; /** how many examples go each way */ many: Uint16Array }

const percent = (sum: number) => 100 / (1 + Math.exp(-sum))

/** Gradient boosting: each tree asks up to three questions of every example and puts right a little of what those before got wrong. */
export function* learn(past: Past): Generator<undefined, Model> {
  const many = new Uint16Array(WAYS)
  const won = new Uint16Array(WAYS)
  for (let one = 0; one < past.count; one++) { many[past.way[one]]++; won[past.way[one]] += past.beat[one] }
  const sums = new Float64Array(WAYS)
  const sure = new Float32Array(WAYS * (TREES + 1)).fill(50)
  const steps = Uint8Array.from({ length: WAYS * 3 }, (_, at) => Math.floor(Math.floor(at / 3) / SIDE ** (2 - (at % 3))) % SIDE)
  const tally = new Float64Array(4 * 3 * SIDE * 3)
  const { flat } = dice(11)
  const trees: Tree[] = []
  const places = new Uint8Array(WAYS * TREES)
  const miss = new Float64Array(WAYS)
  const weight = new Float64Array(WAYS)

  for (let tree = 0; tree < TREES; tree++) {
    for (let one = 0; one < WAYS; one++) {
      const now = percent(sums[one]) / 100
      miss[one] = won[one] - many[one] * now
      weight[one] = many[one] * now * (1 - now)
    }
    const left = Math.floor(flat() * 3)
    const at = new Uint8Array(WAYS)
    const asks: Tree['asks'] = []
    const means: number[] = []
    for (let first = 1; first < 8; first *= 2) {
      const next = at.map((place) => place * 2)
      // What is wrong and how much of it there is, by place and by every step of every reading: enough to try each question.
      tally.fill(0)
      for (let one = 0; one < WAYS; one++) {
        if (!many[one]) continue
        for (let reading = 0; reading < 3; reading++) {
          const to = ((at[one] * 3 + reading) * SIDE + steps[one * 3 + reading]) * 3
          tally[to] += miss[one]
          tally[to + 1] += weight[one]
          tally[to + 2] += many[one]
        }
      }
      for (let place = 0; place < first; place++) {
        let all = 0, heavy = 0, some = 0
        for (let to = place * 9 * SIDE, step = 0; step < SIDE; step++, to += 3) { all += tally[to]; heavy += tally[to + 1]; some += tally[to + 2] }
        means.push((RATE * all) / (heavy + CALM))
        let best = GAIN
        let ask: Tree['asks'][number] = null
        for (let reading = 0; reading < 3; reading++) {
          if (reading === left) continue
          let up = 0, up2 = 0, count = 0
          for (let index = SIDE - 2; index >= 0; index--) {
            const to = ((place * 3 + reading) * SIDE + index + 1) * 3
            up += tally[to]
            up2 += tally[to + 1]
            count += tally[to + 2]
            if (count < FEWEST || some - count < FEWEST) continue
            const gain = up ** 2 / (up2 + CALM) + (all - up) ** 2 / (heavy - up2 + CALM) - all ** 2 / (heavy + CALM)
            if (gain > best) { best = gain; ask = [reading, index] }
          }
        }
        asks.push(ask)
        if (ask) for (let one = 0; one < WAYS; one++) if (at[one] === place && steps[one * 3 + ask[0]] > ask[1]) next[one]++
      }
      at.set(next)
    }
    const up = new Float64Array(8), up2 = new Float64Array(8)
    for (let one = 0; one < WAYS; one++) { up[at[one]] += miss[one]; up2[at[one]] += weight[one] }
    const votes = Array.from(up, (all, place) => (RATE * all) / (up2[place] + CALM))
    for (let one = 0; one < WAYS; one++) sure[one * (TREES + 1) + tree + 1] = percent(sums[one] += votes[at[one]])
    for (let one = 0; one < WAYS; one++) places[one * TREES + tree] = at[one]
    trees.push({ asks, votes, means })
    if (tree % 10 === 9) yield
  }
  return { trees, places, sure, many }
}

/** The ways that came to the same place as this one in most of the trees: to the model, its examples are the ones like it. */
export function alike({ places }: Model, of: number) {
  return Uint8Array.from({ length: WAYS }, (_, one) => {
    let same = 0
    for (let tree = 0; tree < TREES; tree++) if (places[one * TREES + tree] === places[of * TREES + tree]) same++
    return same > TREES * 0.6 ? 1 : 0
  })
}

/** What each question added to this way's answer, all trees together, the strongest first; `for` is 1 for what spoke for it, -1 against. */
export function reasons({ trees }: Model, of: number, side: 1 | -1) {
  const said = new Map<string, { reading: number; ask: number; yes: boolean; vote: number }>()
  for (const { asks, votes, means } of trees) {
    let place = 0
    for (let depth = 0; depth < 3; depth++) {
      const node = 2 ** depth - 1 + place
      const ask = asks[node]
      const is = ask ? yes(of, ask[0], ask[1]) : false
      place = place * 2 + (is ? 1 : 0)
      const vote = (depth < 2 ? means[2 ** (depth + 1) - 1 + place] : votes[place]) - means[node]
      if (!ask) continue
      const key = ask.join()
      const one = said.get(key) ?? { reading: ask[0], ask: ask[1], yes: is, vote: 0 }
      one.vote += vote
      said.set(key, one)
    }
  }
  const order = [...said.values()].filter(({ vote }) => vote * side > 0).sort((a, b) => (b.vote - a.vote) * side)
  // Two different things that were read, not the same one twice.
  return [order[0], order.find(({ reading }) => reading !== order[0]?.reading)].filter((one) => one !== undefined)
}
