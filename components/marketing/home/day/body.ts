import { hold, noise, type Size, type Skein } from './ways'

/**
 * The body of sand that the streams are drawn out of. As long as none has set out it is larger and closed: it comes further
 * forward, and all the sand lies in it. Where a stream is drawn out it first follows a little, and then gives way there.
 */

/** So many heights of the body are told apart. */
export const HEIGHTS = 96

export function body(skeins: readonly Skein[], { width, edge, from, middles, row }: Size) {
  const wide = width + 24 - edge
  const [top, foot] = from ?? [0, 1]
  const each = (foot - top) / (HEIGHTS - 1)
  // How far forward the body comes at each height at rest.
  const near: number[][] = Array.from({ length: HEIGHTS }, () => [])
  for (const skein of skeins) for (let s = 0; s < skein.long; s += 8) for (const p of [-0.4, 0.4]) {
    const [x, y] = skein.at(s, p)
    if (x < wide) near[Math.round(hold((y - top) / each, 0, HEIGHTS - 1))].push(x)
  }
  const rough = near.map((_, at) => {
    const all = near.slice(Math.max(0, at - 2), at + 3).flat().sort((a, b) => a - b)
    return all.length ? all[Math.floor(0.05 * all.length)] : 0.8 * wide
  })
  const smooth = (list: readonly number[], far: number) => list.map((_, at) => {
    let [sum, all] = [0, 0]
    for (let one = 0; one < list.length; one++) { const weight = Math.exp(-(((one - at) * each) ** 2) / (2 * far * far)); sum += weight * list[one]; all += weight }
    return sum / all
  })
  const front = smooth(rough, 26)
  // And before anything has left it: one rounded form with a restless rim.
  const swells = front.map((x, at) => {
    const part = at / (HEIGHTS - 1)
    const fore = wide * (0.42 + 0.2 * noise(45.1, part * 3) + 0.08 * noise(56.4, part * 9) + 0.1 * Math.abs(2 * part - 0.98) ** 3)
    return Math.max(0, x - fore)
  })
  const high = (at: number) => top + at * each
  const zone = 1.3 * row
  const zones = Array.from({ length: HEIGHTS }, (_, at) => {
    const all = middles.map((middle) => Math.exp(-(((high(at) - middle) / zone) ** 2)) + 1e-6)
    const sum = all.reduce((sum, one) => sum + one, 0)
    return all.map((one) => one / sum)
  })
  const necks = Array.from({ length: HEIGHTS }, (_, at) => middles.map((middle) => (high(at) - middle) / (0.75 * row)))
  return {
    wide, top, tall: foot - top,
    /** Of each height, the same at all times: how far forward the body comes as long as nothing has left it, and where its front is at rest. */
    form: Float32Array.from(front.flatMap((x, at) => [swells[at], x, 0, 0])),
    /**
     * Of each height: how closed the body is there, how far it leans after the streams, and how far it draws together towards them.
     * `closed`: from 1, where nothing has left the body at a company's height, to 0; `leans`: how far it leans towards the company, in pixels.
     */
    lies(closed: ArrayLike<number>, leans: ArrayLike<number>, lies = new Float32Array(4 * HEIGHTS)) {
      for (let at = 0; at < HEIGHTS; at++) {
        let [shut, lean, close] = [0, 0, 0]
        for (const [of, part] of zones[at].entries()) {
          shut += part * closed[of]
          const far = necks[at][of]
          const pulls = Math.exp(-far * far) * leans[of]
          lean += pulls
          close -= pulls * far * 0.3
        }
        lies.set([shut, lean, close, 0], 4 * at)
      }
      return lies
    },
  }
}
