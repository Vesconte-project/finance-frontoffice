/**
 * The scale under a crowd whose middle value has a line falling from it. The middle's own number
 * is always there. Zero comes next: where the two would touch they stand on both sides of the
 * line, and without room for the word zero keeps its mark. Then the ends, then what still fits.
 */
import type { Tick } from '../companies/cloud'

export type StemLabel = {
  left: number
  /** Where its value is, from the start of the label. */
  mark: number
  text: string
  /** The middle value itself. */
  middle?: true
}

const AIR = { zero: 4, middle: 5, ends: 6, rest: 12 } as const
const SLACK = 0.5
const isZero = ({ label }: Tick) => /^0\D*$/.test(label)
const shorter = (label: string) => label.replace('under ', '<').replace('over ', '>')

export function stemLabels(ticks: readonly Tick[], middle: { x: number; text: string }, width: number, character: number): StemLabel[] {
  const labels: StemLabel[] = []
  const widthOf = (text: string) => text.length * character
  const seatOf = ({ x, side }: Pick<Tick, 'x' | 'side'>, text: string) => {
    const room = width - widthOf(text)
    return side < 0 ? 0 : side > 0 ? room : Math.max(0, Math.min(room, x - widthOf(text) / 2))
  }
  const fits = (left: number, text: string, air: number) =>
    left >= -SLACK && left + widthOf(text) <= width + SLACK
    && labels.every((other) => left >= other.left + widthOf(other.text) + air - SLACK || left + widthOf(text) <= other.left - air + SLACK)
  const put = (x: number, left: number, text: string, own?: true) => labels.push({ left, mark: x - left, text, ...(own && { middle: own }) })

  const zero = ticks.find(isZero)
  const ends = ticks.slice(0, 2).filter((tick) => !isZero(tick))
  const rest = ticks.slice(2).filter((tick) => !isZero(tick))

  const own = middle.text
  let ownLeft = seatOf({ x: middle.x, side: 0 }, own)
  if (!zero) put(middle.x, ownLeft, own, true)
  else {
    let left = seatOf(zero, zero.label)
    const touch = left < ownLeft + widthOf(own) + AIR.middle && left + widthOf(zero.label) > ownLeft - AIR.middle
    if (touch) {
      const zeroFirst = zero.x < middle.x
      ownLeft = zeroFirst ? Math.min(width - widthOf(own), middle.x + AIR.middle) : Math.max(0, middle.x - AIR.middle - widthOf(own))
      const crossed = ownLeft <= middle.x && ownLeft + widthOf(own) >= middle.x
      left = zeroFirst
        ? Math.min(left, (crossed ? ownLeft : middle.x) - AIR.zero - widthOf(zero.label))
        : Math.max(left, (crossed ? ownLeft + widthOf(own) : middle.x) + AIR.zero)
    }
    put(middle.x, ownLeft, own, true)
    const hasRoom = left >= 0 && left + widthOf(zero.label) <= width
    put(zero.x, hasRoom ? left : zero.x, hasRoom ? zero.label : '')
  }

  const place = (tick: Tick, text: string, air: number) => {
    const left = seatOf(tick, text)
    if (fits(left, text, air)) put(tick.x, left, text)
  }
  const [low, high] = ends
  const allFit = ends.every((tick) => fits(seatOf(tick, tick.label), tick.label, AIR.ends))
    && (!low || !high || seatOf(high, high.label) - widthOf(low.label) >= AIR.ends)
  ends.forEach((tick) => place(tick, allFit ? tick.label : shorter(tick.label), AIR.ends))
  rest.forEach((tick) => place(tick, tick.label, AIR.rest))
  return labels
}
