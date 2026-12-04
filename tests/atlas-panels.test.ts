import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCompanyPanel, parseOverview, parseZonePanel, type AtlasZone } from '../lib/atlas-model'
import {
  betweenRegions,
  cohesionDots,
  coverageOf,
  linkText,
  mergedReading,
  movesWithOthers,
  nameSourceLine,
  namingNote,
  regionChanges,
  regionReading,
  regionStrip,
  stripLabelLimit,
  stripMeasures,
  stripWindow,
  STRIP_MIN_SEGMENT,
  topLinks,
} from '../lib/atlas-panels'

const access = { tier: 'free', maxLevel: 3, historyWeeks: 0, lines: true, bundleTies: true, truePositions: true, movement: false }

function zone(zoneId: string, extra: Partial<AtlasZone> = {}): AtlasZone {
  return { zoneId, label: zoneId, memberCount: 10, x: 0, y: 0, contour: null, publicRings: [], contourByValue: null, leaders: [], labelSource: null, labelSupport: null, dominantSector: null, totalMarketCap: null, cohesion: null, fidelity: null, density: [], ...extra }
}

test('zones, bundles and panels read the region facts, and drop what is malformed', () => {
  const atlas = parseOverview({
    asOf: '2026-10-16', access, level: 1,
    zones: [
      { zoneId: 'a', label: 'A', memberCount: 4, labelSource: 'industry', labelSupport: 0.67, dominantSector: 'Tech', totalMarketCap: 5e11, cohesion: 0.42, fidelity: 0.8 },
      { zoneId: 'b', label: 'B', memberCount: 4, labelSource: 'planet', labelSupport: 3, totalMarketCap: -1 },
    ],
    nodes: [],
    bundles: [{ zoneA: 'a', zoneB: 'b', tieCount: 9, meanCorrelation: 0.31 }, { zoneA: 'a', zoneB: 'b', tieCount: 2 }],
  })
  assert.ok(atlas)
  assert.deepEqual([atlas.zones[0].labelSource, atlas.zones[0].labelSupport, atlas.zones[0].dominantSector, atlas.zones[0].totalMarketCap, atlas.zones[0].cohesion, atlas.zones[0].fidelity], ['industry', 0.67, 'Tech', 5e11, 0.42, 0.8])
  assert.deepEqual([atlas.zones[1].labelSource, atlas.zones[1].labelSupport, atlas.zones[1].totalMarketCap], [null, null, null])
  assert.deepEqual(atlas.bundles.map((bundle) => bundle.meanCorrelation), [0.31, null])

  const panel = parseZonePanel({
    asOf: '2026-10-16', access, zoneId: 'a', label: 'A', memberCount: 4, sharedCount: 2, fidelity: 0.8,
    members: [{ symbol: 'AAA', industry: 'Chips', share: 1 }],
    subIndustries: [{ industry: 'Chips', count: 3 }, { industry: '', count: 1 }, { industry: 'X', count: 0 }],
    relevant: [{ symbol: 'AAA', name: 'A co', zoneId: 'a', share: 0.9 }, { symbol: 'BBB', share: 0 }],
    bundles: [{ zoneA: 'b', zoneB: 'a', tieCount: 3, meanCorrelation: 0.2 }, { zoneA: 'a', zoneB: 'c', tieCount: 9 }, { zoneA: 'x', zoneB: 'y', tieCount: 5 }],
  })
  assert.ok(panel)
  assert.equal(panel.sharedCount, 2)
  assert.equal(panel.members[0].industry, 'Chips')
  assert.deepEqual(panel.subIndustries, [{ industry: 'Chips', count: 3 }])
  assert.deepEqual(panel.relevant.map((item) => item.symbol), ['AAA'])
  assert.deepEqual(panel.links, [{ zoneId: 'c', tieCount: 9, meanCorrelation: null }, { zoneId: 'b', tieCount: 3, meanCorrelation: 0.2 }])
  // a local route passes the parsed panel on: it reads again unchanged
  assert.deepEqual(parseZonePanel(JSON.parse(JSON.stringify(panel))), panel)
  assert.equal(parseZonePanel({ asOf: '2026-10-16', access, zoneId: 'a' })?.sharedCount, null)

  const company = parseCompanyPanel({ asOf: '2026-10-16', access, symbol: 'AAA', zoneId: 'a', loner: true, reach: 0.4, volatility20d: 0.32 })
  assert.deepEqual([company?.loner, company?.reach, company?.volatility20d], [true, 0.4, 0.32])
  assert.equal(parseCompanyPanel({ asOf: '2026-10-16', access, symbol: 'AAA', zoneId: 'a', volatility20d: -1 })?.volatility20d, null)
})

test('cohesion dots rank regions from loose to tight, and signed out there are none', () => {
  const dots = cohesionDots([zone('a', { cohesion: 0.1 }), zone('b', { cohesion: 0.2 }), zone('c', { cohesion: 0.3 }), zone('d', { cohesion: 0.4 }), zone('e', { cohesion: 0.5 }), zone('f')])
  assert.deepEqual([...dots.entries()], [['a', 1], ['b', 2], ['c', 3], ['d', 4], ['e', 5]])
  assert.equal(cohesionDots([zone('a')]).size, 0)
})

test('the region strip sizes regions as the map does, and the changes count moves in and out', () => {
  const zones = [zone('alpha', { memberCount: 10, totalMarketCap: 1e9 }), zone('beta', { memberCount: 5, totalMarketCap: 9e9 }), zone('gamma_x', { memberCount: 7, totalMarketCap: 2e9 }), zone('empty', { memberCount: 0 })]
  const strip = regionStrip(zones)
  assert.equal(strip.by, 'companies')
  assert.deepEqual(strip.segments.map((segment) => [segment.zone.zoneId, segment.weight]), [['alpha', 10], ['gamma_x', 7], ['beta', 5]])
  assert.equal(strip.total, 22)
  assert.equal(Math.round(strip.segments.reduce((sum, segment) => sum + segment.share, 0) * 1000), 1000)
  const value = regionStrip(zones, 'value')
  assert.equal(value.by, 'value')
  assert.deepEqual(value.segments.map((segment) => segment.zone.zoneId), ['beta', 'gamma_x', 'alpha'])
  // a region without a value: the strip keeps every region and sizes by companies
  assert.equal(regionStrip([...zones, zone('delta', { memberCount: 3 })], 'value').by, 'companies')
  assert.deepEqual(regionStrip([]).segments, [])
  assert.equal(regionReading(zones[2], 'companies', null), 'gamma x · 7')
  assert.equal(regionReading(zones[1], 'value', '$9B'), 'beta · $9B')
  // names go inside every segment that holds one, once the strip is wider than a phone's
  assert.deepEqual([stripLabelLimit(343), stripLabelLimit(736), stripLabelLimit(900)], [0, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY])
  const changes = regionChanges([
    { symbol: 'A', fromZoneId: 'beta', toZoneId: 'alpha', from: null, move: 3, shareGain: 0.5, tiesIn: [], tiesOut: [], flow: true },
    { symbol: 'B', fromZoneId: 'beta', toZoneId: 'alpha', from: null, move: 3, shareGain: 0.5, tiesIn: [], tiesOut: [], flow: true },
    { symbol: 'C', fromZoneId: 'beta', toZoneId: 'alpha', from: null, move: 1, shareGain: 0, tiesIn: [], tiesOut: [], flow: false },
  ])
  assert.deepEqual(changes.get('alpha'), { joined: 2, left: 0 })
  assert.deepEqual(changes.get('beta'), { joined: 0, left: 2 })
})

test('links, notes and metrics follow the prototype wording', () => {
  const bundles = Array.from({ length: 20 }, (_, i) => ({ zoneA: `a${i}`, zoneB: `b${i}`, tieCount: i + 1, structural: false, ties: [], meanCorrelation: i % 2 ? 0.25 : null }))
  assert.deepEqual(topLinks(bundles).map((bundle) => bundle.tieCount).slice(0, 3), [20, 19, 18])
  assert.equal(topLinks(bundles).length, 15)
  assert.equal(linkText(38, 0.314), '38 ties · 0.31')
  assert.equal(linkText(38, null), '38 ties')
  assert.equal(namingNote('industry', 'Oil_gas', 0.67), 'Named after the industry "Oil gas", which 67% of its companies share. The name is a guide; the region itself comes from prices.')
  assert.equal(namingNote(null, 'X', 0.5), null)
  assert.equal(nameSourceLine('theme', 0.5), 'Named after the theme most of them share (50%)')
  assert.equal(coverageOf({ type: 'rings', coverage: 0.75, rings: [] }), 0.75)
  assert.equal(coverageOf({ type: 'rings', coverage: 0, rings: [] }), 0.8)
  assert.equal(betweenRegions([{ zoneId: 'a', label: null, share: 0.8 }, { zoneId: 'b', label: null, share: 0.2 }]), true)
  assert.equal(betweenRegions([{ zoneId: 'a', label: null, share: 0.9 }, { zoneId: 'b', label: null, share: 0.1 }]), false)
  assert.equal(movesWithOthers(0.36, 0.72), '50%')
  assert.equal(movesWithOthers(null, 0.72), null)
})

test('Size by offers what the week carries: companies, value, moves together, and changes locked unless Pro', () => {
  const zones = [
    zone('alpha', { memberCount: 10, totalMarketCap: 1e9, cohesion: 0.2 }),
    zone('beta', { memberCount: 5, totalMarketCap: 9e9, cohesion: 0.4 }),
    zone('gamma', { memberCount: 7, totalMarketCap: 2e9, cohesion: null }),
  ]
  assert.deepEqual(stripMeasures(zones, { signedIn: true }), ['companies', 'value', 'cohesion', 'changed'])
  // signed out the week carries counts alone: one option, so no control (FV-29)
  const bare = zones.map((item) => ({ ...item, totalMarketCap: null, cohesion: null }))
  assert.deepEqual(stripMeasures(bare, { signedIn: false }), ['companies'])
  assert.deepEqual(stripMeasures(bare, { signedIn: true }), ['companies'])

  const cohesion = regionStrip(zones, 'cohesion')
  assert.equal(cohesion.by, 'cohesion')
  // widths and order follow the measure; a region without one keeps a segment at the end
  assert.deepEqual(cohesion.segments.map((segment) => [segment.zone.zoneId, segment.weight]), [['beta', 0.4], ['alpha', 0.2], ['gamma', 0]])
  assert.equal(regionReading(zones[1], 'cohesion', null), 'beta · 0.40')
  assert.equal(regionReading(zones[2], 'cohesion', null), 'gamma · not measured')
  assert.equal(regionStrip(bare, 'cohesion').by, 'companies')

  const changes = new Map([['gamma', { joined: 3, left: 1 }], ['alpha', { joined: 1, left: 0 }]])
  const changed = regionStrip(zones, 'changed', changes)
  assert.deepEqual(changed.segments.map((segment) => [segment.zone.zoneId, segment.weight]), [['gamma', 4], ['alpha', 1], ['beta', 0]])
  assert.equal(regionReading(zones[2], 'changed', null, changes.get('gamma')), 'gamma · +3 −1')
  // before the six-month moves have loaded the strip stays sized by companies
  assert.equal(regionStrip(zones, 'changed', null).by, 'companies')
})

test('a week of 40 regions fits the strip: 24 px segments, the smallest merged into a "+N" that opens into them', () => {
  // a real week: a few large regions and a long tail of small ones
  const zones = Array.from({ length: 40 }, (_, index) => zone(`region_${String(index).padStart(2, '0')}`, { memberCount: Math.max(3, Math.round(180 / (index + 1))) }))
  const strip = regionStrip(zones)
  assert.equal(strip.segments.length, 40)
  for (const width of [343, 540, 736, 1200]) {
    const view = stripWindow(strip.segments, width)
    const tiles = view.shown.length + (view.rest.length ? 1 : 0)
    assert.ok(tiles * STRIP_MIN_SEGMENT + (tiles - 1) <= width, `fits ${width}`)
    assert.equal(view.back, false)
    assert.equal(view.shown.length + view.rest.length, 40)
    // the merged ones are the smallest
    if (view.rest.length) assert.ok(view.rest.every((segment) => segment.weight <= view.shown[view.shown.length - 1].weight))
  }
  // a region keeps its own segment only while its share of the width is 24 px or more
  const phone = stripWindow(strip.segments, 343)
  const room = 343 - phone.shown.length
  assert.ok(phone.shown.every((segment) => segment.share * room >= STRIP_MIN_SEGMENT))
  assert.ok(phone.rest.length > 0)
  assert.equal(mergedReading(phone.rest), `${phone.rest.length} more regions · ${phone.rest.reduce((sum, segment) => sum + segment.zone.memberCount, 0)} companies`)
  // opened: a way back, then the merged regions, again merging what does not fit
  const opened = stripWindow(strip.segments, 343, phone.shown.length)
  assert.equal(opened.back, true)
  assert.equal(opened.shown[0], strip.segments[phone.shown.length])
  assert.ok((opened.shown.length + (opened.rest.length ? 1 : 0)) * STRIP_MIN_SEGMENT + 32 <= 343)
  // each "+N" opens into the next ones until the last region is reached
  let offset = phone.shown.length
  let view = opened
  let steps = 1
  while (view.rest.length) {
    offset += view.shown.length
    view = stripWindow(strip.segments, 343, offset)
    steps += 1
  }
  assert.equal(view.shown[view.shown.length - 1], strip.segments[39])
  assert.ok(steps <= 6)
  // three regions never merge; before the bar is measured every region is shown
  assert.equal(stripWindow(regionStrip(zones.slice(0, 3)).segments, 200).rest.length, 0)
  assert.equal(stripWindow(strip.segments, 0).shown.length, 40)
})
