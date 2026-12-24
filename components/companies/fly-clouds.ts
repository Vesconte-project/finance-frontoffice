import { dotRadius, type Cloud, type Seat } from '@/lib/companies/cloud'
import type { FigureKey } from '@/lib/companies/contract'
import type { Paint } from './ink'

/*
 * A cloud that changes place travels dot by dot; one that leaves fades where it was, and one that
 * arrives appears where it will stay. The dots are drawn on one canvas over the page meanwhile.
 */
export const TRIP_MS = 420

export type DrawnCloud = { plot: HTMLElement; cloud: Cloud & { pitch: number }; paint: Paint }

type Spot = { x: number; y: number; width: number; height: number; seats: ReadonlyMap<number, Seat>; radius: number; paint: Paint; plot: HTMLElement }
type Trip = { from: Spot | undefined; to: Spot | undefined }
export type Spots = ReadonlyMap<FigureKey, Spot>

const MARGIN = 4
const LARGEST_RATIO = 2

/** Where each cloud stands on the page now. */
export function spotsOf(drawn: ReadonlyMap<FigureKey, DrawnCloud>): Spots {
  const spots = new Map<FigureKey, Spot>()
  for (const [key, { plot, cloud, paint }] of drawn) {
    const { left, top, width, height } = plot.getBoundingClientRect()
    if (!width || !height) continue
    spots.set(key, { x: left + window.scrollX, y: top + window.scrollY, width, height, seats: cloud.seats, radius: dotRadius(cloud.pitch), paint, plot })
  }
  return spots
}

const stays = ({ from, to }: Trip) =>
  from !== undefined && to !== undefined && Math.abs(from.x - to.x) + Math.abs(from.y - to.y) + Math.abs(from.width - to.width) <= 1

/** How strongly a cloud shows on the way: one that leaves goes in the first half, one that arrives comes after it. */
function presence({ from, to }: Trip, at: number): number {
  if (from && to) return 1
  return to ? Math.max(0, (at - 0.3) / 0.7) : Math.max(0, 1 - at / 0.45)
}

function paintTrip(g: CanvasRenderingContext2D, trip: Trip, at: number) {
  const { from, to } = trip
  const end = (to ?? from)!
  const along = 1 - (1 - at) ** 3
  const between = (one: number, other: number) => one + (other - one) * along
  const radius = from && to ? between(from.radius, to.radius) : end.radius
  g.globalAlpha = end.paint.strength * presence(trip, at)
  if (g.globalAlpha === 0) return
  g.fillStyle = end.paint.colour
  g.beginPath()
  for (const [index, [seatX, seatY]] of end.seats) {
    const start = from && to ? from.seats.get(index) : undefined
    const x = start ? between(from!.x + start[0], end.x + seatX) : end.x + seatX
    const y = start ? between(from!.y + start[1], end.y + seatY) : end.y + seatY
    g.moveTo(x + radius, y)
    g.arc(x, y, radius, 0, Math.PI * 2)
  }
  g.fill()
}

/** Plays the trip from one arrangement to the other; returns what ends it at once. */
export function flyClouds(canvas: HTMLCanvasElement, before: Spots, after: Spots): () => void {
  const trips = [...new Set([...before.keys(), ...after.keys()])]
    .map((key): Trip => ({ from: before.get(key), to: after.get(key) }))
    .filter((trip) => !stays(trip))
  const g = canvas.getContext('2d')
  if (trips.length === 0 || !g) return () => undefined

  // The canvas belongs to the page's stage, so its place is counted from there. Hidden, it has none.
  canvas.hidden = false
  const stage = canvas.offsetParent!.getBoundingClientRect()
  const origin = { x: stage.left + window.scrollX, y: stage.top + window.scrollY }
  const spots = trips.flatMap(({ from, to }) => [from, to]).filter((spot) => spot !== undefined)
  const left = Math.min(...spots.map((spot) => spot.x)) - MARGIN
  const top = Math.min(...spots.map((spot) => spot.y)) - MARGIN
  const width = Math.max(...spots.map((spot) => spot.x + spot.width)) + MARGIN - left
  const height = Math.max(...spots.map((spot) => spot.y + spot.height)) + MARGIN - top
  const ratio = Math.min(LARGEST_RATIO, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  Object.assign(canvas.style, { left: `${left - origin.x}px`, top: `${top - origin.y}px`, width: `${width}px`, height: `${height}px` })
  const arriving = trips.flatMap(({ to }) => (to ? [to.plot] : []))
  arriving.forEach((plot) => plot.setAttribute('data-away', ''))

  let frame = 0
  const land = () => {
    cancelAnimationFrame(frame)
    canvas.hidden = true
    arriving.forEach((plot) => plot.removeAttribute('data-away'))
  }
  const start = performance.now()
  const step = (now: number) => {
    const at = Math.max(0, Math.min(1, (now - start) / TRIP_MS))
    g.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio)
    g.clearRect(left, top, width, height)
    trips.forEach((trip) => paintTrip(g, trip, at))
    if (at < 1) frame = requestAnimationFrame(step)
    else land()
  }
  step(start)
  return land
}
