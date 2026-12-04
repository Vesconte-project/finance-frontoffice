/**
 * The atlas for a reader without an account (FV-30, FV-31): the signed-in map, less
 * detailed. The same regions, drawn the same way; inside them the real density of
 * their companies as unnamed patches, never a ball; a searched company answers with
 * its region; sign-up carries the view back. Pure and unit-tested in `tests/atlas.test.ts`.
 *
 * Nothing here asks for what is locked: the density and the region panel come from
 * the overview already on the page, never from a deeper level, an area or `/zones`.
 */
import { densityBand, atlasSymbol, atlasZoneId, type AtlasDensity, type AtlasMembership, type AtlasOverview, type AtlasPoint, type AtlasZone, type AtlasZonePanel } from './atlas-model'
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

// ------------------------------------------------------------ density

/**
 * Where the invite to an account may show: zoomed in as far as a signed-in reader starts to see
 * level 2's companies, and only while a density patch is in view (`squaresInView`).
 */
export const DENSITY_INVITE_ZOOM = LEVEL_ZOOM[2]

/** How many density squares meet a map area: the invite says nothing over empty ground. */
export function squaresInView(zones: readonly AtlasZone[], area: { x0: number; y0: number; x1: number; y1: number }): number {
  let count = 0
  for (const zone of zones) {
    for (const square of zone.density) {
      const half = square.side / 2
      if (square.x + half >= area.x0 && square.x - half <= area.x1 && square.y + half >= area.y0 && square.y - half <= area.y1) count += 1
    }
  }
  return count
}

/** A density square's text where the reader points at it: "6–10 companies here". */
export function densityText(square: Pick<AtlasDensity, 'countMin' | 'countMax'>): string {
  return `${densityBand(square)} companies here`
}

/** The band a square is counted in, 0 (3–5) to 3 (21 and more). */
export function densityShade(square: Pick<AtlasDensity, 'countMin'>): number {
  return square.countMin >= 21 ? 3 : square.countMin >= 11 ? 2 : square.countMin >= 6 ? 1 : 0
}

/** The count a band stands for when it is drawn: about its middle; 21+ as 28. */
const BAND_WEIGHT = [4, 8, 15, 28]

/**
 * How dense each square is against every other square on the map, 0–1: its band's count over its area,
 * on a log scale. Only the band is known, so two squares of one band and one size always read the same.
 */
export function densityLevels(zones: readonly AtlasZone[]): Map<string, number[]> {
  const value = (square: AtlasDensity) => Math.log(BAND_WEIGHT[densityShade(square)] / (square.side * square.side))
  const all = zones.flatMap((zone) => zone.density.map(value))
  const low = Math.min(...all)
  const high = Math.max(...all)
  return new Map(zones.map((zone) => [zone.zoneId, zone.density.map((square) => (high - low > 1e-9 ? (value(square) - low) / (high - low) : 0.6))]))
}

export type DensityHit = { zoneId: string; index: number; square: AtlasDensity }

/** The density square under a map point: the smallest square holding it, inside its region's outline. */
export function densityAt(zones: readonly AtlasZone[], x: number, y: number): DensityHit | null {
  let best: DensityHit | null = null
  for (const zone of zones) {
    zone.density.forEach((square, index) => {
      const half = square.side / 2
      if (Math.abs(x - square.x) > half || Math.abs(y - square.y) > half) return
      if (best && best.square.side <= square.side) return
      if (insideContour(zone.contour, x, y)) best = { zoneId: zone.zoneId, index, square }
    })
  }
  return best
}

/** Where a square's band is said: its centre when that is in the region, else the nearest point towards the region's middle. */
export function densityLabelAt(zone: AtlasZone, square: AtlasDensity): AtlasPoint {
  if (zone.x === null || zone.y === null || insideContour(zone.contour, square.x, square.y)) return [square.x, square.y]
  const half = square.side / 2
  const clamped: AtlasPoint = [Math.max(square.x - half, Math.min(square.x + half, zone.x)), Math.max(square.y - half, Math.min(square.y + half, zone.y))]
  for (const t of [0.25, 0.5, 0.75]) {
    const between: AtlasPoint = [square.x + (clamped[0] - square.x) * t, square.y + (clamped[1] - square.y) * t]
    if (insideContour(zone.contour, between[0], between[1])) return between
  }
  return clamped
}

/** A region's density in words for its panel: how many patches of each band, densest band first. */
export function densityBands(zone: Pick<AtlasZone, 'density'>): Array<{ band: string; patches: number; shade: number }> {
  const counts = new Map<number, { band: string; patches: number; shade: number }>()
  for (const square of zone.density) {
    const shade = densityShade(square)
    const entry = counts.get(shade) ?? { band: densityBand(square), patches: 0, shade }
    entry.patches += 1
    counts.set(shade, entry)
  }
  return [...counts.values()].sort((a, b) => b.shade - a.shade)
}

// ------------------------------------------------------------ panels from the overview

/** A region's panel signed out, built from the overview already loaded: no `/zones` call. */
export function signedOutZonePanel(atlas: AtlasOverview, zoneId: string): AtlasZonePanel | null {
  const zone = atlas.zones.find((item) => item.zoneId === zoneId)
  if (!zone) return null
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
    leaders: zone.leaders.map((leader) => ({ ...leader })),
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

/** A dashed strand from a region's edge towards another region, as wide as the share of a company's ties that land there. */
export type GhostStrand = { from: AtlasPoint; to: AtlasPoint; zoneId: string; share: number }

/**
 * Where a line from a region's middle towards `toward` leaves the region: its edge on that side. The middle
 * itself when the line never leaves it (or never starts inside it, as in a crescent).
 */
export function regionEdge(zone: AtlasZone, toward: AtlasPoint): AtlasPoint | null {
  if (zone.x === null || zone.y === null) return null
  const from: AtlasPoint = [zone.x, zone.y]
  const at = (t: number): AtlasPoint => [from[0] + (toward[0] - from[0]) * t, from[1] + (toward[1] - from[1]) * t]
  const inside = (t: number) => insideContour(zone.contour, ...at(t))
  const steps = 64
  let entered = inside(0)
  for (let step = 1; step <= steps; step += 1) {
    const t = step / steps
    const now = inside(t)
    if (!entered) {
      entered = now
      continue
    }
    if (now) continue
    // the line leaves between the last two samples: halve the gap a few times
    let lo = (step - 1) / steps
    let hi = t
    for (let k = 0; k < 12; k += 1) {
      const mid = (lo + hi) / 2
      if (inside(mid)) lo = mid
      else hi = mid
    }
    return at(lo)
  }
  return from
}

/**
 * Signed out, a selected company's ties drawn only as their split between regions: from its region's edge to
 * the middle of each other region it has ties in, weighted by that share. Never from a place inside its
 * region: a signed-out reader never gets one.
 */
export function ghostStrands(ownZone: string, memberships: readonly AtlasMembership[], zones: ReadonlyMap<string, AtlasZone>): GhostStrand[] {
  const own = zones.get(ownZone)
  if (!own || own.x === null || own.y === null) return []
  const strands: GhostStrand[] = []
  for (const membership of memberships) {
    const zone = zones.get(membership.zoneId)
    if (membership.zoneId === ownZone || !zone || zone.x === null || zone.y === null) continue
    if (!(membership.share > 0) || membership.share > 1) continue
    const to: AtlasPoint = [zone.x, zone.y]
    const from = regionEdge(own, to)
    if (from) strands.push({ from, to, zoneId: membership.zoneId, share: membership.share })
  }
  return strands.sort((a, b) => b.share - a.share)
}

// ------------------------------------------------------------ what a signed-out browser may read

/**
 * Throws on the first atlas read a signed-out browser must never make. Allowed: the overview at level 0
 * or 1 with no other parameter (`/api/atlas?level=1`), and one company's anonymous panel
 * (`/api/atlas/companies/NVDA`) with no parameter at all. Anything else — a deeper level, an area, a past
 * week, the total lens, a region read, weeks, movement, themes, influence, compare, set, test — is locked.
 * Used by the browser specs on every signed-out page; its own positive control is in `tests/atlas.test.ts`.
 */
export function assertSignedOutReads(reads: readonly string[]): void {
  for (const read of reads) {
    const url = new URL(read, 'http://localhost')
    const keys = [...url.searchParams.keys()]
    if (url.pathname === '/api/atlas') {
      const level = url.searchParams.get('level')
      if (keys.length === 1 && keys[0] === 'level' && (level === '0' || level === '1')) continue
      throw new Error(`signed out read a locked overview: ${read}`)
    }
    const company = url.pathname.match(/^\/api\/atlas\/companies\/([^/]+)$/)
    if (company && atlasSymbol(decodeURIComponent(company[1])) && keys.length === 0) continue
    throw new Error(`signed out read something locked: ${read}`)
  }
}
