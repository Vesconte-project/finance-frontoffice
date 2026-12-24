import { dotRadius, type Cloud } from '@/lib/companies/cloud'
import type { Ink, Paint } from './ink'

/** What a dot wears, by its company's place in the list. */
export type Tone = (index: number) => Paint
export type Box = { width: number; height: number }

const SWEEP_MS = 420
const RISE_MS = 900
const LARGEST_RATIO = 3

/** The reader's own companies in a cloud: larger dots over the others, in one colour. */
export type OwnPaint = { places: readonly number[]; radius: number; colour: string }

type Drawing = {
  cloud: Cloud & { pitch: number }
  own?: OwnPaint | null
  box: Box
  ink: Ink
  tone: Tone
  /** `sweep` lets the new tone run over the old one; `rise` lets the dots leave the line. */
  motion: { kind: 'sweep'; from: Tone } | { kind: 'rise' } | null
}

/** How far a dot is between the line and its seat, those on the left first. */
function risen(at: number, x: number, width: number): number {
  const own = Math.max(0, Math.min(1, (at - (x / width) * 0.45) / 0.55))
  return 1 - (1 - own) ** 3
}

function paint(g: CanvasRenderingContext2D, ratio: number, { cloud, own, box: { width, height }, ink, tone, motion }: Drawing, at: number) {
  const middle = height / 2
  const radius = dotRadius(cloud.pitch)
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
  g.clearRect(0, 0, width, height)
  g.strokeStyle = ink.muted
  g.globalAlpha = 0.42
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(cloud.line[0], middle)
  g.lineTo(cloud.line[1], middle)
  g.stroke()

  // One path for each paint: a cloud has hundreds of dots and one to three paints.
  const layers = new Map<string, { paint: Paint; path: Path2D }>()
  const liftAt = (x: number) => (motion?.kind === 'rise' ? risen(at, x, width) : 1)
  for (const [index, [x, y]] of cloud.seats) {
    if (own?.places.includes(index)) continue
    const wears = (motion?.kind === 'sweep' && x / width > at ? motion.from : tone)(index)
    const lift = liftAt(x)
    if (lift === 0) continue
    const id = `${wears.colour}|${wears.strength}`
    const layer = layers.get(id) ?? { paint: wears, path: new Path2D() }
    layers.set(id, layer)
    const top = middle + (y - middle) * lift
    layer.path.moveTo(x + radius, top)
    layer.path.arc(x, top, radius, 0, Math.PI * 2)
  }
  for (const { paint: { colour, strength }, path } of layers.values()) {
    g.fillStyle = colour
    g.globalAlpha = strength
    g.fill(path)
  }
  g.globalAlpha = 1
  if (!own) return
  g.fillStyle = own.colour
  for (const place of own.places) {
    const [x, y] = cloud.seats.get(place) ?? []
    if (x === undefined || y === undefined) continue
    const lift = liftAt(x)
    g.globalAlpha = lift
    g.beginPath()
    g.arc(x, middle + (y - middle) * lift, own.radius, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

/** Draws a cloud, with its movement if it has one; returns what stops it. */
export function drawCloud(canvas: HTMLCanvasElement, drawing: Drawing): () => void {
  const g = canvas.getContext('2d')
  if (!g) return () => undefined
  const { width, height } = drawing.box
  const ratio = Math.min(LARGEST_RATIO, window.devicePixelRatio || 1)
  const [across, down] = [Math.round(width * ratio), Math.round(height * ratio)]
  if (canvas.width !== across || canvas.height !== down) {
    canvas.width = across
    canvas.height = down
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
  }
  standOnPixel(canvas, ratio)

  const time = drawing.motion ? (drawing.motion.kind === 'rise' ? RISE_MS : SWEEP_MS) : 0
  if (time === 0) {
    paint(g, ratio, drawing, 1)
    return () => undefined
  }
  const start = performance.now()
  let frame = 0
  const step = (now: number) => {
    const at = Math.max(0, Math.min(1, (now - start) / time))
    paint(g, ratio, drawing, at)
    frame = at < 1 ? requestAnimationFrame(step) : 0
  }
  step(start)
  return () => cancelAnimationFrame(frame)
}

/** Starts the canvas on a whole pixel of the screen, so that no cloud looks fainter than another. */
function standOnPixel(canvas: HTMLCanvasElement, ratio: number) {
  const box = canvas.parentElement!.getBoundingClientRect()
  const off = (from: number) => Math.ceil(from * ratio - 0.01) / ratio - from
  canvas.style.transform = `translate(${off(box.left + window.scrollX).toFixed(3)}px, ${off(box.top + window.scrollY).toFixed(3)}px)`
}
