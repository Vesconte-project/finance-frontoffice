import assert from 'node:assert/strict'
import test from 'node:test'
import {
  atlasDenial,
  atlasOverviewPath,
  atlasSymbol,
  atlasZoneId,
  capBulk,
  capStep,
  contourAnchor,
  densityBand,
  parseCompanyPanel,
  parseMarketCorrelation,
  parseOverview,
  parseZonePanel,
  publicContour,
  sizeSteps,
  type AtlasPoint,
} from '../lib/atlas-model'
import { DENSITY_INVITE_ZOOM, assertSignedOutReads, atlasAuthHref, atlasViewPath, densityAt, densityBands, densityLabelAt, densityLevels, densityShade, densityText, ghostStrands, readAtlasView, regionEdge, signedOutZonePanel, squaresInView, withoutAtlasView } from '../lib/atlas-signed-out'
import {
  LEVEL_ZOOM,
  RELIEF_PITCH,
  atlasBounds,
  ballRadius,
  buildSheet,
  regionScreenGeometry,
  zoneWells,
  bundleStrands,
  correlationSentence,
  findOnMap,
  fitCamera,
  focusBundles,
  groundAt,
  levelForZoom,
  mapExtent,
  mostConnected,
  nodeAt,
  panBy,
  ringShares,
  toScreen,
  toGround,
  toWorld,
  zoneAt,
  zoneHues,
  zoomAt,
} from '../lib/atlas-view'

const signedOutAccess = { tier: 'signedOut', maxLevel: 1, historyWeeks: 0, lines: false, bundleTies: false, truePositions: false, movement: false }
const freeAccess = { tier: 'free', maxLevel: 3, historyWeeks: 0, lines: true, bundleTies: true, truePositions: true, movement: false }

const square = (x: number, y: number, half: number) => [[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]]

// A small map with companies on it, read by the camera, hit-testing and search tests.
const signedOut = {
  asOf: '2026-10-16',
  companyCount: 650,
  zoneCount: 2,
  access: freeAccess,
  level: 1,
  zones: [
    { zoneId: 'residual-a', label: 'Semiconductors', labelSource: 'industry', memberCount: 40, x: 1, y: 2, contour: { type: 'rings', rings: [square(1, 2, 1.5)] } },
    { zoneId: 'residual-b', label: 'Oil & Gas', labelSource: 'industry', memberCount: 30, x: -4, y: -1, contour: { type: 'rings', rings: [square(-4, -1, 1)] } },
  ],
  nodes: [
    { symbol: 'AMD', name: 'Advanced Micro Devices', zoneId: 'residual-a', x: 1.2, y: 2.1, level: 0, size: 0 },
    { symbol: 'COP', name: 'ConocoPhillips', zoneId: 'residual-b', x: -4.1, y: -0.8, level: 1, size: 2 },
    { symbol: 'GHOST', name: null, zoneId: 'nowhere', x: 0, y: 0, level: 0, size: 1 },
  ],
  bundles: [
    { zoneA: 'residual-a', zoneB: 'residual-b', tieCount: 12 },
    { zoneA: 'residual-a', zoneB: 'missing', tieCount: 3 },
  ],
}

test('the signed-out atlas reads as sent, draws no company and drops entries that point nowhere', () => {
  const atlas = parseOverview({ ...signedOut, access: signedOutAccess })
  assert.ok(atlas)
  assert.equal(atlas.access.tier, 'signedOut')
  assert.equal(atlas.access.lines, false)
  // no company has a place signed out: nodes that arrive anyway are not drawn
  assert.deepEqual(atlas.nodes, [])
  assert.deepEqual(atlas.bundles, [{ zoneA: 'residual-a', zoneB: 'residual-b', tieCount: 12, structural: false, ties: [], meanCorrelation: null }])
  assert.deepEqual(atlas.lines, [])
  assert.deepEqual(atlas.zones[0].contour, { type: 'rings', coverage: 0.8, rings: [square(1, 2, 1.5)] })
})

test('an outline is rings or one bare ring; a circle or a ring of fewer than three readable points is none', () => {
  const atlas = parseOverview({
    ...signedOut,
    access: signedOutAccess,
    zones: [
      { zoneId: 'bare', label: 'Bare', memberCount: 9, contour: [[0, 0], [2, 0], [1, 2]] },
      { zoneId: 'circle', label: 'Circle', memberCount: 9, x: 5, y: 5, contour: { type: 'circle', x: 5, y: 5, radius: 1 } },
      { zoneId: 'short', label: 'Short', memberCount: 9, x: 6, y: 6, contour: [[0, 0], [1, 1]] },
      { zoneId: 'nothing', label: 'Few', memberCount: 2, x: null, y: null, contour: null },
    ],
  })
  assert.ok(atlas)
  const [bare, circle, short, nothing] = atlas.zones
  assert.deepEqual(bare.contour, { type: 'rings', coverage: 0.8, rings: [[[0, 0], [2, 0], [1, 2]]] })
  // no centre given: the middle of its largest ring
  assert.deepEqual([bare.x, bare.y], [1, 2 / 3])
  assert.equal(circle.contour, null)
  assert.equal(short.contour, null)
  // a zone with too few placed companies has no centre and no outline: listed, never drawn
  assert.deepEqual([nothing.x, nothing.y, nothing.contour], [null, null, null])
})

test('public rings: signed in by their sent index, past an unreadable ring; every ring signed out or from an older backend', () => {
  const big = square(0, 0, 4)
  const island = square(10, 0, 0.5)
  const hole = square(1, 1, 0.5)
  const outline = { type: 'rings', coverage: 0.8, rings: [[[0, 0], [1, 1]], island, big, hole] }
  const free = (zones: unknown[]) => parseOverview({ asOf: '2026-10-16', access: freeAccess, level: 1, nodes: [], zones })
  const signedIn = free([
    { zoneId: 'kept', label: 'Kept', memberCount: 30, contour: outline, publicRings: [2, 9, 'x', 1.5] },
    { zoneId: 'older', label: 'Older', memberCount: 30, contour: outline },
    { zoneId: 'only', label: 'Only', memberCount: 2, contour: { type: 'rings', coverage: 0.8, rings: [island] }, publicRings: [] },
  ])
  assert.ok(signedIn)
  const [kept, older, only] = signedIn.zones
  // the unreadable ring 0 is not read: sent ring 2 is ring 1 as read; unknown or malformed indices are ignored
  assert.deepEqual(kept.contour?.rings, [island, big, hole])
  assert.deepEqual(kept.publicRings, [1])
  assert.deepEqual(publicContour(kept)?.rings, [big])
  // the name sits on the largest public ring
  assert.deepEqual([kept.x, kept.y], [0, 0])
  // an older backend sends no list: every ring is public
  assert.deepEqual(older.publicRings, [0, 1, 2])
  // a region with no public ring is drawn signed in, named at its own largest ring, and has no public outline
  assert.deepEqual(only.publicRings, [])
  assert.equal(publicContour(only), null)
  assert.deepEqual([only.x, only.y], [10, 0])
  // signed out every ring is public, whatever list arrives
  const out = parseOverview({ ...signedOut, access: signedOutAccess, zones: [{ zoneId: 'a', label: 'A', memberCount: 30, contour: outline, publicRings: [] }] })
  assert.deepEqual(out?.zones[0].publicRings, [0, 1, 2])
})

test('the signed-in atlas carries rings, lines and ties, and sizes companies without a value by importance', () => {
  const atlas = parseOverview({
    asOf: '2026-10-16',
    companyCount: 3,
    zoneCount: 1,
    access: freeAccess,
    level: 1,
    zones: [{
      zoneId: 'z1', label: 'Semis', memberCount: 3, leaders: ['NVDA'],
      contour: { type: 'rings', coverage: 0.8, rings: [[[0, 0], [4, 0], [4, 4], [0, 4]], [[10, 10], [11, 10], [11, 11]], [[1, 1], ['x', 2]]] },
    }],
    nodes: [
      { symbol: 'NVDA', zoneId: 'z1', x: 1, y: 1, level: 0, importance: 0.9 },
      { symbol: 'AMD', zoneId: 'z1', x: 2, y: 2, level: 0, importance: 0.5 },
      { symbol: 'MU', zoneId: 'z1', x: 3, y: 1, level: 1, importance: 0.1 },
      { symbol: 'BAD', zoneId: 'z1', x: Number.NaN, y: 1, level: 1, importance: 0.2 },
    ],
    skeleton: [
      { source: 'NVDA', target: 'AMD', zoneId: 'z1', correlation: 0.61 },
      { source: 'NVDA', target: 'GONE', zoneId: 'z1', correlation: 0.5 },
    ],
    bundles: [],
  })
  assert.ok(atlas)
  assert.deepEqual(atlas.nodes.map((node) => [node.symbol, node.size]), [['NVDA', 0], ['AMD', 1], ['MU', 2]])
  assert.deepEqual(atlas.lines, [{ source: 'NVDA', target: 'AMD', zoneId: 'z1', correlation: 0.61 }])
  const contour = atlas.zones[0].contour
  assert.ok(contour && contour.type === 'rings')
  assert.equal(contour.rings.length, 2, 'a ring with a broken point is dropped, not repaired')
  // the label sits in the middle of the largest ring
  assert.deepEqual([atlas.zones[0].x, atlas.zones[0].y], [2, 2])
  assert.deepEqual(contourAnchor(contour), [2, 2])
})

test('a payload that is not an atlas reads as null', () => {
  assert.equal(parseOverview(null), null)
  assert.equal(parseOverview({ asOf: '2026-10-16', access: { tier: 'admin' } }), null)
  assert.equal(parseOverview({ access: signedOutAccess }), null)
  assert.equal(parseCompanyPanel({ access: freeAccess, asOf: '2026-10-16', symbol: 'AMD' }), null)
  assert.equal(parseZonePanel([]), null)
})

test('refusals keep their reason, and nothing else counts as one', () => {
  assert.equal(atlasDenial({ detail: 'sign_in_required' }), 'sign_in_required')
  assert.equal(atlasDenial({ detail: 'pro_required' }), 'pro_required')
  assert.equal(atlasDenial({ detail: 'history_unavailable' }), 'history_unavailable')
  assert.equal(atlasDenial({ detail: 'Forbidden' }), null)
  assert.equal(atlasDenial('sign_in_required'), null)
})

test('panels read the signed-out and signed-in shapes', () => {
  const outside = parseCompanyPanel({
    asOf: '2026-10-16', access: signedOutAccess, symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Technology',
    industry: 'Semiconductors', country: 'US', zoneId: 'residual-a', zoneLabel: 'Semiconductors',
    zoneLeaders: [{ symbol: 'NVDA', name: 'NVIDIA' }, { symbol: 'AMD', name: 'Advanced Micro Devices' }],
  })
  assert.ok(outside)
  assert.deepEqual(outside.neighbours, [])
  assert.deepEqual(outside.zoneLeaders.map((leader) => leader.symbol), ['NVDA', 'AMD'])

  const inside = parseCompanyPanel({
    asOf: '2026-10-16', access: freeAccess, symbol: 'AMD', zoneId: 'z1', zoneLabel: 'Semis', marketCap: 3e11,
    memberships: [{ zoneId: 'z1', label: 'Semis', share: 0.8 }, { zoneId: 'z2', label: 'AI', share: 0.2 }],
    neighbours: [{ symbol: 'NVDA', name: 'NVIDIA', zoneId: 'z1', correlation: 0.61 }, { symbol: 'X', correlation: 'high' }],
  })
  assert.ok(inside)
  assert.deepEqual(inside.neighbours, [{ symbol: 'NVDA', name: 'NVIDIA', zoneId: 'z1', correlation: 0.61, total: null, trend: null, move: null }])
  assert.equal(inside.memberships.length, 2)

  const zone = parseZonePanel({ asOf: '2026-10-16', access: signedOutAccess, zoneId: 'residual-a', label: 'Semis', memberCount: 40, leaders: [{ symbol: 'NVDA', name: null }] })
  assert.ok(zone)
  assert.deepEqual(zone.members, [])
})

test('a signed-out company panel carries its five strongest ties and how many there are in all', () => {
  const panel = parseCompanyPanel({
    asOf: '2026-10-16', access: signedOutAccess, symbol: 'AAPL', zoneId: 'z1', zoneLabel: 'Software',
    memberships: [{ zoneId: 'z1', label: 'Software', share: 0.47 }],
    neighbours: [{ symbol: 'KO', name: 'Coca-Cola', zoneId: 'z1', correlation: 0.24 }],
    neighbourCount: 15,
  })
  assert.ok(panel)
  assert.equal(panel.neighbourCount, 15)
  assert.equal(panel.neighbours.length, 1)
  // A count that is missing, fractional or smaller than the ties sent falls back to the ties sent.
  for (const neighbourCount of [undefined, 2.5, 0, 'many']) {
    const fallback = parseCompanyPanel({ asOf: '2026-10-16', access: signedOutAccess, symbol: 'AAPL', zoneId: 'z1',
      neighbours: [{ symbol: 'KO', correlation: 0.24 }], neighbourCount })
    assert.equal(fallback?.neighbourCount, 1)
  }
})

test('the overview path asks for one level and an area only when given one', () => {
  assert.equal(atlasOverviewPath(1), '/api/atlas?level=1')
  assert.equal(atlasOverviewPath(9), '/api/atlas?level=3')
  assert.equal(atlasOverviewPath(2, [-1, -2.5, 3, 4]), '/api/atlas?level=2&bbox=-1.000%2C-2.500%2C3.000%2C4.000')
})

test('tickers and zone ids are checked before they reach the backend', () => {
  assert.equal(atlasSymbol(' brk.b '), 'BRK.B')
  assert.equal(atlasSymbol('WBC.AX'), 'WBC.AX')
  assert.equal(atlasSymbol('../admin'), null)
  assert.equal(atlasSymbol(''), null)
  assert.equal(atlasZoneId('residual-08279f8ef4'), 'residual-08279f8ef4')
  assert.equal(atlasZoneId('a/b'), null)
})

test('size steps split the ranking in four, largest first', () => {
  const steps = sizeSteps(new Map([['A', 9], ['B', 7], ['C', 5], ['D', 3], ['E', 1], ['F', 0.5], ['G', 0.2], ['H', 0.1]]))
  assert.deepEqual([...steps.entries()], [['A', 0], ['B', 0], ['C', 1], ['D', 1], ['E', 2], ['F', 2], ['G', 3], ['H', 3]])
})

test('the camera fits the map, and zooming keeps the point under the pointer still', () => {
  const atlas = parseOverview(signedOut)
  assert.ok(atlas)
  const viewport = { width: 800, height: 500 }
  const bounds = atlasBounds(atlas)
  const fit = fitCamera(bounds, viewport)
  const [left] = toScreen(fit, viewport, bounds.x0, 0)
  const [right] = toScreen(fit, viewport, bounds.x1, 0)
  assert.ok(left >= -0.001 && right <= 800.001)
  const zoomed = zoomAt(fit, viewport, fit.k, 2, 300, 200)
  const before = toWorld(fit, viewport, 300, 200)
  const after = toWorld(zoomed, viewport, 300, 200)
  assert.ok(Math.abs(before[0] - after[0]) < 1e-9 && Math.abs(before[1] - after[1]) < 1e-9)
  assert.equal(zoomed.k, fit.k * 2)
  // north is up
  assert.ok(toScreen(fit, viewport, 0, 1)[1] < toScreen(fit, viewport, 0, 0)[1])
  // the zoom range is bounded
  assert.equal(zoomAt(fit, viewport, fit.k, 1000, 0, 0).k, fit.k * 24)
})

test('the zoom sets the level, never beyond what the reader may load', () => {
  assert.equal(levelForZoom(1, 3), 0)
  assert.equal(levelForZoom(1.8, 3), 1)
  assert.equal(levelForZoom(4, 3), 2)
  assert.equal(levelForZoom(9, 3), 3)
  assert.equal(levelForZoom(9, 1), 1)
})

test('hit testing finds the company under the pointer and the zone under a point', () => {
  const atlas = parseOverview(signedOut)
  assert.ok(atlas)
  const viewport = { width: 800, height: 500 }
  const fit = fitCamera(atlasBounds(atlas), viewport)
  const [ax, ay] = toScreen(fit, viewport, 1.2, 2.1)
  assert.equal(nodeAt(atlas.nodes, fit, viewport, ax + 3, ay - 2)?.symbol, 'AMD')
  assert.equal(nodeAt(atlas.nodes, fit, viewport, ax + 60, ay + 60), null)
  assert.equal(zoneAt(atlas.zones, 1, 2.5)?.zoneId, 'residual-a')
  assert.equal(zoneAt(atlas.zones, 10, 10), null)

  const holed = parseOverview({
    asOf: '2026-10-16', access: freeAccess, level: 0, nodes: [], bundles: [],
    zones: [{ zoneId: 'ring', label: 'R', memberCount: 1, contour: { type: 'rings', rings: [[[0, 0], [10, 0], [10, 10], [0, 10]], [[4, 4], [6, 4], [6, 6], [4, 6]]] } }],
  })
  assert.ok(holed)
  assert.equal(zoneAt(holed.zones, 2, 2)?.zoneId, 'ring')
  assert.equal(zoneAt(holed.zones, 5, 5), null, 'a hole is outside the zone')
})

test('signed in, size is market value in fixed steps, and reach, wells and loners come through', () => {
  const atlas = parseOverview({
    asOf: '2026-10-16', access: freeAccess, level: 1,
    zones: [{ zoneId: 'z1', label: 'Semis', memberCount: 4, contour: null }],
    nodes: [
      { symbol: 'BIG', zoneId: 'z1', x: 0, y: 0, level: 0, importance: 0.1, marketCap: 3e12, reach: 0.7, well: 1, loner: false,
        memberships: [{ zoneId: 'z2', share: 0.2 }, { zoneId: 'z1', share: 0.8 }, { zoneId: 'z1', share: 0.1 }, { zoneId: 'z3', share: 2 }] },
      { symbol: 'MID', zoneId: 'z1', x: 1, y: 0, level: 0, importance: 0.9, marketCap: 60e9, reach: 0.4, well: 0.5, memberships: [{ zoneId: 'z1', share: 0.9 }, { zoneId: 'z2', share: 0.1 }] },
      { symbol: 'SMALL', zoneId: 'z1', x: 2, y: 0, level: 1, importance: 0.5, marketCap: 2e9, reach: 'x', well: 4, loner: true },
    ],
    bundles: [{ zoneA: 'z1', zoneB: 'z1', tieCount: 2, ties: [{ source: 'BIG', target: 'MID', correlation: 0.52 }, { source: 'A', target: 'B', correlation: 7 }] }],
    marketCorrelation: { value: 0.0712, comparedWithLastYear: 'lower', weeksCompared: 52 },
  })
  assert.ok(atlas)
  // size follows the value itself, so a company keeps its size in every area it loads with
  assert.deepEqual(atlas.nodes.map((node) => [node.symbol, node.size]), [['BIG', 0], ['MID', 1], ['SMALL', 3]])
  assert.deepEqual(atlas.nodes.map((node) => node.reach), [0.7, 0.4, null])
  assert.deepEqual(atlas.nodes.map((node) => node.well), [1, 0.5, 1], 'a well beyond 1 is clamped, never trusted')
  assert.deepEqual(atlas.nodes.map((node) => node.loner), [false, false, true])
  assert.deepEqual(atlas.bundles[0].ties.map((tie) => tie.correlation), [0.52, null], 'a correlation outside -1..1 is dropped')
  assert.deepEqual(atlas.marketCorrelation, { value: 0.0712, comparedWithLastYear: 'lower', weeksCompared: 52 })
  assert.equal(capStep(200e9), 0)
  assert.equal(capStep(9e9), 3)
  // a ball's radius is continuous in market value, as in the prototype; small companies share the floor
  const [big, mid, small] = atlas.nodes
  assert.ok(big.bulk > mid.bulk && mid.bulk > small.bulk)
  assert.ok(Math.abs(capBulk(5e12) - 0.28) < 1e-12, 'above the top every ball is the largest')
  assert.equal(capBulk(50e6), 0.06)
  // regions: a duplicate or a share outside 0..1 is dropped; largest first
  assert.deepEqual(big.memberships, [{ zoneId: 'z1', share: 0.8 }, { zoneId: 'z2', share: 0.2 }])
  assert.deepEqual(ringShares(big).map((item) => item.zoneId), ['z1', 'z2'])
  assert.deepEqual(ringShares(mid), [], 'under 15% outside its region, a ball has no ring')
  assert.deepEqual(small.memberships, [], 'no memberships, no ring')
})

test('the market correlation is read only when it is a real value', () => {
  assert.equal(parseMarketCorrelation(null), null)
  assert.equal(parseMarketCorrelation({ value: 2 }), null)
  assert.deepEqual(parseMarketCorrelation({ value: 0.1, comparedWithLastYear: 'odd' }), { value: 0.1, comparedWithLastYear: null, weeksCompared: 0 })
  assert.equal(parseOverview(signedOut)?.marketCorrelation, null)
  assert.equal(correlationSentence(null), null)
  assert.equal(correlationSentence({ value: 0.0712, comparedWithLastYear: null, weeksCompared: 30 }), 'Average correlation 0.07')
  assert.equal(correlationSentence({ value: 0.0712, comparedWithLastYear: 'lower', weeksCompared: 52 }), 'Average correlation 0.07 · lower for this market over the last year')
  assert.equal(correlationSentence({ value: 0.1, comparedWithLastYear: 'usual', weeksCompared: 52 }), 'Average correlation 0.10 · about usual for this market over the last year')
})

test('a tilted camera keeps the ground under the pointer, fits the map and raises what sits above the ground', () => {
  const viewport = { width: 800, height: 500 }
  const bounds = { x0: -10, y0: -6, x1: 10, y1: 6 }
  const flat = fitCamera(bounds, viewport)
  const tilted = fitCamera(bounds, viewport, RELIEF_PITCH)
  assert.equal(flat.pitch, 0)
  assert.ok(tilted.k >= flat.k, 'a tilted map is shorter on screen, so it can be shown larger')
  const [, top] = toScreen(tilted, viewport, 0, bounds.y1)
  const [, bottom] = toScreen(tilted, viewport, 0, bounds.y0)
  assert.ok(top >= -0.001 && bottom <= 500.001)
  for (const [px, py] of [[100, 50], [400, 250], [700, 480]]) {
    const [x, y] = toWorld(tilted, viewport, px, py)
    const [sx, sy] = toScreen(tilted, viewport, x, y)
    assert.ok(Math.abs(sx - px) < 1e-9 && Math.abs(sy - py) < 1e-9)
  }
  // a well (negative z) shows lower on screen; a flat view shows no height at all
  assert.ok(toScreen(tilted, viewport, 0, 0, -1)[1] > toScreen(tilted, viewport, 0, 0, 0)[1])
  assert.equal(toScreen(flat, viewport, 0, 0, -1)[1], toScreen(flat, viewport, 0, 0, 0)[1])
  // a drag moves the ground with the pointer
  const before = toWorld(tilted, viewport, 300, 200)
  const after = toWorld(panBy(tilted, 40, -25), viewport, 340, 175)
  assert.ok(Math.abs(before[0] - after[0]) < 1e-9 && Math.abs(before[1] - after[1]) < 1e-9)
  const zoomed = zoomAt(tilted, viewport, tilted.k, 2, 300, 200)
  const kept = toWorld(zoomed, viewport, 300, 200)
  assert.ok(Math.abs(before[0] - kept[0]) < 1e-9 && Math.abs(before[1] - kept[1]) < 1e-9)
  assert.equal(zoomed.pitch, RELIEF_PITCH)
})

test('the map fits in the space the controls leave free', () => {
  const viewport = { width: 375, height: 600 }
  const bounds = { x0: -10, y0: -6, x1: 10, y1: 6 }
  const insets = { top: 150, right: 16, bottom: 72, left: 16 }
  const camera = fitCamera(bounds, viewport, RELIEF_PITCH, insets)
  const [left, top] = toScreen(camera, viewport, bounds.x0, bounds.y1)
  const [right, bottom] = toScreen(camera, viewport, bounds.x1, bounds.y0)
  assert.ok(left >= 16 - 1e-6 && right <= 375 - 16 + 1e-6)
  assert.ok(top >= 150 - 1e-6 && bottom <= 600 - 72 + 1e-6)
  // centred in the free area
  assert.ok(Math.abs((left + right) / 2 - (16 + (375 - 32) / 2)) < 1e-6)
  assert.ok(Math.abs((top + bottom) / 2 - (150 + (600 - 222) / 2)) < 1e-6)
})

test('the ground sinks under the regions, from their outlines and counts alone, and stays flat without any', () => {
  const square = (cx: number, cy: number, r: number): AtlasPoint[] => [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]]
  const region = (zoneId: string, memberCount: number, rings: AtlasPoint[][] | null) =>
    ({ zoneId, label: zoneId, memberCount, x: null, y: null, contour: rings ? { type: 'rings' as const, coverage: 0.8, rings } : null, publicRings: (rings ?? []).map((_, index) => index), contourByValue: null, leaders: [], labelSource: null, labelSupport: null, dominantSector: null, totalMarketCap: null, cohesion: null, fidelity: null, density: [] })
  const bounds = { x0: -10, y0: -10, x1: 10, y1: 10 }
  assert.equal(buildSheet(zoneWells([region('none', 5, null)]), bounds), null)
  assert.equal(groundAt(null, 0, 0), 0)
  // a hole adds no well of its own
  const ringed = zoneWells([region('ring', 9, [square(5, 0, 2), square(5, 0, 0.8)])])
  assert.equal(ringed.length, 1)
  const sheet = buildSheet(zoneWells([region('big', 100, [square(-5, 0, 2)]), region('small', 9, [square(5, 0, 2)])]), bounds)
  assert.ok(sheet)
  const deep = groundAt(sheet, -5, 0)
  const shallow = groundAt(sheet, 5, 0)
  assert.ok(deep < shallow && shallow < 0, 'a region with more companies sinks deeper')
  assert.ok(Math.abs(deep + sheet.depth) < sheet.depth * 0.05, 'the deepest point reaches the full depth')
  assert.equal(groundAt(sheet, 0, 9.5), 0, 'far from every region the ground is flat')

  // the pointer finds the point of the sunken ground it is over, where outlines and density patches are drawn
  const viewport = { width: 800, height: 500 }
  const camera = fitCamera(bounds, viewport, RELIEF_PITCH)
  for (const [x, y] of [[-5, 0], [-4.2, 1.1], [5, -0.5], [0, 9.5]] as AtlasPoint[]) {
    const [px, py] = toScreen(camera, viewport, x, y, groundAt(sheet, x, y))
    const [gx, gy] = toGround(camera, viewport, sheet, px, py)
    assert.ok(Math.abs(gx - x) < 1e-6 && Math.abs(gy - y) < 1e-6, `toGround finds (${x}, ${y})`)
  }
  // control: the flat inverse misses a point inside a well by the sink's offset
  const [px, py] = toScreen(camera, viewport, -5, 0, groundAt(sheet, -5, 0))
  const [, flatY] = toWorld(camera, viewport, px, py)
  assert.ok(Math.abs(flatY - 0) > 0.05, 'toWorld alone lands off a sunken point')
  assert.deepEqual(toGround(camera, viewport, null, px, py), toWorld(camera, viewport, px, py))
})

test('a bundle runs each real tie between companies on the map, and only those', () => {
  const positions = new Map([
    ['A1', { x: 0, y: 0, zoneId: 'a' }], ['A2', { x: 0, y: 2, zoneId: 'a' }],
    ['B1', { x: 10, y: 0, zoneId: 'b' }], ['B2', { x: 10, y: 2, zoneId: 'b' }],
  ])
  const strands = bundleStrands({
    zoneA: 'a', zoneB: 'b', tieCount: 5, structural: true, meanCorrelation: null,
    ties: [
      { source: 'A1', target: 'B1', correlation: 0.5 },
      { source: 'B2', target: 'A2', correlation: 0.4 },
      { source: 'A1', target: 'OFFMAP', correlation: 0.6 },
    ],
  }, positions)
  assert.equal(strands.length, 2, 'a tie with a company not on the map is left out')
  // every strand runs from zone a to zone b, whichever way the tie was written
  assert.deepEqual(strands.map((strand) => [strand.from, strand.to]), [[[0, 0], [10, 0]], [[0, 2], [10, 2]]])
  // the strands gather towards the middle
  for (const strand of strands) assert.ok(Math.abs(strand.c1[1] - 1) < Math.abs(strand.from[1] - 1) + 1e-9)
  const bundles = [
    { zoneA: 'a', zoneB: 'b', tieCount: 3, structural: true, ties: [], meanCorrelation: null },
    { zoneA: 'c', zoneB: 'a', tieCount: 9, structural: false, ties: [], meanCorrelation: null },
    { zoneA: 'b', zoneB: 'c', tieCount: 20, structural: true, ties: [], meanCorrelation: null },
  ]
  assert.deepEqual(focusBundles(bundles, 'a', 3).map((bundle) => bundle.tieCount), [9, 3])
})

test('search finds companies by ticker first, then names and regions', () => {
  const atlas = parseOverview(signedOut)
  assert.ok(atlas)
  assert.deepEqual(findOnMap('amd', atlas.nodes, atlas.zones).map((result) => result.kind === 'company' ? result.symbol : result.label), ['AMD'])
  assert.deepEqual(findOnMap('oil', atlas.nodes, atlas.zones).map((result) => result.kind), ['zone'])
  assert.deepEqual(findOnMap('  ', atlas.nodes, atlas.zones), [])
  const both = findOnMap('co', atlas.nodes, atlas.zones)
  assert.equal(both[0].kind === 'company' && both[0].symbol, 'COP', 'a ticker prefix ranks before a name match')
})

test('"Most connected" ranks by reach, and is empty signed out', () => {
  const atlas = parseOverview(signedOut)
  assert.ok(atlas)
  assert.deepEqual(mostConnected(atlas.nodes), [])
  const node = (symbol: string, reach: number | null) => ({ symbol, name: null, zoneId: 'z', x: 0, y: 0, level: 0, size: 0, bulk: 0.06, reach, well: null, loner: false, memberships: [], fidelity: null, themes: [], marketCap: null })
  assert.deepEqual(mostConnected([node('A', 0.2), node('B', 0.9), node('C', null), node('D', 0.9)], 2).map((item) => item.symbol), ['B', 'D'])
})

test('balls scale with the map on screen and the square root of the zoom, never under 1.4 px', () => {
  // the prototype at 1440 px: its 70-unit side fills 887 px, so the largest ball is 3.5 px
  assert.equal(ballRadius(0.28, 1, 887), 0.28 / 70 * 887)
  assert.equal(ballRadius(0.28, 4, 887), 2 * ballRadius(0.28, 1, 887))
  assert.equal(ballRadius(0.06, 1, 887), 1.4)
  const fit = fitCamera({ x0: 0, y0: 0, x1: 20, y1: 10 }, { width: 400, height: 400 })
  assert.equal(mapExtent({ x0: 0, y0: 0, x1: 20, y1: 10 }, fit), 200)
})

test('zone colours depend on the zone id only, so they hold from week to week', () => {
  const first = zoneHues([{ zoneId: 'b' }, { zoneId: 'a' }] as never)
  const second = zoneHues([{ zoneId: 'a' }, { zoneId: 'b' }] as never)
  assert.deepEqual([...first.entries()].sort(), [...second.entries()].sort())
  assert.notEqual(first.get('a'), first.get('b'))
})

test('a related company carries its last daily move, and the day of it, from the panel itself (ENG-272)', () => {
  const panel = parseCompanyPanel({
    asOf: '2026-11-06', symbol: 'PFE', zoneId: 'z1',
    access: signedOutAccess,
    neighbours: [
      { symbol: 'LLY', name: 'Eli Lilly', zoneId: 'z1', correlation: 0.52, changePercent: 1.25, changeAsOf: '2026-11-05' },
      { symbol: 'MRK', name: 'Merck', zoneId: 'z1', correlation: 0.48, changePercent: null, changeAsOf: null },
      { symbol: 'AMGN', name: 'Amgen', zoneId: 'z1', correlation: 0.41, changePercent: 'n/a', changeAsOf: '2026-11-05' },
      { symbol: 'BMY', name: 'Bristol Myers', zoneId: 'z1', correlation: 0.4, changePercent: 2 },
      { symbol: 'GILD', name: 'Gilead', zoneId: 'z1', correlation: 0.39, changePercent: 2, changeAsOf: 'yesterday' },
    ],
    neighbourCount: 5,
  })
  assert.ok(panel)
  // A move without its day could be of any session: it is not shown.
  assert.deepEqual(panel.neighbours.map((n) => [n.symbol, n.move]), [['LLY', { percent: 1.25, day: '2026-11-05' }], ['MRK', null], ['AMGN', null], ['BMY', null], ['GILD', null]])
})

// ------------------------------------------------------------ signed out after FV-30 (ENG-232)

// The signed-out overview as the backend sends it (FV-31): the real outline, banded density squares, named leaders.
const signedOutMap = {
  ...signedOut,
  access: signedOutAccess,
  nodes: undefined,
  zones: [
    {
      zoneId: 'residual-a', label: 'Semiconductors', labelSource: 'industry', memberCount: 40, x: 1, y: 2,
      // an island with a hole, and a ring too short to draw
      contour: { type: 'rings', coverage: 0.8, rings: [[[0, 0], [4, 0], [4, 4], [0, 4]], square(3, 3, 0.4), [[9, 9], [9]]] },
      leaders: [{ symbol: 'AMD', name: 'Advanced Micro Devices' }, { symbol: 'NVDA', name: null }, 'AVGO', { symbol: 'MU' }, { symbol: 'TSM', name: 'TSMC' }, { name: 'no symbol' }],
      density: [
        { x: 2, y: 2, side: 4, countMin: 6, countMax: 10 },
        { x: 0.5, y: 0.5, side: 1, countMin: 21, countMax: null },
        { x: 3.5, y: 0.5, side: 1, countMin: 3, countMax: 5 },
        { x: 3, y: 3, side: 1, countMin: 6 },
        { x: 'far', y: 3, side: 1, countMin: 6, countMax: 10 },
        { x: 1, y: 3, side: 1, countMin: 11, countMax: 4 },
        { x: 1, y: 3, side: 1, countMin: 2, countMax: 4 },
        { x: 1, y: 3, side: 0, countMin: 3, countMax: 5 },
      ],
    },
    { zoneId: 'residual-b', label: 'Oil & Gas', labelSource: 'industry', memberCount: 30, x: -4, y: -1, contour: { type: 'rings', rings: [square(-4, -1, 1)] }, leaders: [], density: [{ x: -4, y: -1, side: 2, countMin: 11, countMax: 20 }] },
  ],
}

test('a signed-out zone reads its real outline, its density squares and four named leaders, and drops what is malformed', () => {
  const atlas = parseOverview(signedOutMap)
  assert.ok(atlas)
  const [a, b] = atlas.zones
  assert.equal(a.contour?.rings.length, 2)
  // the name sits at the middle of the largest ring, as signed in: the centre the backend sends (1, 2) is not used
  assert.deepEqual([a.x, a.y], [2, 2])
  assert.deepEqual(a.leaders, [{ symbol: 'AMD', name: 'Advanced Micro Devices' }, { symbol: 'NVDA', name: null }, { symbol: 'AVGO', name: null }, { symbol: 'MU', name: null }])
  // a missing top, a malformed place, an upside-down band, fewer than three or no side is dropped; the open top band stays
  assert.deepEqual(a.density, [
    { x: 2, y: 2, side: 4, countMin: 6, countMax: 10 },
    { x: 0.5, y: 0.5, side: 1, countMin: 21, countMax: null },
    { x: 3.5, y: 0.5, side: 1, countMin: 3, countMax: 5 },
  ])
  assert.equal(b.density.length, 1)
  // signed in, leaders are plain symbols and no density arrives
  const free = parseOverview({ ...signedOutMap, access: freeAccess, zones: [{ zoneId: 'z', label: 'Z', memberCount: 3, leaders: ['NVDA', 'AMD', 'NVDA', 7] }] })
  assert.deepEqual(free?.zones[0].leaders, [{ symbol: 'NVDA', name: null }, { symbol: 'AMD', name: null }])
  assert.deepEqual(free?.zones[0].density, [])
})

test('a density square reads as its band, is found inside its region (the smallest first) and is weighed against the map', () => {
  assert.equal(densityBand({ countMin: 6, countMax: 10 }), '6–10')
  assert.equal(densityText({ countMin: 21, countMax: null }), '21+ companies here')
  assert.equal(densityText({ countMin: 3, countMax: 5 }), '3–5 companies here')
  assert.deepEqual([3, 6, 11, 21].map((countMin) => densityShade({ countMin })), [0, 1, 2, 3])
  const atlas = parseOverview(signedOutMap)
  assert.ok(atlas)
  // a small square inside a larger one wins
  assert.deepEqual(densityAt(atlas.zones, 0.4, 0.4)?.square, { x: 0.5, y: 0.5, side: 1, countMin: 21, countMax: null })
  assert.deepEqual(densityAt(atlas.zones, 2, 2)?.square.side, 4)
  // inside a square but in the region's hole: nothing
  assert.equal(densityAt(atlas.zones, 3, 3), null)
  assert.equal(densityAt(atlas.zones, 9, 9), null)
  // weighed by band over area: the small 21+ square is the densest on the map, the large 6–10 square the sparsest
  const levels = densityLevels(atlas.zones).get('residual-a') ?? []
  assert.equal(levels[1], 1)
  assert.equal(levels[0], 0)
  // its band is said inside the region, even when the square's middle is in a hole
  const zone = atlas.zones[0]
  assert.deepEqual(densityLabelAt(zone, zone.density[1]), [0.5, 0.5])
  const inHole = { x: 3, y: 3, side: 1, countMin: 3, countMax: 5 }
  const at = densityLabelAt(zone, inHole)
  assert.ok(Math.abs(at[0] - 3) > 0.39 || Math.abs(at[1] - 3) > 0.39)
  // the panel says the patches in words, densest band first
  assert.deepEqual(densityBands(zone), [{ band: '21+', patches: 1, shade: 3 }, { band: '6–10', patches: 1, shade: 1 }, { band: '3–5', patches: 1, shade: 0 }])
})

test('the invite waits for level 2\'s zoom and for patches in view', () => {
  const atlas = parseOverview(signedOutMap)
  assert.ok(atlas)
  assert.equal(DENSITY_INVITE_ZOOM, LEVEL_ZOOM[2])
  assert.equal(squaresInView(atlas.zones, { x0: 20, y0: 20, x1: 30, y1: 30 }), 0)
  assert.equal(squaresInView(atlas.zones, { x0: 0, y0: 0, x1: 1, y1: 1 }), 2)
})

test('signed out, a region panel is built from the map on the page: name, size, named leaders and tie counts', () => {
  const atlas = parseOverview(signedOutMap)
  assert.ok(atlas)
  const panel = signedOutZonePanel(atlas, 'residual-a')
  assert.ok(panel)
  assert.equal(panel.label, 'Semiconductors')
  assert.equal(panel.memberCount, 40)
  assert.deepEqual(panel.leaders, [
    { symbol: 'AMD', name: 'Advanced Micro Devices' }, { symbol: 'NVDA', name: null }, { symbol: 'AVGO', name: null }, { symbol: 'MU', name: null },
  ])
  assert.deepEqual(panel.links, [{ zoneId: 'residual-b', tieCount: 12, meanCorrelation: null }])
  assert.deepEqual(panel.members, [])
  assert.equal(signedOutZonePanel(atlas, 'missing'), null)
})

test('ghost strands run edge to edge, from the company\'s region to each other region its ties land in, weighted by share', () => {
  const atlas = parseOverview(signedOutMap)
  assert.ok(atlas)
  const zones = new Map(atlas.zones.map((zone) => [zone.zoneId, zone]))
  const memberships = [
    { zoneId: 'residual-a', label: null, share: 0.7 },
    { zoneId: 'residual-b', label: null, share: 0.3 },
    { zoneId: 'gone', label: null, share: 0.1 },
    { zoneId: 'residual-b', label: null, share: 0 },
  ]
  const strands = ghostStrands('residual-a', memberships, zones)
  assert.equal(strands.length, 1)
  assert.equal(strands[0].zoneId, 'residual-b')
  assert.equal(strands[0].share, 0.3)
  // it starts where the line from the middle (2, 2) towards (-4, -1) leaves the square [0, 4]: at x = 0
  assert.ok(Math.abs(strands[0].from[0]) < 0.01)
  assert.ok(Math.abs(strands[0].from[1] - 1) < 0.01)
  assert.deepEqual(strands[0].to, [-4, -1])
  assert.deepEqual(ghostStrands('gone', memberships, zones), [])
  // a region with no centre (too few companies to draw) has no strands and no edge
  const centreless = { ...atlas.zones[0], x: null, y: null, contour: null }
  assert.equal(regionEdge(centreless, [0, 0]), null)
  assert.deepEqual(ghostStrands('residual-a', memberships, new Map([['residual-a', centreless], ['residual-b', atlas.zones[1]]])), [])
})

test('sign-up and sign-in from the atlas carry the view back, and the view is read back defensively', () => {
  assert.equal(atlasViewPath(), '/markets/network')
  assert.equal(atlasViewPath({ company: 'nvda', zone: 'residual-a' }), '/markets/network?c=NVDA')
  assert.equal(atlasViewPath({ zone: 'residual-a' }), '/markets/network?z=residual-a')
  assert.equal(atlasAuthHref('sign-up', { company: 'NVDA' }), '/sign-up?redirect_url=%2Fmarkets%2Fnetwork%3Fc%3DNVDA')
  assert.equal(atlasAuthHref('sign-in'), '/sign-in?redirect_url=%2Fmarkets%2Fnetwork')
  assert.equal(atlasAuthHref('sign-up', { zone: '../admin' }), '/sign-up?redirect_url=%2Fmarkets%2Fnetwork')
  assert.deepEqual(readAtlasView('?c=nvda&ref=mail'), { company: 'NVDA', zone: null })
  assert.deepEqual(readAtlasView('?z=residual-a'), { company: null, zone: 'residual-a' })
  assert.deepEqual(readAtlasView('?c=%3Cscript%3E&z=..%2F'), { company: null, zone: null })
  assert.equal(withoutAtlasView('?c=NVDA&ref=mail'), '?ref=mail')
  assert.equal(withoutAtlasView('?z=a'), '')
})

test('a signed-in company panel carries its place and level; a signed-out one never does', () => {
  const inside = parseCompanyPanel({ asOf: '2026-10-16', access: freeAccess, symbol: 'AMD', zoneId: 'z1', x: 1.25, y: -2, level: 2 })
  assert.deepEqual([inside?.x, inside?.y, inside?.level], [1.25, -2, 2])
  // signed out the keys are absent, even when a place arrives
  const outside = parseCompanyPanel({ asOf: '2026-10-16', access: signedOutAccess, symbol: 'AMD', zoneId: 'z1', x: 1, y: 2, level: 0 })
  assert.ok(outside)
  assert.deepEqual(['x', 'y', 'level'].filter((key) => key in outside), [])
})

test('one map in every tier: signed out and free project the same outlines, holes and names, from the fixture backend (FV-31)', () => {
  // the fixture backend's own answers (e2e/fixtures/market-atlas.mjs), which the browser specs use too
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fixtures = require('../../e2e/fixtures/market-atlas.mjs') as { atlasOverviewFixture: (options: { signedIn: boolean; level: number; bbox: null }) => unknown }
  const raw = fixtures.atlasOverviewFixture({ signedIn: true, level: 1, bbox: null }) as { zones: Array<Record<string, unknown>> }
  const signedOutAtlas = parseOverview(fixtures.atlasOverviewFixture({ signedIn: false, level: 1, bbox: null }))
  const freeAtlas = parseOverview(raw)
  // the same answer from a reader that ignores `publicRings` (as before it was sent): every signed-in ring lays out
  const ignoringAtlas = parseOverview({ ...raw, zones: raw.zones.map((zone) => ({ ...zone, publicRings: undefined })) })
  assert.ok(signedOutAtlas && freeAtlas && ignoringAtlas)
  assert.equal(signedOutAtlas.nodes.length, 0)
  assert.ok(freeAtlas.nodes.length > 0)
  // the fixture holds what the k-rule changes on production data: signed in, Beta has an island of one, Gamma a
  // hole of one and Pair (two companies) an outline, which the signed-out map drops, fills and leaves out
  const zone = (atlas: typeof freeAtlas, zoneId: string) => atlas.zones.find((item) => item.zoneId === zoneId)
  assert.deepEqual(['fx-zone-beta', 'fx-zone-gamma', 'fx-zone-pair'].map((id) => [zone(freeAtlas, id)?.contour?.rings.length, zone(freeAtlas, id)?.publicRings.length, zone(signedOutAtlas, id)?.contour?.rings.length ?? 0]), [[3, 2, 2], [3, 2, 2], [1, 0, 0]])
  assert.deepEqual(zone(freeAtlas, 'fx-zone-beta')?.publicRings, [1, 2])
  // The public rings and names of `b` (picked by `pick`'s indices) against those of the signed-out map `a`; a
  // region with no public ring has no name signed out, and is named, drawn on top, signed in.
  type Geometry = ReturnType<typeof regionScreenGeometry>
  const furthest = (a: Geometry, b: Geometry, pick: Geometry = b) => {
    assert.deepEqual(a.map((item) => item.zoneId), b.map((item) => item.zoneId))
    let worst = 0
    a.forEach((item, z) => {
      const other = pick[z].publicRings.map((index) => b[z].rings[index])
      assert.deepEqual(item.publicRings, item.rings.map((_, index) => index), `${item.zoneId}: signed out every ring is public`)
      assert.equal(item.rings.length, other.length, `${item.zoneId} public rings`)
      item.rings.forEach((ring, r) => {
        assert.equal(ring.length, other[r].length, `${item.zoneId} ring ${r}`)
        ring.forEach(([x, y], i) => { worst = Math.max(worst, Math.hypot(x - other[r][i][0], y - other[r][i][1])) })
      })
      if (!other.length) {
        assert.equal(item.label, null, `${item.zoneId}: no name signed out without an outline`)
        assert.ok(b[z].label && b[z].rings.length, `${item.zoneId}: drawn and named signed in`)
        return
      }
      assert.ok(item.label && b[z].label, `${item.zoneId} named in both`)
      worst = Math.max(worst, Math.hypot(item.label[0] - b[z].label[0], item.label[1] - b[z].label[1]))
    })
    return worst
  }
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const insets = { top: 72, right: 16, bottom: 120, left: 16 }
    const out = regionScreenGeometry(signedOutAtlas, viewport, insets)
    const free = regionScreenGeometry(freeAtlas, viewport, insets)
    assert.ok(out.every((item) => item.zoneId === 'fx-zone-pair' || (item.label !== null && item.rings.length > 0)))
    assert.ok(furthest(out, free) < 0.01, `identical at ${viewport.width}`)
    // positive control: a reader that lays out every signed-in ring (ignoring `publicRings`) moves the map
    const ignoring = regionScreenGeometry(ignoringAtlas, viewport, insets)
    assert.ok(furthest(out, ignoring, free) > 1, `ignoring publicRings differs at ${viewport.width}`)
    // positive control: an outline a hair off in one tier is caught
    const nudged = { ...freeAtlas, zones: freeAtlas.zones.map((zone, index) => (index === 1 && zone.contour ? { ...zone, contour: { ...zone.contour, rings: zone.contour.rings.map((ring) => ring.map(([x, y]): AtlasPoint => [x + 0.05, y])) } } : zone)) }
    assert.ok(furthest(out, regionScreenGeometry(nudged, viewport, insets)) > 1, `a moved outline differs at ${viewport.width}`)
    // positive control: a name placed from another centre is caught
    const moved = { ...freeAtlas, zones: freeAtlas.zones.map((zone, index) => (index === 0 && zone.x !== null ? { ...zone, x: zone.x + 0.3 } : zone)) }
    assert.ok(furthest(out, regionScreenGeometry(moved, viewport, insets)) > 1, `a moved name differs at ${viewport.width}`)
  }
})

test('a signed-out browser may read the base overview and one company panel, and nothing else', () => {
  assert.doesNotThrow(() => assertSignedOutReads([]))
  assert.doesNotThrow(() => assertSignedOutReads(['/api/atlas?level=0', '/api/atlas?level=1', '/api/atlas/companies/FXA3', '/api/atlas/companies/BRK.B']))
  // positive control: every locked read is caught
  for (const read of [
    '/api/atlas?level=2',
    '/api/atlas?level=1&bbox=-1,-1,1,1',
    '/api/atlas?bbox=-1,-1,1,1',
    '/api/atlas',
    '/api/atlas?level=1&asOf=2026-10-09',
    '/api/atlas?level=1&lens=total',
    '/api/atlas/zones/x',
    '/api/atlas/weeks',
    '/api/atlas/movement?from=2026-04-17&to=2026-10-16',
    '/api/atlas/themes',
    '/api/atlas/themes/fx-ai',
    '/api/atlas/influence',
    '/api/atlas/compare?a=FXA1&b=FXB1',
    '/api/atlas/set?members=FXA1,FXA2',
    '/api/atlas/test?a=FXA1&b=FXB1',
    '/api/atlas/companies/FXA3?lens=total',
    '/api/atlas/companies/FXA3?asOf=2026-10-09',
    '/api/atlas/companies/not a ticker!',
  ]) assert.throws(() => assertSignedOutReads(['/api/atlas?level=1', read]), /signed out read/, read)
})

test('signed out, the parser drops whatever only a signed-in reader receives, even when the answer carries it', () => {
  const leaky = {
    asOf: '2026-10-16', access: signedOutAccess, level: 1,
    zones: [{
      zoneId: 'a', label: 'A', memberCount: 9, contour: { type: 'rings', coverage: 0.8, rings: [[[0, 0], [2, 0], [2, 2], [0, 2]]] },
      contourByValue: { type: 'rings', coverage: 0.8, rings: [[[0, 0], [3, 0], [3, 3], [0, 3]]] },
      labelSupport: 0.6, dominantSector: 'Tech', totalMarketCap: 5e11, cohesion: 0.4, fidelity: 0.8,
    }, { zoneId: 'b', label: 'B', memberCount: 4, contour: { type: 'rings', coverage: 0.8, rings: [[[5, 0], [6, 0], [6, 1], [5, 1]]] } }],
    bundles: [{ zoneA: 'a', zoneB: 'b', tieCount: 3, meanCorrelation: 0.31, ties: [{ source: 'X', target: 'Y', correlation: 0.4 }] }],
    marketCorrelation: { value: 0.07, comparedWithLastYear: 'usual', weeksCompared: 52 },
    reachMax: 0.9,
  }
  const overview = parseOverview(leaky)
  assert.ok(overview)
  const [zone] = overview.zones
  assert.deepEqual([zone.contourByValue, zone.labelSupport, zone.dominantSector, zone.totalMarketCap, zone.cohesion, zone.fidelity], [null, null, null, null, null, null])
  assert.deepEqual(overview.bundles.map((bundle) => [bundle.tieCount, bundle.ties.length, bundle.meanCorrelation]), [[3, 0, null]])
  assert.equal(overview.marketCorrelation, null)
  assert.equal(overview.reachMax, null)
  // positive control: the same answer for a free reader keeps them
  const free = parseOverview({ ...leaky, access: freeAccess })
  assert.equal(free?.zones[0].cohesion, 0.4)
  assert.equal(free?.bundles[0].meanCorrelation, 0.31)
  assert.equal(free?.reachMax, 0.9)

  const panel = {
    asOf: '2026-10-16', symbol: 'FXA3', zoneId: 'a', marketCap: 1.2e11, fidelity: 0.7, reach: 0.4, volatility20d: 0.3,
    themes: [{ themeId: 'fx-ai', label: 'AI' }],
    neighbours: [{ symbol: 'FXA1', zoneId: 'a', correlation: 0.62, total: 0.7, trend: 'stronger', changePercent: 4, changeAsOf: '2026-10-15' }],
  }
  const out = parseCompanyPanel({ ...panel, access: signedOutAccess })
  assert.ok(out)
  assert.deepEqual([out.marketCap, out.fidelity, out.reach, out.volatility20d, out.themes], [null, null, null, null, []])
  // the strongest ties stay as the backend sends them, without what is signed-in only
  assert.deepEqual(out.neighbours, [{ symbol: 'FXA1', name: null, zoneId: 'a', correlation: 0.62, total: null, trend: null, move: { percent: 4, day: '2026-10-15' } }])
  const kept = parseCompanyPanel({ ...panel, access: freeAccess })
  assert.deepEqual([kept?.marketCap, kept?.neighbours[0].total, kept?.neighbours[0].trend, kept?.themes.length], [1.2e11, 0.7, 'stronger', 1])
})
