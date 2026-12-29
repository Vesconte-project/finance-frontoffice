import { hold, mix, pull, type Birth, type Size, type Skein, type Strand } from './ways'

/** The body is shared out in so many layers. */
const LAYERS = 24
/** The sand moves on while it lies in the body, so there is some for so many pixels beyond the screen's edge too: else a gap would open there. */
const BEYOND = 150

/** Where a company's sand goes out of the body, in pixels from the window's edge and from the top. */
export type Neck = readonly [x: number, y: number]
export function neck(births: readonly { birth: Birth; strand: Strand; lines: number }[]): Neck {
  let [x, y, all] = [0, 0, 1e-6]
  for (const { birth, strand, lines } of births) {
    const at = mix(birth.done, birth.free, 0.45)
    const k = pull(birth, at)
    const [a, b] = birth.skein.at(at + birth.shift, 0)
    x += lines * mix(a, at, k)
    y += lines * mix(b, strand.y(0, at), k)
    all += lines
  }
  return [x / all, y / all]
}

/** How long it takes until a place of the body is asked for its sand, as a way in pixels: first what lies in front and near the neck, and then ever deeper. */
const depth = (x: number, y: number, [, down]: Neck) => x + 1.2 * Math.abs(y - down)

/**
 * Where the streams' sand lies before it sets out: all over the full body, so that every company draws from what is near its
 * own row and the body is as thick everywhere as its skeins ask for. For each company: the place at a part of its sand, from
 * 0 for what leaves first to 1 for what leaves last. `far`: it takes little from the layers further off than this.
 */
export function* gathered(skeins: readonly Skein[], lanes: readonly { places: readonly number[] }[], necks: readonly Neck[], wants: readonly number[], { width, edge, from }: Size, far = 95) {
  const [top, foot] = from ?? [0, 1]
  const spots = skeins.flatMap(({ at: spot, mass }, at) => lanes[at].places.map((s, beat) => {
    const [x, y] = spot(s, 0)
    return { at, beat, x, y, layer: Math.floor(hold((y - top) / (foot - top), 0, 0.999) * LAYERS), much: x < width - edge + BEYOND ? mass : 0 }
  })).filter(({ much }) => much > 0)
  yield
  const layers = new Array<number>(LAYERS).fill(0)
  for (const { layer, much } of spots) layers[layer] += much
  const all = layers.reduce((sum, one) => sum + one, 0)
  const sum = wants.reduce((sum, one) => sum + one, 0)
  const near = necks.map(([, y]) => layers.map((_, layer) => Math.exp(-Math.abs(mix(top, foot, (layer + 0.5) / LAYERS) - y) / far)))
  // Each company gets as much as it wants and each layer gives as much as it has: both come right by turns.
  const [rows, columns] = [wants.map(() => 1), layers.map(() => 1)]
  for (let turn = 0; turn < 30; turn++) {
    for (const of of wants.keys()) rows[of] = wants[of] / sum / (near[of].reduce((sum, one, layer) => sum + one * columns[layer], 0) + 1e-9)
    for (const layer of layers.keys()) columns[layer] = layers[layer] / all / (near.reduce((sum, one, of) => sum + one[layer] * rows[of], 0) + 1e-9)
  }
  yield
  const each: { order: typeof spots; sums: number[] }[] = []
  for (const [of, one] of necks.entries()) {
    const order = [...spots].sort((a, b) => depth(a.x, a.y, one) - depth(b.x, b.y, one))
    let sum = 0
    each.push({ order, sums: order.map(({ layer, much }) => (sum += (much / (layers[layer] + 1e-9)) * near[of][layer] * columns[layer])) })
    yield
  }
  return (of: number, part: number) => {
    const { order, sums } = each[of]
    const wanted = part * sums[sums.length - 1]
    let [low, high] = [0, sums.length - 1]
    while (low < high) { const half = (low + high) >> 1; if (sums[half] < wanted) low = half + 1; else high = half }
    return order[low]
  }
}
