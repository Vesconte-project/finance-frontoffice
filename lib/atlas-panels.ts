/**
 * Pure logic for the atlas's region strip, strongest links, region and company panels and the
 * region tooltip (pro-spec §9, prototype v27): only what the payload carries,
 * so a field the tier does not receive leaves its line out. Unit-tested.
 */
import type { AtlasBundle, AtlasContour, AtlasLabelSource, AtlasMembership, AtlasZone } from './atlas-model'
import type { AtlasMove } from './atlas-pro-model'

export const percent = (value: number) => `${Math.round(value * 100)}%`

/**
 * How tightly each region's companies move together, as 1–5 dots: the rank
 * of its cohesion among the regions with more than one company. Regions
 * without a cohesion (signed out) get none.
 */
export function cohesionDots(zones: readonly AtlasZone[]): Map<string, number> {
  const live = zones.filter((zone) => zone.cohesion !== null && zone.memberCount > 1).map((zone) => zone.cohesion as number).sort((a, b) => a - b)
  const dots = new Map<string, number>()
  if (!live.length) return dots
  for (const zone of zones) {
    if (zone.cohesion === null) continue
    const rank = live.filter((value) => value <= (zone.cohesion as number)).length / live.length
    dots.set(zone.zoneId, Math.max(1, Math.ceil(rank * 5)))
  }
  return dots
}

export type RegionChange = { joined: number; left: number }

/** Companies that moved in or out of each region: the flagged moves of a movement answer. */
export function regionChanges(moves: readonly AtlasMove[]): Map<string, RegionChange> {
  const changes = new Map<string, RegionChange>()
  const at = (zoneId: string) => changes.get(zoneId) ?? changes.set(zoneId, { joined: 0, left: 0 }).get(zoneId) as RegionChange
  for (const move of moves) {
    if (!move.flow || move.fromZoneId === move.toZoneId) continue
    at(move.toZoneId).joined += 1
    at(move.fromZoneId).left += 1
  }
  return changes
}

export type RegionSegment = { zone: AtlasZone; weight: number; share: number }

/**
 * What the region strip's widths measure: companies, market value, how tightly the region moves together
 * (its cohesion) or, for Pro, how many companies moved in or out over six months.
 */
export type StripMeasure = 'companies' | 'value' | 'cohesion' | 'changed'
export type RegionStrip = { by: StripMeasure; total: number; segments: RegionSegment[] }

/** "N regions · by …" at rest, and the Size by control's labels. */
export const STRIP_MEASURE_LABEL: Record<StripMeasure, string> = {
  companies: 'Companies',
  value: 'Value',
  cohesion: 'Moves together',
  changed: 'Changed',
}

/** The same measures in a sentence: "3 regions · by market value", "Regions, sized by moves together". */
export const STRIP_MEASURE_NAME: Record<StripMeasure, string> = {
  companies: 'companies',
  value: 'market value',
  cohesion: 'moves together',
  changed: 'changes',
}

const changeOf = (change: RegionChange | undefined) => (change ? change.joined + change.left : 0)

/**
 * The region strip: one segment per region with companies, as wide as its share of the measure chosen,
 * largest first, then by companies and name. A measure the payload does not carry for the week falls back
 * to companies, so no strip is drawn from nothing: value needs every region's value, moves together
 * at least one cohesion, changed the six-month moves. A region the measure gives nothing (no cohesion,
 * no move) keeps a segment at the end.
 */
export function regionStrip(zones: readonly AtlasZone[], by: StripMeasure = 'companies', changes: ReadonlyMap<string, RegionChange> | null = null): RegionStrip {
  const live = zones.filter((zone) => zone.memberCount > 0)
  const served: Record<StripMeasure, boolean> = {
    companies: true,
    value: live.length > 0 && live.every((zone) => zone.totalMarketCap !== null && zone.totalMarketCap > 0),
    cohesion: live.some((zone) => zone.cohesion !== null && zone.cohesion > 0),
    changed: changes !== null,
  }
  const measure: StripMeasure = served[by] ? by : 'companies'
  const weightOf = (zone: AtlasZone): number => {
    if (measure === 'value') return zone.totalMarketCap as number
    if (measure === 'cohesion') return Math.max(0, zone.cohesion ?? 0)
    if (measure === 'changed') return changeOf(changes?.get(zone.zoneId))
    return zone.memberCount
  }
  const total = live.reduce((sum, zone) => sum + weightOf(zone), 0)
  const segments = live
    .map((zone) => ({ zone, weight: weightOf(zone), share: total > 0 ? weightOf(zone) / total : 0 }))
    .sort((a, b) => b.weight - a.weight || b.zone.memberCount - a.zone.memberCount || a.zone.label.localeCompare(b.zone.label))
  return { by: measure, total, segments }
}

/**
 * The Size by choices a reader has: companies always; value and moves together when the week carries them;
 * changed for every signed-in reader, locked unless Pro. Signed out that is companies alone, so no control
 * is drawn (FV-29: a control with one option does not render).
 */
export function stripMeasures(zones: readonly AtlasZone[], { signedIn }: { signedIn: boolean }): StripMeasure[] {
  const live = zones.filter((zone) => zone.memberCount > 0)
  const measures: StripMeasure[] = ['companies']
  if (live.length && live.every((zone) => zone.totalMarketCap !== null && zone.totalMarketCap > 0)) measures.push('value')
  if (live.some((zone) => zone.cohesion !== null && zone.cohesion > 0)) measures.push('cohesion')
  if (signedIn && measures.length > 1) measures.push('changed')
  return measures
}

/** A segment is never narrower than this, in px: a finger and a pointer can still find it. */
export const STRIP_MIN_SEGMENT = 24

/** What the strip shows at a width: a way back when opened into its smaller regions, the regions, and the rest merged as "+N". */
export type StripWindow = { back: boolean; shown: RegionSegment[]; rest: RegionSegment[] }

/** The way back from the opened "+N" is this wide, in px. */
export const STRIP_BACK_WIDTH = 32

/**
 * Fits the strip into its width: a region keeps its own segment only while its share of the width is at
 * least `STRIP_MIN_SEGMENT`; the smaller ones merge into one "+N" segment at the end. Opening it (`offset`,
 * the first region it holds) shows those regions behind a way back, each at least that wide, and again
 * merges what does not fit. Before the bar is measured (`width` 0) every region is shown.
 */
export function stripWindow(segments: readonly RegionSegment[], width: number, offset = 0, gap = 1): StripWindow {
  const start = Math.max(0, Math.min(Math.floor(offset), segments.length - 1))
  const pool = segments.slice(start)
  const back = start > 0
  if (!(width > 0) || pool.length <= 1) return { back, shown: pool, rest: [] }
  const room = (tiles: number) => width - (back ? STRIP_BACK_WIDTH + gap : 0) - (tiles - 1) * gap
  // opened, the merged regions are shown at the least width each, as many as fit
  if (back) {
    const slots = Math.floor((room(1) + gap) / (STRIP_MIN_SEGMENT + gap))
    if (pool.length <= slots) return { back, shown: pool, rest: [] }
    const keep = Math.max(1, slots - 1)
    return { back, shown: pool.slice(0, keep), rest: pool.slice(keep) }
  }
  const total = pool.reduce((sum, segment) => sum + segment.weight, 0)
  const shareOf = (segment: RegionSegment) => (total > 0 ? segment.weight / total : 1 / pool.length)
  // every region fits at its own share
  if (pool.every((segment) => shareOf(segment) * room(pool.length) >= STRIP_MIN_SEGMENT)) return { back, shown: pool, rest: [] }
  // else the most regions that do, with one tile left for the rest (at least the largest, and always room for the tiles)
  let keep = 1
  while (
    keep + 1 < pool.length
    && shareOf(pool[keep]) * room(keep + 2) >= STRIP_MIN_SEGMENT
    && (keep + 2) * STRIP_MIN_SEGMENT <= room(keep + 2)
  ) keep += 1
  return { back, shown: pool.slice(0, keep), rest: pool.slice(keep) }
}

/** Which segments get their name written inside, by the strip's width in px: wherever it fits, once the strip is not phone-narrow. */
export function stripLabelLimit(width: number): number {
  return width < 480 ? 0 : Number.POSITIVE_INFINITY
}

/** One region's line above the strip: its name and the value the strip is sized by ("Fixture Alpha · 64"). */
export function regionReading(zone: AtlasZone, by: StripMeasure, cap: string | null, change: RegionChange | null = null): string {
  const name = zone.label.replace(/_/g, ' ')
  if (by === 'value' && cap) return `${name} · ${cap}`
  if (by === 'cohesion') return zone.cohesion !== null ? `${name} · ${zone.cohesion.toFixed(2)}` : `${name} · not measured`
  if (by === 'changed') return `${name} · +${change?.joined ?? 0} −${change?.left ?? 0}`
  return `${name} · ${zone.memberCount}`
}

/** The "+N" segment's line: how many regions it holds and how many companies they hold. */
export function mergedReading(rest: readonly RegionSegment[]): string {
  const companies = rest.reduce((sum, segment) => sum + segment.zone.memberCount, 0)
  return `${rest.length} more regions · ${companies} ${companies === 1 ? 'company' : 'companies'}`
}

/** The strongest links: the region pairs with the most strong ties between them. */
export function topLinks(bundles: readonly AtlasBundle[], limit = 15): AtlasBundle[] {
  return [...bundles]
    .filter((bundle) => bundle.tieCount > 0 && bundle.zoneA !== bundle.zoneB)
    .sort((a, b) => b.tieCount - a.tieCount || (a.zoneA + a.zoneB).localeCompare(b.zoneA + b.zoneB))
    .slice(0, limit)
}

/** "38 ties · 0.31", or only the count when the average is not served (signed out). */
export function linkText(tieCount: number, meanCorrelation: number | null): string {
  return meanCorrelation === null ? `${tieCount} ties` : `${tieCount} ties · ${meanCorrelation.toFixed(2)}`
}

/** The region panel's naming note, when the source and its share are known. */
export function namingNote(source: AtlasLabelSource | null, label: string, support: number | null): string | null {
  if (!source || support === null) return null
  return `Named after the ${source} "${label.replace(/_/g, ' ')}", which ${percent(support)} of its companies share. The name is a guide; the region itself comes from prices.`
}

/** The v18 tooltip line on a region: what its name comes from. */
export function nameSourceLine(source: AtlasLabelSource | null, support: number | null): string | null {
  return source && support !== null ? `Named after the ${source} most of them share (${percent(support)})` : null
}

/** How much of a region's weight its outline holds (80% unless the contour says). */
export function coverageOf(contour: AtlasContour | null): number {
  return contour && contour.coverage > 0 && contour.coverage <= 1 ? contour.coverage : 0.8
}

/** A company between regions: more than one region, and at least 15% of its ties outside the main one. */
export function betweenRegions(memberships: readonly AtlasMembership[]): boolean {
  const [main] = memberships
  return memberships.length > 1 && main !== undefined && 1 - main.share >= 0.15
}

/** "Moves with others": its reach against the strongest company on the map, as a percentage. */
export function movesWithOthers(reach: number | null, maxReach: number | null): string | null {
  if (reach === null || maxReach === null || maxReach <= 0) return null
  return percent(Math.max(0, Math.min(1, reach / maxReach)))
}
