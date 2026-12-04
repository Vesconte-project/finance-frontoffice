/**
 * Canvas 2D drawing of one atlas frame, after the approved prototype (v18):
 * a ground that sinks into wells, regions as tinted areas with white borders
 * between them and a coastline around them, the strongest lines inside each
 * region, bundles of real ties between regions, shaded balls and printed-map
 * names. Signed out the same regions are drawn the same way, with the real
 * density of their companies as soft patches in place of the balls (FV-31).
 * Everything drawn comes from the backend's answer; nothing is placed where
 * the data does not put it.
 *
 * Dashes mean one thing on the signed-out map and on everything a free reader
 * shares with it: ties that are real but not drawn in full here (a company's
 * split as strands, the tie counts between regions). The empty-ball outline and
 * the Pro layers (influence, selection, lasso, an earlier place) keep their own
 * dashes for now; see docs/features/market-atlas-weekly.md, "Dashes".
 */
import type { AtlasBundle, AtlasLine, AtlasNode, AtlasPoint, AtlasZone } from '@/lib/atlas-model'
import { along, arrowHead, flowArrow, influenceArrow, type CurvedArrow } from '@/lib/atlas-pro'
import { densityLevels, regionEdge, type GhostStrand } from '@/lib/atlas-signed-out'
import {
  LEVEL_ZOOM,
  ballRadius,
  bundleStrands,
  focusBundles,
  groundAt,
  ringShares,
  toScreen,
  visibleBounds,
  type Bounds,
  type Camera,
  type Sheet,
  type Viewport,
} from '@/lib/atlas-view'

export type Palette = { bg: string; surface: string; text: string; muted: string; accent: string; up: string; down: string; dark: boolean; /** The mono token's font family, for the counts in the tie tags. */ mono?: string }

/** A company's path over the time bar, in map units, oldest first. */
export type PathLine = { points: AtlasPoint[]; selected: boolean }
/** A movement arrow between two regions' movers, in map units. */
export type FlowLine = { from: AtlasPoint; to: AtlasPoint; count: number; label: string }
/** An influence arrow between two baskets, in map units. */
export type InfluenceLine = { from: AtlasPoint; to: AtlasPoint; sign: 1 | -1; t: number; label: string }

/** What the Pro and history layers add to a frame; every part is empty when not in use. */
export type Overlay = {
  /** An earlier week is shown: its ties are not on screen, they belong to today. */
  past: boolean
  paths: PathLine[]
  flows: FlowLine[]
  /** Companies drawn in the accent colour with a ring: the movers. */
  movers: ReadonlySet<string>
  /** Where a selected mover was, and how long ago. */
  ghost: { at: AtlasPoint; label: string } | null
  influence: InfluenceLine[]
  /** A theme's members, or null when no theme is picked. */
  theme: ReadonlySet<string> | null
  /** The multi-selection. */
  multi: ReadonlySet<string>
  showFidelity: boolean
  /** The selected company's strong ties the map could not keep near it. */
  farTies: readonly string[]
  /** The lasso being drawn, in screen pixels. */
  lasso: AtlasPoint[] | null
}

export const NO_OVERLAY: Overlay = {
  past: false, paths: [], flows: [], movers: new Set(), ghost: null, influence: [], theme: null, multi: new Set(), showFidelity: false, farTies: [], lasso: null,
}

export type Scene = {
  viewport: Viewport
  camera: Camera
  /** DOM tips over the canvas, in canvas pixels: names and tags are placed around them. */
  avoid?: readonly Rect[]
  /** Zoom against the whole-map fit. */
  zoom: number
  /** The map's shorter side at the whole-map fit, in CSS pixels; ball sizes scale with it. */
  extent: number
  palette: Palette
  bounds: Bounds
  sheet: Sheet | null
  zones: AtlasZone[]
  hues: ReadonlyMap<string, number>
  nodes: AtlasNode[]
  lines: AtlasLine[]
  bundles: AtlasBundle[]
  /** Layers › Strongest links: the region pairs drawn with their counts while no region is in focus. */
  strongLinks?: AtlasBundle[]
  signedIn: boolean
  /** The week's average correlation, the baseline a tie's strength is read against. */
  baseline: number
  showNames: boolean
  selectedZone: string | null
  hoverZone: string | null
  selectedSymbol: string | null
  hoverSymbol: string | null
  /** Companies tied to the one selected or under the pointer, and the lines between them. */
  related: ReadonlySet<string>
  relatedEdges: ReadonlySet<string>
  overlay?: Overlay
  /** Signed out: the real density of each region's companies as soft patches, in place of the balls. */
  density?: { hover: { zoneId: string; index: number } | null } | null
  /** Signed out: a searched company's region, lit whole (never a square or a place); `pulse` 0–1. Its pill takes the region's name. */
  halo?: { zoneId: string; text: string; pulse: number } | null
  /** Signed out: the selected company's ties only as their split between regions, edge to edge. */
  ghostStrands?: readonly GhostStrand[]
  /** Signed in, back from sign-up: the reveal, `t` 0–1. The patches condense into the real balls, then the ties draw out. */
  reveal?: { t: number } | null
}

export type Rect = { x0: number; y0: number; x1: number; y1: number }

const SANS = '"IBM Plex Sans", system-ui, sans-serif'
/** One dash for everything real but not shown in detail here (see the file's head). */
const WITHHELD_DASH = [4, 5]

export const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

/** A CSS colour as RGB: hex in any of its lengths (browsers shorten `#FFFFFF` to `#fff`) or rgb(). */
export function parseColor(value: string): [number, number, number] {
  let hex = value.trim().replace('#', '')
  if (/^[0-9a-f]{3,4}$/i.test(hex)) hex = [...hex.slice(0, 3)].map((digit) => digit + digit).join('')
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)]
  const match = value.match(/\d+(\.\d+)?/g)
  return match && match.length >= 3 ? [Number(match[0]), Number(match[1]), Number(match[2])] : [128, 128, 128]
}

const rgba = (color: string, alpha: number) => {
  const [r, g, b] = parseColor(color)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}

function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = parseColor(a)
  const [br, bg, bb] = parseColor(b)
  return `rgb(${Math.round(ar + (br - ar) * t)}, ${Math.round(ag + (bg - ag) * t)}, ${Math.round(ab + (bb - ab) * t)})`
}

function hslToRgb(hue: number, saturation: number, lightness: number): string {
  const s = saturation / 100
  const l = lightness / 100
  const k = (n: number) => (n + hue / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return `rgb(${f(0)}, ${f(8)}, ${f(4)})`
}

/** A region's colour, as rgb() so it can be mixed and given an alpha on the canvas. */
export function zoneColor(hue: number, dark: boolean): string {
  return dark ? hslToRgb(hue, 38, 62) : hslToRgb(hue, 46, 48)
}

/** A zone's outline as rings of map points, the same for every reader. */
function zoneRings(zone: AtlasZone): AtlasPoint[][] {
  return zone.contour?.rings ?? []
}

let layer: HTMLCanvasElement | null = null

export function drawAtlas(context: CanvasRenderingContext2D, scene: Scene, ratio: number): void {
  const { viewport, camera, palette, sheet } = scene
  const project = (x: number, y: number, z = 0) => toScreen(camera, viewport, x, y, z)
  const ground = (x: number, y: number) => groundAt(sheet, x, y)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.clearRect(0, 0, viewport.width, viewport.height)

  const overlay = scene.overlay ?? NO_OVERLAY
  drawGrid(context, scene, project, ground)
  const paths = drawTerritories(context, scene, project, ground, ratio)
  drawDensity(context, scene, project, ground, paths)
  drawHalo(context, scene, paths)

  const shown = new Map(scene.nodes.map((node) => [node.symbol, node]))
  if (overlay.past) {
    // ties are today's: they do not belong on past positions
    drawPaths(context, scene, overlay, project, ground)
    const placed = drawBalls(context, scene, project, ground)
    drawPills(context, scene, [], placed)
    drawLasso(context, scene, overlay)
    return
  }
  const focusing = scene.selectedSymbol !== null || scene.hoverSymbol !== null
  const focusZone = scene.selectedZone ?? scene.hoverZone

  // lines: the strongest ties inside each region, for the level on screen
  context.lineCap = 'round'
  for (const line of scene.lines) {
    const a = shown.get(line.source)
    const b = shown.get(line.target)
    if (!a || !b) continue
    const strength = line.correlation === null ? 0.5 : Math.max(0, Math.min(1, line.correlation))
    const isRelated = scene.relatedEdges.has(edgeKey(line.source, line.target))
    let alpha = 0.22 * (0.4 + strength * 0.6)
    let color = palette.muted
    let width = 0.8
    if (focusing) {
      if (isRelated) {
        alpha = 0.85
        color = palette.accent
        width = 1.6
      } else alpha *= 0.2
    } else if (scene.selectedZone !== null && line.zoneId !== scene.selectedZone) alpha *= 0.25
    let [ax, ay] = project(a.x, a.y, ground(a.x, a.y))
    let [bx, by] = project(b.x, b.y, ground(b.x, b.y))
    if (isRelated && focusing) {
      // a tie of the company in focus grows out of it while the reveal draws it
      const progress = tieProgress(scene)
      const centre = scene.selectedSymbol ?? scene.hoverSymbol
      if (line.target === centre) [ax, ay, bx, by] = [bx, by, ax, ay]
      bx = ax + (bx - ax) * progress
      by = ay + (by - ay) * progress
    }
    context.beginPath()
    context.moveTo(ax, ay)
    context.lineTo(bx, by)
    context.strokeStyle = rgba(color, alpha)
    context.lineWidth = width
    context.stroke()
  }

  // a searched company's answer takes its region's name: "NVDA is in SEMICONDUCTORS"
  const pills = haloPill(scene, project, ground)
  if (scene.selectedSymbol === null) pills.push(...drawBundles(context, scene, project, ground, shown, focusZone))
  pills.push(...drawGhostStrands(context, scene, project))
  if (focusing) drawRelatedTies(context, scene, project, ground, shown)
  drawFarTies(context, scene, overlay, project, ground, shown)
  if (scene.selectedSymbol === null) {
    pills.push(...drawFlows(context, scene, overlay, project, ground))
    pills.push(...drawInfluence(context, scene, overlay, project, ground))
  }
  drawCondense(context, scene, project, ground, paths)
  const placed = drawBalls(context, scene, project, ground)
  drawGhost(context, scene, overlay, project, ground)
  drawPills(context, scene, pills, placed)
  drawLasso(context, scene, overlay)
}

/** The searched region's answer, where its name would be, so the two never collide. */
function haloPill(scene: Scene, project: Project, ground: Ground): Pill[] {
  const zone = scene.halo ? scene.zones.find((item) => item.zoneId === scene.halo?.zoneId) : undefined
  if (!scene.halo || !zone || zone.x === null || zone.y === null) return []
  const at = project(zone.x, zone.y, ground(zone.x, zone.y))
  return [{ at, text: scene.halo.text, strong: true, tries: [at] }]
}

type Project = (x: number, y: number, z?: number) => AtlasPoint
type Ground = (x: number, y: number) => number

function strokeArrow(context: CanvasRenderingContext2D, arrow: CurvedArrow, color: string, alpha: number, headAlpha: number, dash: number[] = []) {
  context.beginPath()
  context.moveTo(arrow.start[0], arrow.start[1])
  context.quadraticCurveTo(arrow.control[0], arrow.control[1], arrow.end[0], arrow.end[1])
  context.strokeStyle = rgba(color, alpha)
  context.lineWidth = arrow.width
  context.lineCap = 'round'
  context.setLineDash(dash)
  context.stroke()
  context.setLineDash([])
  const [tip, left, right] = arrow.head
  context.beginPath()
  context.moveTo(tip[0], tip[1])
  context.lineTo(left[0], left[1])
  context.lineTo(right[0], right[1])
  context.closePath()
  context.fillStyle = rgba(color, headAlpha)
  context.fill()
}

/** Movement: groups of at least two companies that moved between the same two regions (pro-spec §2c). */
function drawFlows(context: CanvasRenderingContext2D, scene: Scene, overlay: Overlay, project: Project, ground: Ground): Pill[] {
  const pills: Pill[] = []
  const { accent } = scene.palette
  for (const flow of overlay.flows) {
    const start = project(flow.from[0], flow.from[1], ground(flow.from[0], flow.from[1]))
    const tip = project(flow.to[0], flow.to[1], ground(flow.to[0], flow.to[1]))
    const arrow = flowArrow(start, tip, flow.count)
    if (!arrow) continue
    strokeArrow(context, arrow, accent, 0.8, 0.9)
    context.beginPath()
    context.arc(start[0], start[1], 3, 0, Math.PI * 2)
    context.fillStyle = rgba(accent, 0.9)
    context.fill()
    pills.push({ at: along(arrow, 0.5), text: flow.label, color: accent, strong: true, tries: [0.5, 0.35, 0.65, 0.25, 0.75].map((t) => along(arrow, t)) })
  }
  return pills
}

/** Influence: one group moving another on the same day around results; dashed, red down, green up (pro-spec §3c). */
function drawInfluence(context: CanvasRenderingContext2D, scene: Scene, overlay: Overlay, project: Project, ground: Ground): Pill[] {
  const pills: Pill[] = []
  for (const line of overlay.influence) {
    const start = project(line.from[0], line.from[1], ground(line.from[0], line.from[1]))
    const tip = project(line.to[0], line.to[1], ground(line.to[0], line.to[1]))
    const arrow = influenceArrow(start, tip, line.t)
    if (!arrow) continue
    const color = line.sign < 0 ? scene.palette.down : scene.palette.up
    strokeArrow(context, arrow, color, 0.9, 0.95, [7, 5])
    pills.push({ at: along(arrow, 0.5), text: line.label, color, strong: true, tries: [0.5, 0.35, 0.65].map((t) => along(arrow, t)) })
  }
  return pills
}

/** Paths on an earlier week: where movers and the selected company go from the week shown to today, ringed where they arrive. */
function drawPaths(context: CanvasRenderingContext2D, scene: Scene, overlay: Overlay, project: Project, ground: Ground) {
  const { accent } = scene.palette
  const someone = scene.selectedSymbol !== null
  context.lineJoin = 'round'
  context.lineCap = 'round'
  for (const path of [...overlay.paths].sort((a, b) => Number(a.selected) - Number(b.selected))) {
    const points = path.points.map(([x, y]) => project(x, y, ground(x, y)))
    if (points.length < 2) continue
    const width = path.selected ? 2.4 : 1.4
    context.beginPath()
    points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)))
    context.strokeStyle = rgba(accent, path.selected ? 0.95 : someone ? 0.14 : 0.55)
    context.lineWidth = width
    context.stroke()
    const [ex, ey] = points[points.length - 1]
    context.beginPath()
    context.arc(ex, ey, width + 2.2, 0, Math.PI * 2)
    context.strokeStyle = rgba(accent, path.selected ? 0.95 : someone ? 0.14 : 0.7)
    context.lineWidth = 1.5
    context.stroke()
  }
}

/** The selected company's strong ties the flat map had to place far away: dashed red lines. */
function drawFarTies(context: CanvasRenderingContext2D, scene: Scene, overlay: Overlay, project: Project, ground: Ground, shown: ReadonlyMap<string, AtlasNode>) {
  const center = scene.selectedSymbol ? shown.get(scene.selectedSymbol) : undefined
  if (!center || !overlay.farTies.length) return
  const [cx, cy] = project(center.x, center.y, ground(center.x, center.y))
  context.setLineDash([4, 5])
  for (const symbol of overlay.farTies) {
    const other = shown.get(symbol)
    if (!other) continue
    const [ox, oy] = project(other.x, other.y, ground(other.x, other.y))
    context.beginPath()
    context.moveTo(cx, cy)
    context.lineTo(ox, oy)
    context.strokeStyle = rgba(scene.palette.down, 0.6)
    context.lineWidth = 1.2
    context.stroke()
  }
  context.setLineDash([])
}

/** A selected mover's earlier place: a dashed ghost, how long ago, and a line to where it is now. */
function drawGhost(context: CanvasRenderingContext2D, scene: Scene, overlay: Overlay, project: Project, ground: Ground) {
  const ghost = overlay.ghost
  const node = ghost && scene.selectedSymbol ? scene.nodes.find((item) => item.symbol === scene.selectedSymbol) : undefined
  if (!ghost || !node) return
  const { accent } = scene.palette
  const sin = Math.sin(scene.camera.pitch)
  const r = ballRadius(node.bulk, scene.zoom, scene.extent)
  const [gx, gy] = project(ghost.at[0], ghost.at[1], ground(ghost.at[0], ghost.at[1]))
  const [bx, by] = project(node.x, node.y, ground(node.x, node.y))
  const from: AtlasPoint = [gx, gy - r * sin]
  const to: AtlasPoint = [bx, by - r * sin]
  context.setLineDash([3, 3])
  context.beginPath()
  context.arc(from[0], from[1], Math.max(r, 4), 0, Math.PI * 2)
  context.strokeStyle = rgba(accent, 0.95)
  context.lineWidth = 1.3
  context.stroke()
  context.setLineDash([])
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy)
  if (length > Math.max(r, 4) * 2 + 8) {
    const ux = dx / length
    const uy = dy / length
    const start: AtlasPoint = [from[0] + ux * Math.max(r, 4), from[1] + uy * Math.max(r, 4)]
    const tip: AtlasPoint = [to[0] - ux * (r + 2), to[1] - uy * (r + 2)]
    context.beginPath()
    context.moveTo(start[0], start[1])
    context.lineTo(tip[0] - ux * 6, tip[1] - uy * 6)
    context.strokeStyle = rgba(accent, 0.95)
    context.lineWidth = 2
    context.stroke()
    const [a, b, c] = arrowHead(tip, ux, uy, 8)
    context.beginPath()
    context.moveTo(a[0], a[1])
    context.lineTo(b[0], b[1])
    context.lineTo(c[0], c[1])
    context.closePath()
    context.fillStyle = rgba(accent, 0.95)
    context.fill()
  }
  context.font = `500 11px ${SANS}`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineWidth = 3.5
  context.strokeStyle = rgba(scene.palette.bg, 0.92)
  context.strokeText(ghost.label, from[0], from[1] + Math.max(r, 4) + 10)
  context.fillStyle = rgba(accent, 1)
  context.fillText(ghost.label, from[0], from[1] + Math.max(r, 4) + 10)
}

/** The selection lasso, in screen space. */
function drawLasso(context: CanvasRenderingContext2D, scene: Scene, overlay: Overlay) {
  const lasso = overlay.lasso
  if (!lasso || lasso.length < 2) return
  context.beginPath()
  lasso.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.closePath()
  context.fillStyle = rgba(scene.palette.accent, 0.08)
  context.fill()
  context.setLineDash([5, 4])
  context.strokeStyle = rgba(scene.palette.accent, 0.9)
  context.lineWidth = 1.4
  context.stroke()
  context.setLineDash([])
}

function drawGrid(
  context: CanvasRenderingContext2D,
  scene: Scene,
  project: (x: number, y: number, z?: number) => AtlasPoint,
  ground: (x: number, y: number) => number,
) {
  // A light grid on the ground that bends into the wells; flat when the map has none.
  const { camera, palette } = scene
  const raw = 44 / camera.k
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * power).find((value) => value >= raw) ?? raw
  // Draw the ground across the viewport, independently of the atlas footprint.
  // Overscan covers line ends and the vertical displacement of tilted wells.
  const visible = visibleBounds(camera, scene.viewport)
  const relief = (scene.sheet?.depth ?? 0) * Math.abs(Math.tan(camera.pitch))
  const bounds = {
    x0: visible.x0 - step,
    x1: visible.x1 + step,
    y0: visible.y0 - step,
    y1: visible.y1 + step + relief,
  }
  // Flat ground needs only the ends of each line; a sheet with wells is sampled along it.
  const samples = (from: number, to: number) => {
    const every = scene.sheet ? step / 6 : to - from
    const values: number[] = []
    for (let value = from; value < to; value += every) values.push(value)
    values.push(to)
    return values
  }
  context.beginPath()
  for (let x = Math.ceil(bounds.x0 / step) * step; x <= bounds.x1; x += step) {
    samples(bounds.y0, bounds.y1).forEach((y, index) => {
      const [px, py] = project(x, y, ground(x, y))
      if (index === 0) context.moveTo(px, py)
      else context.lineTo(px, py)
    })
  }
  for (let y = Math.ceil(bounds.y0 / step) * step; y <= bounds.y1; y += step) {
    samples(bounds.x0, bounds.x1).forEach((x, index) => {
      const [px, py] = project(x, y, ground(x, y))
      if (index === 0) context.moveTo(px, py)
      else context.lineTo(px, py)
    })
  }
  context.strokeStyle = rgba(palette.muted, palette.dark ? 0.16 : 0.13)
  context.lineWidth = 0.8
  context.stroke()
}

function drawTerritories(
  context: CanvasRenderingContext2D,
  scene: Scene,
  project: (x: number, y: number, z?: number) => AtlasPoint,
  ground: (x: number, y: number) => number,
  ratio: number,
): Map<string, Path2D> {
  const { viewport, palette } = scene
  layer ??= document.createElement('canvas')
  const width = Math.round(viewport.width * ratio)
  const height = Math.round(viewport.height * ratio)
  if (layer.width !== width || layer.height !== height) {
    layer.width = width
    layer.height = height
  }
  const paint = layer.getContext('2d')
  if (!paint) return new Map()
  paint.setTransform(ratio, 0, 0, ratio, 0, 0)
  paint.clearRect(0, 0, viewport.width, viewport.height)
  paint.lineJoin = 'round'
  paint.lineCap = 'round'
  const focus = scene.selectedZone ?? scene.hoverZone ?? scene.halo?.zoneId ?? null
  // A selected or searched region stands out more than one under the pointer.
  const lift = scene.selectedZone !== null || (scene.halo && focus === scene.halo.zoneId) ? 1.8 : 1.4
  const emphasis = (zoneId: string) => (focus === null ? 1 : zoneId === focus ? lift : 0.32)
  const paths = new Map<string, Path2D>()
  for (const zone of scene.zones) {
    const path = new Path2D()
    for (const ring of zoneRings(zone)) {
      ring.forEach(([x, y], index) => {
        const [px, py] = project(x, y, ground(x, y))
        if (index === 0) path.moveTo(px, py)
        else path.lineTo(px, py)
      })
      path.closePath()
    }
    paths.set(zone.zoneId, path)
  }
  // 1. the regions, tinted; colours are mixed with the paper so an overlap reads as both
  for (const zone of scene.zones) {
    const path = paths.get(zone.zoneId)
    if (!path) continue
    paint.fillStyle = rgba(zoneColor(scene.hues.get(zone.zoneId) ?? 200, palette.dark), (palette.dark ? 0.2 : 0.17) * 1.35 * emphasis(zone.zoneId))
    paint.fill(path, 'evenodd')
  }
  // 2. borders in the paper's colour, only where they cross a tinted area
  paint.globalCompositeOperation = 'source-atop'
  paint.strokeStyle = rgba(palette.bg, 0.95)
  paint.lineWidth = 2.6
  for (const path of paths.values()) paint.stroke(path)
  // 3. the coastline, only outside every region
  paint.globalCompositeOperation = 'destination-over'
  paint.strokeStyle = rgba(palette.muted, 0.45)
  paint.lineWidth = 1.1
  for (const path of paths.values()) paint.stroke(path)
  paint.globalCompositeOperation = 'source-over'
  // 4. the region in focus, outlined
  const focused = focus !== null ? paths.get(focus) : undefined
  if (focused) {
    paint.strokeStyle = rgba(mix(zoneColor(scene.hues.get(focus as string) ?? 200, palette.dark), palette.dark ? '#ffffff' : '#000000', 0.2), 0.95)
    paint.lineWidth = 2
    paint.stroke(focused)
  }
  context.save()
  context.setTransform(1, 0, 0, 1, 0, 0)
  // a searched company off the map keeps its region bright: the region is the answer
  context.globalAlpha = scene.selectedSymbol !== null && !scene.halo ? 0.55 : 1
  context.drawImage(layer, 0, 0)
  context.restore()
  return paths
}

/** Signed out: a searched company's whole region, outlined in the accent with a soft pulse. */
function drawHalo(context: CanvasRenderingContext2D, scene: Scene, paths: ReadonlyMap<string, Path2D>) {
  const halo = scene.halo
  const path = halo ? paths.get(halo.zoneId) : undefined
  if (!halo || !path) return
  const { accent } = scene.palette
  context.save()
  context.lineJoin = 'round'
  context.fillStyle = rgba(accent, 0.05 + 0.07 * halo.pulse)
  context.fill(path, 'evenodd')
  context.strokeStyle = rgba(accent, 0.14 + 0.16 * halo.pulse)
  context.lineWidth = 6 + 10 * halo.pulse
  context.stroke(path)
  context.strokeStyle = rgba(accent, 0.9)
  context.lineWidth = 1.8
  context.stroke(path)
  context.restore()
}

/** The levels of the last zones drawn: computed once per overview, not per frame. */
let levelsFor: { zones: readonly AtlasZone[]; levels: Map<string, number[]> } | null = null

/**
 * Signed out: the real density of each region's companies, as soft patches clipped to the region. Each
 * square of the backend's quadtree is a gaussian splat in the region's own hue, as strong as its band over
 * its area; splats add up, so the squares read as one continuous heat with no edge or corner. Only the
 * band is known, never a place.
 */
function drawDensity(context: CanvasRenderingContext2D, scene: Scene, project: Project, ground: (x: number, y: number) => number, paths: ReadonlyMap<string, Path2D>) {
  const density = scene.density
  if (!density) return
  if (levelsFor?.zones !== scene.zones) levelsFor = { zones: scene.zones, levels: densityLevels(scene.zones) }
  const levels = levelsFor.levels
  const { palette, viewport } = scene
  const ink = palette.dark ? '#f1f4f9' : '#1b2338'
  const focus = scene.selectedZone ?? scene.hoverZone ?? scene.halo?.zoneId ?? null
  for (const zone of scene.zones) {
    const path = paths.get(zone.zoneId)
    if (!path || !zone.density.length) continue
    const tint = mix(zoneColor(scene.hues.get(zone.zoneId) ?? 200, palette.dark), ink, palette.dark ? 0.22 : 0.42)
    const step = focus === null || focus === zone.zoneId ? 1 : 0.45
    context.save()
    context.clip(path, 'evenodd')
    // largest first, so the densest small patches sit on top
    const order = zone.density.map((square, index) => ({ square, index })).sort((a, b) => b.square.side - a.square.side)
    for (const { square, index } of order) {
      const half = square.side / 2
      // on the same sunken ground as the outline it is clipped to, so a patch sits where its companies are
      const z = ground(square.x, square.y)
      const [cx, cy] = project(square.x, square.y, z)
      const [ax] = project(square.x - half, square.y, z)
      const [, by] = project(square.x, square.y - half, z)
      const rx = Math.abs(cx - ax)
      const ry = Math.max(1, Math.abs(cy - by))
      const reach = rx * 1.55
      if (cx + reach < 0 || cy + reach < 0 || cx - reach > viewport.width || cy - reach > viewport.height) continue
      const level = levels.get(zone.zoneId)?.[index] ?? 0.5
      const hovered = density.hover?.zoneId === zone.zoneId && density.hover.index === index
      const peak = ((palette.dark ? 0.2 : 0.15) + level * (palette.dark ? 0.4 : 0.36)) * step * (hovered ? 1.55 : 1)
      context.save()
      context.translate(cx, cy)
      context.scale(1, ry / rx)
      const splat = context.createRadialGradient(0, 0, 0, 0, 0, reach)
      splat.addColorStop(0, rgba(tint, peak))
      splat.addColorStop(0.35, rgba(tint, peak * 0.72))
      splat.addColorStop(0.7, rgba(tint, peak * 0.24))
      splat.addColorStop(1, rgba(tint, 0))
      context.fillStyle = splat
      context.fillRect(-reach, -reach, reach * 2, reach * 2)
      context.restore()
    }
    context.restore()
  }
}

/** Signed out: dashed strands from the selected company's region edge to the regions its ties land in, as wide as each share. */
function drawGhostStrands(context: CanvasRenderingContext2D, scene: Scene, project: Project): Pill[] {
  const pills: Pill[] = []
  const strands = scene.ghostStrands ?? []
  if (!strands.length) return pills
  const zonesById = new Map(scene.zones.map((zone) => [zone.zoneId, zone]))
  const { accent } = scene.palette
  context.save()
  context.lineCap = 'round'
  context.setLineDash(WITHHELD_DASH)
  for (const strand of strands) {
    const [ax, ay] = project(strand.from[0], strand.from[1])
    const [bx, by] = project(strand.to[0], strand.to[1])
    const gradient = context.createLinearGradient(ax, ay, bx, by)
    gradient.addColorStop(0, rgba(accent, 0.85))
    gradient.addColorStop(1, rgba(accent, 0.3))
    context.beginPath()
    context.moveTo(ax, ay)
    context.quadraticCurveTo((ax + bx) / 2 - (by - ay) * 0.12, (ay + by) / 2 + (bx - ax) * 0.12, bx, by)
    context.strokeStyle = gradient
    context.lineWidth = 1 + 6 * strand.share
    context.stroke()
    const at: AtlasPoint = [ax + (bx - ax) * 0.62 - (by - ay) * 0.06, ay + (by - ay) * 0.62 + (bx - ax) * 0.06]
    const label = zonesById.get(strand.zoneId)?.label.replace(/_/g, ' ') ?? strand.zoneId
    pills.push({ at, text: `${label} · ${Math.round(strand.share * 100)}%`, tries: [at] })
  }
  context.restore()
  return pills
}

/** How far the reveal has condensed the patches into balls, 0 (all patches) to 1 (all balls); 1 with no reveal. */
function condensed(scene: Scene): number {
  const t = scene.reveal?.t
  if (t === undefined || t >= 1) return 1
  const x = Math.max(0, Math.min(1, t / 0.55))
  return 1 - (1 - x) ** 3
}

/**
 * Back from sign-up: the density the reader saw signed out, now drawn from the real companies on screen,
 * condenses into their balls (each soft patch shrinks onto its ball as the ball grows), then the selected
 * company's ties draw out (`tieProgress`). Reduced motion never starts it.
 */
function drawCondense(context: CanvasRenderingContext2D, scene: Scene, project: Project, ground: Ground, paths: ReadonlyMap<string, Path2D>) {
  const done = condensed(scene)
  if (done >= 1) return
  const { palette, viewport, camera } = scene
  const ink = palette.dark ? '#f1f4f9' : '#1b2338'
  const sin = Math.sin(camera.pitch)
  const byZone = new Map<string, AtlasNode[]>()
  for (const node of scene.nodes) byZone.set(node.zoneId, [...(byZone.get(node.zoneId) ?? []), node])
  for (const [zoneId, nodes] of byZone) {
    const path = paths.get(zoneId)
    const tint = mix(zoneColor(scene.hues.get(zoneId) ?? 200, palette.dark), ink, palette.dark ? 0.22 : 0.42)
    context.save()
    if (path) context.clip(path, 'evenodd')
    for (const node of nodes) {
      const r = ballRadius(node.bulk, scene.zoom, scene.extent)
      const [gx, gy] = project(node.x, node.y, ground(node.x, node.y))
      const [x, y] = [gx, gy - r * sin * done]
      const reach = r + Math.max(26, r * 4) * (1 - done)
      if (x + reach < 0 || y + reach < 0 || x - reach > viewport.width || y - reach > viewport.height) continue
      const peak = (palette.dark ? 0.34 : 0.28) * (1 - done)
      const splat = context.createRadialGradient(x, y, 0, x, y, reach)
      splat.addColorStop(0, rgba(tint, peak))
      splat.addColorStop(0.4, rgba(tint, peak * 0.6))
      splat.addColorStop(1, rgba(tint, 0))
      context.fillStyle = splat
      context.fillRect(x - reach, y - reach, reach * 2, reach * 2)
    }
    context.restore()
  }
}

/** How far the ties of the company in focus are drawn out: all of them, unless the reveal is still drawing them. */
function tieProgress(scene: Scene): number {
  const t = scene.reveal?.t
  return t === undefined || t >= 1 ? 1 : Math.max(0, Math.min(1, (t - 0.55) / 0.45))
}

type Pill = { at: AtlasPoint; text: string; color?: string; strong?: boolean; tries?: AtlasPoint[] }

function drawBundles(
  context: CanvasRenderingContext2D,
  scene: Scene,
  project: (x: number, y: number, z?: number) => AtlasPoint,
  ground: (x: number, y: number) => number,
  shown: ReadonlyMap<string, AtlasNode>,
  focusZone: string | null,
): Pill[] {
  const { palette, viewport } = scene
  const zonesById = new Map(scene.zones.map((zone) => [zone.zoneId, zone]))
  const picked = scene.selectedZone !== null
  // A region in focus shows its own bundles; otherwise the strongest-links layer, when on, shows the week's.
  const linking = focusZone === null && (scene.strongLinks?.length ?? 0) > 0
  const involved = new Set(focusZone ? focusBundles(scene.bundles, focusZone, picked ? 5 : 3) : linking ? scene.strongLinks : [])
  const pills: Pill[] = []
  const onScreen = ([x, y]: AtlasPoint) => x > 60 && x < viewport.width - 70 && y > 70 && y < viewport.height - 60
  const anchorOf = (zoneId: string): AtlasPoint | null => {
    const zone = zonesById.get(zoneId)
    return zone && zone.x !== null && zone.y !== null ? [zone.x, zone.y] : null
  }
  const otherOf = (bundle: AtlasBundle) => (bundle.zoneA === focusZone ? bundle.zoneB : bundle.zoneA)
  // Without a focus, a link reads from one region to the other; its count sits half way.
  const endsOf = (bundle: AtlasBundle): [string, string] => (linking ? [bundle.zoneA, bundle.zoneB] : [focusZone as string, otherOf(bundle)])
  const linkPill = (bundle: AtlasBundle, at: AtlasPoint): Pill => ({
    at,
    text: bundle.meanCorrelation === null ? `${bundle.tieCount} ties` : `${bundle.tieCount} ties · ${bundle.meanCorrelation.toFixed(2)}`,
    tries: [at],
  })

  if (!scene.signedIn) {
    // Signed out: how many ties join a region in focus to its closest regions, never the ties themselves.
    for (const bundle of involved) {
      const [nearId, other] = endsOf(bundle)
      const near = anchorOf(nearId)
      const far = anchorOf(other)
      const nearZone = zonesById.get(nearId)
      const farZone = zonesById.get(other)
      if (!near || !far || !nearZone || !farZone) continue
      // edge to edge, so the line never runs through a region's name
      const from = regionEdge(nearZone, far) ?? near
      const to = regionEdge(farZone, near) ?? far
      const [ax, ay] = project(from[0], from[1])
      const [bx, by] = project(to[0], to[1])
      context.setLineDash(WITHHELD_DASH)
      context.beginPath()
      context.moveTo(ax, ay)
      context.lineTo(bx, by)
      context.strokeStyle = rgba(palette.accent, 0.6)
      context.lineWidth = 1.4
      context.stroke()
      context.setLineDash([])
      if (linking) pills.push(linkPill(bundle, [ax + (bx - ax) * 0.5, ay + (by - ay) * 0.5]))
      else pills.push({ at: [ax + (bx - ax) * 0.7, ay + (by - ay) * 0.7], text: `${zonesById.get(other)?.label ?? other} · ${bundle.tieCount} ties` })
    }
    return pills
  }

  const positions = new Map([...shown.values()].map((node) => [node.symbol, node]))
  const focusMax = Math.max(1, ...[...involved].map((bundle) => bundle.tieCount))
  const keepMax = Math.max(1, ...scene.bundles.filter((bundle) => bundle.structural).map((bundle) => bundle.tieCount))
  context.lineCap = 'round'
  for (const bundle of scene.bundles) {
    const isInvolved = involved.has(bundle)
    if (focusZone !== null && (bundle.zoneA === focusZone || bundle.zoneB === focusZone) && !isInvolved) continue
    if (!bundle.structural && !isInvolved) continue
    if (picked && !isInvolved) continue
    // More strands for more ties, so a thicker bundle really means more ties.
    const count = isInvolved ? Math.max(3, Math.round((40 * bundle.tieCount) / focusMax)) : Math.max(2, Math.round((12 * bundle.tieCount) / keepMax))
    const strands = bundleStrands({ ...bundle, ties: bundle.ties.slice(0, count) }, positions, isInvolved ? 0.88 : 0.75)
    const alpha = isInvolved ? 0.5 : focusZone !== null ? 0.07 : 0.2
    for (const strand of strands) {
      const strength = Math.max(0.15, Math.min(1, ((strand.correlation ?? scene.baseline + 0.25) - scene.baseline) / 0.5))
      const [ax, ay] = project(strand.from[0], strand.from[1], ground(strand.from[0], strand.from[1]))
      const [bx, by] = project(strand.to[0], strand.to[1], ground(strand.to[0], strand.to[1]))
      const [c1x, c1y] = project(strand.c1[0], strand.c1[1])
      const [c2x, c2y] = project(strand.c2[0], strand.c2[1])
      context.beginPath()
      context.moveTo(ax, ay)
      context.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by)
      context.strokeStyle = rgba(isInvolved ? palette.accent : palette.text, alpha * (0.35 + 0.65 * strength))
      context.lineWidth = (isInvolved ? 0.6 : 0.4) + 1.6 * strength
      context.stroke()
    }
    if (isInvolved) {
      // The count, where the bundle reaches the other region; with its name when that region is off screen.
      // With the strongest-links layer, half way, with the average correlation.
      const [nearId, other] = endsOf(bundle)
      const near = anchorOf(nearId)
      const far = anchorOf(other)
      if (!near || !far) continue
      const at = (t: number) => project(near[0] + (far[0] - near[0]) * t, near[1] + (far[1] - near[1]) * t)
      if (linking) {
        pills.push(linkPill(bundle, at(0.5)))
        continue
      }
      let t = 0.82
      let point = at(t)
      while (!onScreen(point) && t > 0.2) {
        t -= 0.04
        point = at(t)
      }
      const seen = onScreen(project(far[0], far[1]))
      pills.push({ at: point, text: seen ? `${bundle.tieCount} ties` : `${zonesById.get(other)?.label ?? other} · ${bundle.tieCount} ties` })
    }
  }
  return pills
}

function drawRelatedTies(
  context: CanvasRenderingContext2D,
  scene: Scene,
  project: (x: number, y: number, z?: number) => AtlasPoint,
  ground: (x: number, y: number) => number,
  shown: ReadonlyMap<string, AtlasNode>,
) {
  // The company in focus: straight lines to every tie of it on the map that the lines above did not draw.
  const center = shown.get(scene.selectedSymbol ?? scene.hoverSymbol ?? '')
  if (!center) return
  const drawn = new Set(scene.lines.map((line) => edgeKey(line.source, line.target)))
  const [cx, cy] = project(center.x, center.y, ground(center.x, center.y))
  for (const symbol of scene.related) {
    if (symbol === center.symbol || drawn.has(edgeKey(symbol, center.symbol))) continue
    const other = shown.get(symbol)
    if (!other) continue
    const [ox, oy] = project(other.x, other.y, ground(other.x, other.y))
    const progress = tieProgress(scene)
    context.beginPath()
    context.moveTo(cx, cy)
    context.lineTo(cx + (ox - cx) * progress, cy + (oy - cy) * progress)
    context.strokeStyle = rgba(scene.palette.accent, 0.7)
    context.lineWidth = 1.3
    context.stroke()
  }
}

function drawBalls(
  context: CanvasRenderingContext2D,
  scene: Scene,
  project: (x: number, y: number, z?: number) => AtlasPoint,
  ground: (x: number, y: number) => number,
): Rect[] {
  const { palette, camera, viewport, zoom } = scene
  const focusing = scene.selectedSymbol !== null || scene.hoverSymbol !== null
  const overlay = scene.overlay ?? NO_OVERLAY
  const node = mix(palette.muted, palette.bg, palette.dark ? 0.1 : 0.12)
  const sin = Math.sin(camera.pitch)
  const placedBalls = new Map<string, { x: number; y: number; r: number; alpha: number }>()
  // back from sign-up the balls grow out of the patches
  const grown = condensed(scene)
  if (grown <= 0.02) return drawLabels(context, scene, project, ground, placedBalls)
  // back to front: in a tilted view, farther rows (larger y) first
  const order = [...scene.nodes].sort((a, b) => (sin > 0 ? b.y - a.y : 0) || b.bulk - a.bulk)
  for (const item of order) {
    const r = ballRadius(item.bulk, zoom, scene.extent) * (0.25 + 0.75 * grown)
    const z = ground(item.x, item.y)
    const [gx, gy] = project(item.x, item.y, z)
    // the ball rests in the ground, its centre one radius up
    const [x, y] = [gx, gy - r * sin]
    if (x < -30 || y < -30 || x > viewport.width + 30 || y > viewport.height + 30) continue
    const dimmed = focusing
      ? !scene.related.has(item.symbol) && item.symbol !== scene.selectedSymbol && item.symbol !== scene.hoverSymbol
      : scene.selectedZone !== null && item.zoneId !== scene.selectedZone
    const inTheme = overlay.theme?.has(item.symbol) ?? false
    // a theme is a highlight on top of the map: the rest steps back
    const alpha = (dimmed ? 0.22 : 1) * (overlay.theme && !inTheme && item.symbol !== scene.selectedSymbol ? 0.2 : 1) * grown
    const marked = inTheme || overlay.movers.has(item.symbol)
    placedBalls.set(item.symbol, { x, y, r, alpha })
    if (sin > 0) {
      context.beginPath()
      context.ellipse(gx, gy, r * 0.95, r * 0.95 * Math.max(0.25, Math.cos(camera.pitch)), 0, 0, Math.PI * 2)
      context.fillStyle = `rgba(0, 0, 0, ${(palette.dark ? 0.28 : 0.12) * alpha})`
      context.fill()
    }
    const selected = item.symbol === scene.selectedSymbol
    const base = selected || marked ? palette.accent : item.symbol === scene.hoverSymbol ? mix(node, palette.text, 0.35) : node
    if (item.loner && !selected && !marked) {
      context.beginPath()
      context.arc(x, y, r * 0.85, 0, Math.PI * 2)
      context.fillStyle = rgba(palette.surface, 0.9 * alpha)
      context.fill()
      context.setLineDash([2, 2])
      context.lineWidth = 1.4
      context.strokeStyle = rgba(node, alpha)
      context.stroke()
      context.setLineDash([])
    } else {
      const shade = context.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
      shade.addColorStop(0, rgba(mix(base, '#ffffff', palette.dark ? 0.25 : 0.45), alpha))
      shade.addColorStop(0.6, rgba(base, alpha))
      shade.addColorStop(1, rgba(mix(base, '#000000', 0.28), alpha))
      context.beginPath()
      context.arc(x, y, r, 0, Math.PI * 2)
      context.fillStyle = shade
      context.fill()
      // a company between regions wears a ring split by where its strongest ties are
      const ring = ringShares(item)
      if (overlay.showFidelity && item.fidelity !== null && alpha > 0.3) {
        // red: the flat map had to stretch it; green: placed among its ties
        context.beginPath()
        context.arc(x, y, r + 2, 0, Math.PI * 2)
        context.strokeStyle = rgba(mix(palette.down, palette.up, item.fidelity), 0.9)
        context.lineWidth = 2
        context.stroke()
      } else if (ring.length > 0 && alpha > 0.3 && r > 3) {
        let start = -Math.PI / 2
        for (const { zoneId, share } of ring) {
          const end = start + Math.PI * 2 * share
          context.beginPath()
          context.arc(x, y, r + 2, start + 0.06, end - 0.06)
          context.strokeStyle = rgba(zoneColor(scene.hues.get(zoneId) ?? 200, palette.dark), 0.95 * alpha)
          context.lineWidth = 2.2
          context.stroke()
          start = end
        }
      }
    }
    if (selected || (marked && scene.selectedSymbol === null)) {
      context.lineWidth = 2
      context.strokeStyle = rgba(palette.accent, 0.9 * (selected ? 1 : alpha))
      context.beginPath()
      context.arc(x, y, Math.max(r + 3, 6), 0, Math.PI * 2)
      context.stroke()
    }
    if (overlay.multi.has(item.symbol)) {
      context.setLineDash([3, 2])
      context.lineWidth = 2
      context.strokeStyle = rgba(palette.accent, 0.95)
      context.beginPath()
      context.arc(x, y, Math.max(r + 3.5, 6), 0, Math.PI * 2)
      context.stroke()
      context.setLineDash([])
    }
  }
  return drawLabels(context, scene, project, ground, placedBalls)
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
}

function drawLabels(
  context: CanvasRenderingContext2D,
  scene: Scene,
  project: (x: number, y: number, z?: number) => AtlasPoint,
  ground: (x: number, y: number) => number,
  balls: ReadonlyMap<string, { x: number; y: number; r: number; alpha: number }>,
): Rect[] {
  const { palette, viewport, zoom } = scene
  const placed: Rect[] = [...(scene.avoid ?? [])]
  const halo = (text: string, x: number, y: number, fill: string, alpha: number) => {
    context.lineJoin = 'round'
    context.lineWidth = 3.5
    context.strokeStyle = rgba(palette.bg, 0.92 * alpha)
    context.strokeText(text, x, y)
    context.fillStyle = fill
    context.fillText(text, x, y)
  }
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  const focusing = scene.selectedSymbol !== null
  // Region names: printed-map capitals, larger for larger regions; they step back once a single region fills the view.
  if (scene.showNames && zoom < LEVEL_ZOOM[3] + 2) {
    const zones = [...scene.zones].sort((a, b) => Number(b.zoneId === scene.selectedZone) - Number(a.zoneId === scene.selectedZone) || b.memberCount - a.memberCount)
    for (const zone of zones) {
      // the searched region's name is said by its answer pill, in the same place
      if (zone.x === null || zone.y === null || zone.zoneId === scene.halo?.zoneId) continue
      const [x, y] = project(zone.x, zone.y, ground(zone.x, zone.y))
      const size = zone.memberCount >= 40 ? 13 : 11
      context.font = `600 ${size}px ${SANS}`
      context.letterSpacing = '0.08em'
      const text = zone.label.replace(/_/g, ' ').toUpperCase()
      const width = context.measureText(text).width + 10
      const rect = { x0: x - width / 2, x1: x + width / 2, y0: y - (size + 8) / 2, y1: y + (size + 8) / 2 }
      if (rect.x0 < 4 || rect.x1 > viewport.width - 4 || rect.y0 < 4 || rect.y1 > viewport.height - 8 || placed.some((other) => overlaps(other, rect))) {
        context.letterSpacing = '0px'
        continue
      }
      placed.push(rect)
      const dim = (scene.selectedZone !== null && scene.selectedZone !== zone.zoneId) || focusing
      const alpha = dim ? 0.4 : 1
      const ink = mix(zoneColor(scene.hues.get(zone.zoneId) ?? 200, palette.dark), palette.dark ? '#ebebeb' : '#141414', palette.dark ? 0.35 : 0.45)
      halo(text, x, y, rgba(ink, alpha), alpha)
      context.letterSpacing = '0px'
    }
  }
  // Company names: the selected one and its ties first, then the larger balls.
  const overlay = scene.overlay ?? NO_OVERLAY
  // a theme's members and the movers count as neighbours: their names come first
  const near = (symbol: string) => scene.related.has(symbol) || (overlay.theme?.has(symbol) ?? false) || overlay.movers.has(symbol)
  const candidates = [...balls.entries()].filter(([symbol, ball]) =>
    ball.alpha > 0.5 && (ball.r >= 6.5 || near(symbol) || symbol === scene.selectedSymbol) &&
    (scene.showNames || symbol === scene.selectedSymbol || near(symbol)))
  candidates.sort(([a, ballA], [b, ballB]) =>
    Number(b === scene.selectedSymbol) - Number(a === scene.selectedSymbol) ||
    Number(near(b)) - Number(near(a)) || ballB.r - ballA.r)
  for (const [symbol, ball] of candidates) {
    const size = ball.r > 15 ? 12 : 11
    context.font = `500 ${size}px ${SANS}`
    const width = context.measureText(symbol).width + 6
    const y = ball.y + ball.r + size * 0.8
    const rect = { x0: ball.x - width / 2, x1: ball.x + width / 2, y0: y - size * 0.62, y1: y + size * 0.62 }
    if (placed.some((other) => overlaps(other, rect)) || rect.x0 < 4 || rect.x1 > viewport.width - 4 || rect.y1 > viewport.height - 4) continue
    placed.push(rect)
    const selected = symbol === scene.selectedSymbol
    const alpha = selected ? 1 : 0.84
    halo(symbol, ball.x, y, selected ? rgba(palette.accent, 1) : rgba(palette.text, alpha), alpha)
  }
  return placed
}

function drawPills(context: CanvasRenderingContext2D, scene: Scene, pills: Pill[], placed: Rect[]) {
  // Counts sit around the names, never on them, and inside the view; one with no room is left out.
  // A solid tag with a small radius, as the site draws its other values, never a translucent pill.
  // Its numbers are set in the mono token, as the site sets every other figure.
  const { palette, viewport } = scene
  const sans = `500 11px ${SANS}`
  const mono = `500 11px ${palette.mono ?? 'ui-monospace, monospace'}`
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  for (const { at, text, color, strong, tries } of pills) {
    const runs = text.split(/([-+]?\d[\d.,%]*)/).filter(Boolean).map((part) => ({ part, font: /^[-+]?\d/.test(part) ? mono : sans }))
    const widths = runs.map(({ part, font }) => {
      context.font = font
      return context.measureText(part).width
    })
    const width = widths.reduce((sum, run) => sum + run, 0) + 12
    // a pill on a curve tries points along it first, then steps off it
    const spots: AtlasPoint[] = [...(tries ?? [at]), ...[-24, 24, -48, 48].map((dy): AtlasPoint => [at[0], at[1] + dy])]
    for (const [x, y] of spots) {
      const rect = { x0: x - width / 2, x1: x + width / 2, y0: y - 10, y1: y + 10 }
      if (rect.x0 < 4 || rect.x1 > viewport.width - 4 || rect.y0 < 4 || rect.y1 > viewport.height - 4) continue
      if (placed.some((other) => overlaps(other, rect))) continue
      placed.push(rect)
      context.beginPath()
      context.roundRect(rect.x0, rect.y0, width, 20, 3)
      context.fillStyle = rgba(palette.surface, 1)
      context.fill()
      context.strokeStyle = strong ? rgba(color ?? palette.accent, 0.65) : rgba(palette.muted, 0.22)
      context.lineWidth = 1
      context.stroke()
      context.fillStyle = rgba(color ?? palette.accent, 1)
      let left = rect.x0 + 6
      runs.forEach(({ part, font }, index) => {
        context.font = font
        context.fillText(part, left, y)
        left += widths[index]
      })
      break
    }
  }
  context.textAlign = 'center'
}
