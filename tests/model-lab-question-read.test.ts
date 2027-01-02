import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { asServed, exampleSend } from '../lib/model-lab/fixtures/question-source'
import { asksForFile, bodyLimit, passQuestion } from '../lib/model-lab/question/passage'
import { questionApi, QuestionError } from '../lib/model-lab/question/api'
import { readAnswersParam } from '../lib/model-lab/question/compare'
import { runKey } from '../lib/model-lab/question/draft'
import { reading } from '../lib/model-lab/question/shape'
import { partHint } from '../lib/model-lab/question/words'
import * as read from '../lib/model-lab/question/read'

const FOLDER = join(process.cwd(), 'lib', 'model-lab', 'fixtures', 'question')
const example = (name: string): unknown => JSON.parse(readFileSync(join(FOLDER, `${name}.json`), 'utf8'))
const names = readdirSync(FOLDER).map((f) => f.replace(/\.json$/, '')).filter((n) => n !== 'index')

const READERS: readonly (readonly [RegExp, (v: unknown, at: string) => unknown])[] = [
  [/^ask\.empty$/, read.readAskStart], [/^ask\.explore$/, read.readExplore], [/^ask\./, read.readAsk], [/^asked-data$/, read.readAskedData], [/^count\./, read.readCount], [/^measures$/, read.readMeasures],
  [/^final-test\.start$/, read.readRun], [/^run\./, read.readRun], [/^final-test\./, read.readFinalTest], [/^drawing\./, read.readDrawing], [/^cases\./, read.readCases], [/^files/, read.readFiles], [/^compare\./, read.readCompared],
  [/^questions/, read.readQuestions], [/^question$/, read.readQuestion], [/^question\.renamed$/, read.readRenamed], [/^question\./, read.readShared], [/^test\.kept$/, read.readKept], [/^answer\.(?!deleted)/, read.readAnswer],
]
const readerOf = (name: string) => READERS.find(([pattern]) => pattern.test(name))?.[1]
/** Refusals and what `/v1/removals` answers have their own readers. */
const ELSEWHERE = /^(?:error\.|answer\.deleted$|removal$)/

/** A field that the backend sends and no type here names makes this red: name it in `read.ts`, and draw it if a drawing has it. */
test('every example of the contract is read, whole and unchanged', () => {
  assert.equal(names.length, 93)
  for (const name of names) {
    const reader = readerOf(name)
    if (ELSEWHERE.test(name)) { assert.equal(reader, undefined, name); continue }
    assert.ok(reader, name)
    const sent = asServed(example(name))
    let got: unknown
    try {
      const { value, left } = reading(() => reader(sent, name))
      got = value
      assert.deepEqual(left, [], `${name}: fields that no type names`)
    } catch (error) { assert.fail(`${name}: ${String((error as Error).cause ?? error)}`) }
    assert.deepEqual(got, sent, name)
  }
})

test('the examples are the files of the contract, with the fields as the backend sends them now, three states of its next version, and five of two answers set apart', () => {
  const all = createHash('sha256')
  for (const file of readdirSync(FOLDER).sort()) all.update(file).update(readFileSync(join(FOLDER, file)))
  assert.equal(all.digest('hex'), '2730889de46db4be81c84b9c1834ca3a35e060624417442eb174ac463fb5962c')
})

test('a code or a unit that the page does not know is refused, and so is a missing field or one of a wrong kind', () => {
  const link = example('answer.link') as Record<string, unknown> & { shown: Record<string, unknown> }
  for (const [what, value] of [
    ['a code', { ...link, type: 'relation' }],
    ['a unit', { ...link, shown: { ...link.shown, unit: 'percent points' } }],
    ['a missing field', Object.fromEntries(Object.entries(link).filter(([k]) => k !== 'trust'))],
    ['a number as text', { ...link, shown: { ...link.shown, value: '0.02' } }],
    ['a moment with no zone', { ...link, at: '2022-12-28T10:12:41' }],
  ] as const) assert.throws(() => read.readAnswer(value, 'answer'), what)
  assert.throws(() => read.readAnswer(example('answer.after'), 'answer'), 'example_not_calculated is never served')
  assert.throws(() => read.move({ do: 'buy' }, 'move'))
  assert.throws(() => read.move({ do: 'remove', line: 'coffee', why: 'x' }, 'move'))
  assert.throws(() => read.readDrawing({ ...(example('drawing.link') as object), a: [1] }, 'drawing'), 'columns of different length')
})

test('a field that the page does not know is left out, wherever it is, and the answer is read', () => {
  const link = asServed(example('answer.link')) as Record<string, unknown> & { shown: Record<string, unknown> }
  const { value, left } = reading(() => read.readAnswer({ ...link, verdict: 'good', shown: { ...link.shown, colour: 'red' } }, 'answer'))
  assert.deepEqual([...left].sort(), ['answer.shown.colour', 'answer.verdict'])
  assert.deepEqual(value, read.readAnswer(link, 'answer'))
  assert.ok(!JSON.stringify(value).includes('verdict'))
  // Of two forms, the one that holds more of what came: a new field does not turn a yes or no into a number.
  const chance = asServed(example('answer.yes-no')) as { shown: object; now: object }
  const read2 = read.readAnswer({ ...chance, shown: { ...chance.shown, new: 1 }, now: { ...chance.now, new: 1 } }, 'answer')
  assert.ok('bins' in read2.shown! && 'usual' in read2.now!)
})

test('in development one line names the fields that were left out, and nowhere else', async () => {
  const said: string[] = [], info = console.info, before = process.env.NODE_ENV
  const mode = (value: string | undefined) => Object.assign(process.env, { NODE_ENV: value })
  const api = questionApi(async () => ({ id: 'c8ecc22c-9bba-5e8f-b946-8a59de91b87a', shared_at: null, secret: 'a value' }))
  console.info = (line: string) => { said.push(line) }
  try {
    mode('production'); await api.share('x', true)
    assert.deepEqual(said, [])
    mode('development'); await api.share('x', true)
  } finally { console.info = info; mode(before) }
  assert.equal(said.length, 1)
  assert.match(said[0], /question\.secret/)
  assert.doesNotMatch(said[0], /a value/)
})

test('what is whole without one part: too few events, an erased try, a run whose data is gone', () => {
  type Any = Record<string, never>
  const a = asServed(example('answer.link')) as { trust: { statements: Any[] } }
  const few = read.readAnswer({ ...a, trust: { ...a.trust, statements: a.trust.statements.map((one) => ({ ...one, next: null, cases_missing: null, luck: null, range: null, one_case: null })) } }, 'answer')
  assert.equal(few.trust!.statements[0].next, null)
  const after = example('final-test.after') as { looks_list: object[] }
  const erased = read.readFinalTest({ ...after, price: null, time: null, looks_list: after.looks_list.map((look) => ({ ...look, test_id: null })) }, 'final')
  assert.ok(erased.looks_list!.every((look) => look.test_id === null) && erased.price === null)
})

test('what the backend sends empty in a rare but normal state is read, and never as another kind of answer', () => {
  type Any = Record<string, unknown>
  const part = (value: unknown) => value as Any
  const number = part(asServed(example('answer.number'))), chance = part(asServed(example('answer.yes-no'))), link = part(asServed(example('answer.link'))), after = part(asServed(example('answer.after')))
  const got = (value: Any) => read.readAnswer(value, 'answer')
  // Until the tries are counted no simple answer is the hardest, and what stands beside it is empty.
  const counting = got({ ...number, technical: { ...part(number.technical), closer_rows: null, out_of_sample_r2: null }, trust: { state: 'counting', statements: [] }, against: { ...part(number.against), hardest: null, hardest_line: null }, shown: { ...part(number.shown), against: null } })
  assert.equal(counting.technical!.closer_rows, null)
  assert.equal(got({ ...chance, technical: { ...part(chance.technical), brier_score_usual: null, brier_skill: null } }).technical!.brier_skill, null)
  // A chance that never came keeps its bins: it is not read as a number.
  const never = got({ ...chance, shown: { ...part(chance.shown), said_when_it_came: null } })
  assert.ok('bins' in never.shown! && never.shown.said_when_it_came === null)
  assert.throws(() => got({ ...chance, shown: { ...part(chance.shown), bins: null } }))
  const flat = part(link.parts), stretches = flat.list as Any[]
  const still = got({ ...link, parts: { ...flat, list: [{ ...stretches[0], value: null }, ...stretches.slice(1)] } })
  assert.match(partHint('periods', still), /^not calculated, /)
  assert.equal(got({ ...after, shown: { ...part(after.shown), usual: null, usual_median: null, above_usual: null } }).type, 'after')
  assert.equal(got({ ...link, withdrawn: [{ name: 'Coffee', source: 'A source', on: null, values: 3, moves: [] }] }).withdrawn[0].on, null)
  const extras = number.extras as Any[]
  assert.ok(got({ ...number, extras: [{ ...extras[0], state: 'not_calculated', rows: null, value: null }] }))
  const final = part(example('final-test.after'))
  assert.ok(read.readFinalTest({ ...final, looks_list: (final.looks_list as Any[]).map((look) => ({ ...look, to: null, rows: null })) }, 'final'))
  const failed = part(example('run.failed'))
  assert.equal(read.readRun({ ...failed, failure: { ...part(failed.failure), code: null } }, 'run').failure!.code, null)
  const measures = part(example('measures'))
  for (const every of ['6 months', null]) assert.ok(read.readMeasures({ ...measures, items: (measures.items as Any[]).map((item) => ({ ...item, every })) }, 'measures'))
  const drawing = part(example('drawing.number')), said = part(drawing.said)
  assert.ok(read.readDrawing({ ...drawing, level: null, said: { ...said, value: (said.value as number[]).map(() => null) } }, 'drawing'))
})

test('the question goes back as it came, with its keys and their order', () => {
  const ask = example('ask.forecast') as { question: unknown }
  assert.equal(JSON.stringify(read.readAsk(ask, 'ask').question), JSON.stringify(ask.question))
})

test('the passage keeps the account to the session, holds the sizes of the contract and gives back the whole refusal', async () => {
  assert.equal(bodyLimit(['question', 'ask']), 278_528)
  assert.equal(bodyLimit(['question', 'runs']), 278_528)
  assert.equal(bodyLimit(['question', 'runs', 'x', 'cancel']), 16_384)
  const seen: unknown[] = []
  const pass = (method: 'GET' | 'POST', parts: string[], body: unknown, send = async (...args: unknown[]): Promise<unknown> => { seen.push(args); return { rate_after: 1 } }) =>
    passQuestion(send, { method, parts, query: new URLSearchParams('q=a&account_id=someone'), body, key: null })
  const answer = await pass('GET', ['question', 'measures'], undefined)
  assert.deepEqual(answer, { status: 200, body: { rate_after: 1 }, retryAfter: null })
  assert.deepEqual(seen[0], ['GET', '/measures', { query: { q: 'a' } }])
  assert.equal((await pass('POST', ['question', 'ask'], { account_id: 'someone' })).status, 422)
  // An address with a question mark in it would bring an account before the session's.
  for (const part of ['questions?account_id=someone&x=', 'measures#x', '..', 'runs/x', '']) assert.equal((await pass('GET', ['question', part], undefined)).status, 404, part)
  assert.equal(seen.length, 1)
  const id = 'c8ecc22c-9bba-5e8f-b946-8a59de91b87a', file = (testId: string, name: string, method = 'GET') => asksForFile(method, ['question', 'tests', testId, 'files', name])
  for (const name of ['question.json', 'answer.json', 'cases.ndjson', 'series.ndjson', 'things.ndjson']) assert.equal(file(id, name), true, name)
  for (const [testId, name] of [[id, 'answer.json?account_id=someone&x='], [`${id}/answer?account_id=someone&x=`, 'answer.json'], [id, 'answer.json#x'], [id, '../answer'], [id, 'other.json'], [id, 'answer.json\n'], ['x', 'answer.json']]) {
    assert.equal(file(testId, name), false, name)
    // And as no file it is no other address either.
    assert.equal((await pass('GET', ['question', 'tests', testId, 'files', name], undefined)).status, 404, name)
  }
  assert.equal(file(id, 'answer.json', 'POST'), false)
  assert.equal((await pass('POST', ['question', 'runs'], {})).status, 202)
  const refused = await pass('POST', ['question', 'runs'], {}, async () => { throw new QuestionError(409, null, { reason: 'price_not_confirmed', cost: 1.1 }) })
  assert.equal(refused.status, 409)
  assert.deepEqual((refused.body as { detail: unknown }).detail, { reason: 'price_not_confirmed', cost: 1.1 })
})

test('the test source answers each route with its example, and the cookie picks another state', async () => {
  const usual = questionApi(exampleSend(undefined))
  assert.equal((await usual.answer('c8ecc22c-9bba-5e8f-b946-8a59de91b87a')).type, 'link')
  await assert.rejects(usual.answer('00000000-0000-4000-8000-000000000000'))
  const picked = questionApi(exampleSend('role=admin;question=run.failed,answer.yes-no,error.no-coins'))
  assert.equal((await picked.run('f962852e-f861-5eea-aab8-fc32ac1fe382')).state, 'failed')
  assert.equal((await picked.answer('c8ecc22c-9bba-5e8f-b946-8a59de91b87a')).type, 'yes_no')
  await assert.rejects(picked.submit({ question: null, from: null, cost: 1 }, 'lab-key-00'), (error: QuestionError) => error.reason === 'quota_exhausted')
})

test('the two sides of a comparison are read from the address, or none is', () => {
  const a = 'c8ecc22c-9bba-5e8f-b946-8a59de91b87a'
  assert.deepEqual(readAnswersParam(`${a}:2,${a}`), [{ testId: a, version: 2 }, { testId: a, version: null }])
  assert.deepEqual(readAnswersParam(a), [{ testId: a, version: null }])
  for (const wrong of ['', 'x', `${a}:0`, `${a},x`, `${a},${a},${a}`]) assert.equal(readAnswersParam(wrong), null, wrong)
})

test('the things not used: a count for each known reason, and their names a page at a time', () => {
  const page = { count: 2, written: 2, because: { no_value: 1, not_held: 1 }, items: [{ thing: 'share:AAPL', name: 'Apple', because: 'no_value' }], next_cursor: 'x' }
  assert.deepEqual(read.readThingsNotUsed(page, 'things'), page)
  assert.throws(() => read.readThingsNotUsed({ ...page, because: { bored: 2 } }, 'things'))
  assert.throws(() => read.readThingsNotUsed({ ...page, items: [{ ...page.items[0], because: 'bored' }] }, 'things'))
})

test('one submission has one key, and another question or price has another', () => {
  let made = 0
  const make = () => `lab-${++made}`
  const first = runKey(null, 'a question at 0.9', make)
  assert.equal(runKey(first, 'a question at 0.9', make), first)
  assert.deepEqual(runKey(first, 'a question at 1.1', make), { text: 'a question at 1.1', key: 'lab-2' })
})
