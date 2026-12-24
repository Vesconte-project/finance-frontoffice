import type { Dot, FieldSeats } from '@/lib/companies/field'
import type { Ink } from './ink'

const SETTLE_MS = 1200
/** Room around the dots for the ring of a company at the edge. */
const EDGE = 6
const LARGEST_RATIO = 3
/** The dots on the right leave last. */
const LAG = 0.35

/** What the field shows besides where each dot stands: read each time it is painted. */
export type FieldView = {
  ink: Ink
  /** Companies without a position, by their place A to Z. */
  missing: ReadonlySet<number>
  /** The companies whose rows are on screen, while there is an order. */
  onScreen: ReadonlySet<number> | null
  pointed: number | null
  open: number | null
}

const eased = (at: number) => (at < 0.5 ? 4 * at ** 3 : 1 - (-2 * at + 2) ** 3 / 2)
const between = (from: number, to: number, at: number) => from + (to - from) * at

/** One dot for each company on one canvas; the dots travel from one arrangement to the next. */
export function createField(canvas: HTMLCanvasElement, readView: () => FieldView) {
  const g = canvas.getContext('2d')
  let width = 0
  let height = 0
  let from: readonly Dot[] = []
  let to: readonly Dot[] = []
  let now: Dot[] = []
  let start = -Infinity
  let frame = 0

  function dotAt(place: number, at: number): Dot {
    const [a, b] = [from[place]!, to[place]!]
    const own = eased(Math.max(0, Math.min(1, (at - (b[0] / width) * LAG) / (1 - LAG))))
    return [between(a[0], b[0], own), between(a[1], b[1], own), between(a[2], b[2], own)]
  }

  function paint(time: number) {
    frame = 0
    if (!g || width === 0) return
    const at = Math.min(1, (time - start) / SETTLE_MS)
    const { ink, missing, onScreen, pointed, open } = readView()
    const ratio = Math.min(LARGEST_RATIO, window.devicePixelRatio || 1)
    g.setTransform(ratio, 0, 0, ratio, EDGE * ratio, EDGE * ratio)
    g.clearRect(-EDGE, -EDGE, width + EDGE * 2, height + EDGE * 2)
    now = to.map((_, place) => dotAt(place, at))
    now.forEach(([x, y, radius], place) => {
      const seen = onScreen?.has(place) ?? false
      const hollow = missing.has(place)
      g.beginPath()
      g.arc(x, y, hollow ? radius - 0.35 : radius, 0, Math.PI * 2)
      if (hollow) {
        g.strokeStyle = seen ? ink.accent : ink.muted
        g.globalAlpha = seen ? 1 : 0.6
        g.lineWidth = 0.8
        g.stroke()
      } else {
        g.fillStyle = seen ? ink.accent : ink.text
        g.globalAlpha = seen ? 1 : ink.dark ? 0.34 : 0.28
        g.fill()
      }
    })
    g.globalAlpha = 1
    if (pointed !== null) ring(g, now[pointed], { ground: ink.ground, dot: ink.text, ring: ink.text, line: 1.4 })
    if (open !== null) ring(g, now[open], { ground: ink.ground, dot: ink.text, ring: ink.accent, line: 1.8 })
    if (at < 1) frame = requestAnimationFrame(paint)
  }

  function resize(nextWidth: number, nextHeight: number) {
    const ratio = Math.min(LARGEST_RATIO, window.devicePixelRatio || 1)
    const across = Math.round((nextWidth + EDGE * 2) * ratio)
    const down = Math.round((nextHeight + EDGE * 2) * ratio)
    width = nextWidth
    height = nextHeight
    if (canvas.width === across && canvas.height === down) return
    canvas.width = across
    canvas.height = down
    canvas.style.width = `${nextWidth + EDGE * 2}px`
    canvas.style.height = `${nextHeight + EDGE * 2}px`
  }

  return {
    /**
     * The next arrangement. The dots come from where they are, or from `origin`; at once when
     * there is no movement, or the field has another width.
     */
    seat(next: FieldSeats, at: { width: number; height: number }, { still, origin }: { still: boolean; origin?: FieldSeats }) {
      const jumps = still || (!origin && (width !== at.width || now.length !== next.dots.length))
      resize(at.width, at.height)
      from = jumps ? next.dots : (origin?.dots ?? now)
      to = next.dots
      const moved = to.some((dot, place) => Math.abs(dot[0] - from[place]![0]) + Math.abs(dot[1] - from[place]![1]) >= 0.5)
      start = moved ? performance.now() : -Infinity
      cancelAnimationFrame(frame)
      paint(performance.now())
    },
    repaint() {
      if (frame === 0) frame = requestAnimationFrame(paint)
    },
    stop: () => cancelAnimationFrame(frame),
  }
}

function ring(g: CanvasRenderingContext2D, dot: Dot | undefined, colours: { ground: string; dot: string; ring: string; line: number }) {
  if (!dot) return
  const [x, y, radius] = dot
  const circle = (size: number) => {
    g.beginPath()
    g.arc(x, y, size, 0, Math.PI * 2)
  }
  g.fillStyle = colours.ground
  circle(radius + 3.4)
  g.fill()
  g.strokeStyle = colours.ring
  g.lineWidth = colours.line
  circle(radius + 2.6)
  g.stroke()
  g.fillStyle = colours.dot
  circle(radius)
  g.fill()
}
