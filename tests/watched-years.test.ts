import assert from 'node:assert/strict'
import test from 'node:test'
import { companyYear } from '../lib/ranking-company'
import { createYears, type YearAnswer } from '../lib/watched/years'

const YEAR = { price: '$10.00', listingMark: null, line: [1, 2], change: { percent: 100, span: '1Y' } }

/** A backend that answers when the test says so, and a clock that goes on when it says so. */
function setup() {
  const asked: string[] = []
  const answers = new Map<string, (answer: YearAnswer) => void>()
  let [now, alarms] = [1_000, [] as { run: () => void; at: number }[]]
  const clock = {
    now: () => now,
    later(run: () => void, ms: number) {
      const alarm = { run, at: now + ms }
      alarms.push(alarm)
      return () => void (alarms = alarms.filter((one) => one !== alarm))
    },
  }
  const pass = (ms: number) => {
    now += ms
    const due = alarms.filter(({ at }) => at <= now)
    alarms = alarms.filter(({ at }) => at > now)
    due.forEach(({ run }) => run())
  }
  const visit = { refusedUntil: 0 }
  /** The list as a page draws it; the pages of one visit share its refusal. */
  const page = () => createYears((ticker) => {
    asked.push(ticker)
    return new Promise((resolve) => void answers.set(ticker, resolve))
  }, clock, visit)
  const answer = async (ticker: string, with_: YearAnswer) => {
    answers.get(ticker)!(with_)
    await new Promise((resolve) => setImmediate(resolve))
  }
  return { page, years: page(), asked, pass, alarms: () => alarms.length, answer }
}

test('a few companies are asked for at a time, each once', async () => {
  const { years, asked, answer } = setup()
  for (const ticker of ['A', 'B', 'C', 'D', 'E', 'A']) years.want(ticker)
  assert.deepEqual(asked, ['A', 'B', 'C'])
  assert.equal(years.read('D').status, 'loading')
  await answer('B', { status: 'ready', year: YEAR })
  assert.deepEqual(asked, ['A', 'B', 'C', 'D'])
  assert.deepEqual(years.read('B'), { status: 'ready', year: YEAR })
  years.want('B')
  assert.equal(asked.length, 4)
})

test('after a refusal nothing is asked until the time it gave, and then the rows come back', async () => {
  const { years, asked, pass, alarms, answer } = setup()
  for (const ticker of ['A', 'B', 'C', 'D', 'E']) years.want(ticker)
  await answer('A', { status: 'refused', waitMs: 40_000 })
  assert.deepEqual(['A', 'D', 'E'].map((ticker) => years.read(ticker).status), ['failed', 'failed', 'failed'])
  await answer('B', { status: 'refused', waitMs: 40_000 })
  await answer('C', { status: 'ready', year: YEAR })
  years.want('F')
  years.want('A')
  assert.deepEqual(asked, ['A', 'B', 'C'], 'a refused backend is left alone')
  assert.equal(alarms(), 1)
  pass(39_999)
  assert.equal(asked.length, 3)
  pass(1)
  assert.deepEqual(asked.slice(3), ['A', 'D', 'E'])
  await answer('A', { status: 'ready', year: YEAR })
  await answer('D', { status: 'ready', year: YEAR })
  assert.deepEqual(asked.slice(6), ['B', 'F'])
})

test('a list that is gone asks for nothing more, and the next one keeps to the refusal', async () => {
  const { page, asked, pass, alarms, answer } = setup()
  const left = page()
  for (const ticker of ['A', 'B', 'C', 'D']) left.want(ticker)
  left.stop()
  await answer('A', { status: 'ready', year: YEAR })
  assert.deepEqual(asked, ['A', 'B', 'C'], 'what was waiting is dropped')
  // Drawn again, it goes on with what is missing.
  for (const ticker of ['A', 'B', 'C', 'D']) left.want(ticker)
  assert.deepEqual(asked, ['A', 'B', 'C', 'D'])
  await answer('B', { status: 'refused', waitMs: 40_000 })
  assert.equal(alarms(), 1)
  left.stop()
  assert.equal(alarms(), 0)
  await answer('C', { status: 'refused', waitMs: 40_000 })
  assert.equal(alarms(), 0)

  const back = page()
  back.want('B')
  assert.equal(back.read('B').status, 'failed')
  assert.equal(asked.length, 4)
  pass(40_000)
  assert.deepEqual(asked.slice(4), ['B'])
})

test('one that failed says so and is asked for again when the reader comes back to it', async () => {
  const { years, asked, answer } = setup()
  let heard = 0
  const stop = years.subscribe(() => (heard += 1))
  years.want('A')
  await answer('A', { status: 'failed' })
  assert.equal(years.read('A').status, 'failed')
  years.want('A')
  assert.deepEqual(asked, ['A', 'A'])
  assert.equal(heard, 3)
  stop()
})

const summary = { lifecycle_state: 'active', quote: { name: 'One', price: 12.5, marketCapText: null }, marketStats: { lastPrice: 12.5 }, asset: { currency: 'USD' }, coverage: { lastPriceDate: '2026-07-31' } }
const history = Array.from({ length: 260 }, (_, index) => ({ date: new Date(Date.UTC(2025, 11, 20) + index * 1.45 * 86_400_000).toISOString().slice(0, 10), close: 10 + index / 100 }))

test('a price that could not be read is missing, and a history that could not be read is no empty year', () => {
  const year = companyYear('QAA', { summary, history })
  assert.equal(year.price, '$12.50')
  assert.equal(year.change?.span, '1Y')
  assert.ok(year.line!.length > 2 && year.line!.length < 60)
  assert.deepEqual(companyYear('QAA', { summary, history: null }), { price: '$12.50', listingMark: null, line: null, change: null })
  assert.equal(companyYear('QAA', { summary: { ...summary, quote: null, marketStats: null }, history: [] }).price, null)
})

test('a paused or ended listing has its mark in the place of its last price, its change and its line', () => {
  const none = { price: null, line: [], change: null }
  const suspended = { ...summary, lifecycle_state: 'suspended', suspension_reason: 'invalid_source_data', suspended_at: '2026-09-23T12:00:00Z', lifecycle_revision: 'synthetic' }
  assert.deepEqual(companyYear('QAA', { summary: suspended, history }), { ...none, listingMark: { kind: 'paused', since: '2026-09-23' } })
  for (const lifecycle_state of ['inactive', 'removed', 'rejected']) {
    assert.deepEqual(companyYear('QAA', { summary: { ...summary, lifecycle_state }, history }), { ...none, listingMark: { kind: 'ended', lastSession: '2026-07-31' } }, lifecycle_state)
  }
  assert.deepEqual(companyYear('QAA', { summary: { ...summary, lifecycle_state: 'inactive', coverage: null }, history: null }).listingMark, { kind: 'ended', lastSession: null })
  // A state that cannot be read shows no price either, as in the header of its page.
  for (const unread of [{ ...suspended, suspended_at: null }, { ...summary, lifecycle_state: 'unheard-of' }, { ...summary, lifecycle_state: undefined }]) {
    assert.deepEqual(companyYear('QAA', { summary: unread, history }), { ...none, listingMark: null })
  }
})
