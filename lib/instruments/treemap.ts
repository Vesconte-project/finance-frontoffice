import type { TreemapGroup, TreemapMember } from './charts'
import { formatInstrumentChange, formatInstrumentValue } from './format'
import { squarify, wrappedLines, type Rect } from './parts'

/** The geometry of `Treemap`: where each group's heading and each member's tile stand, in pixels. */

const PERCENT = { kind: 'percent', part: true } as const
export const HEAD = 24
const LINE = 16

export const weightText = (weight: number) => formatInstrumentValue(weight, PERCENT)
export const changeText = (value: number) => formatInstrumentChange({ value, unit: 'percent' })
/** The return of one member wherever the map writes it, with its period where that is not said beside it, and the day it starts on where it starts early. */
export const returnText = (value: number, late?: string, period?: string) => [period ? `${changeText(value)} ${period}` : changeText(value), late].filter(Boolean).join(', ')
/** Characters of 12 px Plex Mono, with the space between two figures. */
const figures = (texts: readonly string[]) => texts.reduce((sum, text) => sum + text.length * 7.3 + 8, 0)

export type TreemapHead = { figures: readonly string[]; change: string | null; high: number }

/** What a heading leaves under it, at least, for the tiles. */
const UNDER = 20

/**
 * A group's heading: its name, weight and return on one line, without the weight or either
 * where that is too long, and on lines of their own where the group is narrow. Null when not
 * even the name has room.
 */
export function headOf(group: TreemapGroup, period: string | undefined, box: Rect): TreemapHead | null {
  if (group.members[0]?.kind === 'unknown') return null
  const weight = weightText(group.weight), change = period && typeof group.change === 'number' ? changeText(group.change) : null
  const tries = [change ? [weight, change] : [weight], ...(change ? [[change]] : [])], named = group.name.length * 7 + 4
  const beside = tries.find((texts) => figures(texts) < box.width - named - 8)
  if (beside) return box.height > HEAD + UNDER ? { figures: beside, change, high: HEAD } : null
  const longest = Math.max(...group.name.split(' ').map((word) => word.length)) * 7.2
  const lines = wrappedLines(group.name, box.width / 7.2), under = tries.find((texts) => figures(texts) < box.width)
  if (under && longest < box.width && box.height > (lines + 1) * LINE + 6 + UNDER * 2) return { figures: under, change, high: (lines + 1) * LINE + 6 }
  if (named < box.width && box.height > HEAD + UNDER) return { figures: [], change, high: HEAD }
  return longest < box.width && box.height > lines * LINE + 6 + UNDER ? { figures: [], change, high: lines * LINE + 6 } : null
}

export type PlacedTile = { member: TreemapMember; group: TreemapGroup; box: Rect }

/**
 * The map in a box. `gathered` holds the smallest groups as one, two of them and up: the first
 * that leaves every name with room is drawn, and none where they all have it already.
 */
export function treemapLayout(groups: readonly TreemapGroup[], period: string | undefined, width: number, height: number, gathered: readonly TreemapGroup[] = []) {
  const nameless = ({ heads }: ReturnType<typeof place>) => heads.filter(({ group, head }) => !head && group.members[0]?.kind !== 'unknown').length
  let best = place(groups, period, width, height)
  for (const one of gathered) {
    if (nameless(best) === 0) break
    const inside = new Set(one.members.map((member) => member.key))
    const next = place([...groups.filter((group) => !inside.has(group.members[0]?.key)), one].sort((a, b) => b.weight - a.weight), period, width, height)
    if (nameless(next) < nameless(best)) best = next
  }
  return best
}

function place(groups: readonly TreemapGroup[], period: string | undefined, width: number, height: number) {
  const boxes = squarify(groups.map((group) => group.weight), { x: 0, y: 0, width: width + 6, height: height + 6 })
  const heads: { group: TreemapGroup; box: Rect; head: TreemapHead | null }[] = []
  const tiles: PlacedTile[] = []
  groups.forEach((group, index) => {
    // The gap between groups is wider than the one between tiles: it is what parts them.
    const box = { ...boxes[index], width: Math.max(0, boxes[index].width - 6), height: Math.max(0, boxes[index].height - 6) }
    const head = headOf(group, period, box)
    heads.push({ group, box, head })
    const inner = head ? { ...box, y: box.y + head.high, height: box.height - head.high } : box
    squarify(group.members.map((member) => member.weight), inner).forEach((tile, order) => tiles.push({ member: group.members[order], group, box: tile }))
  })
  return { heads, tiles }
}
