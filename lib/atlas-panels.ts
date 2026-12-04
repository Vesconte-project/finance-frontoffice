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
export type RegionStrip = { by: 'companies' | 'value'; total: number; segments: RegionSegment[] }

/**
 * The region strip: one segment per region with companies, as wide as its share of the week.
 * The map sizes regions by companies, or by market value when Pro draws them by value; the strip
 * follows it, and falls back to companies when a region's value is not served, so no region is
 * drawn as nothing. Largest first, then by name.
 */
export function regionStrip(zones: readonly AtlasZone[], order: 'size' | 'value' = 'size'): RegionStrip {
  const live = zones.filter((zone) => zone.memberCount > 0)
  const byValue = order === 'value' && live.length > 0 && live.every((zone) => zone.totalMarketCap !== null && zone.totalMarketCap > 0)
  const weightOf = (zone: AtlasZone) => (byValue ? zone.totalMarketCap as number : zone.memberCount)
  const total = live.reduce((sum, zone) => sum + weightOf(zone), 0)
  const segments = live
    .map((zone) => ({ zone, weight: weightOf(zone), share: total > 0 ? weightOf(zone) / total : 0 }))
    .sort((a, b) => b.weight - a.weight || a.zone.label.localeCompare(b.zone.label))
  return { by: byValue ? 'value' : 'companies', total, segments }
}

/** Which of the largest segments get their name written inside, by the strip's width in px. */
export function stripLabelLimit(width: number): number {
  if (width < 480) return 0
  if (width < 832) return 6
  return Number.POSITIVE_INFINITY
}

/** One region's line above the strip and in its accessible name: "Fixture Alpha · 64". */
export function regionReading(zone: AtlasZone, by: RegionStrip['by'], cap: string | null): string {
  const name = zone.label.replace(/_/g, ' ')
  return by === 'value' && cap ? `${name} · ${cap}` : `${name} · ${zone.memberCount}`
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
  return contour?.type === 'rings' && contour.coverage > 0 && contour.coverage <= 1 ? contour.coverage : 0.8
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
