/**
 * What a ranking page hands to its board (`components/picks/ranking/RankingBoard.tsx`).
 *
 * Pure and free of `server-only`, so both sides can read the types. The server builds it
 * from what the reader may see (`lib/picks-access.ts`): a locked ranking carries its status
 * and nothing else, never a row and never how many rows were withheld.
 */
import type { PickFilters, PickItem } from './picks'
import type { VisiblePicks } from './picks-resolution'
import { PICK_READING_CONTENT, PICK_READING_KEYS, PICK_READING_TO_SLUG, type PickReadingKey } from './picks-content'

/** How many places a ranking names. The rest of the field is only counted. */
export const RANKING_TOP = 25

export type BoardRow = {
  symbol: string
  name: string | null
  score: number
  /** One score per measure of the ranking, in the order the page names them; null when it was not measured. */
  parts: (number | null)[]
}

export type BoardReading =
  | { status: 'locked' }
  | { status: 'failed' }
  | { status: 'empty' }
  | { status: 'ranked'; asOf: string | null; rows: BoardRow[]; filters: PickFilters }

export type RankingBoardData = {
  readings: Record<PickReadingKey, BoardReading>
  /** How many companies each ranking holds: public, and names none. */
  universe: Partial<Record<PickReadingKey, number>>
  /** The snapshot the counts were read from (YYYY-MM-DD). */
  asOf: string | null
}

/** Each measure's own score by its key: a missing part leaves its column empty, never shifts the next one into it. */
export function boardRows(reading: PickReadingKey, items: readonly PickItem[]): BoardRow[] {
  const keys = PICK_READING_CONTENT[reading].measures.map((measure) => measure.key)
  return items.map((item) => {
    const byKey = new Map(item.components.map((component) => [component.key, component]))
    return {
      symbol: item.symbol,
      name: item.name,
      score: item.score,
      parts: keys.map((key) => {
        const part = byKey.get(key)
        return part?.available && part.score !== null ? Math.max(0, Math.min(100, Math.round(part.score))) : null
      }),
    }
  })
}

/** What the page may tell the browser about one ranking: rows only when this reader was given them. */
export function boardReading(result: VisiblePicks): BoardReading {
  if (result.status === 'locked') return { status: 'locked' }
  if (result.status === 'unavailable') return { status: 'failed' }
  if (result.totalRanked === 0) return { status: 'empty' }
  if (result.items.length === 0) return { status: 'locked' }
  return { status: 'ranked', asOf: result.asOf, rows: boardRows(result.reading, result.items), filters: result.filters }
}

/** The ranking a path shows (`/picks/income`), or null for any other page. */
export function readingFromPath(path: string | null): PickReadingKey | null {
  const slug = path?.match(/^\/picks\/([a-z-]+)\/?$/)?.[1]
  return PICK_READING_KEYS.find((key) => PICK_READING_TO_SLUG[key] === slug) ?? null
}

/**
 * The field of dots, one per company in ranking order.
 *
 * `columns` reads top to bottom then left to right, so the first column is the top 25;
 * `rows` reads left to right, for a phone, where the field is a low band.
 */
export type DotLayout = { flow: 'columns' | 'rows'; perLine: number; pitch: number; radius: number }

export const DOT_LAYOUTS = {
  rail: { flow: 'columns', perLine: RANKING_TOP, pitch: 9, radius: 2.6 },
  band: { flow: 'rows', perLine: 60, pitch: 7, radius: 2.1 },
  wideBand: { flow: 'rows', perLine: 75, pitch: 7, radius: 2.1 },
} as const satisfies Record<string, DotLayout>

export type DotLayoutName = keyof typeof DOT_LAYOUTS

/** The field keeps this many lines even when a ranking is short, so switching never changes the size of a dot. */
const MIN_COLUMNS = 23

export function dotBox(layout: DotLayout, count: number): { width: number; height: number } {
  const lines = Math.ceil(count / layout.perLine) * layout.pitch
  const across = layout.perLine * layout.pitch
  return layout.flow === 'columns'
    ? { width: Math.max(MIN_COLUMNS * layout.pitch, lines), height: across }
    : { width: across, height: lines }
}

/** The centre of one company's dot; `index` is its place minus one. */
export function dotAt(layout: DotLayout, index: number): { x: number; y: number } {
  const line = Math.floor(index / layout.perLine) * layout.pitch + layout.pitch / 2
  const along = (index % layout.perLine) * layout.pitch + layout.pitch / 2
  return layout.flow === 'columns' ? { x: line, y: along } : { x: along, y: line }
}
