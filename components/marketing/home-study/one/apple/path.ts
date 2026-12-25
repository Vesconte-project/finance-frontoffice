/** The line after its corner, in CSS pixels: how far it falls, its whole length, and how far the corner is under the section's top. */
export type Path = { fall: number; total: number; above: number }

/**
 * How much of the line is drawn when its corner stands `top` pixels under the top of the view. It has reached the foot
 * of the view when the section fills it, and it is finished when its last row stands at three quarters of the height.
 */
export function reach(top: number, view: number, start: number, { fall, total, above }: Path): number {
  const from = view * start
  const end = view * 0.75 - fall
  if (top <= end) return total
  if (top >= from) return 0
  const foot = view - above
  if (end >= above || foot >= total) return (total * (from - top)) / (from - end)
  if (top >= above) return (foot * (from - top)) / (from - above)
  return foot + ((total - foot) * (above - top)) / (above - end)
}

/** A length of line shared out among its strokes, in order: how much of each is there, from 0 to 1. */
export function drawn(length: number, strokes: number[]): number[] {
  let left = length
  return strokes.map((stroke) => {
    const part = Math.min(1, Math.max(0, stroke ? left / stroke : 1))
    left -= stroke
    return part
  })
}
