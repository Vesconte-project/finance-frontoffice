import type { ProjectedNode, Universe } from './ticker-universe'
import type { Palette } from './universe-flight'

const PULSE_MS = 1600
/** The part of a link the light covers. */
const LENGTH = 0.16

/** A light that leaves the subject's node and runs once along each of its own links. */
export function drawPulse(
  g: CanvasRenderingContext2D,
  { universe, projected, palette, since }: { universe: Universe; projected: readonly ProjectedNode[]; palette: Palette; since: number },
) {
  const along = since / PULSE_MS
  if (along <= 0 || along >= 1) return
  const { pairs, focus } = universe
  const from = projected[focus]!
  const head = 1 - (1 - along) ** 2
  const tail = Math.max(0, head - LENGTH)
  g.lineWidth = 1.6
  for (let p = 0; p < pairs.length; p += 2) {
    if (pairs[p] !== focus && pairs[p + 1] !== focus) continue
    const to = projected[pairs[p] === focus ? pairs[p + 1]! : pairs[p]!]!
    const point = (part: number) => [from.sx + (to.sx - from.sx) * part, from.sy + (to.sy - from.sy) * part] as const
    const light = g.createLinearGradient(...point(tail), ...point(head))
    light.addColorStop(0, `rgba(${palette.accent},0)`)
    light.addColorStop(1, `rgba(${palette.accent},${0.75 * (1 - along)})`)
    g.strokeStyle = light
    g.beginPath()
    g.moveTo(...point(tail))
    g.lineTo(...point(head))
    g.stroke()
  }
}

/** Takes the whole sky away between two heights, the subject's own links too, so nothing crosses the words under it. */
export function fadeSky(g: CanvasRenderingContext2D, { from, to, width }: { from: number; to: number; width: number }) {
  const mask = g.createLinearGradient(0, from, 0, to)
  mask.addColorStop(0, '#000')
  mask.addColorStop(1, 'transparent')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = mask
  g.fillRect(0, 0, width, to)
  g.globalCompositeOperation = 'source-over'
}
