import assert from 'node:assert/strict'
import test from 'node:test'
import { chosenSpans, type ChosenSpansBody, type ChosenSpansPhase, type ChosenUnavailable } from '../lib/model-lab/chosen-spans'
import { composerStamp, readDatasetStamp, NOT_SERVED_DATASET, type DatasetStamp } from '../lib/model-lab/dataset'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { pricesOnFile, pricesOnFileState } from '../lib/model-lab/price-spans'
import type { UniverseResolution } from '../lib/model-lab/universes'

/* ENG-827: the composer's "Prices to" reads the capabilities on every step; stocks picked by hand are resolved for "Prices on file". */

type Resolved = Extract<UniverseResolution, { outcome: 'resolved' }>
const DELAY = 400

test('Prices to on the Job step reads the capabilities\' dataset; a resolution takes its place once it lands', async () => {
  const capabilities = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).capabilities()
  assert.equal(capabilities.dataset.state, 'served')
  // Job step: nothing resolved yet, the capabilities' cutoff is the stamp.
  const onJob = composerStamp(null, capabilities.dataset)
  assert.equal(onJob.state, 'served')
  assert.match(onJob.state === 'served' ? onJob.dataset.cutoff ?? '' : '', /^\d{4}-\d{2}-\d{2}$/)
  // A resolution's own dataset replaces it.
  const resolved = { sha256: 'r', cutoff: '2026-11-11', unavailable: {} }
  assert.deepEqual(composerStamp(resolved, capabilities.dataset), { state: 'served', dataset: resolved })
  // Served as null with its reason: the dashed mark, never Being built.
  const withheld: DatasetStamp = readDatasetStamp(null, { dataset: 'dataset_not_published' })
  assert.deepEqual(composerStamp(null, withheld), { state: 'missing', reason: 'dataset_not_published' })
  // Being built only when neither key is sent.
  assert.equal(readDatasetStamp(undefined, undefined).state, 'not-served')
  assert.equal(composerStamp(null, NOT_SERVED_DATASET).state, 'not-served')
})

/** A follower on a hand-driven clock and a platform whose answers the test lets through one by one. */
function bench() {
  const sent: ChosenSpansBody[] = []
  const waiting: { answer: (r: UniverseResolution) => void; refuse: (e: unknown) => void }[] = []
  const shown: (Resolved | ChosenUnavailable | null)[] = []
  const phases: ChosenSpansPhase[] = []
  let timers: { run: () => void; id: number }[] = []
  let ids = 0
  const spans = chosenSpans({
    post: (body) => new Promise((answer, refuse) => {
      sent.push(body)
      waiting.push({ answer, refuse })
    }),
    show: (r) => void shown.push(r),
    phase: (p) => void phases.push(p),
    delayMs: DELAY,
    timers: {
      set: (run) => { ids += 1; timers.push({ run, id: ids }); return ids },
      clear: (handle) => { timers = timers.filter((t) => t.id !== handle) },
    },
  })
  const settle = () => new Promise((done) => setImmediate(done))
  return {
    spans, sent, shown, waiting, phases,
    pending: () => timers.length,
    async fire() {
      const due = timers
      timers = []
      for (const t of due) t.run()
      await settle()
    },
    settle,
  }
}

test('Prices on file: a hand-picked list is resolved after the wait and draws its served spans', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  const b = bench()
  b.spans.chosen('list', ['AAPL'])
  b.spans.chosen('list', ['AAPL', 'MSFT'])
  // One wait, one request: the list as it stands when the reader stops.
  assert.equal(b.pending(), 1)
  assert.equal(b.sent.length, 0)
  await b.fire()
  assert.deepEqual(b.sent, [{ rule: { kind: 'list', ref: null, cap: null }, tickers: ['AAPL', 'MSFT'] }])
  const answer = await source.resolveUniverse({ kind: 'list', ref: null, cap: null }, ['AAPL', 'MSFT'])
  b.waiting[0].answer(answer)
  await b.settle()
  const shown = b.shown.at(-1)
  assert.ok(shown && shown.outcome === 'resolved' && shown.membership === 'chosen' && shown.priceSpans)
  const view = pricesOnFile(shown.priceSpans, ['AAPL', 'MSFT'], shown.dataset?.cutoff ?? null, 5)
  assert.ok(view)
  assert.deepEqual(view.rows.map((r) => r.ticker), ['AAPL', 'MSFT'])
  assert.ok(view.rows.every((r) => r.first.day !== null && r.last.day !== null))
  // The same list again asks nothing.
  b.spans.chosen('list', ['AAPL', 'MSFT'])
  assert.equal(b.pending(), 0)
})

test('one stock is asked as `one`; a rule kind or no stock clears; a late answer for a list left never lands', async () => {
  const b = bench()
  b.spans.chosen('one', ['NVDA'])
  await b.fire()
  assert.deepEqual(b.sent[0], { rule: { kind: 'one', ref: null, cap: null }, tickers: ['NVDA'] })
  // The reader picks a sector before the answer: the list is left and cleared.
  b.spans.chosen('sector', [])
  assert.equal(b.shown.at(-1), null)
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  b.waiting[0].answer(await source.resolveUniverse({ kind: 'one', ref: null, cap: null }, ['NVDA']))
  await b.settle()
  assert.equal(b.shown.at(-1), null)
  assert.equal(b.shown.length, 1)
  // An empty hand-picked list asks nothing.
  b.spans.chosen('list', [])
  assert.equal(b.pending(), 0)
})

test('a failed or unresolved answer shows nothing, and the same list is asked again later', async () => {
  const b = bench()
  b.spans.chosen('list', ['AAPL'])
  await b.fire()
  b.waiting[0].refuse(new Error('down'))
  await b.settle()
  assert.equal(b.shown.at(-1), null)
  b.spans.chosen('list', ['AAPL'])
  assert.equal(b.pending(), 1)
  await b.fire()
  b.waiting[1].answer({ outcome: 'not_open', rule: { kind: 'list', ref: null, cap: null } })
  await b.settle()
  assert.equal(b.shown.at(-1), null)
  b.spans.leave()
  assert.equal(b.pending(), 0)
})

test('a remount (leave, then the same list) asks again; removing a stock already answered asks nothing', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  const b = bench()
  b.spans.chosen('list', ['AAPL', 'MSFT'])
  b.spans.leave()
  assert.equal(b.pending(), 0)
  // StrictMode runs the cleanup, then the effect again with the same list.
  b.spans.chosen('list', ['AAPL', 'MSFT'])
  assert.equal(b.pending(), 1)
  await b.fire()
  b.waiting[0].answer(await source.resolveUniverse({ kind: 'list', ref: null, cap: null }, ['AAPL', 'MSFT']))
  await b.settle()
  b.spans.chosen('list', ['MSFT'])
  b.spans.chosen('one', ['AAPL'])
  assert.equal(b.pending(), 0)
  assert.equal(b.sent.length, 1)
  // A stock with no span on screen is asked.
  b.spans.chosen('list', ['AAPL', 'NVDA'])
  assert.equal(b.pending(), 1)
})

test('a failure for the list before, while the next one waits, keeps the answer on screen', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  const b = bench()
  b.spans.chosen('list', ['AAPL'])
  await b.fire()
  b.waiting[0].answer(await source.resolveUniverse({ kind: 'list', ref: null, cap: null }, ['AAPL']))
  await b.settle()
  b.spans.chosen('list', ['AAPL', 'MSFT'])
  await b.fire()
  // The reader adds another stock while the second answer is on its way, and that answer fails.
  b.spans.chosen('list', ['AAPL', 'MSFT', 'NVDA'])
  const before = b.shown.length
  b.waiting[1].refuse(new Error('down'))
  await b.settle()
  assert.equal(b.shown.length, before)
  assert.ok(b.shown.at(-1))
  await b.fire()
  assert.deepEqual(b.sent.at(-1)?.tickers, ['AAPL', 'MSFT', 'NVDA'])
})

test('a list skipped because its spans are on screen drops an answer still on its way', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  const b = bench()
  b.spans.chosen('list', ['AAPL', 'MSFT'])
  await b.fire()
  b.waiting[0].answer(await source.resolveUniverse({ kind: 'list', ref: null, cap: null }, ['AAPL', 'MSFT']))
  await b.settle()
  // One stock: NVDA is asked, then AAPL (already on screen) is picked before NVDA's answer lands.
  b.spans.chosen('one', ['NVDA'])
  await b.fire()
  b.spans.chosen('one', ['AAPL'])
  assert.equal(b.pending(), 0)
  b.waiting[1].answer(await source.resolveUniverse({ kind: 'one', ref: null, cap: null }, ['NVDA']))
  await b.settle()
  const shown = b.shown.at(-1)
  assert.ok(shown?.outcome === 'resolved' && shown.priceSpans?.some((s) => s.ticker === 'AAPL'))
  // An older list answered without a list (`not_open`) while the next waits clears nothing.
  b.spans.chosen('list', ['AAPL', 'TSLA'])
  await b.fire()
  b.spans.chosen('list', ['AAPL', 'TSLA', 'KO'])
  const before = b.shown.length
  b.waiting[2].answer({ outcome: 'not_open', rule: { kind: 'list', ref: null, cap: null } })
  await b.settle()
  assert.equal(b.shown.length, before)
})

test('the list on screen says where it stands: waiting, answered, failed; Try again asks it again (ENG-888)', async () => {
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  const b = bench()
  // Picked: waiting from the moment it changes, through the request, until the answer.
  b.spans.chosen('list', ['AAPL'])
  assert.equal(b.phases.at(-1), 'waiting')
  await b.fire()
  assert.equal(b.phases.at(-1), 'waiting')
  b.waiting[0].refuse(new Error('down'))
  await b.settle()
  assert.equal(b.phases.at(-1), 'failed')
  // Try again: the same list is asked again, without the reader changing it.
  b.spans.retry()
  assert.equal(b.phases.at(-1), 'waiting')
  await b.fire()
  assert.deepEqual(b.sent.map((body) => body.tickers), [['AAPL'], ['AAPL']])
  b.waiting[1].answer(await source.resolveUniverse({ kind: 'list', ref: null, cap: null }, ['AAPL']))
  await b.settle()
  assert.equal(b.phases.at(-1), 'answered')
  // Try again with nothing failed asks nothing.
  b.spans.retry()
  assert.equal(b.pending(), 0)
  // Clearing the list drops the answer on screen, so the stock added back is asked again.
  b.spans.chosen('list', [])
  assert.equal(b.phases.at(-1), 'idle')
  b.spans.chosen('list', ['AAPL'])
  assert.equal(b.phases.at(-1), 'waiting')
})

test('a hand-picked list answered "unavailable" keeps its served reason, never Being built (ENG-974)', async () => {
  const b = bench()
  b.spans.chosen('list', ['AAPL'])
  await b.fire()
  const refused: ChosenUnavailable = { outcome: 'unavailable', rule: { kind: 'list', ref: null, cap: null }, availability: { state: 'not_yet', reason: 'Lists are not offered yet.', served: 'not_yet' } }
  b.waiting[0].answer(refused)
  await b.settle()
  assert.deepEqual(b.shown.at(-1), refused)
  assert.equal(b.phases.at(-1), 'answered')
  // The state Prices on file draws: the served tag and reason, not Being built (`not-served`).
  const state = pricesOnFileState({ phase: 'unavailable', availability: refused.availability }, null, ['AAPL'], '2026-11-11', 5)
  assert.deepEqual(state, { state: 'unavailable', availability: refused.availability })
  // The same list is not asked again; Try again does nothing for an answer.
  b.spans.chosen('list', ['AAPL'])
  b.spans.retry()
  assert.equal(b.pending(), 0)
})
