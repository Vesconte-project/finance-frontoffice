import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { asServed, exampleSend } from '../lib/model-lab/fixtures/question-source'
import { bodyLimit, passQuestion } from '../lib/model-lab/question/passage'
import { questionApi, QuestionError } from '../lib/model-lab/question/api'
import { readAnswersParam } from '../lib/model-lab/question/compare'
import { runKey } from '../lib/model-lab/question/draft'
import * as read from '../lib/model-lab/question/read'

const FOLDER = join(process.cwd(), 'lib', 'model-lab', 'fixtures', 'question')
const example = (name: string): unknown => JSON.parse(readFileSync(join(FOLDER, `${name}.json`), 'utf8'))
const names = readdirSync(FOLDER).map((f) => f.replace(/\.json$/, '')).filter((n) => n !== 'index')

const READERS: readonly (readonly [RegExp, (v: unknown, at: string) => unknown])[] = [
  [/^ask\.empty$/, read.readAskStart], [/^ask\.explore$/, read.readExplore], [/^ask\./, read.readAsk], [/^asked-data$/, read.readAskedData], [/^count\./, read.readCount], [/^measures$/, read.readMeasures],
  [/^final-test\.start$/, read.readRun], [/^run\./, read.readRun], [/^final-test\./, read.readFinalTest], [/^drawing\./, read.readDrawing], [/^cases\./, read.readCases], [/^files/, read.readFiles],
  [/^questions/, read.readQuestions], [/^question$/, read.readQuestion], [/^question\.renamed$/, read.readRenamed], [/^question\./, read.readShared], [/^test\.kept$/, read.readKept], [/^answer\.(?!deleted)/, read.readAnswer],
]
const readerOf = (name: string) => READERS.find(([pattern]) => pattern.test(name))?.[1]
/** Refusals and what `/v1/removals` answers have their own readers. */
const ELSEWHERE = /^(?:error\.|answer\.deleted$|removal$)/

test('every example of the contract is read, whole and unchanged', () => {
  assert.equal(names.length, 85)
  for (const name of names) {
    const reader = readerOf(name)
    if (ELSEWHERE.test(name)) { assert.equal(reader, undefined, name); continue }
    assert.ok(reader, name)
    const sent = asServed(example(name))
    let got: unknown
    try { got = reader(sent, name) } catch (error) { assert.fail(`${name}: ${String((error as Error).cause)}`) }
    assert.deepEqual(got, sent, name)
  }
})

test('the examples are the files of the contract, with the count of things not used as the backend sends it now', () => {
  const all = createHash('sha256')
  for (const file of readdirSync(FOLDER).sort()) all.update(file).update(readFileSync(join(FOLDER, file)))
  assert.equal(all.digest('hex'), '87a9679a3e956e081e9b68729d553c29eb46be5c38f6f350b08871c05539d56b')
})

test('a field, a code or a unit that the contract does not have is refused, and so is a missing field', () => {
  const link = example('answer.link') as Record<string, unknown> & { shown: Record<string, unknown> }
  for (const [what, value] of [
    ['a new field', { ...link, verdict: 'good' }],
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
