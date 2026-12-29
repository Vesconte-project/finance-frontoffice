import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { COUNTRY_PLACES } from '../lib/instruments/country-places'
import { ModelLabError } from '../lib/model-lab/contract'
import { COUNT_ENDS_MS, countDelay, countPoll } from '../lib/model-lab/question/count-poll'
import { COUNTRY_CODES, detailText, exploreOf } from '../lib/model-lab/question/explore'
import { addMoves, holdsText, isTries, lengthLike, markedAfter, numbersIn, partRows, pickable, settingOptions, valueKey, withValue } from '../lib/model-lab/question/find'
import { readAsk, readMeasures } from '../lib/model-lab/question/read'
import type { Setting } from '../lib/model-lab/question/types'

const raw = (name: string) => JSON.parse(readFileSync(join(process.cwd(), 'lib/model-lab/fixtures/question', `${name}.json`), 'utf8'))
const ask = (name: string) => readAsk(raw(name), name)
const measures = readMeasures(raw('measures'), 'measures').items
const setting = (name: string, path: string): Setting => {
  const answer = ask(name)
  return [...answer.choices!.list, ...answer.parts].flatMap((one) => one.settings).find((one) => one.path === path)!
}

test('a pick sends what the server named, in the role of its row when the measure can have it', () => {
  const [coffee] = measures
  assert.deepEqual(addMoves(coffee, 'reads'), [{ do: 'add', concept: 'commodity_price_month', thing: 'commodity:coffee', detail: {}, role: 'reads' }])
  assert.deepEqual(addMoves({ ...coffee, roles: ['compared_with'] }, 'reads')[0].role, 'compared_with')
  assert.equal(holdsText(coffee), '1980 to 2022, 515 values')
  assert.equal(pickable({ right: 'not_in_models' }), false)
  assert.equal(pickable({ right: 'internal_only' }), true)
})

test('the arrows go round a list, and an arrow is what marks the first one', () => {
  assert.equal(markedAfter('ArrowDown', -1, 3), 0)
  assert.equal(markedAfter('ArrowDown', 2, 3), 0)
  assert.equal(markedAfter('ArrowUp', -1, 3), 2)
  assert.equal(markedAfter('ArrowDown', -1, 0), null)
  assert.equal(markedAfter('Enter', 0, 3), null)
})

test('the things stand in one row until one of them is read from', () => {
  assert.deepEqual(partRows(ask('ask.typed').parts).map((row) => [row.role, row.byRole, row.parts.length]), [['about', false, 2]])
  assert.deepEqual(partRows(ask('ask.forecast').parts).map((row) => [row.role, row.byRole, row.parts.length]), [['about', true, 1], ['reads', true, 3]])
})

test('a list of values makes tries, except where the setting is a list by itself', () => {
  const learner = setting('ask.forecast', 'lines.said.learner')
  const both = withValue(learner, '"gbm"')
  assert.deepEqual(both, ['ridge', 'gbm'])
  assert.equal(isTries({ ...learner, value: both as Setting['value'] }), true)
  assert.equal(withValue({ ...learner, value: both as Setting['value'] }, '"ridge"'), 'gbm')
  // The last value cannot be taken away.
  assert.equal(withValue(learner, '"ridge"'), null)
  const against = setting('ask.forecast', 'answer.against')
  assert.equal(isTries(against), false)
  assert.deepEqual(withValue(against, '"again"'), ['no_change', 'usual', 'halfway'])
})

test('a length that a person writes has the form of the others of its setting', () => {
  assert.equal(lengthLike(5, 'months', setting('ask.forecast', 'lines.rate_after.to')), '+5 months')
  assert.equal(lengthLike(5, 'months', setting('ask.forecast', 'lines.inflation.from')), '-5 months')
  assert.equal(lengthLike(18, 'months', setting('ask.forecast', 'apart')), '18 months')
  // What stands there now is an option too, with its own words when the server sent none.
  assert.equal(settingOptions({ ...setting('ask.forecast', 'apart'), value: '18 months' }).at(-1)?.label, '18 months')
  assert.equal(valueKey({ to: 'b', from: 'a' }), valueKey({ from: 'a', to: 'b' }))
  assert.equal(numbersIn('1'), 1)
  assert.deepEqual(numbersIn('1, 10 10; 0.5'), [1, 10, 0.5])
  assert.equal(numbersIn('one'), null)
})

test('the count is read every second, slower after a failure, and not for ever', async (t) => {
  assert.deepEqual([countDelay(0), countDelay(1), countDelay(2), countDelay(9), countDelay(1, 20)], [1000, 2000, 4000, 8000, 20_000])
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let now = 0, reads = 0, gaveUp = 0, hidden = false
  const step = async (ms: number) => { now += ms; t.mock.timers.tick(ms); for (let i = 0; i < 5; i++) await Promise.resolve() }
  const poll = countPoll<string>({ read: async () => { reads += 1; return 'counting' }, ended: (value) => value === 'counted', hidden: () => hidden, now: () => now, onRead: () => undefined, onGiveUp: () => { gaveUp += 1 } })
  await step(1000)
  assert.equal(reads, 1)
  hidden = true
  await step(1000)
  await step(5000)
  assert.equal(reads, 1, 'a tab out of sight reads nothing')
  hidden = false
  poll.shown()
  for (let i = 0; i < 5; i++) await Promise.resolve()
  assert.equal(reads, 2)
  while (now < COUNT_ENDS_MS + 3000) await step(1000)
  assert.equal(gaveUp, 1)
  const at = reads
  await step(5000)
  assert.equal(reads, at)

  let gone = 0
  countPoll<string>({ read: async () => { throw new ModelLabError('not-found') }, ended: () => false, hidden: () => false, now: () => now, onRead: () => undefined, onGiveUp: () => { gone += 1 } })
  await step(1000)
  assert.equal(gone, 1)
})

test('a page of the site has a name in the Lab only where the contract shows one', () => {
  assert.deepEqual(exploreOf({ kind: 'yields', slug: 'united-states' }), { concept: 'government_bond_yield', thing: 'country:us', detail: { tenor: '10y' } })
  assert.equal(detailText({ tenor: '10y' }), 'tenor=10y')
  assert.equal(detailText({}), null)
  assert.equal(exploreOf({ kind: 'currency', slug: 'japanese-yen', code: 'JPY' })?.thing, 'currency:jpy')
  assert.equal(exploreOf({ kind: 'commodity', slug: 'coffee' })?.thing, 'commodity:coffee')
  assert.equal(exploreOf({ kind: 'commodity', slug: 'gold' })?.thing, 'market:gold')
  assert.equal(exploreOf({ kind: 'company', slug: 'aapl' })?.thing, 'share:AAPL')
  assert.equal(exploreOf({ kind: 'macro', slug: 'us-unemployment' })?.concept, 'unemployment_rate')
  for (const [kind, slug] of [['yields', 'euro-area'], ['macro', 'euro-area-inflation'], ['index', 'sp-500'], ['credit', 'us'], ['central-bank', 'federal-reserve'], ['crypto', 'ethereum'], ['fund', 'SPY']] as const) assert.equal(exploreOf({ kind, slug }), null, `${kind} ${slug}`)
  assert.deepEqual(Object.keys(COUNTRY_CODES).sort(), Object.keys(COUNTRY_PLACES).sort())
})
