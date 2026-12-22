import { SPIRAL, SPIRAL_STEPS } from '../calendar-sky'
import type { InstrumentKind } from './kinds'
import type { Connection } from './view'

/**
 * The instruments tied to one, as a constellation: each a circle whose area is the strength of
 * its tie, packed round the strongest, with its name inside it or under it. Pure geometry on
 * the calendar's own spiral, so the server and the browser draw the same circles.
 */

export type RelatedShape = 'field' | 'band' | 'phone'
const SIZES: Record<RelatedShape, { width: number; height: number; spreadX: number; spreadY: number; most: number; font: number }> = {
  field: { width: 800, height: 330, spreadX: 1.9, spreadY: 1, most: 66, font: 13 },
  band: { width: 640, height: 340, spreadX: 1.6, spreadY: 1, most: 62, font: 13 },
  phone: { width: 326, height: 430, spreadX: 1, spreadY: 1.25, most: 53, font: 12 },
}

export type RelatedNode = { item: Connection; x: number; y: number; r: number; font: number; lines: string[]; /** Under the circle: it is too small to hold its name. */ under: boolean }
export type RelatedField = { width: number; height: number; nodes: RelatedNode[] }

const wide = (text: string, font: number) => text.length * font * 0.54
/** The name on one, two or three lines, split where the longest line is shortest. */
function broken(name: string, lines: number): string[] {
  const words = name.split(' ')
  if (words.length < lines) return words
  if (lines === 1) return [name]
  let best: string[] = [name]
  for (let cut = 1; cut <= words.length - lines + 1; cut += 1) {
    const split = [words.slice(0, cut).join(' '), ...broken(words.slice(cut).join(' '), lines - 1)]
    if (best.length < lines || Math.max(...split.map((line) => line.length)) < Math.max(...best.map((line) => line.length))) best = split
  }
  return best
}
function label(name: string, r: number, font: number): Pick<RelatedNode, 'lines' | 'under'> {
  for (const count of [1, 2, 3]) {
    const lines = broken(name, count)
    // Each line has to fit the circle at its own height.
    if (lines.every((line, index) => {
      const away = (Math.abs(index - (lines.length - 1) / 2) + 0.5) * font * 1.15
      return away < r && wide(line, font) / 2 < Math.sqrt(r * r - away * away) - 3
    })) return { lines, under: false }
  }
  return { lines: name.length > 12 ? broken(name, 2) : [name], under: true }
}

/** What a circle takes with the words under it. */
type Taken = { x: number; y: number; r: number; left: number; right: number; bottom: number }
function meets(a: Taken, b: Taken, gap: number): boolean {
  const apart = a.r + b.r + gap
  if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 < apart * apart) return true
  const words = (one: Taken, other: Taken) => one.bottom > one.y + one.r && one.left < other.x + other.r + gap && one.right > other.x - other.r - gap && one.y + one.r < other.y + other.r + gap && one.bottom > other.y - other.r - gap
  const both = a.bottom > a.y + a.r && b.bottom > b.y + b.r && a.left < b.right + gap && a.right > b.left - gap && a.y + a.r < b.bottom + gap && a.bottom > b.y + b.r - gap
  return words(a, b) || words(b, a) || both
}

export function relatedField(items: readonly Connection[], shape: RelatedShape): RelatedField {
  const { width, height, spreadX, spreadY, most, font } = SIZES[shape]
  const ordered = items.filter((item) => item.tie !== undefined && item.basis.trim() !== '').sort((a, b) => Math.abs(b.tie!) - Math.abs(a.tie!))
  const strongest = Math.abs(ordered[0]?.tie ?? 1), reach = Math.max(width / 2 / spreadX, height / 2 / spreadY) * 1.05
  for (let scale = 1; scale > 0.3; scale *= 0.96) {
    const nodes: RelatedNode[] = [], taken: Taken[] = []
    for (const item of ordered) {
      const r = Math.max(11, most * scale * Math.sqrt(Math.abs(item.tie!) / strongest)), words = label(item.name, r, font)
      const half = words.under ? Math.max(r, Math.max(...words.lines.map((line) => wide(line, font))) / 2) : r
      const tall = words.under ? words.lines.length * font * 1.2 + 5 : 0
      for (let step = 0; step < SPIRAL_STEPS; step += 1) {
        const x = width / 2 + reach * SPIRAL.x[step] * spreadX, y = height / 2 + reach * SPIRAL.y[step] * spreadY
        if (x - half < 2 || x + half > width - 2 || y - r < 2 || y + r + tall > height - 2) continue
        const place: Taken = { x, y, r, left: x - half, right: x + half, bottom: y + r + tall }
        if (taken.some((other) => meets(place, other, 7))) continue
        taken.push(place)
        nodes.push({ item, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), r: Number(r.toFixed(1)), font, ...words })
        break
      }
    }
    if (nodes.length === ordered.length) {
      // Centred on what was drawn, so that no side is left empty.
      const left = Math.min(...taken.map((item) => item.left)), right = Math.max(...taken.map((item) => item.right)), top = Math.min(...taken.map((item) => item.y - item.r)), bottom = Math.max(...taken.map((item) => item.bottom))
      const tall = Math.ceil(bottom - top + 12), dx = (width - left - right) / 2, dy = 6 - top
      return { width, height: tall, nodes: nodes.map((node) => ({ ...node, x: Number((node.x + dx).toFixed(1)), y: Number((node.y + dy).toFixed(1)) })) }
    }
  }
  return { width, height, nodes: [] }
}

/** The kinds shown, strongest first, for the key. */
export const kindsOf = (field: RelatedField): InstrumentKind[] => [...new Set(field.nodes.map((node) => node.item.kind))]
