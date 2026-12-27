import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerError } from '../lib/instruments/contract'
import { askedOf, chanceWords, choiceOf, newerWords, notesOf, openOn, overWords, rangeWords, type Chances, type Target } from '../lib/instruments/probabilities'
import { readProbabilities } from '../lib/instruments/probabilities-reader'
import { rateProbabilities } from '../lib/instruments/probabilities-source'
// The answers of the stub backend.
const { instrumentProbabilitiesFixture } = require('../../e2e/fixtures/instrument-probabilities.mjs') as { instrumentProbabilitiesFixture: (path: string, query?: URLSearchParams) => { status: number; body: unknown } | null } // eslint-disable-line @typescript-eslint/no-require-imports

/* The chances a survey gives to each range of a bank's rate: how the answer is read, and every word said of it. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const ID = 'central-bank:qa-odds'
const sent = (id = ID): Json => structuredClone(instrumentProbabilitiesFixture(`/v1/instruments/${id}/probabilities`)!.body)
const read = (id = ID, change: (body: Json) => void = () => {}) => { const body = sent(id); change(body); return readProbabilities(body, id) }
const chances = (id?: string, change?: (body: Json) => void) => read(id, change) as Chances
const at = ({ targets }: Chances, label: string): Target => targets.find((target) => choiceOf(target) === label)!
const refused = (change: (body: Json) => void) => assert.throws(() => read(ID, change), AnswerError)
function logged(run: () => void): string[] {
  const kept: string[] = [], log = console.error
  console.error = (...words) => { kept.push(words.join(' ')) }
  try { run() } finally { console.error = log }
  return kept
}

test('each target has a name, in the order they came, and the page opens on the nearest still to come', () => {
  const all = chances()
  assert.deepEqual(all.targets.map(choiceOf), ['Oct 28, 2026', 'End of 2026', 'End of 2027', 'Longer run'])
  assert.equal(choiceOf(openOn(all)), 'End of 2026')
  assert.equal(choiceOf(openOn(chances(ID, (body) => { body.questions = body.questions.slice(0, 1) }))), 'Oct 28, 2026', 'the one that is over, when there is no other')
})

test('the highest range is first, each with its chance as it came and nothing added up', () => {
  const { rows } = at(chances(), 'End of 2026')
  assert.deepEqual(rows.map(({ name, chance }) => [name, chance]), [['1.76% or more', 1], ['1.51% to 1.75%', 19], ['1.26% to 1.50%', 61], ['1.01% to 1.25%', 17], ['0.76% to 1.00%', 1], ['0.51% to 0.75%', 0], ['0.50% or less', 0]])
  assert.deepEqual(rows.flatMap(({ name, holdsRate }) => (holdsRate ? [name] : [])), ['1.26% to 1.50%'])
  assert.deepEqual(rows.map(({ before }) => before), [1, 17, 21, 57, 4, 0, 0])
  assert.ok(!JSON.stringify(chances()).includes('total'), 'what they add up to is not kept')
  assert.equal(rangeWords(-0.99, -0.75), '−0.99% to −0.75%')
})

test('the largest chance is said with its range and its time, and equal ones are all named', () => {
  const all = chances()
  assert.deepEqual(chanceWords(at(all, 'End of 2026')), { chance: '61%', of: 'chance of a policy rate of 1.26% to 1.50% at the end of 2026' })
  assert.deepEqual(chanceWords(at(all, 'Oct 28, 2026')), { chance: '72%', of: 'chance of a policy rate of 1.01% to 1.25%, asked before the meeting of Oct 28, 2026' })
  assert.deepEqual(chanceWords(at(all, 'Longer run')), { chance: '22%', of: 'chance of a policy rate of 0.51% to 0.75% in the longer run' })
  assert.deepEqual(chanceWords(chances(`${ID}-first`).targets[0]), { chance: '32%', of: 'chance each of a policy rate of −0.24% to 0.00% and −0.49% to −0.25% at the end of 2027' })
  assert.match(chanceWords(chances(`${ID}-many`).targets[0])!.of, / after the meeting of Feb 17, 2027$/)
  assert.equal(chanceWords({ ...at(all, 'Longer run'), rows: at(all, 'Longer run').rows.map((row) => ({ ...row, chance: 0 })) }), null, 'no range is the likeliest when none has a chance')
})

test('it is an average answer of those asked, in the survey of a month, and a survey without words here is only that', () => {
  assert.equal(askedOf(chances(), chances().targets[0]), 'Average answer of dealers and investors, survey of October 2026')
  assert.equal(askedOf(chances(ID, (body) => { for (const one of body.questions) one.survey = 'qa-unheard' }), chances().targets[0]), 'Average answer, survey of October 2026')
})

test('a meeting that is over is said to be over, and nothing else is', () => {
  assert.deepEqual(chances().targets.map(overWords), ['The meeting of Oct 28, 2026 is over.', null, null, null])
  assert.equal(overWords({ ...at(chances(), 'End of 2026'), ended: true }), '2026 has ended.')
})

test('a survey before that asked in other ranges, a correction, a day and dates left out are told, and no day is made up', () => {
  const all = chances()
  assert.deepEqual(notesOf(at(all, 'End of 2026')), [])
  assert.deepEqual(notesOf(at(all, 'End of 2027')), ['The survey of September 2026 asked in other ranges.'])
  assert.deepEqual(notesOf(at(all, 'Longer run')), ['The survey of March 2026 asked in other ranges.'])
  const newer = chances(`${ID}-newer`), many = chances(`${ID}-many`), first = chances(`${ID}-first`)
  assert.deepEqual(notesOf(at(newer, 'End of 2026')), ['Published Nov 5, 2026.', 'Corrected by its source since.'])
  assert.deepEqual(notesOf(many.targets[0]), ['Later meetings are left out.'])
  assert.deepEqual(notesOf(first.targets[0]), [])
})

test('a newer survey that is not whole is told where it concerns what is shown, or what cannot be', () => {
  const newer = chances(`${ID}-newer`), line = 'The survey of December 2026 is not complete here yet.'
  assert.deepEqual(newer.targets.map(choiceOf), ['End of 2026', 'End of 2027', 'Longer run'])
  // A meeting has no whole table at all, so each target says it.
  assert.deepEqual(newer.targets.map((target) => newerWords(newer, target)), [line, line, line])
  const year = chances(`${ID}-newer`, (body) => { body.questions = body.questions.slice(1) })
  assert.deepEqual(year.targets.map((target) => newerWords(year, target)), [line, null, null])
  const run = chances(ID, (body) => { body.questions[2].newerNotWhole = { edition: '2026-12', label: 'December 2026', periods: [] } })
  assert.deepEqual(run.targets.map((target) => newerWords(run, target)), [null, null, null, line])
  assert.deepEqual(chances().targets.map((target) => newerWords(chances(), target)), [null, null, null, null])
})

test('without a rate no range is marked, and without an edition before nothing moved', () => {
  const { targets: [first] } = chances(`${ID}-first`)
  assert.equal(first.rate, null)
  assert.equal(first.before, null)
  assert.ok(first.rows.every(({ holdsRate, before }) => !holdsRate && before === null))
  assert.deepEqual(chances().targets[0].rate, { value: 1.5, date: '2026-12-21' })
})

test('a question the site has no words for is left out, and told to the log', () => {
  for (const change of [(one: Json) => { one.stat = 'median-probability' }, (one: Json) => { one.of = 'qa_house_price' }, (one: Json) => { one.every = 'fortnight' }]) {
    let left: Chances | undefined
    const said = logged(() => { left = chances(ID, (body) => change(body.questions[0])) })
    assert.deepEqual(left!.targets.map(choiceOf), ['End of 2026', 'End of 2027', 'Longer run'])
    assert.equal(said.length, 1)
  }
  let two: Chances | undefined
  assert.equal(logged(() => { two = chances(ID, (body) => { body.questions[2].survey = 'qa-other' }) }).length, 1, 'two surveys are never one list')
  assert.equal(two!.targets.length, 3)
})

test('nothing to draw is null: no survey, one still to be collected, and questions without a whole table', () => {
  assert.equal(read(`${ID}-none`), null)
  assert.equal(read(`${ID}-soon`), null)
  assert.equal(read(ID, (body) => { for (const one of body.questions) { one.targets = []; one.missing = 'not_collected' } }), null)
})

test('an answer that is not what the contract says is refused whole', () => {
  refused((body) => { body.instrument.id = 'central-bank:qa-other' })
  refused((body) => { body.missing = 'qa' })
  refused((body) => { body.questions[1].targets[0].ranges[2].chance = '61' })
  refused((body) => { body.questions[1].targets[0].ranges[2].chance = -1 })
  refused((body) => { body.questions[1].targets[0].ranges.shift() })
  refused((body) => { body.questions[1].targets[0].ranges.pop() })
  refused((body) => { body.questions[1].targets[0].ranges.reverse() })
  refused((body) => { const { ranges } = body.questions[1].targets[0]; [ranges[2], ranges[3]] = [ranges[3], ranges[2]] })
  refused((body) => { body.questions[1].targets[0].ranges = [] })
  refused((body) => { body.questions[1].targets[0].period = '2026-05-01' })
  refused((body) => { body.questions[1].targets[0].period = null })
  assert.throws(() => read(`${ID}-broken`), AnswerError)
})

test('the credit has its year, and the pages of the source beside it', () => {
  const { sources, links } = chances(), year = new Date().getUTCFullYear()
  assert.deepEqual(sources.map(({ words, figures, ours }) => [words, figures, ours]), [[`© ${year} Qa Exchange Office. Subject to the terms of use of its Survey of Rates.`, ['Rate probabilities'], []], ['Source: Qa Bank of Records, policy rates.', ['Policy rate'], []]])
  assert.deepEqual(links, [{ label: 'Source of the figures', href: 'https://example.com/qa-survey-of-rates' }, { label: 'Licence', href: 'https://example.com/qa-terms' }])
  assert.deepEqual(chances(ID, (body) => { body.links = [{ kind: 'qa', url: 'https://example.com' }, { kind: 'source', url: 'javascript:alert(1)' }] }).links, [])
})

/** The site asks as it does live, of a backend that answers by the end of the address. */
async function asking<T>(ask: () => Promise<T>, answer: (url: string) => { status: number; body?: unknown }) {
  const asked: string[] = [], real = { fetch: globalThis.fetch, url: process.env.BACKEND_BASE_URL, log: console.error }
  process.env.BACKEND_BASE_URL = 'http://backend.test'
  console.error = () => {}
  globalThis.fetch = (async (input: RequestInfo | URL) => { const { status, body = {} } = answer(String(input)); asked.push(String(input).split('/').at(-1)!); return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }) }) as typeof fetch
  try { return { came: await ask(), asked } } finally { globalThis.fetch = real.fetch; console.error = real.log; if (real.url === undefined) delete process.env.BACKEND_BASE_URL; else process.env.BACKEND_BASE_URL = real.url }
}

test('without a survey, from a backend from before it, and when it does not load, the place waits', async () => {
  const NONE = { state: 'ready', data: null }
  for (const answer of [{ status: 404 }, { status: 500 }, { status: 409 }, { status: 200, body: sent(`${ID}-none`) }, { status: 200, body: {} }]) assert.deepEqual((await asking(() => rateProbabilities(ID, null), () => answer)).came, NONE, JSON.stringify(answer).slice(0, 60))
  const { came, asked } = await asking(() => rateProbabilities(ID, null), () => ({ status: 200, body: sent() }))
  assert.deepEqual([came.state, asked], ['ready', ['probabilities']])
  assert.equal((await asking(() => rateProbabilities(ID, null), () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } } }))).came.state, 'limit')
})

test('a day before the first is said so, and a backend without the question never says it', async () => {
  const day = '2026-12-01'
  const kept = await asking(() => rateProbabilities(ID, day), (url) => (url.includes('known_on') ? { status: 404 } : { status: 200, body: sent() }))
  assert.deepEqual([kept.came, kept.asked], [{ state: 'unkept', day }, [`probabilities?known_on=${day}`, 'probabilities']])
  assert.deepEqual((await asking(() => rateProbabilities(ID, day), () => ({ status: 404 }))).came, { state: 'ready', data: null })
})
