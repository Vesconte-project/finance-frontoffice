import assert from 'node:assert/strict'
import test from 'node:test'
import { companyYear } from '../lib/ranking-company'
import { createYears, type YearAnswer } from '../lib/watched/years'

const YEAR = { price: '$10.00', line: [1, 2], change: { percent: 100, span: '1Y' } }

/** A backend that answers when the test says so, and a clock that rings when it says so. */
function setup() {
  const asked: string[] = []
  const answers = new Map<string, (answer: YearAnswer) => void>()
  const alarms: { run: () => void; ms: number }[] = []
  const years = createYears((ticker) => {
    asked.push(ticker)
    return new Promise((resolve) => void answers.set(ticker, resolve))
  }, (run, ms) => void alarms.push({ run, ms }))
  const answer = async (ticker: string, with_: YearAnswer) => {
    answers.get(ticker)!(with_)
    await new Promise((resolve) => setImmediate(resolve))
  }
  return { years, asked, alarms, answer }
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
  const { years, asked, alarms, answer } = setup()
  for (const ticker of ['A', 'B', 'C', 'D', 'E']) years.want(ticker)
  await answer('A', { status: 'refused', waitMs: 40_000 })
  assert.deepEqual(alarms.map(({ ms }) => ms), [40_000])
  assert.deepEqual(['A', 'D', 'E'].map((ticker) => years.read(ticker).status), ['failed', 'failed', 'failed'])
  await answer('B', { status: 'refused', waitMs: 40_000 })
  await answer('C', { status: 'ready', year: YEAR })
  years.want('F')
  years.want('A')
  assert.deepEqual(asked, ['A', 'B', 'C'], 'a refused backend is left alone')
  assert.equal(alarms.length, 1)
  alarms[0]!.run()
  assert.deepEqual(asked.slice(3), ['A', 'D', 'E'])
  await answer('A', { status: 'ready', year: YEAR })
  await answer('D', { status: 'ready', year: YEAR })
  assert.deepEqual(asked.slice(6), ['B', 'F'])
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

test('a price that could not be read is missing, and a history that could not be read is no empty year', () => {
  const summary = { quote: { name: 'One', price: 12.5, marketCapText: null }, marketStats: null, asset: { currency: 'USD' } }
  const history = Array.from({ length: 260 }, (_, index) => ({ date: new Date(Date.UTC(2025, 11, 20) + index * 1.45 * 86_400_000).toISOString().slice(0, 10), close: 10 + index / 100 }))
  const year = companyYear('QAA', { summary, history })
  assert.equal(year.price, '$12.50')
  assert.equal(year.change?.span, '1Y')
  assert.ok(year.line!.length > 2 && year.line!.length < 60)
  assert.deepEqual(companyYear('QAA', { summary, history: null }), { price: '$12.50', line: null, change: null })
  assert.equal(companyYear('QAA', { summary: { ...summary, quote: null }, history: [] }).price, null)
})
