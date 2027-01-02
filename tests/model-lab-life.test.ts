import assert from 'node:assert/strict'
import test from 'node:test'
import { LIFE, lifeExampleSend } from '../lib/model-lab/fixtures/life'
import { lifeApi, type Line } from '../lib/model-lab/life/api'
import { csvCell, readLines } from '../lib/model-lab/life/csv'
import type { Place } from '../lib/model-lab/life/read'
import { checkSeal } from '../lib/model-lab/life/seal'
import { aboutText, againstOf, expectedWords, nowWords, recordWords, saidText, steps, valueText, whyNot } from '../lib/model-lab/life/words'
import { bodyLimit, passQuestion } from '../lib/model-lab/question/passage'
import { ModelLabError } from '../lib/model-lab/contract'
import { createPlatformClient } from '../lib/platform-client'

const nobody = async () => { throw new Error('asked of the rest') }
const world = (state: string) => lifeApi(lifeExampleSend(`life=${state}`, nobody))
/** The answer that the contract has today, as its session sent it from a run of its tests. */
const TODAY = {
  items: [{ statement: 'd813a0d1-8234-4203-b01d-5035f543308d', test_id: '7ce79f7f-65d0-494f-a0a3-43561793bc07', question_id: 'a50cefc9-9fa6-4e5e-ac0b-27d0ce9e8bc6', version: 1, origin: 'ours', copied: false, kind: 'number', unit: 'percentage points', recipe: 'a'.repeat(64), data: 'b'.repeat(64), said_at: '2026-12-27T00:00:00Z', sealed_at: '2027-01-02T20:56:25.485209+00:00', seal: { sha256: 'c'.repeat(64), place: 1, night: 1 }, how_many: 1, held: 1, hidden: null,
    places: [{ place: 1, thing: 'yields:united-states', moment: '2026-11-30T22:00:00Z', until: '2027-02-28T21:00:00Z', said: 0.05, level: 4.2, again: false, state: 'came', counts: 'before', came: 0.1, known: '2030-02-01T00:00:00Z', no_change: 0, usual: 0.02, corrected: { came: 0.12, known: '2030-02-01T00:00:00Z' }, expected: null }] }],
  next_cursor: null, total: { statements: 2, places: 2, known: 1, waiting: 1, hidden: 0, taken_away: 0, waiting_when_taken: 0 },
}
const today = (change: (item: Record<string, unknown>) => unknown = (item) => item) => lifeApi(async () => ({ ...TODAY, items: TODAY.items.map((item) => change(structuredClone(item) as Record<string, unknown>)) })).forecasts()

test('the answer that the backend sends today is read, and a field or a code that breaks the contract is refused', async () => {
  const { items: [item], total } = await today()
  assert.equal(total?.nearer, undefined)
  assert.equal(item.name, undefined)
  assert.equal(againstOf(item.places[0], item), 'nearer', '0.05 against 0.08')
  assert.equal(valueText(0.05, item, true), '+0.05 percentage points', 'without a code the unit is the word that came')
  for (const change of [
    (one: Record<string, unknown>) => ({ ...one, origin: 'else' }), (one: Record<string, unknown>) => ({ ...one, seal: undefined }), (one: Record<string, unknown>) => ({ ...one, sealed_at: '2027-01-02T20:56:25' }),
    (one: Record<string, unknown>) => ({ ...one, unit_code: 'dollars' }), (one: Record<string, unknown>) => ({ ...one, places: [{ ...(one.places as object[])[0], state: 'right' }] }),
  ]) await assert.rejects(today(change), (error: ModelLabError) => error.code === 'upstream')
})

test('nearer or further is said only of what came and counts, and never of an order', async () => {
  const { items: [item] } = await today()
  const place = item.places[0]
  const of = (more: Partial<Place>, kind: 'number' | 'order' = 'number') => againstOf({ ...place, ...more }, { kind })
  assert.equal(of({ said: 0.02 }), 'same')
  assert.equal(of({ said: -0.2 }), 'further')
  assert.equal(of({ state: 'stopped' }), null)
  assert.equal(of({ state: 'stopped', against: 'nearer' }), null)
  assert.equal(of({ counts: null }), null)
  assert.equal(of({ usual: null }), null)
  assert.equal(of({}, 'order'), null)
  assert.equal(of({ against: 'further' }), 'further', 'the word of the server goes first')
})

test('the made-up world is read whole in each of its states, and its marks are what its forecasts say', async () => {
  for (const state of ['full', 'day-one', 'hidden', 'empty']) {
    const api = world(state)
    const models = await api.models()
    let cursor: string | null = null, seen = 0, total = 0
    do { const page = await api.forecasts({ cursor, limit: 10 }); seen += page.items.length; total = page.total!.statements; cursor = page.next_cursor } while (cursor)
    assert.equal(seen, total, state)
    for (const item of models.items) {
      const model = await api.model(item.id)
      const { items } = await api.forecasts({ model: item.id, limit: 100 })
      assert.equal(model.record.made, model.marks.length)
      if (state === 'hidden' || item.id === LIFE.regions) continue
      const own = new Map(items.map((one) => [one.statement, againstOf(one.places[0], one) ?? 'waiting']))
      for (const mark of model.marks) assert.equal(own.get(mark.statement), mark.mark, `${item.name} ${mark.said_at}`)
    }
  }
})

test('an old backend, one that fails and a reader with no right each have their own answer', async () => {
  for (const [state, code] of [['old', 'not-found'], ['error', 'unavailable'], ['no-access', 'forbidden']] as const) await assert.rejects(world(state).forecasts(), (error: ModelLabError) => error.code === code, state)
})

test('on the first day nothing is known: every doubt is a word of what is missing, and an estimated day says so', async () => {
  const api = world('day-one')
  for (const item of (await api.models()).items) {
    assert.equal(recordWords(item).score, 'None known yet')
    assert.match(nowWords(item, '2026-12-30').under, /estimated/)
    const model = await api.model(item.id)
    assert.equal(model.trust, null)
    assert.equal(steps(model).find((step) => step.state === 'now')?.id, 'forecasts')
  }
  assert.deepEqual(expectedWords({ by: '2027-03-10', kind: 'estimated' }), { line: 'By Mar 10, 2027, estimated', stamp: '2027-03-10', estimated: true })
  assert.equal(expectedWords({ by: '2027-03-10', kind: 'announced' }).line, 'On Mar 10, 2027')
})

test('what does not count says why', async () => {
  const { items } = await world('full').forecasts({ limit: 100 })
  const why = items.flatMap((item) => item.places.slice(0, 1).flatMap((place) => whyNot(place, item) ?? []))
  assert.equal(why.length, 3)
  assert.ok(why.some((one) => /already out/.test(one)) && why.some((one) => /twice/.test(one)) && why.some((one) => /source had stopped/.test(one)))
})

test('a chance is sealed from 0 to 1 and written of 100, and a change has its sign', () => {
  assert.equal(saidText(0.18, 'in_100'), '18 in 100')
  assert.equal(saidText(2.7, 'percent', { signed: true }), '+2.7%')
  assert.equal(saidText(2.75, 'percent'), '2.75%')
  assert.equal(saidText(1.07, 'USD'), '$1.07')
})

test('the time that a forecast speaks of has its year when it is not near', () => {
  assert.equal(aboutText({ first: '2026-12-01', last: '2026-12-31', row_is: 'month' }, '2026-12-30'), 'Dec')
  assert.equal(aboutText({ first: '2026-12-01', last: '2026-12-31', row_is: 'month' }), 'Dec 2026')
  assert.equal(aboutText({ first: '2026-10-01', last: '2026-12-31', row_is: 'quarter' }), 'Oct to Dec 2026')
  assert.equal(aboutText({ first: '2026-11-01', last: '2027-01-31', row_is: 'quarter' }), 'Nov 2026 to Jan 2027')
  assert.equal(aboutText({ first: '2027-01-29', last: '2027-01-29', row_is: 'day' }, '2026-12-30'), 'Jan 29')
})

test('the lock of a night is worked out again, and one line that changed is seen', async () => {
  const api = world('full')
  const { items } = await api.forecasts({ limit: 100 })
  const old = items.find((item) => item.seal.night === 1)!, fresh = items.find((item) => item.seal.night === null)!
  const of = (item: typeof old) => ({ statement: item.statement, sha256: item.seal.sha256, night: item.seal.night })
  assert.equal(await checkSeal(api, of(old)), 'agrees')
  assert.equal(await checkSeal(api, of(fresh)), 'open')
  assert.equal(await checkSeal(api, { ...of(old), sha256: 'f'.repeat(64) }), 'not-there')
  const changed = { nights: api.nights, night: async (night: number, cursor?: string | null) => { const part = await api.night(night, cursor ?? null); return { ...part, lines: part.lines.map((line, i) => (i === 0 && !line.startsWith(old.statement) ? line.replace(/^./, 'x') : line)).concat(part.lines[0].startsWith(old.statement) ? ['x'] : []) } } }
  assert.equal(await checkSeal(changed, of(old)), 'differs')
})

test('a file gives its two columns as they are written, whatever parts its cells', () => {
  const lines = (read: ReturnType<typeof readLines>): readonly Line[] => ('lines' in read ? read.lines : assert.fail(read.fault))
  assert.deepEqual(lines(readLines('\uFEFFfor,value\r\n2026-Q4,6.1\r\n\r\n,5.9\r\n')), [{ for: '2026-Q4', value: '6.1' }, { for: '', value: '5.9' }])
  assert.deepEqual(lines(readLines('note;Value;FOR\n"a;b";6.1;2026-Q4')), [{ for: '2026-Q4', value: '6.1' }])
  assert.deepEqual(readLines(''), { fault: 'empty' })
  assert.deepEqual(readLines('for,value\n'), { fault: 'empty' })
  assert.deepEqual(readLines('when,what\n1,2'), { fault: 'no_columns' })
  assert.deepEqual(readLines(`for,value\n${'2026-Q4,1\n'.repeat(501)}`), { fault: 'too_many' })
})

test('text of a person never runs as a formula in the file that we write', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"')
  assert.equal(csvCell(-0.03), '-0.03')
  assert.equal(csvCell(null), '')
})

test('the calls go through the one passage of the Lab, to a closed list of addresses, on the account of the session', async () => {
  const sent: string[] = []
  const client = createPlatformClient({ baseUrl: 'https://example.com', getToken: async () => 'token', fetcher: (async (url: string) => { sent.push(String(url)); return new Response('{}') }) as typeof fetch })
  const id = LIFE.prices
  for (const path of ['/model-lab/forecasts?limit=1', '/model-lab/seals', '/model-lab/seals/12', '/model-lab/kept-models', `/model-lab/kept-models/${id}`]) await client(path)
  for (const path of ['/model-lab/kept-models/outside', '/model-lab/kept-models/outside/check', `/model-lab/kept-models/${id}/stop`, `/model-lab/kept-models/${id}/statements`]) await client(path, { method: 'POST', body: {} })
  assert.equal(sent.length, 9)
  for (const path of ['/model-lab/seals/0', '/model-lab/seals/x', '/model-lab/kept-models/outside', `/model-lab/kept-models/${id}/stop`]) await assert.rejects(client(path), (error: { status: number }) => error.status === 404)
  assert.equal(bodyLimit(['question', 'kept-models', 'outside', 'check']), 65_536)
  const passed = await passQuestion(async (method, path, call) => ({ method, path, query: call.query }), { method: 'GET', parts: ['question', 'forecasts'], query: new URLSearchParams('account_id=x&state=waiting'), body: undefined, key: null })
  assert.deepEqual(passed.body, { method: 'GET', path: '/forecasts', query: { state: 'waiting' } })
})
