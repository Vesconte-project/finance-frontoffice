import assert from 'node:assert/strict'
import test from 'node:test'
import { BackendSource } from '../lib/model-lab/backend-source'
import { ModelLabError } from '../lib/model-lab/contract'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { REPORT_BLOCKS, jobMeasure, reportHref } from '../lib/model-lab/run-report'
import { BLOCK_MONEY, NO_CHOICE, VIEW_REFUSALS, blockMoney, blockNote, cashName, idleChoice, idleLabel, missingText, moneySentences, officialLine, parseRunView, plainSentences, readViewChoice, runFigures, typedRate, withChoice, type RunView, type StoredFigures } from '../lib/model-lab/run-view'
import { createPlatformClient } from '../lib/platform-client'

/*
 * ENG-1724: a finished run in another currency, beside another comparison, with interest on idle
 * money. The first answer is the hand example of finance-backend's contract, in euros.
 */
const DATES = ['2026-05-01', '2026-05-04', '2026-05-05', '2026-05-06']
const NO_FALLS = { worst_fall: 0, falls: [], falls_count: 0 }
const line = (over: object) => ({ kind: 'fund', symbol: 'SPY', official: false, quoted_in: 'USD', total_return: 0.5, excess_points: 0.8, ...NO_FALLS, equity: [1, 1, 1, 1.005], unavailable: null, ...over })
const BODY = {
  version: 1, id: 'x', variant_id: 'v001', status: 'completed', currency: 'EUR', currency_from: 'chosen', stock_currencies: ['GBP', 'USD'], against: null,
  idle_money: { choice: 'central_bank', percent_a_year: null, rate: { name: 'ECB deposit facility rate', source: 'ecb', attribution: 'Source: ECB statistics.', known_to: '2026-05-06', lowest: 2, highest: 2 }, unavailable: null },
  dates: DATES,
  run: { total_return: 1.26, hit_rate: 0.625, worst_fall: -0.78, falls: [{ peak_date: DATES[0], trough_date: DATES[1], recovery_date: null, depth: -0.78, days_down: 1, days_to_recover: null }], falls_count: 1, equity: [1.0086, 1.0007, 1.0118, 1.0126], idle_money: { average_percent: 20, adds_points: 0.0066, unavailable: null }, unavailable: {} },
  lines: [line({ symbol: 'EXS1.DE', official: true, quoted_in: 'EUR', total_return: 1.5, excess_points: -0.24 }), line({}), line({ symbol: 'NOPE', quoted_in: null, total_return: null, excess_points: null, worst_fall: null, falls: null, falls_count: null, equity: null, unavailable: { reason: 'not_in_dataset', symbol: 'NOPE', currency: null, day: null, known_to: null, known_from: null } }), line({ kind: 'cash', symbol: null, quoted_in: 'EUR' })],
  official: { symbol: 'EXS1.DE', quoted_in: 'EUR', return_basis: 'total_return', net_return: 0.9, total_return: 1.5, excess_points: -0.6, hit_rate: 0.5, unavailable: {} },
  differs_from_official: true, unavailable: {},
}
const body = (over: object = {}) => ({ ...structuredClone(BODY), ...over })
const served = (raw: unknown) => ({ ok: true, data: { outcome: 'served', view: parseRunView(raw) } }) as const
const GAP = { word: 'Not recorded', detail: 'Not recorded for this run.' }
const STORED: StoredFigures = { value: 7, valueMissing: GAP, run: 9, benchmark: 2, symbol: 'SPY', dates: DATES, runSeries: [1, 1, 1, 1.09], benchmarkSeries: null, fall: -3, fallMissing: null }
const BEAT = jobMeasure('beat', 'EXS1.DE')
const RISE = jobMeasure('rise', 'EXS1.DE')

test('the answer is read strictly: a curve for each day, one official comparison, and it comes first', () => {
  assert.equal(parseRunView(body()).run?.totalReturn, 1.26)
  const bad = (raw: unknown) => assert.throws(() => parseRunView(raw), (e) => e instanceof ModelLabError && e.code === 'upstream')
  bad(body({ version: 2 }))
  bad(body({ dates: DATES.slice(1) }))
  bad(body({ lines: [...BODY.lines].reverse() }))
  bad(body({ lines: BODY.lines.map((l) => ({ ...l, official: true })) }))
  bad(body({ official: { ...BODY.official, symbol: 'SPY' } }))
})

test('the big number is always against the official comparison, whatever is added beside it', () => {
  const plain = runFigures(served(body()), BEAT, STORED)
  assert.deepEqual([plain.value, plain.official?.name, plain.added], [-0.24, 'EXS1.DE', null])
  const added = runFigures(served(body({ against: 'SPY' })), BEAT, STORED)
  assert.deepEqual([added.value, added.official?.name, added.added?.name], [-0.24, 'EXS1.DE', 'SPY'])
  // Asking for the official one adds nothing; cash is the cash line.
  assert.equal(runFigures(served(body({ against: 'EXS1.DE' })), BEAT, STORED).added, null)
  assert.equal(runFigures(served(body({ against: 'cash' })), BEAT, STORED).added?.name, 'Cash')
  // One with no figures carries its reason, never a zero.
  const nope = runFigures(served(body({ against: 'NOPE' })), BEAT, STORED).added!
  assert.deepEqual([nope.totalReturn, nope.missing?.detail], [null, 'This test has no prices for NOPE.'])
})

test('without the view every figure is the stored one: none is mixed', () => {
  for (const read of [
    { ok: false, error: new ModelLabError('unavailable') } as const,
    { ok: true, data: { outcome: 'refused', reason: 'unsupported_currency', official: null } } as const,
    served(body({ run: null, lines: [], dates: null, differs_from_official: null, unavailable: { run: { reason: 'return_days_not_recorded' } } })),
  ]) {
    const f = runFigures(read, BEAT, STORED)
    assert.deepEqual([f.source, f.value, f.run, f.fall, f.official?.name, f.official?.totalReturn, f.falls, f.added], ['stored', 7, 9, -3, 'SPY', 2, null, null])
    assert.ok(f.problem)
  }
})

test('the first line is plain, and the official result stands beside another one', () => {
  const f = runFigures(served(body()), RISE, STORED)
  assert.deepEqual(plainSentences(f, RISE), ['Counting each stock’s held days, 63 in 100 gained.', 'After costs, the run gained 1.3%.', 'EXS1.DE gained 1.5% over the same days.'])
  assert.deepEqual(moneySentences(f.view!), ['In euros.', 'Idle money earns the central bank rate.'])
  assert.equal(officialLine(f.view!, BEAT), 'Official result: −0.6 pts, each price in its own currency, without interest.')
  const own = parseRunView(body({ currency: null, currency_from: null, idle_money: { choice: 'own_rate', percent_a_year: 1.5, rate: null, unavailable: { reason: 'currency_choice_needed' } } }))
  assert.deepEqual(moneySentences(own), ['Each stock in its own currency: British pounds and US dollars.', 'Idle money earns no interest here.', 'The stocks are in several currencies, so one must be chosen.'])
  // All of it was invested: no sentence about idle money is needed.
  const all = parseRunView(body({ run: { ...BODY.run, idle_money: { average_percent: 0, adds_points: 0, unavailable: null } } }))
  assert.deepEqual(moneySentences(all), ['In euros.', 'All the money was invested.'])
  assert.equal(cashName(own), 'Cash')
})

test('a typed rate: a comma or a point, four decimals, and only what is accepted', () => {
  assert.deepEqual(['1,5', '1.5 %', '-0.25', '−5', '0', '0,0', '200', '.5'].map(typedRate), ['1.5', '1.5', '-0.25', '-5', 'none', 'none', '200', '0.5'])
  assert.deepEqual(['', 'abc', '201', '-5.1', '1.23456', '1e3', '1,2,3'].map(typedRate), Array(7).fill(null))
  assert.deepEqual([null, 'none', '0', 'central_bank', '1.5', 'junk'].map(idleChoice), ['none', 'none', 'none', 'central_bank', 'own_rate', null])
  assert.deepEqual(['-0.25', null].map(idleLabel), ['−0.25% a year', 'No interest'])
})

test('the choices live in the address, and every address of the run keeps them', () => {
  assert.deepEqual(readViewChoice({ currency: 'EUR', idle: ' 1.5 ', against: ['A', 'B'], tab: 'x' }), { currency: 'EUR', idle: '1.5', against: null })
  assert.equal(withChoice('/lab/runs/a?tab=falls&currency=EUR', { idle: '1.5', currency: null }), '/lab/runs/a?tab=falls&idle=1.5')
  assert.equal(withChoice('/lab/runs/a?currency=EUR', { currency: null }), '/lab/runs/a')
  const at = new URL(reportHref('a', { tab: 'falls', variant: 'v002', view: { currency: 'EUR', against: 'cash', idle: null } }), 'https://x')
  assert.deepEqual(Object.fromEntries(at.searchParams), { tab: 'falls', variant: 'v002', currency: 'EUR', against: 'cash' })
})

test('every reason with a day or a stock says it', () => {
  const why = { reason: '', symbol: 'XYZ', currency: 'EUR', day: '2026-04-30', knownTo: '2026-04-01', knownFrom: '2026-05-04' }
  for (const reason of ['prices_end_before_run', 'prices_have_a_gap', 'policy_rate_not_known_yet', 'policy_rate_has_a_gap']) assert.match(missingText({ ...why, reason }), /Apr 1, 2026/, reason)
  for (const reason of ['prices_start_after_run', 'policy_rate_starts_after_run']) assert.match(missingText({ ...why, reason }), /May 4, 2026/, reason)
  assert.equal(missingText({ ...why, reason: 'no_rate' }), 'There is no exchange rate for euros on Apr 30, 2026.')
})

test('each block of the report says which figures it holds', () => {
  assert.deepEqual(Object.keys(REPORT_BLOCKS).filter((id) => !(id in BLOCK_MONEY)), [])
  assert.equal(blockMoney('a.new_block'), 'official')
  const f = { source: 'view', view: parseRunView(body()) } as const
  assert.equal(blockNote(f, 'official'), 'Official figures: each price in its own currency, without interest.')
  assert.equal(blockNote(f, 'view'), null)
  assert.equal(blockNote({ ...f, view: { ...f.view, differsFromOfficial: false } as RunView }, 'official'), null)
})

test('the backend is asked with the choices as written, and each refusal is an answer', async () => {
  const id = '6f1f8a0e-3c55-4c0e-9a53-0d1c2b3a4f10'
  const asked: string[] = []
  const source = (status: number, reply: unknown) => {
    const client = createPlatformClient({ baseUrl: 'https://platform.test', getToken: async () => 't', fetcher: (async (url: string | URL | Request) => { asked.push(String(url)); return new Response(JSON.stringify(reply), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch })
    return new (BackendSource as unknown as new (session: unknown) => BackendSource)({ account: { id }, request: client })
  }
  const choice = { currency: 'EUR', against: 'BRK.B', idle: '-0.25' }
  assert.equal((await source(200, body()).runView(id, 'v001', choice)).outcome, 'served')
  const url = new URL(asked[0])
  assert.match(url.pathname, new RegExp(`/model-lab/tests/${id}/variants/v001/view$`))
  assert.deepEqual([url.searchParams.get('currency'), url.searchParams.get('against'), url.searchParams.get('idle'), url.searchParams.get('account_id')], ['EUR', 'BRK.B', '-0.25', id])
  for (const reason of VIEW_REFUSALS) {
    const detail = reason === 'choice_unreadable' ? [{ loc: ['query', 'against'] }] : { error: reason, official: 'SPY' }
    const answer = await source(422, { detail }).runView(id, 'v001', NO_CHOICE)
    assert.equal(answer.outcome === 'refused' && answer.reason, reason)
  }
  for (const [status, code] of [[503, 'unavailable'], [500, 'failed-verification'], [404, 'not-found']] as const) {
    await assert.rejects(source(status, { detail: 'x' }).runView(id, 'v001', NO_CHOICE), (e) => e instanceof ModelLabError && e.code === code)
  }
})

test('the made-up runs: no choice is the stored result to the last digit', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  for (const name of ['test:one-1', 'test:one-3', 'test:board-barrier-1']) {
    const r = await source.getTestResults(fixtureId(name))
    const v = r.variants[0]
    const answer = await source.runView(r.id, v.id, NO_CHOICE)
    assert.equal(answer.outcome, 'served')
    const view = (answer as { view: RunView }).view
    assert.equal(view.differsFromOfficial, false)
    assert.ok(Math.abs(view.run!.totalReturn - v.netReturn!) < 1e-9)
    assert.equal(view.lines[0].official, true)
    if (r.job === 'beat') assert.deepEqual(view.lines.map((l) => l.kind), ['fund', 'cash'])
  }
})
