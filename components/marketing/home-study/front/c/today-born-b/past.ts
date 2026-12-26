/**
 * The past that the example's model learns from, invented and the same always: a stock on a day, what could be read of it,
 * and whether it beat SPY over the next ten trading days.
 */
const EXAMPLES = 16000

/** What the model may ask: is the reading over this? Momentum: % in 60 days; volatility: % a year; liquidity: $M traded a day. */
export const ASKS = [
  [-14, -8, -3, 0, 4, 9, 15, 22],
  [14, 17, 20, 24, 28, 34, 42, 52],
  [8, 15, 25, 40, 60, 100, 160, 280],
] as const
export const SIDE = 9
export const WAYS = SIDE ** 3
export type Reading = readonly [momentum: number, volatility: number, liquidity: number]

const step = (asks: readonly number[], value: number) => asks.filter((ask) => value > ask).length
/** Two examples that answer every question alike go the same way. */
export const way = (reading: Reading) => reading.reduce((all, value, at) => all * SIDE + step(ASKS[at], value), 0)
/** Whether what goes this way answers yes. */
export const yes = (of: number, reading: number, ask: number) => Math.floor(of / SIDE ** (2 - reading)) % SIDE > ask

/** A small generator with a fixed beginning. */
export function dice(seed: number) {
  let a = seed
  const flat = () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return { flat, bell: () => Math.sqrt(-2 * Math.log(1 - flat())) * Math.cos(2 * Math.PI * flat()) }
}

/** How likely a stock like this really is to beat SPY. The model never sees it, only what happened. */
function truth(m: number, v: number, l: number) {
  const good = 0.95 * m - 0.7 * v + 0.45 * l + (m > 0.4 && l > -0.3 ? 0.55 : -0.19) - (m > 1.5 && v > 0.3 ? 0.5 : 0) + (v < -0.8 && m > -0.6 ? 0.45 : 0) - 0.1
  return 1 / (1 + Math.exp(-(0.66 * Math.tanh(1.8 * good) + 0.05 * Math.sin(2 * l) + 0.06)))
}

export type Past = { count: number; way: Uint16Array; beat: Uint8Array }

export function past(): Past {
  const { flat, bell } = dice(20261225)
  const ways = new Uint16Array(EXAMPLES)
  const beat = new Uint8Array(EXAMPLES)
  for (let one = 0; one < EXAMPLES; one++) {
    const m = bell()
    const v = (m < 0 ? -0.35 : 0.1) * m + 0.93 * bell()
    const l = bell()
    ways[one] = way([2 + 12 * m, 25 * Math.exp(0.45 * v), 42 * Math.exp(1.1 * l)])
    beat[one] = flat() < truth(m, v, l) ? 1 : 0
  }
  return { count: EXAMPLES, way: ways, beat }
}

/**
 * Where an answer stands across the picture: 0 on the border at 55%, 1 at the window's one edge and -1 at its other. The way
 * is widest near the border, where most answers are, and the border itself is left free. `level`: as wide everywhere, for a
 * narrow drawing, where the sand is as dense in all places until it is parted.
 */
export function spread(sure: number, level = false) {
  const over = Math.abs(sure - 55)
  const part = Math.min(1, over / (level ? (sure > 55 ? 19.5 : 24.5) : sure > 55 ? 23.2 : 27.3))
  // Rounded, so that the server and every browser write the same.
  return (Math.sign(sure - 55) * Math.round((0.036 * (1 - Math.exp(-over / 0.12)) + 0.954 * (level ? (sure > 55 ? part : part ** 1.2) : 1 - (1 - part) ** 1.5)) * 1e4)) / 1e4
}
