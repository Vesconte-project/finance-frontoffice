/**
 * Synthetic weekly atlas used ONLY by the Playwright backend stub.
 *
 * This is not production data and must never be imported by application code.
 * Every symbol carries the FX prefix and every name says "Fixture" so that a
 * screenshot or a stray log line is instantly recognisable as test-only.
 *
 * The shapes follow the backend's /v1/atlas* routes (read by lib/atlas-model.ts)
 * in their two live forms: signed out (rule 7, ENG-232, FV-31: each zone's true
 * centre (none under three companies), its real outline less the rings that set
 * apart fewer than three companies, its density as banded squares, tie counts,
 * named leaders, and no company position) and free (the real map of the newest
 * week, with `publicRings`: which of its rings the signed-out map shows). Both
 * carry the same geometry: outlines come from the companies' places the way the
 * feature store draws them (`atlas-geometry.mjs`), so they are irregular, with
 * islands, bays and a hole; signed in, they also hold what the k-rule removes on
 * production data (an island of one, a hole of one, a region of two). Values are
 * seeded, so the browser suite is deterministic.
 */
import { manyRegionsZone } from './atlas-many-regions.mjs'
import { densityBand, densityCells, kAnonymousRings, normal, publicContour, publicPlace, seeded, zoneContours } from './atlas-geometry.mjs'

export const AS_OF = '2026-10-16'
const SIGNED_OUT = { tier: 'signedOut', maxLevel: 1, historyWeeks: 0, lines: false, bundleTies: false, truePositions: false, movement: false, pro: false }
const FREE = { tier: 'free', maxLevel: 3, historyWeeks: 0, lines: true, bundleTies: true, truePositions: true, movement: false, pro: false }

/** Synthetic themes: which fixture companies "thematic funds" hold together. */
export const FIXTURE_THEMES = [
  { themeId: 'fx-ai', label: 'Fixture AI', members: ['FXA1', 'FXA3', 'FXB2', 'FXC1'] },
  { themeId: 'fx-robotics', label: 'Fixture Robotics', members: ['FXB4', 'FXC2', 'FXC5'] },
]
const themesOf = (symbol) => FIXTURE_THEMES.filter((theme) => theme.members.includes(symbol)).map((theme) => theme.themeId)
/** What the signed-in overview and panel say about a zone: naming, value, cohesion, accuracy. */
const ZONE_FACTS = {
  'fx-zone-alpha': { labelSupport: 0.67, dominantSector: 'Fixture Technology', cohesion: 0.42, fidelity: 0.81 },
  'fx-zone-beta': { labelSupport: 0.5, dominantSector: 'Fixture Industrials', cohesion: 0.31, fidelity: 0.74 },
  'fx-zone-gamma': { labelSupport: 0.83, dominantSector: 'Fixture Energy', cohesion: 0.18, fidelity: 0.66 },
  'fx-zone-pair': { labelSupport: 0.5, dominantSector: 'Fixture Utilities', cohesion: 0.25, fidelity: 0.7 },
}
function zoneFacts(zone) {
  const caps = MEMBERS.filter((member) => member.zoneId === zone.zoneId).map((member) => member.marketCap)
  // the gamma zone is worth less, so sorting by market value differs from sorting by size
  const scale = zone.zoneId === 'fx-zone-gamma' ? 0.1 : zone.zoneId === 'fx-zone-beta' ? 0.6 : 1
  return { ...ZONE_FACTS[zone.zoneId], totalMarketCap: caps.reduce((sum, cap) => sum + cap, 0) * scale }
}
const INDUSTRIES = ['Fixture Chips', 'Fixture Chips', 'Fixture Software', 'Fixture Software', 'Fixture Software', 'Fixture Services']
/** Annualised 20-day volatility per member rank; the last has none. */
const VOLATILITY = [0.21, 0.28, 0.33, 0.41, 0.52, null]

/** Map accuracy per member rank: well placed leaders, one stretched company per zone. */
const FIDELITY = [0.9, 0.8, 0.7, 0.9, 0.3, 0.6]

/** The three main zones: six named members each, and their other companies in shapes. */
const MAIN_ZONES = [
  { zoneId: 'fx-zone-alpha', label: 'Fixture Alpha', x: -3, y: 1 },
  { zoneId: 'fx-zone-beta', label: 'Fixture Beta', x: 3, y: 1.5 },
  { zoneId: 'fx-zone-gamma', label: 'Fixture Gamma', x: 1.6, y: -2.5 },
]
/** A zone of two companies: an outline signed in, none signed out (fewer than three), so it moves nothing. */
const PAIR = { zoneId: 'fx-zone-pair', label: 'Fixture Pair', x: 0.19, y: 0 }
export const ZONES = [...MAIN_ZONES, PAIR]

/** Six named members per zone on a fixed ring; the first is the largest, levels follow the feature-store cuts. */
const NAMED = MAIN_ZONES.flatMap((zone, zoneIndex) => Array.from({ length: 6 }, (_, i) => {
  const angle = (i / 6) * Math.PI * 2
  return {
    symbol: `FX${'ABC'[zoneIndex]}${i + 1}`,
    name: `Fixture ${zone.label.split(' ')[1]} Holding ${i + 1}`,
    zoneId: zone.zoneId,
    x: zone.x + Math.cos(angle) * 0.9,
    y: zone.y + Math.sin(angle) * 0.9,
    level: i === 0 ? 0 : i === 1 ? 1 : i < 4 ? 2 : 3,
    importance: 0.9 - i * 0.12,
    // from a $3T leader down to a $2B small cap, so balls span the prototype's sizes
    marketCap: [3e12, 400e9, 120e9, 40e9, 9e9, 2e9][i],
  }
}))

/**
 * Where each zone's other companies sit, as clusters (centre, spread, count) or an arc (a ring around the
 * centre, which leaves a hole): Alpha has a bay and an island, Beta is a ring with a tail, Gamma two lobes
 * with a bridge and an island. These are the smaller companies of levels 2 and 3.
 */
const SHAPES = {
  'fx-zone-alpha': [
    { at: [-3, 1], sx: 0.85, sy: 0.6, n: 36 },
    { at: [-1.9, 2.1], sx: 0.32, sy: 0.3, n: 12 },
    { at: [-3.9, 0.1], sx: 0.3, sy: 0.25, n: 6 },
    { at: [-5.1, -0.5], sx: 0.28, sy: 0.24, n: 10 },
  ],
  'fx-zone-beta': [
    { arc: [3, 1.5], radius: 1.05, width: 0.13, n: 34 },
    { at: [4.5, 0.1], sx: 0.3, sy: 0.22, n: 10 },
  ],
  'fx-zone-gamma': [
    { at: [0.65, -2.6], sx: 0.38, sy: 0.3, n: 11 },
    { at: [2.65, -2.25], sx: 0.36, sy: 0.32, n: 11 },
    { at: [1.65, -2.45], sx: 0.22, sy: 0.12, n: 3 },
    { at: [1.8, -4.2], sx: 0.22, sy: 0.18, n: 5 },
  ],
}

const random = seeded(20261016)
const OTHERS = MAIN_ZONES.flatMap((zone, zoneIndex) => {
  const places = SHAPES[zone.zoneId].flatMap((shape) => Array.from({ length: shape.n }, (_, i) => {
    if (shape.arc) {
      const angle = (i / shape.n) * Math.PI * 2 + normal(random) * 0.05
      const radius = shape.radius + normal(random) * shape.width
      return [shape.arc[0] + Math.cos(angle) * radius, shape.arc[1] + Math.sin(angle) * radius]
    }
    return [shape.at[0] + normal(random) * shape.sx, shape.at[1] + normal(random) * shape.sy]
  }))
  return places.map(([x, y], i) => ({
    // a different prefix from the named FX… members, so a search for "fxa1" finds only FXA1
    symbol: `FXX${'ABC'[zoneIndex]}${String(i + 7).padStart(2, '0')}`,
    name: `Fixture ${zone.label.split(' ')[1]} Member ${i + 7}`,
    zoneId: zone.zoneId,
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
    level: i % 3 === 0 ? 2 : 3,
    importance: Number((0.3 - (i / places.length) * 0.25).toFixed(4)),
    marketCap: Math.round((1 + random() * 20) * 1e9),
  }))
})

/**
 * What the k-rule changes on production data (FV-31), placed apart from everything else: one Beta company alone
 * on a small island, one Gamma company alone in a small hole, and the two Pair companies. Signed in the outline
 * has a ring around each; signed out the island is dropped, the hole filled and Pair has no outline.
 */
const ISLAND = { at: [5.8, 0.3], radius: 0.22 }
const HOLE = { at: [1.1, -2.15], radius: 0.2 }
const PAIR_RING = { at: [0.19, 0], radius: 0.32 }
const EXTRA = [
  { symbol: 'FXXB90', name: 'Fixture Beta Member 90', zoneId: 'fx-zone-beta', x: ISLAND.at[0], y: ISLAND.at[1], level: 3, importance: 0.04, marketCap: 3e9 },
  { symbol: 'FXXC90', name: 'Fixture Gamma Member 90', zoneId: 'fx-zone-gamma', x: HOLE.at[0], y: HOLE.at[1], level: 3, importance: 0.04, marketCap: 2e9 },
  { symbol: 'FXXP07', name: 'Fixture Pair Member 7', zoneId: PAIR.zoneId, x: 0.08, y: -0.06, level: 1, importance: 0.2, marketCap: 300e9 },
  { symbol: 'FXXP08', name: 'Fixture Pair Member 8', zoneId: PAIR.zoneId, x: 0.3, y: 0.07, level: 2, importance: 0.12, marketCap: 200e9 },
]

/** Every company on the fixture map: the named six per zone first, then the rest. */
export const MEMBERS = [...NAMED, ...OTHERS, ...EXTRA]

/** A named member's rank in its zone (0–5); every other company ranks with the smallest. */
const slot = (member) => (/^FX[ABC]\d$/.test(member.symbol) ? Number(member.symbol.slice(-1)) - 1 : 5)
const named = (member) => /^FX[ABC]\d$/.test(member.symbol)

const circle = ({ at: [cx, cy], radius }, points = 20) => Array.from({ length: points }, (_, i) => {
  const angle = (i / points) * Math.PI * 2
  return [Number((cx + Math.cos(angle) * radius).toFixed(3)), Number((cy + Math.sin(angle) * radius).toFixed(3))]
})

/**
 * Each zone's outline as a signed-in reader gets it, drawn from the main companies' places as the feature store
 * draws it, plus the small rings around the extra companies (the island first, so public indices skip ring 0).
 */
export const CONTOURS = zoneContours([...NAMED, ...OTHERS])
CONTOURS['fx-zone-beta'].rings.unshift(circle(ISLAND))
CONTOURS['fx-zone-gamma'].rings.push(circle(HOLE))
CONTOURS[PAIR.zoneId] = { type: 'rings', coverage: 0.8, rings: [circle(PAIR_RING)] }

const membersOf = (zoneId) => MEMBERS.filter((member) => member.zoneId === zoneId)
const memberCount = (zoneId) => membersOf(zoneId).length

/** One zone as a signed-out reader gets it (backend `_signed_out_overview`): no company has a place. */
export function signedOutZone(zone) {
  const members = membersOf(zone.zoneId)
  const place = publicPlace(members.map((member) => [member.x, member.y]))
  const ranked = [...members].sort((a, b) => b.marketCap - a.marketCap || a.symbol.localeCompare(b.symbol))
  const shown = Math.max(2, Math.round(ranked.length * 0.26))
  // under three companies the centre would be a company's place or a pair's midpoint: not served
  const centred = place.points.length >= 3
  return {
    zoneId: zone.zoneId, label: zone.label, labelSource: 'industry', memberCount: members.length,
    x: centred ? Number(place.centre[0].toFixed(3)) : null, y: centred ? Number(place.centre[1].toFixed(3)) : null,
    contour: publicContour(CONTOURS[zone.zoneId], place.points),
    leaders: ranked.slice(0, Math.min(shown, 4)).map((member) => ({ symbol: member.symbol, name: member.name })),
    density: densityCells(place.points, place.spread).map(({ x, y, side, count }) => ({ x, y, side, ...densityBand(count) })),
  }
}

/** Signed in: which rings of the zone's outline the signed-out map shows (backend `public_rings`); none under three. */
function publicRings(zoneId) {
  const points = membersOf(zoneId).map((member) => [member.x, member.y])
  return points.length >= 3 && CONTOURS[zoneId] ? kAnonymousRings(CONTOURS[zoneId].rings, points) : []
}

function inBox(member, bbox) {
  if (!bbox) return true
  const [x0, y0, x1, y1] = bbox
  return member.x >= x0 && member.x <= x1 && member.y >= y0 && member.y <= y1
}

export function atlasOverviewFixture({ signedIn, level, bbox }) {
  if (!signedIn) {
    // The signed-out projection: the same body for levels 0 and 1, and no `nodes` at all.
    return {
      asOf: AS_OF,
      companyCount: MEMBERS.length,
      zoneCount: ZONES.length,
      access: SIGNED_OUT,
      level: 1,
      zones: ZONES.map(signedOutZone),
      bundles: [
        { zoneA: 'fx-zone-alpha', zoneB: 'fx-zone-beta', tieCount: 9 },
        { zoneA: 'fx-zone-alpha', zoneB: 'fx-zone-gamma', tieCount: 4 },
      ],
    }
  }
  const nodes = MEMBERS.filter((member) => member.level <= level && inBox(member, bbox))
  const shown = new Set(nodes.map((node) => node.symbol))
  return {
    asOf: AS_OF,
    previousAsOf: '2026-10-09',
    methodVersion: 'atlas-weekly/1',
    window: 252,
    companyCount: MEMBERS.length,
    zoneCount: ZONES.length,
    fidelity: 0.81,
    access: FREE,
    level,
    bbox: bbox ?? null,
    zones: ZONES.map((zone) => ({
      zoneId: zone.zoneId, label: zone.label, labelSource: 'industry', memberCount: memberCount(zone.zoneId),
      leaders: membersOf(zone.zoneId).slice(0, 4).map((member) => member.symbol),
      contour: CONTOURS[zone.zoneId],
      publicRings: publicRings(zone.zoneId),
      ...zoneFacts(zone),
    })),
    nodes: nodes.map((member) => ({
      symbol: member.symbol, name: member.name, zoneId: member.zoneId, x: member.x, y: member.y, level: member.level,
      // The last member of each zone moves on its own; the first is its deepest well.
      loner: named(member) && member.symbol.endsWith('6'), importance: member.importance, reach: Number((member.importance * 0.8).toFixed(4)),
      marketCap: member.marketCap, well: Number(Math.max(0, 1 - slot(member) * 0.18).toFixed(3)),
      fidelity: FIDELITY[slot(member)], themes: themesOf(member.symbol),
      // the second member of each zone bridges into the next zone, so it wears a ring
      memberships: named(member) && member.symbol.endsWith('2')
        ? [{ zoneId: member.zoneId, share: 0.6 }, { zoneId: ZONES[(ZONES.findIndex((zone) => zone.zoneId === member.zoneId) + 1) % 3].zoneId, share: 0.4 }]
        : [{ zoneId: member.zoneId, share: 1 }],
    })),
    marketCorrelation: { value: 0.0712, comparedWithLastYear: null, weeksCompared: 1 },
    // the week's largest reach over every company, not only those on this answer
    reachMax: 0.9,
    // a tree per zone: each company tied to the nearest one listed before it
    skeleton: ZONES.flatMap((zone) => {
      const members = MEMBERS.filter((member) => member.zoneId === zone.zoneId && shown.has(member.symbol))
      return members.slice(1).map((member, i) => {
        const nearest = members.slice(0, i + 1).sort((a, b) => Math.hypot(a.x - member.x, a.y - member.y) - Math.hypot(b.x - member.x, b.y - member.y))[0]
        return { source: nearest.symbol, target: member.symbol, zoneId: zone.zoneId, correlation: 0.5 }
      })
    }),
    bundles: FIXTURE_BUNDLES,
  }
}

/** A company's panel: signed out only the visible companies (levels 0-1), the rest refused alike. */
export function atlasCompanyFixture(symbol, signedIn) {
  const member = MEMBERS.find((item) => item.symbol === symbol)
  const zone = member && ZONES.find((item) => item.zoneId === member.zoneId)
  if (!member) return { status: 404, body: { detail: `${symbol} is not on the atlas` } }
  const others = MEMBERS.filter((item) => item.symbol !== symbol)
  const next = ZONES[(ZONES.indexOf(zone) + 1) % 3]
  if (!signedIn) {
    // Rule 7: one company's zone, how its ties split and its five strongest ties at two decimals.
    return {
      status: 200,
      body: {
        asOf: AS_OF, access: SIGNED_OUT, symbol, name: member.name, sector: 'Fixture', industry: 'Fixture Industry', country: 'Testland',
        zoneId: zone.zoneId, zoneLabel: zone.label,
        zoneLeaders: MEMBERS.filter((item) => item.zoneId === zone.zoneId && item.level <= 1).slice(0, 4).map((item) => ({ symbol: item.symbol, name: item.name })),
        memberships: [{ zoneId: zone.zoneId, label: zone.label, share: 0.85 }, { zoneId: next.zoneId, label: next.label, share: 0.15 }],
        neighbours: others.slice(0, 5).map((item, rank) => ({
          symbol: item.symbol, name: item.name, zoneId: item.zoneId, correlation: Number((0.62 - rank * 0.03).toFixed(2)),
        })),
        neighbourCount: Math.min(15, others.length),
      },
    }
  }
  return {
    status: 200,
    body: {
      asOf: AS_OF, access: FREE, symbol, name: member.name, sector: 'Fixture', industry: 'Fixture Industry', country: 'Testland',
      zoneId: zone.zoneId, zoneLabel: zone.label, x: member.x, y: member.y, level: member.level, loner: named(member) && symbol.endsWith('6'),
      memberships: [{ zoneId: zone.zoneId, label: zone.label, share: 0.85 }, { zoneId: next.zoneId, label: next.label, share: 0.15 }],
      neighbourCount: Math.min(15, others.length),
      neighbours: others.slice(0, 15).map((item, rank) => ({
        symbol: item.symbol, name: item.name, zoneId: item.zoneId, correlation: Number((0.62 - rank * 0.03).toFixed(4)), total: Number((0.7 - rank * 0.025).toFixed(4)),
      })),
      importance: member.importance, reach: Number((member.importance * 0.8).toFixed(4)), marketCap: member.marketCap,
      industry: INDUSTRIES[slot(member)], volatility20d: VOLATILITY[slot(member)], fidelity: FIDELITY[slot(member)], lens: 'residual',
      themes: FIXTURE_THEMES.filter((theme) => theme.members.includes(symbol)).map((theme) => ({ themeId: theme.themeId, label: theme.label })),
    },
  }
}

const FIXTURE_BUNDLES = [
  { zoneA: 'fx-zone-alpha', zoneB: 'fx-zone-beta', tieCount: 9, meanCorrelation: 0.31, structural: true, ties: [{ source: 'FXA1', target: 'FXB1', correlation: 0.4 }] },
  { zoneA: 'fx-zone-alpha', zoneB: 'fx-zone-gamma', tieCount: 4, meanCorrelation: 0.27, structural: true, ties: [{ source: 'FXA2', target: 'FXC1', correlation: 0.3 }] },
]

export function atlasZoneFixture(zoneId, signedIn) {
  const zone = ZONES.find((item) => item.zoneId === zoneId)
  // the generated regions of the 40 region week (E2E_STUB_REGIONS) answer too: a strip segment opens its panel
  if (!zone) return manyRegionsZone(zoneId, signedIn, { asOf: AS_OF, access: signedIn ? FREE : SIGNED_OUT }) ?? { status: 404, body: { detail: `Zone ${zoneId} is not on the atlas` } }
  const members = MEMBERS.filter((item) => item.zoneId === zoneId)
  const base = { asOf: AS_OF, zoneId, label: zone.label, labelSource: 'industry', memberCount: members.length }
  if (!signedIn) {
    return { status: 200, body: { ...base, access: SIGNED_OUT, leaders: members.filter((item) => item.level <= 1).slice(0, 4).map((item) => ({ symbol: item.symbol, name: item.name })) } }
  }
  return {
    status: 200,
    body: {
      ...base, access: FREE,
      leaders: members.slice(0, 4).map((item) => ({ symbol: item.symbol, name: item.name })),
      ...zoneFacts(zone),
      members: members.map((item, rank) => ({ symbol: item.symbol, name: item.name, level: item.level, importance: item.importance, marketCap: item.marketCap, industry: INDUSTRIES[rank % INDUSTRIES.length], share: 0.85 })),
      sharedCount: 1,
      subIndustries: [...new Set(INDUSTRIES)].map((industry) => ({ industry, count: INDUSTRIES.filter((item) => item === industry).length })).sort((a, b) => b.count - a.count),
      // the zone's own members first, then the bridging member of the zone before it
      relevant: [
        ...members.filter(named).map((item) => ({ symbol: item.symbol, name: item.name, zoneId, share: item.symbol.endsWith('2') ? 0.6 : 1 })),
        ...MEMBERS.filter((item) => named(item) && item.symbol.endsWith('2') && ZONES[(ZONES.findIndex((other) => other.zoneId === item.zoneId) + 1) % 3].zoneId === zoneId)
          .map((item) => ({ symbol: item.symbol, name: item.name, zoneId: item.zoneId, share: 0.4 })),
        ...members.filter((item) => !named(item)).map((item) => ({ symbol: item.symbol, name: item.name, zoneId, share: 1 })),
      ].slice(0, 14),
      bundles: FIXTURE_BUNDLES.filter((bundle) => bundle.zoneA === zoneId || bundle.zoneB === zoneId),
    },
  }
}

/**
 * Instrument index for the header search that every page renders. Without it the
 * proxy answers 502 and the browser logs a resource error, which the atlas
 * specs assert against. Same synthetic symbols as the atlas.
 */
export function instrumentIndexFixture() {
  return {
    // the named companies: the rest of the map is found by pointing, not searched for
    items: MEMBERS.filter(named).map((member) => ({
      id: member.symbol,
      kind: 'company',
      name: member.name,
      exchange: 'FIXTURE',
      hasSignals: true,
    })),
  }
}
