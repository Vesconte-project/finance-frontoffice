/**
 * The atlas for a reader without an account (FV-30): the real map with its depth
 * withheld. Past level 1 the map shows fog, banded counts of the companies it does
 * not name; a searched company answers with its region; sign-up carries the view
 * back. Pure and unit-tested in `tests/atlas.test.ts`.
 *
 * Nothing here asks for what is locked: the fog and the region panel come from the
 * overview already on the page, never from a deeper level, an area or `/zones`.
 */
import { fogBand, atlasSymbol, atlasZoneId, type AtlasFog, type AtlasMembership, type AtlasOverview, type AtlasPoint, type AtlasZone, type AtlasZonePanel } from './atlas-model'
import { LEVEL_ZOOM, insideContour } from './atlas-view'
import { ATLAS_ROUTE } from './atlas-ticker-pick'

// ------------------------------------------------------------ the view carried through sign-up

/** What the reader was looking at, carried through sign-up so the atlas reopens on it. */
export type AtlasView = { company?: string | null; zone?: string | null }

/** The atlas with a view to reopen: `?c=` a company, else `?z=` a region (read back by `readAtlasView`). */
export function atlasViewPath(view: AtlasView = {}): string {
  const params = new URLSearchParams()
  const company = atlasSymbol(view.company)
  const zone = atlasZoneId(view.zone)
  if (company) params.set('c', company)
  else if (zone) params.set('z', zone)
  const query = params.toString()
  return query ? `${ATLAS_ROUTE}?${query}` : ATLAS_ROUTE
}

/** Sign up or in, then back to the same view (Clerk honours `redirect_url`, as elsewhere on the site). */
export function atlasAuthHref(kind: 'sign-up' | 'sign-in', view: AtlasView = {}): string {
  return `/${kind}?redirect_url=${encodeURIComponent(atlasViewPath(view))}`
}

/** The view a link brought the reader back to; a malformed ticker or region id is ignored. */
export function readAtlasView(search: string): { company: string | null; zone: string | null } {
  const params = new URLSearchParams(search)
  return { company: atlasSymbol(params.get('c')), zone: atlasZoneId(params.get('z')) }
}

/** The same address without the view, so a reload does not play the reveal again. */
export function withoutAtlasView(search: string): string {
  const params = new URLSearchParams(search)
  params.delete('c')
  params.delete('z')
  const query = params.toString()
  return query ? `?${query}` : ''
}

// ------------------------------------------------------------ fog

/** Where the fog starts to show (just before level 1's companies) and where it is whole (level 2). */
const FOG_FROM = LEVEL_ZOOM[1] - 0.3
const FOG_FULL = LEVEL_ZOOM[2]

/** How much of the fog shows at a zoom, 0–1: none over the whole map, all of it from level 2's zoom. */
export function fogReveal(zoom: number): number {
  const t = Math.max(0, Math.min(1, (zoom - FOG_FROM) / (FOG_FULL - FOG_FROM)))
  return t * t * (3 - 2 * t)
}

/** A cell's text where the reader points at it: "6–10 companies here". */
export function fogText(fog: Pick<AtlasFog, 'countMin' | 'countMax'>): string {
  return `${fogBand(fog)} companies here`
}

/** The band a cell is shaded by, 0 (3–5) to 3 (21 and more). */
export function fogShade(fog: Pick<AtlasFog, 'countMin'>): number {
  return fog.countMin >= 21 ? 3 : fog.countMin >= 11 ? 2 : fog.countMin >= 6 ? 1 : 0
}

export type FogHit = { zoneId: string; index: number; fog: AtlasFog }

/** The fog cell under a map point: inside its square and inside its region's outline, the smallest region first. */
export function fogAt(zones: readonly AtlasZone[], x: number, y: number): FogHit | null {
  const order = [...zones].sort((a, b) => a.memberCount - b.memberCount)
  for (const zone of order) {
    if (zone.cell === null || !zone.fog.length) continue
    const half = zone.cell / 2
    const index = zone.fog.findIndex((fog) => Math.abs(x - fog.x) <= half && Math.abs(y - fog.y) <= half)
    if (index !== -1 && insideContour(zone.contour, x, y)) return { zoneId: zone.zoneId, index, fog: zone.fog[index] }
  }
  return null
}

/** Where a cell's band is written: its centre when that is in the region, else nearer the region's middle. */
export function fogLabelAt(zone: AtlasZone, fog: AtlasFog): AtlasPoint {
  const half = (zone.cell ?? 0) / 2
  if (zone.x === null || zone.y === null || insideContour(zone.contour, fog.x, fog.y)) return [fog.x, fog.y]
  const clamped: AtlasPoint = [Math.max(fog.x - half, Math.min(fog.x + half, zone.x)), Math.max(fog.y - half, Math.min(fog.y + half, zone.y))]
  const between: AtlasPoint = [(clamped[0] + fog.x) / 2, (clamped[1] + fog.y) / 2]
  return insideContour(zone.contour, between[0], between[1]) ? between : clamped
}

// ------------------------------------------------------------ panels from the overview

/** A region's panel signed out, built from the overview already loaded: no `/zones` call. */
export function signedOutZonePanel(atlas: AtlasOverview, zoneId: string): AtlasZonePanel | null {
  const zone = atlas.zones.find((item) => item.zoneId === zoneId)
  if (!zone) return null
  const names = new Map(atlas.nodes.map((node) => [node.symbol, node.name]))
  const links = atlas.bundles
    .filter((bundle) => (bundle.zoneA === zoneId || bundle.zoneB === zoneId) && bundle.zoneA !== bundle.zoneB)
    .map((bundle) => ({ zoneId: bundle.zoneA === zoneId ? bundle.zoneB : bundle.zoneA, tieCount: bundle.tieCount, meanCorrelation: null }))
    .sort((a, b) => b.tieCount - a.tieCount || a.zoneId.localeCompare(b.zoneId))
  return {
    asOf: atlas.asOf,
    access: atlas.access,
    zoneId,
    label: zone.label,
    memberCount: zone.memberCount,
    leaders: zone.leaders.map((symbol) => ({ symbol, name: names.get(symbol) ?? null })),
    members: [],
    labelSource: zone.labelSource,
    labelSupport: null,
    dominantSector: null,
    totalMarketCap: null,
    cohesion: null,
    fidelity: null,
    sharedCount: null,
    subIndustries: [],
    relevant: [],
    links,
  }
}

// ------------------------------------------------------------ ghost strands

/** A dashed strand from a company towards another region, as wide as the share of its ties that land there. */
export type GhostStrand = { from: AtlasPoint; to: AtlasPoint; zoneId: string; share: number }

/**
 * Signed out, a selected company's ties drawn only as their split between regions: one strand to the
 * middle of each other region it has ties in, weighted by that share. From its ball when the map shows
 * it, else from its region's middle: a signed-out reader never gets its place.
 */
export function ghostStrands(origin: AtlasPoint | null, ownZone: string, memberships: readonly AtlasMembership[], zones: ReadonlyMap<string, AtlasZone>): GhostStrand[] {
  const own = zones.get(ownZone)
  const from = origin ?? (own && own.x !== null && own.y !== null ? ([own.x, own.y] as AtlasPoint) : null)
  if (!from) return []
  const strands: GhostStrand[] = []
  for (const membership of memberships) {
    const zone = zones.get(membership.zoneId)
    if (membership.zoneId === ownZone || !zone || zone.x === null || zone.y === null) continue
    if (!(membership.share > 0) || membership.share > 1) continue
    strands.push({ from, to: [zone.x, zone.y], zoneId: membership.zoneId, share: membership.share })
  }
  return strands.sort((a, b) => b.share - a.share)
}
