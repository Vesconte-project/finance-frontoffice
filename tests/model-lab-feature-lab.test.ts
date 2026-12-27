import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { parseCapabilities } from '../lib/model-lab/capabilities'
import { camelizeKeys } from '../lib/model-lab/case'
import { ModelLabError } from '../lib/model-lab/contract'
import { CAPABILITIES_RICH } from '../lib/model-lab/fixtures/capabilities-rich'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { BE40_CATALOGUE } from '../lib/model-lab/fixtures/feature-catalogue'
import { withBe40Catalogue, withoutCatalogue } from '../lib/model-lab/fixtures/feature-use'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import {
  ALWAYS_IN, OUTSIDE_FAMILIES, catalogueView, compareSets, familiesLeftOut, findFeature, isFeatureId, lagText, modelsText,
  pickedSets, sourceWord, timingWord, vesconteSets,
} from '../lib/model-lab/feature-lab'
import { changedInputs, inputName, inputWords } from '../lib/model-lab/input-words'
import { evidenceTarget, groupLink, groupModels, groupRows, groupTable, linkText, marketSeries, parseGroupQuery, samePublication } from '../lib/model-lab/feature-catalogue'
import {
  EVIDENCE_SCHEMA_VERSION, FEATURE_EVIDENCE_ROUTE, MAP_SCHEMA_VERSION, featureEvidencePath, featureMapPath, parseEvidenceResponse, parseFeatureEvidence, parseFeatureMap, parseMapResponse, readFeatureEvidence, readFeatureMap,
} from '../lib/model-lab/feature-stats'
import { FEATURE_EVIDENCE_SYNTHETIC } from '../lib/model-lab/fixtures/feature-evidence'
import { FEATURE_MAP_SYNTHETIC } from '../lib/model-lab/fixtures/feature-map'
import { USE_LOCKED_REASON, modelCount, ordinal, parseFeatureUse, readFeatureUse, usedBy } from '../lib/model-lab/feature-use'
import { LAB_NAV, labHref } from '../lib/model-lab/ia'
import { createPlatformClient } from '../lib/platform-client'
import { STATE_COPY } from '../lib/state-copy'
import { readRepoFile } from './copy-scan'

/*
 * The Feature Lab (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets) over BE-40:
 * the capabilities catalogue (`features.catalogue`, each entry with `source` and `in_runs`,
 * plus `catalogue_sources`) and "Used by" (`GET /v1/model-lab/features/used-by`). The payloads below are the
 * backend's own (BE-40 report, finance-backend example bodies), snake_case as served.
 * Statistics have no platform route: production draws them "Being built".
 */

beforeEach(() => resetFixtureWorld())

type Json = Record<string, unknown>
/** The active definitions of the feature store at the commit the backend's export names. */
const DEFINITIONS = 148
const v1 = () => parseCapabilities(structuredClone(CAPABILITIES_V1))
/** `GET /capabilities` from an older backend: `catalogue: null`, no `catalogue_sources`. */
const off = () => {
  const body = structuredClone(CAPABILITIES_V1) as Json
  withoutCatalogue(body)
  return parseCapabilities(body)
}
const rich = () => parseCapabilities(structuredClone(CAPABILITIES_RICH))
/** `GET /capabilities` with the catalogue (BE-40-capabilities-catalogue-on.json). */
const catalogueOn = () => {
  const body = structuredClone(CAPABILITIES_V1) as Json
  withBe40Catalogue(body)
  return parseCapabilities(body)
}

/** finance-backend `GET /features/used-by`, as BE-40 recorded it (all features, then `?feature=ret_20d`). */
const USED_BY_ALL = {"availability": {"reason": null, "state": "available"}, "counts": {"models": 2, "read": 2, "unread": 0}, "feature": null, "features": [{"feature": "ret_20d", "used_by": [{"folds_reported": 2, "median": 0.4, "model_id": "54af36bc-f647-49c5-9604-daa20cb833c8-v001", "of": 2, "rank": 1, "share_percent": 80.0}, {"folds_reported": 1, "median": 0.2, "model_id": "54af36bc-f647-49c5-9604-daa20cb833c8-v002", "of": 2, "rank": 1, "share_percent": 50.0}]}, {"feature": "rolling_vol_20", "used_by": [{"folds_reported": 2, "median": 0.1, "model_id": "54af36bc-f647-49c5-9604-daa20cb833c8-v001", "of": 2, "rank": 2, "share_percent": 20.0}]}, {"feature": "rsi_14", "used_by": [{"folds_reported": 1, "median": 0.2, "model_id": "54af36bc-f647-49c5-9604-daa20cb833c8-v002", "of": 2, "rank": 2, "share_percent": 50.0}]}], "models": [{"id": "54af36bc-f647-49c5-9604-daa20cb833c8-v002", "importance": {"features": 2, "folds": 1, "source": "feature_importances_"}, "job": "rise", "kept": {"keep_index": 2, "kept_at": "2026-12-05T13:05:24.548461Z", "kept_by": "1fa8e211-954c-4b2a-9c05-1c745d601761"}, "mine": true, "model": "logit", "standing": true, "statement": "Among my stocks, recent winners will go up over two weeks", "test_id": "54af36bc-f647-49c5-9604-daa20cb833c8", "thesis_id": "3d18a76a-5298-46e8-9698-a0e226aef027", "unavailable": {}, "variant_id": "v002"}, {"id": "54af36bc-f647-49c5-9604-daa20cb833c8-v001", "importance": {"features": 2, "folds": 2, "source": "feature_importances_"}, "job": "rise", "kept": {"keep_index": 1, "kept_at": "2026-12-05T13:05:24.511284Z", "kept_by": "1fa8e211-954c-4b2a-9c05-1c745d601761"}, "mine": true, "model": "logit", "standing": false, "statement": "Among my stocks, recent winners will go up over two weeks", "test_id": "54af36bc-f647-49c5-9604-daa20cb833c8", "thesis_id": "3d18a76a-5298-46e8-9698-a0e226aef027", "unavailable": {}, "variant_id": "v001"}], "version": 1} as const
const USED_BY_ONE = {"availability": {"reason": null, "state": "available"}, "counts": {"models": 2, "read": 2, "unread": 0}, "feature": "ret_20d", "features": [{"feature": "ret_20d", "used_by": [{"folds_reported": 2, "median": 0.4, "model_id": "54af36bc-f647-49c5-9604-daa20cb833c8-v001", "of": 2, "rank": 1, "share_percent": 80.0}, {"folds_reported": 1, "median": 0.2, "model_id": "54af36bc-f647-49c5-9604-daa20cb833c8-v002", "of": 2, "rank": 1, "share_percent": 50.0}]}], "models": [{"id": "54af36bc-f647-49c5-9604-daa20cb833c8-v002", "importance": {"features": 2, "folds": 1, "source": "feature_importances_"}, "job": "rise", "kept": {"keep_index": 2, "kept_at": "2026-12-05T13:05:24.548461Z", "kept_by": "1fa8e211-954c-4b2a-9c05-1c745d601761"}, "mine": true, "model": "logit", "standing": true, "statement": "Among my stocks, recent winners will go up over two weeks", "test_id": "54af36bc-f647-49c5-9604-daa20cb833c8", "thesis_id": "3d18a76a-5298-46e8-9698-a0e226aef027", "unavailable": {}, "variant_id": "v002"}, {"id": "54af36bc-f647-49c5-9604-daa20cb833c8-v001", "importance": {"features": 2, "folds": 2, "source": "feature_importances_"}, "job": "rise", "kept": {"keep_index": 1, "kept_at": "2026-12-05T13:05:24.511284Z", "kept_by": "1fa8e211-954c-4b2a-9c05-1c745d601761"}, "mine": true, "model": "logit", "standing": false, "statement": "Among my stocks, recent winners will go up over two weeks", "test_id": "54af36bc-f647-49c5-9604-daa20cb833c8", "thesis_id": "3d18a76a-5298-46e8-9698-a0e226aef027", "unavailable": {}, "variant_id": "v001"}], "version": 1} as const
/** The same route on an older backend. */
const USED_BY_OFF = { version: 1, availability: { state: 'not_yet', reason: 'Which kept models use each feature is not served yet.' }, feature: null, models: null, features: null, counts: null }

const use = (raw: unknown) => parseFeatureUse(camelizeKeys(structuredClone(raw)))
const upstream = (e: unknown) => e instanceof ModelLabError && e.code === 'upstream'

/** A `BackendSource` whose platform answers `routes['GET /path']` with [status, body]; anything else 404. */
function backend(routes: Record<string, [number, unknown]>) {
  const calls: string[] = []
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push(url.pathname + url.search)
    const hit = routes[`${init?.method ?? 'GET'} ${url.pathname}`]
    if (!hit) return new Response('{}', { status: 404 })
    return new Response(JSON.stringify(hit[1]), { status: hit[0], headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
  const request = createPlatformClient({ baseUrl: 'http://localhost', getToken: async () => 'token', fetcher })
  const session = { request, account: { id: '7c9e6679-7425-40de-944b-e07fc1f90ae7' }, clerkUserId: 'user_x', userId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' }
  const Ctor = BackendSource as unknown as new (s: typeof session) => BackendSource
  return { src: new Ctor(session), calls }
}

/* ---------- the catalogue (capabilities) ---------- */

test('the served export carries the catalogue: the same payload as the BE-40 body', () => {
  assert.deepEqual(v1(), catalogueOn())
  assert.equal(v1().features.catalogue?.length, DEFINITIONS)
})

test('what the catalogue leaves out is the served families that cannot be used yet, less the ones the table draws', () => {
  const view = catalogueView(v1())
  const out = familiesLeftOut(view, new Set())
  assert.deepEqual(out.map((g) => [g.id, g.availability.state]), [['Quality', 'not_yet'], ['Value', 'needs_data'], ['Growth', 'needs_data']])
  for (const g of out) assert.ok(g.availability.reason, g.id)
  assert.deepEqual(familiesLeftOut(view, new Set(['Momentum', 'Value'])).map((g) => g.id), ['Quality', 'Growth'])
})

test('no catalogue (an older backend): the families’ columns, 14 in runs, no definition invented', () => {
  const view = catalogueView(off())
  assert.deepEqual(view.groups.map((g) => g.id), [ALWAYS_IN, 'Momentum', 'Quality', 'Value', 'Volatility', 'Liquidity', 'Growth'])
  assert.deepEqual(view.groups.map((g) => g.features.length), [2, 6, 0, 0, 4, 2, 0])
  assert.equal(view.inRuns, 14)
  assert.equal(view.definitionsServed, false)
  const flat = view.groups.flatMap((g) => g.features)
  assert.equal(flat.length, 14)
  for (const r of flat) assert.equal(r.entry, null, r.id)
  assert.equal(off().features.catalogueSources, null)
  const value = view.groups.find((g) => g.id === 'Value')!
  assert.equal(value.availability.state, 'needs_data')
})

/** `features` as finance-backend served it before ENG-623 (commit 2266795), with the definitions of the runnable columns alone. */
const before = () => {
  const body = structuredClone(CAPABILITIES_V1) as Json
  body.features = JSON.parse(readRepoFile('tests/fixtures/model-lab-features-table-1.json'))
  return parseCapabilities(body)
}

test('the inputs that mean another thing for each stock left new runs; an older backend that still serves them reads the same way', () => {
  const inRuns = (caps: ReturnType<typeof v1>) => catalogueView(caps).groups.flatMap((g) => g.features).filter((f) => f.inRuns).map((f) => f.id)
  const now = inRuns(v1())
  const then = inRuns(before())
  assert.deepEqual(then.filter((id) => !now.includes(id)), ['slope_sma_200_20', 'adv_20'])
  assert.deepEqual(now.filter((id) => !then.includes(id)), ['slope_sma_200_20_pct', 'cs_rank_traded_value_20'])
  assert.deepEqual(vesconteSets(catalogueView(before())).map((g) => g.features.length), vesconteSets(catalogueView(v1())).map((g) => g.features.length))
  // They stay in the catalogue, outside the families, with the unit as the reason.
  for (const id of ['slope_sma_200_20', 'adv_20']) {
    const row = findFeature(catalogueView(v1()), id)!
    assert.deepEqual([row.family, row.inRuns, row.availability.state], [null, false, 'not_yet'], id)
    assert.match(row.availability.reason ?? '', /not comparable across them/)
  }
})

test('each input names its own table: a family with columns in two tables has none', () => {
  const table = (caps: ReturnType<typeof v1>, id: string) => findFeature(catalogueView(caps), id)?.entry?.table
  const family = (caps: ReturnType<typeof v1>) => caps.features.families.find((f) => f.id === 'Liquidity')?.table
  assert.equal(family(v1()), null)
  assert.equal(family(before()), 'feature_store.technical_features_daily')
  assert.equal(table(v1(), 'relative_volume_20'), 'feature_store.technical_features_daily')
  assert.equal(table(v1(), 'cs_rank_traded_value_20'), 'feature_store.cross_sectional_features_daily')
  assert.equal(table(before(), 'adv_20'), 'feature_store.technical_features_daily')
})

test('every input a run takes, today or before, has plain words; no two share them; any other keeps its name', () => {
  const ids = new Set([...v1().features.runnableColumns, ...before().features.runnableColumns])
  assert.equal(ids.size, 16)
  for (const id of ids) assert.ok(inputWords(id), id)
  assert.equal(new Set([...ids].map(inputWords)).size, ids.size)
  for (const id of ids) assert.ok(inputWords(id)!.split(' ').length <= 11 && !inputWords(id)!.includes('_'), id)
  assert.equal(inputWords('vix'), null)
  assert.equal(inputWords('constructor'), null)
  assert.equal(inputName('vix'), 'vix')
})

test('the inputs row of a comparison is a list of column names; its other text, and every other row, stay as served', () => {
  assert.deepEqual(changedInputs('inputs', 'slope_sma_200_20, adv_20'), ['slope_sma_200_20', 'adv_20'])
  assert.deepEqual(changedInputs('inputs', 'ret_5d'), ['ret_5d'])
  assert.equal(changedInputs('inputs', 'No other inputs'), null)
  assert.equal(changedInputs('inputs', null), null)
  assert.equal(changedInputs('assets', 'AAPL, MSFT'), null)
})

test('catalogue on: the count is the served one, never the board’s 140, each with its source and in_runs', () => {
  const caps = catalogueOn()
  assert.equal(caps.features.catalogue?.length, DEFINITIONS)
  assert.equal(BE40_CATALOGUE.length, DEFINITIONS)
  const view = catalogueView(caps)
  assert.equal(view.definitionsServed, true)
  const rows = view.groups.flatMap((g) => g.features)
  assert.equal(rows.length, DEFINITIONS)
  assert.equal(new Set(rows.map((r) => r.id)).size, DEFINITIONS)
  // `in_runs` as served: the runnable columns.
  const inRuns = caps.features.catalogue!.filter((e) => e.inRuns).map((e) => e.id).sort()
  assert.deepEqual(rows.filter((r) => r.entry?.inRuns).map((r) => r.id).sort(), inRuns)
  for (const r of rows) assert.ok(r.entry?.source, r.id)
  // Sources: as served, the counts add to the catalogue, in_runs never above definitions.
  const sources = caps.features.catalogueSources!
  assert.equal(sources.reduce((n, s) => n + s.definitions, 0), DEFINITIONS)
  for (const s of sources) assert.ok(s.inRuns <= s.definitions, s.id)
  for (const s of sources) assert.equal(rows.filter((r) => r.entry?.source === s.id).length, s.definitions, s.id)
  assert.equal(sourceWord('cross_sectional'), 'Ranks')
  assert.equal(sourceWord('new_source'), 'new_source')
  assert.equal(sourceWord(null), null)
})

test('a catalogue source that claims more in runs than definitions is a broken payload', () => {
  const body = structuredClone(CAPABILITIES_V1) as Json & { features: Json }
  withBe40Catalogue(body)
  const sources = body.features.catalogue_sources as Json[]
  sources[0] = { ...sources[0], in_runs: (sources[0].definitions as number) + 1 }
  assert.throws(() => parseCapabilities(body), upstream)
})

test('rich catalogue: definitions, timing and lag come from it; entries outside the families get their group', () => {
  const view = catalogueView(rich())
  const sma = findFeature(view, 'sma_20')!
  assert.equal(sma.entry?.description, '20-day simple moving average of close.')
  assert.equal(timingWord(sma.entry!.asofTiming), 'At close')
  assert.equal(lagText(sma.entry), 'lag 1d · 20d back')
  assert.equal(view.groups.find((g) => g.id === OUTSIDE_FAMILIES)?.kind, 'outside')
  assert.equal(timingWord('on_release'), 'on_release')
  assert.equal(timingWord(null), null)
})

/* ---------- the group table (ENG-585) ---------- */

const fixtureMap = () => parseMapResponse({ artifact: structuredClone(FEATURE_MAP_SYNTHETIC) })!
const fixtureEvidence = () => parseEvidenceResponse({ artifact: structuredClone(FEATURE_EVIDENCE_SYNTHETIC) }, 'forward_total_return')!

test('the group table: one row per map group, in the map family order and A to Z inside each, never by a value', () => {
  const map = fixtureMap()
  const rows = groupRows(map, catalogueView(catalogueOn()), null)
  assert.equal(rows.length, map.groups.length)
  const blocks = groupTable(map, rows, parseGroupQuery({}))
  assert.deepEqual(blocks.map((b) => b.family), ['Momentum', 'Volatility', 'Liquidity'])
  assert.deepEqual(blocks[0].rows.map((r) => r.leader), ['ret_10d', 'ret_20d', 'rsi_14'])
  // Map only: no link anywhere, and the map's own facts are there.
  for (const r of rows) {
    assert.equal(r.link, null, r.id)
    assert.equal(r.health, 1, r.id)
    assert.ok(r.checks.evaluated > 0 && r.checks.passed <= r.checks.evaluated, r.id)
  }
  // The same order whatever the evidence says.
  const linked = groupRows(map, catalogueView(catalogueOn()), fixtureEvidence())
  assert.deepEqual(groupTable(map, linked, parseGroupQuery({})).flatMap((b) => b.rows.map((r) => r.id)), blocks.flatMap((b) => b.rows.map((r) => r.id)))
  // Filters and the other orders.
  assert.deepEqual(groupTable(map, rows, parseGroupQuery({ family: 'Liquidity' })).flatMap((b) => b.rows.map((r) => r.leader)), ['cs_rank_traded_value_20', 'relative_volume_20'])
  assert.deepEqual(groupTable(map, rows, parseGroupQuery({ q: 'RSI' })).flatMap((b) => b.rows.map((r) => r.leader)), ['rsi_14'])
  assert.deepEqual(groupTable(map, rows, parseGroupQuery({ q: 'nothing like it' })), [])
  const named = groupTable(map, rows, parseGroupQuery({ order: 'name' }))
  assert.equal(named.length, 1)
  assert.deepEqual(named[0].rows.map((r) => r.leader), [...named[0].rows.map((r) => r.leader)].sort())
  assert.deepEqual(marketSeries(map), ['vix'])
})

test('the query: targets and bases map to the engine targets; anything unknown falls back to its default', () => {
  assert.equal(evidenceTarget(parseGroupQuery({})), 'market_removed_return')
  assert.equal(evidenceTarget(parseGroupQuery({ basis: 'total' })), 'forward_total_return')
  assert.equal(evidenceTarget(parseGroupQuery({ target: 'risk', basis: 'total' })), 'forward_risk')
  const q = parseGroupQuery({ order: 'ic', target: 'x', scope: 'z', sort: 'link' })
  assert.deepEqual([q.order, q.target, q.scope], ['family', 'return', 'all'])
})

test('a served target gives each group its measured and corrected link, range, smallest effect and the noise around zero, as served', () => {
  const evidence = fixtureEvidence()
  const rows = groupRows(fixtureMap(), null, evidence)
  for (const r of rows) {
    const g = evidence.groups.find((x) => x.group === r.id)!
    assert.ok(r.link, r.id)
    assert.equal(r.link!.measured, g.shrinkage.raw)
    assert.equal(r.link!.corrected, g.shrinkage.shrunk)
    assert.deepEqual(r.link!.interval, g.shrinkage.interval)
    const at = g.evidence!.horizons!.find((h) => h.horizon === evidence.displayHorizon)!
    assert.equal(r.link!.detectable, at.smallestDetectableEffect)
    // The rank changes too slowly for this short history: no number, no band, and the engine's reason for each.
    if (r.leader === 'cs_rank_traded_value_20') {
      assert.deepEqual([r.link!.measured, r.link!.corrected, r.link!.interval, r.link!.detectable, r.link!.zeroBand], [null, null, null, null, null])
      assert.deepEqual(r.link!.reasons, { measured: 'too_few_batches', corrected: 'too_few_batches', detectable: 'too_few_batches' })
      continue
    }
    // The zero band is the measured interval moved to sit around zero: the same width.
    const w = at.interval90!.high - at.interval90!.low
    assert.ok(Math.abs((r.link!.zeroBand!.high - r.link!.zeroBand!.low) - w) < 1e-12, r.id)
    // ...centred where the estimate sat: zero takes the estimate's place.
    assert.ok(Math.abs(r.link!.zeroBand!.low - (at.interval90!.low - at.estimate!)) < 1e-12, r.id)
  }
  // Evidence of another publication is never joined to the map: no links at all.
  const other = { ...evidence, datasetId: 'sha256:other' }
  assert.equal(samePublication(fixtureMap(), evidence), true)
  assert.equal(samePublication(fixtureMap(), other), false)
  for (const r of groupRows(fixtureMap(), null, other)) assert.equal(r.link, null, r.id)
  // A null value carries its own field's reason, not the first reason found elsewhere.
  const g = evidence.groups[0]
  const at = g.evidence!.horizons!.find((h) => h.horizon === evidence.displayHorizon)!
  const refused = {
    ...g,
    shrinkage: { ...g.shrinkage, shrunk: null, nullReasons: { rank_range: 'too_few_batches', shrunk: 'no_admissible_member' } },
    evidence: { ...g.evidence!, horizons: [{ ...at, smallestDetectableEffect: null, estimate: null, nullReasons: { smallest_detectable_effect: 'insufficient_dates' } }] },
  }
  const link = groupLink(evidence, refused)
  assert.deepEqual(link.reasons, { measured: null, corrected: 'no_admissible_member', detectable: 'insufficient_dates' })
  assert.equal(link.zeroBand, null)
  assert.equal(linkText(-0.0296), '−0.030')
  assert.equal(linkText(0.0004), '0.000')
  assert.equal(linkText(0.012), '+0.012')
})

test('models per group: distinct kept models using any input, a lower bound when some were not read', () => {
  const use = { features: [{ feature: 'a', usedBy: [{ modelId: 'm1' }, { modelId: 'm2' }] }, { feature: 'b', usedBy: [{ modelId: 'm2' }] }], counts: { unread: 0 } }
  assert.deepEqual(groupModels(use, ['a', 'b']), { count: 2, atLeast: false })
  assert.deepEqual(groupModels({ ...use, counts: { unread: 1 } }, ['c']), { count: 0, atLeast: true })
})

/* ---------- "Used by" (BE-40) ---------- */

test('Used by, all features: per feature its users by share, each a listed model', () => {
  const u = use(USED_BY_ALL)
  assert.equal(u.availability.state, 'available')
  assert.deepEqual(u.counts, { models: 2, read: 2, unread: 0 })
  assert.deepEqual(u.features!.map((f) => f.feature), ['ret_20d', 'rolling_vol_20', 'rsi_14'])
  const lines = usedBy(u, 'ret_20d')
  assert.deepEqual(lines.map((l) => [l.model.variantId, l.user.sharePercent, l.user.rank, l.user.of]), [['v001', 80, 1, 2], ['v002', 50, 1, 2]])
  // share_percent is a percent, 0–100, kept as served.
  assert.equal(lines[0].user.sharePercent, 80)
  assert.equal(lines[0].model.model, 'logit')
  assert.equal(lines[0].model.importance?.source, 'feature_importances_')
  assert.deepEqual(modelCount(u, 'ret_20d'), { count: 2, atLeast: false })
  assert.deepEqual(modelCount(u, 'adv_20'), { count: 0, atLeast: false })
  assert.equal(ordinal(1), '1st')
  assert.equal(ordinal(12), '12th')
  assert.equal(ordinal(23), '23rd')
})

test('Used by, one feature (?feature=ret_20d)', () => {
  const u = use(USED_BY_ONE)
  assert.equal(u.feature, 'ret_20d')
  assert.deepEqual(u.features!.map((f) => f.feature), ['ret_20d'])
  assert.equal(usedBy(u, 'ret_20d').length, 2)
})

test('Used by with a model not read: listed with its reason, the count is a lower bound', () => {
  const raw = structuredClone(USED_BY_ALL) as unknown as Json & { models: Json[]; counts: Json; features: Json[] }
  raw.models[1] = { ...raw.models[1], model: null, importance: null, unavailable: { importance: 'results_expired' } }
  raw.counts = { models: 2, read: 1, unread: 1 }
  raw.features = raw.features.map((f) => ({ ...f, used_by: (f.used_by as Json[]).filter((x) => x.model_id !== (raw.models[1].id as string)) }))
  const u = use(raw)
  assert.deepEqual(modelCount(u, 'ret_20d'), { count: 1, atLeast: true })
  assert.deepEqual(u.models![1].unavailable, { importance: 'results_expired' })
})

test('a feature no read model uses, while some models were not read, is "≥0", never a plain 0 (review B3)', async () => {
  // The BE-40 all_features body, with v001 not read (results_expired): its rows go, the counts say so.
  const raw = structuredClone(USED_BY_ALL) as unknown as Json & { models: Json[]; counts: Json; features: Json[] }
  const v001 = raw.models.findIndex((m) => m.variant_id === 'v001')
  raw.models[v001] = { ...raw.models[v001], importance: null, unavailable: { importance: 'results_expired' } }
  raw.counts = { models: 2, read: 1, unread: 1 }
  raw.features = raw.features.map((f) => ({ ...f, used_by: (f.used_by as Json[]).filter((x) => x.model_id !== raw.models[v001].id) }))
  // Through the platform client and BackendSource, as the pages read it.
  const read = await readFeatureUse(() => backend({ 'GET /v1/model-lab/features/used-by': [200, raw] }).src.featureUse(null))
  assert.equal(read.kind, 'served')
  if (read.kind !== 'served') return
  const zero = read.use.features!.find((f) => f.usedBy.length === 0)!.feature
  assert.deepEqual(modelCount(read.use, zero), { count: 0, atLeast: true })
  assert.equal(modelsText(modelCount(read.use, zero)), '≥0')
  assert.equal(modelsText(modelCount(read.use, 'ret_20d')), '≥1')
  // A feature the payload does not list at all is still a lower bound.
  assert.equal(modelsText(modelCount(read.use, 'not_listed')), '≥0')
  // All read: the count is exact.
  assert.equal(modelsText(modelCount(use(USED_BY_ALL), 'rsi_14')), '1')
  assert.equal(modelsText({ count: 0, atLeast: false }), '0')
  // Both places that show the count write it through modelsText.
  for (const file of ['components/model-lab/features/CatalogueParts.tsx', 'components/model-lab/features/DossierParts.tsx']) assert.match(readRepoFile(file), /modelsText\(/, file)
})

test('Used by rejects a broken body: a user that is not a listed model, a share above 100, counts that do not add up', () => {
  const broken = (edit: (b: Json & { models: Json[]; counts: Json; features: Json[] }) => void) => {
    const b = structuredClone(USED_BY_ALL) as unknown as Json & { models: Json[]; counts: Json; features: Json[] }
    edit(b)
    return () => use(b)
  }
  assert.throws(broken((b) => { (b.features[0].used_by as Json[])[0].model_id = 'someone-else' }), upstream)
  assert.throws(broken((b) => { (b.features[0].used_by as Json[])[0].share_percent = 180 }), upstream)
  assert.throws(broken((b) => { b.counts = { models: 2, read: 2, unread: 1 } }), upstream)
  assert.throws(broken((b) => { (b.features[0].used_by as Json[])[0].rank = 3 }), upstream)
  assert.throws(broken((b) => { b.version = 2 }), upstream)
})

test('Used by off (not_yet): nothing listed, whatever else came; the page reads it as not served', async () => {
  const u = use(USED_BY_OFF)
  assert.deepEqual([u.availability.state, u.models, u.features, u.counts], ['not_yet', null, null, null])
  assert.deepEqual(await readFeatureUse(async () => u), { kind: 'not-served' })
})

test('BackendSource reads Used by through the reader: served, off, 404, 403 below the internal plan, failing', async () => {
  const path = 'GET /v1/model-lab/features/used-by'
  const served = backend({ [path]: [200, USED_BY_ONE] })
  const read = await readFeatureUse(() => served.src.featureUse('ret_20d'))
  assert.equal(read.kind, 'served')
  assert.ok(served.calls[0].startsWith('/v1/model-lab/features/used-by?feature=ret_20d'), served.calls[0])
  const all = backend({ [path]: [200, USED_BY_ALL] })
  await all.src.featureUse(null)
  assert.ok(!all.calls[0].includes('feature='), all.calls[0])
  assert.deepEqual(await readFeatureUse(() => backend({ [path]: [200, USED_BY_OFF] }).src.featureUse(null)), { kind: 'not-served' })
  // An older platform: no route.
  assert.deepEqual(await readFeatureUse(() => backend({}).src.featureUse(null)), { kind: 'not-served' })
  assert.deepEqual(await readFeatureUse(() => backend({ [path]: [403, { detail: 'internal_plan_required' }] }).src.featureUse(null)), { kind: 'locked', reason: USE_LOCKED_REASON })
  const failed = await readFeatureUse(() => backend({ [path]: [200, { version: 1, availability: { state: 'available' } }] }).src.featureUse(null))
  assert.equal(failed.kind, 'failed')
})

test('the round-3 board pictures have no route: BackendSource asks for nothing and returns none', async () => {
  const { src, calls } = backend({})
  assert.equal(await src.featureBoard(), null)
  assert.deepEqual(calls, [])
})

/* ---------- the evidence artifact (engine `ml_lab.feature_evidence`) ---------- */

const ARTIFACT = () => structuredClone(FEATURE_EVIDENCE_SYNTHETIC) as Json
const EVIDENCE = `GET /v1${FEATURE_EVIDENCE_ROUTE}`

test('the reader takes the artifact the engine wrote: no classes, every number with its interval or its reason', () => {
  const evidence = parseFeatureEvidence(ARTIFACT())
  assert.ok(evidence)
  assert.equal(evidence.schemaVersion, EVIDENCE_SCHEMA_VERSION)
  assert.equal(evidence.target, 'forward_total_return')
  assert.equal(evidence.displayHorizon, 21)
  assert.deepEqual(evidence.horizons, [5, 21])
  assert.deepEqual(evidence.evidencePeriod, [{ start: '2016-01-04', end: '2018-12-14' }])
  assert.deepEqual(evidence.sufficiency.shortfalls, ['too_few_stocks', 'too_little_history'])
  assert.deepEqual(evidence.familyOrder, ['Momentum', 'Volatility', 'Liquidity', 'Unassigned'])
  assert.deepEqual(evidence.notGrouped, [{ feature: 'vix', reason: 'no_cross_section' }])
  // Group ids, family names and feature names stay as served (never camelized).
  assert.ok(evidence.groups.every((g) => g.group === `group:${g.leader}`))
  assert.ok(evidence.groups.some((g) => g.leader === 'rolling_vol_20' && g.family === 'Volatility'))
  // The groups come in the family table's order.
  const order = evidence.groups.map((g) => evidence.familyOrder.indexOf(g.family))
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
  // A shrunk group: raw beside shrunk, an interval and a rank range; a lone one in its family: no family value, and why.
  const momentum = evidence.groups.find((g) => g.group === 'group:ret_10d')!
  assert.ok(momentum.shrinkage.raw !== null && momentum.shrinkage.shrunk !== null && momentum.shrinkage.interval && momentum.shrinkage.rankRange)
  const vol = evidence.groups.find((g) => g.group === 'group:rolling_vol_20')!
  assert.equal(vol.shrinkage.familyValue, null)
  assert.equal(vol.shrinkage.nullReasons.family_value, 'alone_in_family')
  // A display-horizon link with its batch-means interval and smallest detectable effect.
  const link = momentum.evidence!.horizons!.find((h) => h.horizon === 21)!
  assert.ok(link.interval90 && link.interval90.low <= link.interval90.high && link.smallestDetectableEffect! > 0 && link.nBatches! >= 5)
  // A refused shift band says why instead of drawing a band.
  const shiftRefusal = (feature: string) => evidence.features.find((f) => f.feature === feature)!.shiftBand!.nullReasons.band
  assert.equal(shiftRefusal('ret_10d'), 'too_few_shifts')
  assert.equal(shiftRefusal('cs_rank_traded_value_20'), 'hardly_changes_over_time')
  // A market series has no link, ever, and the record says why.
  const vix = evidence.features.find((f) => f.feature === 'vix')!
  assert.equal(vix.role, 'market_series')
  assert.equal(vix.horizons, null)
  assert.equal(vix.nullReasons.horizons, 'no_cross_section')
  assert.ok(evidence.features.every((f) => f.periodLinks === null || f.periodLinks.length === evidence.periodStarts.length))
  // No class, verdict, adjusted p or benchmark anywhere in what the reader keeps.
  assert.doesNotMatch(JSON.stringify(evidence), /verdict|adjusted|against|benchmark|candidate|class_gate/i)
  assert.doesNotMatch(readRepoFile('lib/model-lab/feature-stats.ts'), /\bverdict|adjustedP|\bagainst\b/i)
})

test('the reader refuses another schema, another version, a missing field or a null without its reason', () => {
  const refuse = (change: (a: Json) => void, why: string) => {
    const a = ARTIFACT()
    change(a)
    assert.equal(parseFeatureEvidence(a), null, why)
  }
  refuse((a) => { a.schema = 'ml_lab.feature_map' }, 'the label-free map is not evidence')
  refuse((a) => { a.schema_version = EVIDENCE_SCHEMA_VERSION - 1 }, 'the schema before this one')
  refuse((a) => { a.schema_version = 1; (a.key as Json).schema_version = 1 }, 'the design\'s schema 1')
  refuse((a) => { (a.key as Json).schema_version = EVIDENCE_SCHEMA_VERSION - 1 }, 'a key of the schema before this one')
  refuse((a) => { (a.key as Json).target = 'beat_spy' }, 'an unknown target')
  refuse((a) => { (a.lens as Json).display_horizon = 63 }, 'a display horizon not scored')
  refuse((a) => { (a.key as Json).evidence_period = [] }, 'no evidence period')
  refuse((a) => { delete a.groups }, 'no groups')
  refuse((a) => {
    const g = (a.groups as Json[])[0]
    ;(g.shrinkage as Json).shrunk = null
  }, 'a shrunk value null without its reason')
  refuse((a) => {
    const f = (a.features as Json[])[0]
    ;((f.horizons as Json[])[0] as Json).interval_90 = { low: 0.1, high: -0.1 }
  }, 'an interval upside down')
  refuse((a) => { a.kind = 'map' }, 'a served artifact that says it is the map')
  refuse((a) => { delete (a.shrinkage as Json).left_out }, 'no left_out')
  refuse((a) => { (a.shrinkage as Json).within_family_cannot_be_told_apart = null }, 'the table mark null without its reason')
  refuse((a) => { (((a.shrinkage as Json).within_family_spread as Json)).upper_bound = null }, 'a spread bound null without its reason')
  refuse((a) => { delete (a.features as Json[])[0].admissibility }, 'a record without admissibility')
  refuse((a) => {
    const series = (a.features as Json[])[0].period_series as Json
    ;(series.links as unknown[])[0] = null
  }, 'a period link null without its reason')
  refuse((a) => {
    const series = (a.features as Json[])[0].period_series as Json
    ;(series.links as unknown[]).push(0.01)
  }, 'period links off the period grid')
  refuse((a) => {
    const f = (a.features as Json[])[0]
    f.horizons = (f.horizons as Json[]).filter((h) => h.horizon !== 21)
  }, 'a record without the display horizon')
  refuse((a) => { (a.sufficiency as Json).horizon = 5 }, 'a trust line at another horizon')
  refuse((a) => { (a.groups as Json[])[0].evidence_of = 'rsi_14' }, 'a group whose evidence is not its own')
  assert.equal(parseFeatureEvidence(null), null)
  assert.equal(parseFeatureEvidence([]), null)
})

test('the reader takes what the engine writes when it refuses: table shrinkage refused, a group with no admissible member, a group left out', () => {
  // `feature_shrinkage.shrinkage_layer` with too few groups: nothing shrunk, every number null with the reason.
  const refusedTable = ARTIFACT()
  const section = refusedTable.shrinkage as Json
  const why = 'too_few_groups'
  for (const name of ['model', 'pooled', 'total_spread', 'between_family_spread', 'within_family_spread', 'median_standard_error', 'within_family_cannot_be_told_apart', 'family_values']) section[name] = null
  section.null_reasons = Object.fromEntries(['model', 'pooled', 'total_spread', 'between_family_spread', 'within_family_spread', 'median_standard_error', 'within_family_cannot_be_told_apart', 'family_values'].map((n) => [n, why]))
  section.left_out = { 'group:rolling_vol_20': 'zero_standard_error' }
  for (const g of refusedTable.groups as Json[]) {
    const record = g.shrinkage as Json
    for (const name of Object.keys(record)) if (name !== 'null_reasons') record[name] = null
    record.null_reasons = Object.fromEntries(Object.keys(record).filter((n) => n !== 'null_reasons').map((n) => [n, why]))
  }
  const table = parseFeatureEvidence(refusedTable)
  assert.ok(table)
  assert.equal(table.shrinkage.pooled, null)
  assert.equal(table.shrinkage.nullReasons.pooled, why)
  assert.deepEqual(table.shrinkage.leftOut, { 'group:rolling_vol_20': 'zero_standard_error' })
  assert.ok(table.groups.every((g) => g.shrinkage.shrunk === null && g.shrinkage.nullReasons.shrunk === why))
  // A group whose members are all kept out of the composite: no evidence, and the reason.
  const lonely = ARTIFACT()
  const g = (lonely.groups as Json[])[0]
  g.composite = null
  g.evidence_of = null
  g.evidence = null
  g.null_reasons = { composite: 'no_admissible_member', evidence_of: 'no_admissible_member', evidence: 'no_admissible_member' }
  ;(g.members as Json[])[0].exclusions = ['no_cross_section']
  const read = parseFeatureEvidence(lonely)
  assert.ok(read)
  assert.equal(read.groups[0].evidence, null)
  assert.equal(read.groups[0].nullReasons.evidence, 'no_admissible_member')
  assert.deepEqual(read.groups[0].members[0].exclusions, ['no_cross_section'])
  // A cross-sectional feature refused at every horizon: every number null with `insufficient_dates`, no period series.
  const thin = ARTIFACT()
  const record = (thin.features as Json[]).find((f) => f.feature === 'relative_volume_20')!
  const nulled = ['link', 'batch_estimate', 'standard_error', 'interval_90', 'smallest_detectable_effect']
  for (const h of record.horizons as Json[]) {
    for (const name of nulled) h[name] = null
    h.null_reasons = Object.fromEntries(nulled.map((n) => [n, 'insufficient_dates']))
  }
  record.period_series = null
  record.null_reasons = { ...(record.null_reasons as Json), period_series: 'insufficient_dates' }
  const refusedEverywhere = parseFeatureEvidence(thin)?.features.find((f) => f.feature === 'relative_volume_20')
  assert.ok(refusedEverywhere)
  assert.ok(refusedEverywhere.horizons!.every((h) => h.link === null && h.interval90 === null && h.nullReasons.link === 'insufficient_dates'))
  assert.equal(refusedEverywhere.periodLinks, null)
})

test('the route answers for one target, wrapped: the map, another target or a bare artifact is refused', () => {
  const wrapped = (artifact: unknown, exposure: unknown = { event_id: 'ev-1' }) => ({ artifact, exposure })
  assert.equal(featureEvidencePath('forward_risk'), `${FEATURE_EVIDENCE_ROUTE}?target=forward_risk`)
  const read = parseEvidenceResponse(wrapped(ARTIFACT()), 'forward_total_return')
  assert.ok(read)
  assert.equal(read.exposureEventId, 'ev-1')
  assert.equal(parseEvidenceResponse(wrapped(ARTIFACT(), null), 'forward_total_return')?.exposureEventId, null)
  assert.equal(parseEvidenceResponse(ARTIFACT(), 'forward_total_return'), null, 'a bare artifact')
  assert.equal(parseEvidenceResponse(wrapped(ARTIFACT()), 'forward_risk'), null, 'another target than asked')
  assert.equal(parseEvidenceResponse(wrapped(ARTIFACT(), { event_id: '' }), 'forward_total_return'), null, 'an exposure without its event')
  const map = { schema: 'ml_lab.feature_map', schema_version: MAP_SCHEMA_VERSION, kind: 'map', label_free: true, price_free: false }
  assert.equal(parseEvidenceResponse(wrapped(map), 'forward_total_return'), null, 'the map')
})

test('BackendSource reads the evidence route: the artifact served, 404 not served, 403 the lock, a bad artifact failed', async () => {
  const target = 'forward_total_return'
  const served = backend({ [EVIDENCE]: [200, { artifact: ARTIFACT(), exposure: { event_id: 'ev-1' } }] })
  const read = await readFeatureEvidence(() => served.src.featureStatistics(target))
  assert.equal(read.kind, 'served')
  if (read.kind === 'served') assert.deepEqual(read.evidence, parseFeatureEvidence(ARTIFACT(), 'ev-1'))
  assert.deepEqual(served.calls, ['/v1/model-lab/features/evidence?target=forward_total_return&account_id=7c9e6679-7425-40de-944b-e07fc1f90ae7'])
  // B1 is not built yet: the route answers 404 and the page stays "Being built".
  assert.equal(await backend({}).src.featureStatistics(target), null)
  assert.deepEqual(await readFeatureEvidence(() => backend({}).src.featureStatistics(target)), { kind: 'not-served' })
  // Below the internal plan the backend answers 403 `internal_plan_required`: the lock, worded as "Used by" is.
  const locked = backend({ [EVIDENCE]: [403, { detail: 'internal_plan_required' }] })
  await assert.rejects(locked.src.featureStatistics(target), (e: unknown) => e instanceof ModelLabError && e.code === 'forbidden')
  assert.deepEqual(await readFeatureEvidence(() => locked.src.featureStatistics(target)), { kind: 'locked', reason: USE_LOCKED_REASON })
  const old = ARTIFACT()
  old.schema_version = EVIDENCE_SCHEMA_VERSION - 1
  const failed = await readFeatureEvidence(() => backend({ [EVIDENCE]: [200, { artifact: old }] }).src.featureStatistics(target))
  assert.equal(failed.kind, 'failed')
  if (failed.kind === 'failed') assert.equal(failed.error.code, 'upstream')
  assert.equal((await readFeatureEvidence(() => backend({ [EVIDENCE]: [503, {}] }).src.featureStatistics(target))).kind, 'failed')
})

test('the fixture source serves the engine artifact on the internal plan, the lock below it, and none as production', async () => {
  const internal = { ...DEFAULT_FIXTURE_STATE, plan: 'internal' as const }
  const served = await readFeatureEvidence(() => new FixtureSource(internal).featureStatistics('forward_total_return'))
  assert.equal(served.kind, 'served')
  assert.deepEqual(await readFeatureEvidence(() => new FixtureSource(internal).featureStatistics('forward_risk')), { kind: 'not-served' })
  assert.deepEqual(await readFeatureEvidence(() => new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).featureStatistics('forward_total_return')), { kind: 'locked', reason: USE_LOCKED_REASON })
  assert.deepEqual(await readFeatureEvidence(() => new FixtureSource({ ...internal, featureStats: 'none' }).featureStatistics('forward_total_return')), { kind: 'not-served' })
})

/* ---------- the label-free map (engine `ml_lab.feature_map`) ---------- */

const MAP = () => structuredClone(FEATURE_MAP_SYNTHETIC) as Json
const mapWith = (change: (map: Json) => void) => { const map = MAP(); change(map); return map }

test('the map reader takes the map the engine wrote: groups, units, health, trust line and the price caveat, no return', () => {
  const map = parseFeatureMap(MAP())
  assert.ok(map)
  assert.equal(map.schemaVersion, MAP_SCHEMA_VERSION)
  assert.deepEqual(map.evidencePeriod, [{ start: '2016-01-04', end: '2018-12-14' }])
  assert.equal(map.darkWindowMonths, 6)
  assert.deepEqual(map.featureSelection, { mode: 'explicit', labelColumns: ['fwd_ret_21d'], excludedAsLabels: [] })
  assert.deepEqual(map.trustLine.shortfalls, ['too_few_stocks', 'too_little_history'])
  assert.equal(map.trustLine.medianStocksPerDate, 48)
  assert.ok(map.trustLine.nSessionsUsed > 0 && map.trustLine.nSessionsUsed <= map.universe.nSessionsWithMembers)
  assert.deepEqual(map.features.map((f) => f.feature).sort(), ['cs_rank_traded_value_20', 'relative_volume_20', 'ret_10d', 'ret_20d', 'rolling_vol_20', 'rsi_14', 'vix'])
  assert.ok(map.features.every((f) => f.health.shareWithValue === 1))
  assert.equal(map.features.find((f) => f.feature === 'vix')?.role, 'market_series')
  assert.deepEqual(map.notGrouped, [{ feature: 'vix', reason: 'no_cross_section' }])
  // Group ids, family names and feature names stay as served (never camelized); leaders are members.
  assert.ok(map.groups.every((g) => g.group === `group:${g.leader}` && g.members.some((m) => m.feature === g.leader)))
  assert.ok(map.groups.some((g) => g.leader === 'rolling_vol_20' && g.family === 'Volatility'))
  assert.deepEqual(map.familyOrder, ['Momentum', 'Volatility', 'Liquidity', 'Unassigned'])
  // Label-free, not price-free: the close, the volume and the rank that sizes the stocks, each with the words a page shows.
  assert.deepEqual(map.priceReads.map((p) => p.column), ['close', 'cs_rank_traded_value_20', 'volume'])
  assert.match(map.priceReads[0].caveat, /price basis/)
  assert.ok(map.units.share_with_value && map.units.stocks)
  assert.ok(map.notInMap.includes('links') && map.notInMap.includes('intervals'))
  // "Not admissible" undecided in the map: a blocking check reads returns, and the reason says so.
  assert.ok(map.features.every((f) => f.admissibility.notAdmissible === null && f.admissibility.nullReasons.not_admissible === 'reads_returns'))
})

test('the map reader holds the engine contract: allowlist, no link field, nulls with reasons, groups that partition the inputs', () => {
  assert.equal(parseFeatureMap(mapWith((m) => { m.schema_version = MAP_SCHEMA_VERSION + 1 })), null, 'another version')
  assert.equal(parseFeatureMap(mapWith((m) => { delete m.kind })), null, 'no kind')
  assert.equal(parseFeatureMap(mapWith((m) => { m.label_free = false })), null, 'not label-free')
  assert.equal(parseFeatureMap(ARTIFACT()), null, 'evidence is not a map')
  assert.equal(parseFeatureMap(mapWith((m) => { m.extra = 1 })), null, 'a field off the allowlist')
  assert.equal(parseFeatureMap(mapWith((m) => { delete (m.trust_line as Json).shortfalls })), null, 'a missing field')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.key as Json).target = 'forward_total_return' })), null, 'a target in the key')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.units as Json).link = 'a link' })), null, 'a link field in an open part')
  assert.equal(parseFeatureMap(mapWith((m) => { ((m.lens as Json).groups as Json).interval_90 = [0, 1] })), null, 'a link field deep in the lens')
  assert.equal(parseFeatureMap(mapWith((m) => { ((m.groups as Json[])[0].members as Json[])[0].link = 0.1 })), null, 'a link on a member')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.trust_line as Json).median_stocks_per_date = null })), null, 'a null without its reason')
  const reasoned = parseFeatureMap(mapWith((m) => {
    const t = m.trust_line as Json
    t.median_stocks_per_date = null
    t.null_reasons = { median_stocks_per_date: 'insufficient_dates' }
  }))
  assert.equal(reasoned?.trustLine.medianStocksPerDate, null)
  assert.equal(parseFeatureMap(mapWith((m) => { (m.groups as Json[]).pop() })), null, 'an input in no group and not left out')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.groups as Json[])[0].leader = 'vix' })), null, 'a leader not among its members')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.groups as Json[])[1].leader = (m.groups as Json[])[0].leader })), null, 'a leader twice')
  assert.equal(parseFeatureMap(mapWith((m) => { ((m.groups as Json[])[0].members as Json[])[0].relation_early = null })), null, 'a half relation null without its reason')
  assert.equal(parseFeatureMap(mapWith((m) => { ((m.groups as Json[])[0].members as Json[])[0].sign_to_leader = 0 })), null, 'a sign that is not 1 or -1')
  const noSign = parseFeatureMap(mapWith((m) => {
    const member = ((m.groups as Json[])[0].members as Json[])[0]
    member.sign_to_leader = null
    member.null_reasons = { sign_to_leader: 'no_sign_to_leader' }
  }))
  assert.equal(noSign?.groups[0].members[0].signToLeader, null)
  const twoRanges = (second: string) => mapWith((m) => {
    const period = [{ start: '2016-01-04', end: '2016-12-30' }, { start: second, end: '2018-12-14' }]
    ;(m.key as Json).evidence_period = period
    ;(m.lens as Json).evidence_period = structuredClone(period)
  })
  assert.equal(parseFeatureMap(twoRanges('2016-12-31')), null, 'a period not in its canonical form')
  assert.equal(parseFeatureMap(twoRanges('2017-01-01'))?.evidencePeriod.length, 2)
  const priceAsInput = mapWith((m) => {
    const group = (m.groups as Json[]).find((g) => g.leader === 'relative_volume_20')!
    ;(m.features as Json[]).find((f) => f.feature === 'relative_volume_20')!.feature = ' Close '
    ;(group.members as Json[])[0].feature = ' Close '
    group.leader = ' Close '
  })
  assert.equal(parseFeatureMap(priceAsInput), null, 'a price column as an input, matched as the engine folds it')
  // The column that sizes the stocks for the liquidity cut may be an input too; a price column read for anything else may not.
  const sizes = (m: Json) => (m.price_reads as Json[]).find((p) => p.column === 'cs_rank_traded_value_20')!
  assert.ok(parseFeatureMap(MAP())!.features.some((f) => f.feature === 'cs_rank_traded_value_20'))
  assert.equal(parseFeatureMap(mapWith((m) => { sizes(m).read_for = ['unit_free'] })), null, 'an input read as a price')
  // A map from before the rank: the size was the close times the volume, and neither may be an input.
  const before = (m: Json) => {
    m.price_reads = (m.price_reads as Json[]).filter((p) => p !== sizes(m)).map((p) => ({ ...p, read_for: ['universe_liquidity', 'unit_free'] }))
  }
  assert.deepEqual(parseFeatureMap(mapWith(before))?.priceReads.map((p) => p.column), ['close', 'volume'])
  const beforeWithPrice = structuredClone(priceAsInput)
  before(beforeWithPrice)
  assert.equal(parseFeatureMap(beforeWithPrice), null, 'the close sizes the stocks and is an input')
  // Python's strip() as the engine folds: U+001C and U+0085 are stripped, U+FEFF is not.
  const named = (name: string) => mapWith((m) => {
    const group = (m.groups as Json[]).find((g) => g.leader === 'relative_volume_20')!
    ;(m.features as Json[]).find((f) => f.feature === 'relative_volume_20')!.feature = name
    ;(group.members as Json[])[0].feature = name
    group.leader = name
  })
  assert.equal(parseFeatureMap(named('\x1cclose')), null, 'U+001C stripped: the close')
  assert.equal(parseFeatureMap(named('\x85close')), null, 'U+0085 stripped: the close')
  assert.ok(parseFeatureMap(named('\uFEFFclose')), 'U+FEFF kept: another input')
  assert.equal(parseFeatureMap(mapWith((m) => { ((m.groups as Json[])[0].members as Json[])[0].same_as = ['close'] })), null, '"Same as" an outsider')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.feature_selection as Json).label_columns = ['rsi_14'] })), null, 'a declared label as an input')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.lens as Json).evidence_period = [{ start: '2016-01-04', end: '2017-01-04' }] })), null, 'a lens period off the key')
  assert.equal(parseFeatureMap(mapWith((m) => { (m.universe as Json).universe_hash = 'other' })), null, 'another universe')
  // A group none of whose members can enter a composite: null composite members, with the engine's reason.
  const lone = parseFeatureMap(mapWith((m) => {
    const g = (m.groups as Json[])[0]
    g.composite_members = null
    g.null_reasons = { composite_members: 'no_admissible_member' }
  }))
  assert.equal(lone?.groups[0].compositeMembers, null)
  // Two members in one group, each "Same as" the other: read as served.
  const merged = parseFeatureMap(mapWith((m) => {
    const groups = m.groups as Json[]
    const second = groups.findIndex((g) => g.leader === 'ret_20d')
    const member = (groups[second].members as Json[])[0]
    const first = groups.find((g) => g.leader === 'ret_10d')!
    ;(first.members as Json[]).push(member)
    ;(first.members as Json[])[0].same_as = ['ret_20d']
    member.same_as = ['ret_10d']
    groups.splice(second, 1)
  }))
  assert.deepEqual(merged?.groups.find((g) => g.leader === 'ret_10d')?.members.map((m) => [m.feature, m.sameAs]), [['ret_10d', ['ret_20d']], ['ret_20d', ['ret_10d']]])
})

test('the route answers the map without a target, wrapped: evidence or a bare map is refused', () => {
  assert.equal(featureMapPath(), FEATURE_EVIDENCE_ROUTE)
  assert.equal(parseMapResponse({ artifact: MAP(), exposure: { event_id: 'ev-2' } })?.exposureEventId, 'ev-2')
  assert.equal(parseMapResponse({ artifact: MAP(), exposure: null })?.exposureEventId, null)
  assert.equal(parseMapResponse(MAP()), null, 'a bare map')
  assert.equal(parseMapResponse({ artifact: MAP(), exposure: { event_id: '' } }), null, 'an exposure without its event')
  assert.equal(parseMapResponse({ artifact: ARTIFACT(), exposure: { event_id: 'ev-2' } }), null, 'the evidence')
  assert.equal(parseEvidenceResponse({ artifact: MAP(), exposure: { event_id: 'ev-2' } }, 'forward_total_return'), null, 'the map is never evidence')
})

test('BackendSource reads the map route: 200 the map, 404 not served, 403 the lock, a bad map failed', async () => {
  const served = backend({ [EVIDENCE]: [200, { artifact: MAP(), exposure: { event_id: 'ev-2' } }] })
  const read = await readFeatureMap(() => served.src.featureMap())
  assert.equal(read.kind, 'served')
  if (read.kind === 'served') assert.deepEqual(read.map, parseFeatureMap(MAP(), 'ev-2'))
  // No `target`: the same route, scoped to the account only.
  assert.deepEqual(served.calls, ['/v1/model-lab/features/evidence?account_id=7c9e6679-7425-40de-944b-e07fc1f90ae7'])
  // B1 is not built yet: the route answers 404 and the page stays "Being built".
  assert.equal(await backend({}).src.featureMap(), null)
  assert.deepEqual(await readFeatureMap(() => backend({}).src.featureMap()), { kind: 'not-served' })
  // Below the internal plan the backend answers 403 `internal_plan_required`: the lock, worded as "Used by" is.
  const locked = backend({ [EVIDENCE]: [403, { detail: 'internal_plan_required' }] })
  await assert.rejects(locked.src.featureMap(), (e: unknown) => e instanceof ModelLabError && e.code === 'forbidden')
  assert.deepEqual(await readFeatureMap(() => locked.src.featureMap()), { kind: 'locked', reason: USE_LOCKED_REASON })
  // Evidence where the map should be, or a map off its contract: the read failed, never half drawn.
  const evidence = await readFeatureMap(() => backend({ [EVIDENCE]: [200, { artifact: ARTIFACT() }] }).src.featureMap())
  assert.equal(evidence.kind, 'failed')
  if (evidence.kind === 'failed') assert.equal(evidence.error.code, 'upstream')
  const linked = await readFeatureMap(() => backend({ [EVIDENCE]: [200, { artifact: mapWith((m) => { (m.units as Json).link = 'y' }) }] }).src.featureMap())
  assert.equal(linked.kind, 'failed')
  assert.equal((await readFeatureMap(() => backend({ [EVIDENCE]: [503, {}] }).src.featureMap())).kind, 'failed')
})

test('the fixture source serves the engine map on the internal plan, the lock below it, and none as production', async () => {
  const internal = { ...DEFAULT_FIXTURE_STATE, plan: 'internal' as const }
  const served = await readFeatureMap(() => new FixtureSource(internal).featureMap())
  assert.equal(served.kind, 'served')
  assert.deepEqual(await readFeatureMap(() => new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).featureMap()), { kind: 'locked', reason: USE_LOCKED_REASON })
  assert.deepEqual(await readFeatureMap(() => new FixtureSource({ ...internal, featureStats: 'none' }).featureMap()), { kind: 'not-served' })
  // Stage A: the map alone, no evidence.
  assert.equal((await readFeatureMap(() => new FixtureSource({ ...internal, featureStats: 'map' }).featureMap())).kind, 'served')
  assert.deepEqual(await readFeatureEvidence(() => new FixtureSource({ ...internal, featureStats: 'map' }).featureStatistics('forward_total_return')), { kind: 'not-served' })
})

/* ---------- the fixture states ---------- */

test('the fixture serves the catalogue off or on, Used by in each state, and statistics made up or none', async () => {
  const off = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).capabilities()
  assert.equal(off.features.catalogue, null)
  const on = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, catalogue: 'on' }).capabilities()
  assert.equal(on.features.catalogue?.length, DEFINITIONS)
  await assert.rejects(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'absent' }).capabilities(), (e: unknown) => e instanceof ModelLabError && e.code === 'not-found')
  await assert.rejects(new FixtureSource({ ...DEFAULT_FIXTURE_STATE, capabilities: 'fail' }).capabilities(), upstream)

  const internal = { ...DEFAULT_FIXTURE_STATE, plan: 'internal' as const }
  const served = await readFeatureUse(() => new FixtureSource(internal).featureUse(null))
  assert.equal(served.kind, 'served')
  if (served.kind === 'served') for (const m of served.use.models!) {
    const shares = served.use.features!.flatMap((f) => f.usedBy).filter((u) => u.modelId === m.id).reduce((n, u) => n + (u.sharePercent ?? 0), 0)
    assert.ok(Math.abs(shares - 100) < 1e-6, `${m.id}: shares add to ${shares}`)
  }
  const partial = await new FixtureSource({ ...internal, featureUse: 'partial' }).featureUse('ret_20d')
  assert.ok(partial.counts!.unread >= 1)
  assert.equal(modelCount(partial, 'ret_20d').atLeast, true)
  assert.deepEqual(await readFeatureUse(() => new FixtureSource({ ...internal, featureUse: 'off' }).featureUse(null)), { kind: 'not-served' })
  assert.deepEqual(await readFeatureUse(() => new FixtureSource({ ...internal, featureUse: 'absent' }).featureUse(null)), { kind: 'not-served' })
  assert.equal((await readFeatureUse(() => new FixtureSource({ ...internal, featureUse: 'fail' }).featureUse(null))).kind, 'failed')
  // Below the internal plan the backend answers 403.
  assert.deepEqual(await readFeatureUse(() => new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).featureUse(null)), { kind: 'locked', reason: USE_LOCKED_REASON })

  const stats = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, catalogue: 'on' }).featureBoard({ over: null, against: null })
  assert.equal(Object.keys(stats!.features).length, DEFINITIONS)
  assert.equal(await new FixtureSource({ ...DEFAULT_FIXTURE_STATE, featureStats: 'none' }).featureBoard({ over: null, against: null }), null)
})

/* ---------- sets ---------- */

test('the sets are the available families with features; two are compared by their columns', () => {
  const sets = vesconteSets(catalogueView(v1()))
  assert.deepEqual(sets.map((s) => s.id), ['Momentum', 'Volatility', 'Liquidity'])
  assert.ok(sets.length <= 3)
  const [a, b] = pickedSets(sets, null, null)
  assert.deepEqual([a?.id, b?.id], ['Momentum', 'Volatility'])
  assert.deepEqual(pickedSets(sets, 'Liquidity', 'Liquidity').map((s) => s?.id), ['Liquidity', 'Momentum'])
  assert.deepEqual(pickedSets(sets, 'nope', 'Liquidity').map((s) => s?.id), ['Momentum', 'Liquidity'])
  const cmp = compareSets(a!, b!)
  assert.equal(cmp.onlyA.length + cmp.both.length, a!.features.length)
  assert.equal(cmp.onlyB.length + cmp.both.length, b!.features.length)
  const raw = structuredClone(CAPABILITIES_V1) as Json & { features: Json & { families: Json[] } }
  for (const f of raw.features.families) f.availability = { state: 'not_yet', reason: 'Not yet.' }
  assert.deepEqual(vesconteSets(catalogueView(parseCapabilities(raw))), [])
  assert.deepEqual(pickedSets([], null, null), [null, null])
})

/* ---------- addresses, nav and words ---------- */

test('feature ids are column names; anything else is not a dossier address', () => {
  assert.ok(isFeatureId('slope_sma_200_20'))
  for (const bad of ['', '../x', 'a b', 'x'.repeat(65), 'ret%2F']) assert.equal(isFeatureId(bad), false, bad)
  assert.equal(labHref.feature('ret_20d'), '/lab/features/ret_20d')
  assert.equal(labHref.featureSets(), '/lab/features/sets')
})

test('the Feature Lab has its address and its name', () => {
  assert.equal(labHref.features(), '/lab/features')
  assert.equal(LAB_NAV.features, 'Feature Lab')
})

test('the pages never draw a statistic production does not serve, and every state has its words', () => {
  // The catalogue draws only the map and the evidence: no board statistics, no hard-coded sources, no regime tag.
  const catalogue = readRepoFile('app/(app)/lab/features/page.tsx')
  const parts = readRepoFile('components/model-lab/features/CatalogueParts.tsx')
  for (const [name, text] of [['page', catalogue], ['parts', parts]] as const) {
    assert.doesNotMatch(text, /featureBoard|feature-board|UNSTORED_SOURCES|Regime judging|Needs a decision|madeUp|fixtures\//, name)
  }
  assert.match(catalogue, /source\.featureMap\(\)/)
  assert.match(catalogue, /source\.featureStatistics\(/)
  assert.doesNotMatch(readRepoFile('lib/model-lab/feature-lab.ts'), /UNSTORED_SOURCES/)
  // The dossier and sets still read the version-one pictures until F3 (ENG-587); production answers none.
  for (const file of ['app/(app)/lab/features/[id]/page.tsx', 'app/(app)/lab/features/sets/page.tsx']) {
    assert.match(readRepoFile(file), /featureBoard\(/, file)
    assert.doesNotMatch(readRepoFile(file), /madeUp|fixtures\//, file)
  }
  for (const id of ['lab.features.unpublished', 'lab.features.filtered', 'lab.features.used-by.empty', 'lab.features.map.locked', 'lab.features.map.failed', 'lab.features.links.locked', 'lab.features.links.failed', 'lab.features.thin']) assert.ok(id in STATE_COPY, id)
})
