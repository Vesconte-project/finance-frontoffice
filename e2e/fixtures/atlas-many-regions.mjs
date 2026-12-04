/**
 * A week with 40 regions, as a real week has: the fixture regions plus smaller ones in a ring around
 * them, sized on a long tail. Served when the fixture backend runs with `E2E_STUB_REGIONS=40`, so the region
 * strip is tested at real counts (`e2e/market-atlas-strip.spec.ts`). Fixture data only.
 */
import { densityBand, densityCells, kAnonymousRings, normal, publicContour, publicPlace, seeded, zoneContours } from './atlas-geometry.mjs'

const GREEK = ['Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa', 'Lambda', 'Mu', 'Nu', 'Xi', 'Omicron', 'Pi', 'Rho', 'Sigma', 'Tau', 'Upsilon', 'Phi', 'Chi', 'Psi', 'Omega']

function build(count) {
  const random = seeded(40)
  const extra = Array.from({ length: count }, (_, index) => {
    const name = index < GREEK.length ? GREEK[index] : `${GREEK[index - GREEK.length]} Two`
    // a long tail: 48 companies down to 3
    const members = Math.max(3, Math.round(48 / (1 + index * 0.35)))
    const angle = (index / count) * Math.PI * 2
    const radius = 8 + (index % 3) * 1.6
    return { zoneId: `fx-zone-${name.toLowerCase().replace(/ /g, '-')}`, label: `Fixture ${name}`, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * 0.7, members, index }
  })
  const points = extra.flatMap((zone) => Array.from({ length: zone.members }, () => ({
    zoneId: zone.zoneId,
    x: zone.x + normal(random) * 0.35,
    y: zone.y + normal(random) * 0.3,
  })))
  const contours = zoneContours(points, { columns: 320 })
  return extra.map((zone) => {
    const own = points.filter((point) => point.zoneId === zone.zoneId).map((point) => [point.x, point.y])
    const place = publicPlace(own)
    return {
      signedIn: {
        zoneId: zone.zoneId, label: zone.label, labelSource: 'industry', memberCount: zone.members, leaders: [],
        contour: contours[zone.zoneId], publicRings: kAnonymousRings(contours[zone.zoneId]?.rings ?? [], own), labelSupport: 0.5, dominantSector: null,
        totalMarketCap: Math.round(zone.members * (2 + (zone.index % 5)) * 1e9), cohesion: Number((0.12 + ((zone.index * 7) % 30) / 100).toFixed(2)), fidelity: 0.7,
      },
      signedOut: {
        zoneId: zone.zoneId, label: zone.label, labelSource: 'industry', memberCount: zone.members, leaders: [],
        x: Number(place.centre[0].toFixed(3)), y: Number(place.centre[1].toFixed(3)),
        contour: publicContour(contours[zone.zoneId], own),
        density: densityCells(own, place.spread).map(({ x, y, side, count: n }) => ({ x, y, side, ...densityBand(n) })),
      },
    }
  })
}

let cached = null

/** The overview with its regions brought to `count`; any other body is returned as it is. */
export function withManyRegions(body, count) {
  if (!body || !Array.isArray(body.zones) || count <= body.zones.length) return body
  cached ??= build(count - body.zones.length)
  const signedIn = body.access?.tier !== 'signedOut'
  return {
    ...body,
    zoneCount: count,
    zones: [...body.zones, ...cached.map((zone) => (signedIn ? zone.signedIn : zone.signedOut))],
  }
}

/**
 * The panel read for one of the generated regions (`/v1/atlas/zones/:id`), shaped like the base zones' own: the
 * region's counts and facts, no named companies. Null for any other id, or before the overview has been served.
 */
export function manyRegionsZone(zoneId, signedIn, { asOf, access }) {
  const zone = cached?.find((item) => item.signedIn.zoneId === zoneId)?.signedIn
  if (!zone) return null
  const base = { asOf, access, zoneId, label: zone.label, labelSource: 'industry', memberCount: zone.memberCount, leaders: [] }
  if (!signedIn) return { status: 200, body: base }
  const { totalMarketCap, cohesion, fidelity, labelSupport, dominantSector } = zone
  return { status: 200, body: { ...base, totalMarketCap, cohesion, fidelity, labelSupport, dominantSector, members: [], sharedCount: 0, subIndustries: [], relevant: [], bundles: [] } }
}
