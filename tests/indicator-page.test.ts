import assert from 'node:assert/strict'
import test from 'node:test'
import { instantIn, timeZonePlace } from '../lib/format-date'
import { findIndicator, indicatorCountries, indicatorLinks, indicatorReleases, indicatorStudy } from '../lib/instruments/indicator-source'
import { readCountryLinks } from '../lib/instruments/country-reader'
import { readIndicatorCountries, readIndicatorReleases, readIndicatorStudy } from '../lib/instruments/indicator-reader'
import { pastDays } from '../lib/instruments/indicator'
import { AnswerError } from '../lib/instruments/contract'
import { forgetListedFunds, othersOf } from '../lib/instruments/listed-funds'
import { runsOf, timed } from '../lib/instruments/series'
import { whenWords } from '../lib/when'
// The answers of the stub backend.
const { instrumentIndicatorFixture, instrumentIndicatorRows } = require('../../e2e/fixtures/instrument-indicators.mjs') as { instrumentIndicatorFixture: (path: string, search?: URLSearchParams) => Sent | null; instrumentIndicatorRows: () => Json[] } // eslint-disable-line @typescript-eslint/no-require-imports
const { older } = require('../../e2e/fixtures/when.mjs') as { older: <T>(answer: T) => T } // eslint-disable-line @typescript-eslint/no-require-imports

/* An indicator on real answers: how they are read, which page an address gets, and what each failure becomes. */

type Json = any // eslint-disable-line @typescript-eslint/no-explicit-any -- answers with whatever one test changes in them
const sent = (slug: string, end: 'study' | 'releases', on?: string): Json => structuredClone(instrumentIndicatorFixture(`/v1/instruments/macro:${slug}/${end}`, new URLSearchParams(on ? { known_on: on } : {}))!.body)
const study = (slug: string, on?: string) => readIndicatorStudy(sent(slug, 'study', on), `macro:${slug}`)!
const releases = (slug: string, on?: string) => readIndicatorReleases(sent(slug, 'releases', on), `macro:${slug}`)!

test('a rate is read by the month, with its change in points', () => {
  const { name, value, change, view } = study('qa-prices')
  assert.deepEqual([name, value!.date, value!.unit], ['Qa Land prices', '2026-11', { kind: 'percent' }])
  assert.deepEqual([change!.unit, change!.tone, change!.period], ['points', 'neutral', 'since Oct 2026'])
  assert.deepEqual(view.ranges.map((range) => [range.key, range.changes[0].period]), [['6M', 'in 6 months'], ['1Y', 'in 1 year'], ['5Y', 'in 5 years'], ['10Y', 'in 10 years'], ['All', 'since Apr 2010']])
  assert.deepEqual([view.measures.length, view.usualLabel, view.gaps], [0, undefined, []])
})

test('a month never published stops the line and says which figure is missing', () => {
  const { view, change } = study('qa-gap'), [line] = view.series
  assert.equal(change, null)
  assert.deepEqual(view.gaps!.map(({ from, reason }) => [from, reason]), [['2025-10', 'Not published'], ['2026-10', 'Oct 2025 was not published']])
  assert.deepEqual(runsOf(timed(line.points, -Infinity), view.gaps!).map((run) => [run[0].date, run.at(-1)!.date]), [['2021-12', '2025-09'], ['2025-11', '2026-09'], ['2026-11', '2026-11']])
  assert.deepEqual(view.measures.map(({ key, gaps }) => [key, gaps!.map((gap) => gap.from)]), [['pace_3m', ['2025-10', '2026-10']]])
  assert.equal(view.usualLabel, 'Usual range, 4 years')
})

test('each release says its first figure and what it is now', () => {
  const [row] = releases('qa-prices').rows
  assert.deepEqual([row.period, row.date, row.full], ['2026-11', '2026-12-01', '2026-12-17'])
  assert.deepEqual(row.first, { missing: 'Not recorded', detail: 'We did not see it come out' })
  assert.ok('value' in row.now && !row.now.early)
  const year = releases('qa-year')
  assert.equal(year.rows.length, 13)
  assert.ok(year.rows.every(({ first, now, full }) => 'early' in first && first.early && 'early' in now && !now.early && full))

  const other = sent('qa-prices', 'releases'), [only] = other.releases
  Object.assign(only, { seen: null, first: null, now: null, later: null })
  assert.deepEqual([readIndicatorReleases(other, 'macro:qa-prices')!.rows[0]].flatMap(({ first, now }) => [first, now]), [{ missing: 'Not published' }, { missing: 'Not published' }])
  // Its full figures were due and did not come: what stands is still the early estimate.
  Object.assign(only, { seen: '2026-12-10', first: { value: 2, early: true }, now: { value: 2, early: true }, later: { date: '2026-12-17', seen: null } })
  assert.equal(readIndicatorReleases(other, 'macro:qa-prices')!.rows[0].full, null)
  only.now.early = false
  assert.equal(readIndicatorReleases(other, 'macro:qa-prices')!.rows[0].full, null)
})

test('a date that moved is the day of the first figure, and brings no full figures apart', () => {
  const answer = sent('qa-prices', 'releases'), [only] = answer.releases, row = () => { const { date, full } = readIndicatorReleases(answer, 'macro:qa-prices')!.rows[0]; return [date, full] }
  // Due on the 10th, moved to the 18th, out on the 18th.
  Object.assign(only, { date: '2026-12-10', seen: '2026-12-18', first: { value: 2, early: false }, now: { value: 2, early: false }, later: { date: '2026-12-18', seen: '2026-12-18' } })
  assert.deepEqual(row(), ['2026-12-18', null])
  // Read after both dates, so not seen coming out: nobody knows which of them brought it.
  Object.assign(only, { first: null, seen: '2026-12-20', later: { date: '2026-12-18', seen: '2026-12-20' } })
  assert.deepEqual(row(), [null, '2026-12-18'])
})

test('full figures have the day they came, also before the one planned', () => {
  const answer = sent('qa-year', 'releases')
  answer.releases[0].later = { date: '2026-12-17', seen: '2026-12-15' }
  answer.releases[1].later = { date: '2026-11-17', seen: '2026-11-19' }
  assert.deepEqual(readIndicatorReleases(answer, 'macro:qa-year')!.rows.slice(0, 2).map((row) => row.full), ['2026-12-15', '2026-11-17'])
})

test('the rate has a name of its own, and a reading of another month says which', () => {
  assert.equal(study('qa-prices').label, 'Inflation rate')
  assert.equal(study('qa-gap').view.measures[0].of, undefined)
  const answer = sent('qa-gap', 'study')
  answer.measures[0].place.date = '2026-10-01'
  assert.equal(readIndicatorStudy(answer, 'macro:qa-gap')!.view.measures[0].of, '2026-10')
})

test('a rate that is a level says what it is a share of, and in whose definition', () => {
  const { label, line, change, value, view, sources } = study('qa-jobs')
  assert.deepEqual([label, line], ['Unemployment rate', 'Share of the labour force, aged 15 to 70, seasonally adjusted'])
  // The place is in the page's name, but not how many countries it is.
  assert.equal(study('qa-waits').line, 'Share of the labour force, aged 15 to 70, seasonally adjusted: Qa Waits, its 21 countries')
  assert.deepEqual([value!.date, value!.unit, change!.unit, change!.tone, change!.period], ['2026-11', { kind: 'percent' }, 'points', 'neutral', 'since Oct 2026'])
  assert.deepEqual([view.measures, view.gaps!.map(({ from, reason }) => [from, reason])], [[], [['2025-10', 'Not published']]])
  assert.deepEqual(sources, [{ words: 'Source: Qa Statistics Office, table QA-3 (free to use with its name).', figures: ['Rate'], ours: [] }])
  assert.equal(releases('qa-jobs').rows.length, 13)
  // One without words here has those of its title.
  const other = sent('qa-jobs', 'study'), read = () => { const { label, line } = readIndicatorStudy(other, 'macro:qa-jobs')!; return [label, line] }
  other.rate.name = 'Vacancy rate, seasonally adjusted: Qa Land'
  assert.deepEqual(read(), ['Vacancy rate', 'Vacancy rate, seasonally adjusted'])
  other.rate = null
  assert.throws(read, AnswerError)
})

test('an indicator leads to the country its figures are of, and one of many countries to none', () => withBackend(whole, async (asked) => {
  const tied = await indicatorLinks('macro:qa-jobs'), none = await indicatorLinks('macro:qa-waits')
  assert.deepEqual(tied, { state: 'ready', data: { links: [{ key: 'country:qa-north', kind: 'Country', name: 'Qa North', href: '/countries/qa-north', reason: 'The country of these figures' }] } })
  assert.deepEqual(none, { state: 'ready', data: { links: [] } })
  assert.deepEqual(asked, ['/v1/instruments/macro:qa-jobs/links', '/v1/instruments/macro:qa-waits/links'])
  assert.equal((await indicatorLinks('macro:qa-down')).state, 'failed')
  // A backend that has no such read, or no such instrument, knows of no tie: that is no failure.
  assert.deepEqual(await indicatorLinks('macro:qa-nobody'), { state: 'ready', data: { links: [] } })
  assert.throws(() => readCountryLinks(instrumentIndicatorFixture('/v1/instruments/macro:qa-jobs/links')!.body, 'macro:qa-waits'), AnswerError)
}))

const UNION = 'macro:qa-union', countriesOf = (query = ''): Json => structuredClone(instrumentIndicatorFixture('/v1/instruments/values', new URLSearchParams(`instrument=${UNION}&every=month${query}`))!.body)
test('countries are compared in the month they all have, and each says its own newest', () => {
  const came = readIndicatorCountries(countriesOf(), UNION)!
  assert.deepEqual([came.title, came.label, came.month], ['Unemployment rate by country', 'Unemployment rate', '2026-09'])
  assert.deepEqual(came.rows.map(({ key, name, href, whole }) => [key, name, href, whole]), [
    ['whole', 'Qa union', null, true], ['QN', 'Qa North', '/countries/qa-north', false], ['QS', 'Qa South', '/countries/qa-south', false], ['EE', 'Estonia', null, false], ['HR', 'Croatia', null, false], ['LV', 'Latvia', null, false],
  ])
  const raw = countriesOf(), north = came.rows[1]
  assert.deepEqual([north.value, north.change!.value, north.change!.tone], [raw.rows[1].atNewestOfAll.value, raw.rows[1].atNewestOfAll.change.value, 'neutral'])
  raw.rows[1].atNewestOfAll.early = true
  assert.deepEqual(readIndicatorCountries(raw, UNION)!.rows.map(({ early }) => early), [false, true, false, false, false, false])
  assert.deepEqual(north.newest, { value: raw.rows[1].newest.value, of: '2026-11', early: true })
  // Nothing is said to be missing from before a country's first month.
  const late = countriesOf()
  late.rows[2].values.fill(null, 0, 40)
  assert.deepEqual(readIndicatorCountries(late, UNION)!.rows[2].gaps, [])
  const east = came.rows[3]
  assert.deepEqual([east.gaps, east.points.at(-1)!.date], [[{ from: '2025-10', to: '2025-10', reason: 'Not published', series: 'EE' }], '2026-10'])
})

test('a country whose figures ended stands beside none, and says its own last month', () => {
  const answer = countriesOf(), latvia = () => readIndicatorCountries(answer, UNION)!.rows[5]
  assert.deepEqual([latvia().stopped, latvia().value, latvia().change, latvia().newest.of], [true, null, null, '2024-05'])
  assert.deepEqual(readIndicatorCountries(answer, UNION)!.rows.filter(({ stopped }) => stopped).length, 1)
  assert.equal(readIndicatorCountries(answer, UNION)!.before, '2026-08')
  // One that goes on has a figure in the month of all of them.
  delete answer.rows[5].stopped
  assert.throws(latvia, AnswerError)
})

test('a country without a page is named from its code, never from a title', () => {
  const answer = countriesOf()
  answer.rows[3].rate.name = 'Unemployment rate, north and south: other words'
  assert.equal(readIndicatorCountries(answer, UNION)!.rows[3].name, 'Estonia')
  for (const code of ['??', 'QZ']) {
    answer.rows[3].line = code
    assert.throws(() => readIndicatorCountries(answer, UNION), AnswerError, code)
  }
})

test('a country without a page has no link, and an answer of one line has no countries', () => {
  const answer = countriesOf(), read = () => readIndicatorCountries(answer, UNION)
  answer.rows[1].country.hasPage = false
  assert.deepEqual([read()!.rows[1].name, read()!.rows[1].href], ['Qa North', null])
  // Without a month of all, nothing is compared: each keeps its newest.
  delete answer.newestOfAll
  for (const row of answer.rows) delete row.atNewestOfAll
  assert.deepEqual([read()!.month, read()!.rows.map(({ value }) => value)], [null, [null, null, null, null, null, null]])
  answer.newestOfAll = '2026-09-01'
  assert.throws(read, AnswerError)
  const mixed = countriesOf()
  mixed.rows[1].atNewestOfAll.change.from = '2026-07-01'
  assert.throws(() => readIndicatorCountries(mixed, UNION), AnswerError, 'changes over different times')
  const other = countriesOf()
  other.rows[1].atNewestOfAll.date = '2026-08-01'
  assert.throws(() => readIndicatorCountries(other, UNION), AnswerError)
  answer.rows.splice(1)
  assert.equal(read(), null)
  answer.rows = []
  assert.equal(read(), null)
  assert.throws(() => readIndicatorCountries(countriesOf(), 'macro:other'), AnswerError)
})

test('the countries are asked for on the day of the page, from the year the comparison begins', () => withBackend(whole, async (asked) => {
  assert.equal((await indicatorCountries(UNION, '2026-12-01')).state, 'ready')
  assert.deepEqual(asked, [`/v1/instruments/values?instrument=${encodeURIComponent(UNION)}&every=month&from=2000-01-01&known_on=2026-12-01`])
  assert.deepEqual(await indicatorCountries(UNION, '2020-01-01'), { state: 'unkept', day: '2020-01-01' })
  for (const slug of ['qa-jobs', 'qa-prices', 'qa-nobody']) assert.deepEqual(await indicatorCountries(`macro:${slug}`, null), { state: 'ready', data: null }, slug)
  assert.equal((await indicatorCountries('macro:qa-down', null)).state, 'failed')
}))

test('a day before a backend has countries at all is no day that is not kept', () => withBackend(() => ({ status: 404, body: {} }), async () => {
  assert.deepEqual(await indicatorCountries(UNION, '2020-01-01'), { state: 'ready', data: null })
}))

test('of many countries, the table of them is the way to each', () => withBackend(whole, async () => {
  assert.deepEqual(await indicatorLinks(UNION), { state: 'ready', data: { links: [] } })
}))

test('a reading nobody here knows is left out and logged; the chart stays', () => {
  const answer = sent('qa-gap', 'study'), keep = console.error, said: string[] = []
  answer.measures.push({ ...answer.measures[0], key: 'pace_6m' })
  answer.sources.push({ provider: 'qa', attribution: 'Other', figures: ['pace_6m'] })
  console.error = (...words) => { said.push(words.join(' ')) }
  try {
    const read = readIndicatorStudy(answer, 'macro:qa-gap')!
    assert.deepEqual([read.view.measures.map((item) => item.key), read.sources.length, read.view.series.length], [['pace_3m'], 2, 1])
  } finally { console.error = keep }
  assert.ok(said.some((line) => line.includes('pace_6m')))
})

test('the hour of the next release is the one where the agency is', () => {
  const { next } = releases('qa-prices')
  assert.ok(next && next !== 'none')
  assert.deepEqual([whenWords(next.when, 'release').line, next.when.at, next.period, next.again], ['Jan 8, 2027 · 09:30, Lisbon time', '2027-01-08T09:30:00Z', '2026-12', false])
  assert.equal(instantIn('2027-01-06', '11:00', 'Europe/Luxembourg'), '2027-01-06T10:00:00.000Z')
  assert.equal(instantIn('2026-07-14', '08:30', 'America/New_York'), '2026-07-14T12:30:00.000Z')
  // The day the clocks go forward: 08:30 is already in summer time.
  assert.equal(instantIn('2027-03-14', '08:30', 'America/New_York'), '2027-03-14T12:30:00.000Z')
  assert.equal(instantIn('2027-01-06', '11:00', 'Europe/Nowhere'), null)
  assert.equal(timeZonePlace('America/New_York'), 'New York')
  const unknown = sent('qa-prices', 'releases')
  unknown.next.when.timezone = '+01:00'
  assert.throws(() => readIndicatorReleases(unknown, 'macro:qa-prices'), AnswerError)
  // An answer from before the block: its own hour, or only the day.
  const said = (change: object) => { const { next: only } = readIndicatorReleases({ ...unknown, next: older({ ...unknown.next, ...change }) }, 'macro:qa-prices')!; return only && only !== 'none' && whenWords(only.when, 'release').line }
  assert.deepEqual([said({}), said({ time: null, timezone: null })], ['Jan 8, 2027 · 09:30, Lisbon time', 'Jan 8, 2027'])
  assert.throws(() => said({ timezone: 'Europe/Nowhere' }), AnswerError)
})

const daysOf = (slug: string) => pastDays(study(slug), releases(slug))

test('the past days are those that changed something, without today’s own', () => {
  // Of qa-gap the rate is kept as it was from an earlier day than its releases are.
  assert.deepEqual([daysOf('qa-prices'), daysOf('qa-gap')], [['2026-12-08'], ['2026-12-08']])
  const year = daysOf('qa-year')
  assert.deepEqual([year.length, year[0], year[1], year.at(-1)], [26, '2026-12-01', '2026-11-17', '2025-11-20'])
  assert.deepEqual(pastDays({ from: '2026-12-08' }, { from: '2026-12-08', brought: [] }), [])
})

test('a past day is offered only when both answers can be read on it', () => {
  const list = { from: '2026-12-08', brought: ['2026-12-10', '2027-01-13'] }
  assert.deepEqual(pastDays({ from: '2026-12-17' }, list), ['2026-12-17'])
  assert.deepEqual(pastDays({ from: '2027-01-20' }, list), [])
  assert.deepEqual(pastDays({ from: null }, list), [])
})

test('no date planned is not the same as no calendar held on that day', () => {
  const answer = sent('qa-prices', 'releases')
  answer.next = null
  const next = () => readIndicatorReleases(answer, 'macro:qa-prices')!.next
  assert.equal(next(), 'none')
  Object.assign(answer, { calendarFrom: '2026-12-17', knownOn: '2026-12-10' })
  assert.equal(next(), null)
  Object.assign(answer, { calendarFrom: null, knownOn: null })
  assert.equal(next(), null)
})

test('an answer that breaks the contract is refused whole', () => {
  const wrong: [string, 'study' | 'releases', (answer: Json) => void][] = [
    ['every', 'study', (answer) => { answer.every = 'week' }],
    ['value.says', 'study', (answer) => { answer.value.says = 'close' }],
    ['unit.kind', 'study', (answer) => { answer.unit.kind = 'money' }],
    ['series', 'study', (answer) => { answer.series[0].points[3].date = '2020-01-15' }],
    ['instrument.id', 'study', (answer) => { answer.instrument.id = 'macro:other' }],
    ['ranges', 'study', (answer) => { answer.ranges[0].changes[0].unit = 'percent' }],
    ['knownFrom', 'releases', (answer) => { answer.knownFrom = 'yesterday' }],
    ['next.when', 'releases', (answer) => { answer.next.when.hour = '9 o’clock' }],
    ['releases', 'releases', (answer) => { answer.releases.reverse() }],
    ['value.early', 'study', (answer) => { delete answer.value.early }],
    ['now.early', 'releases', (answer) => { delete answer.releases[0].now.early }],
  ]
  for (const [name, end, change] of wrong) {
    const answer = sent('qa-year', end)
    change(answer)
    assert.throws(() => (end === 'study' ? readIndicatorStudy : readIndicatorReleases)(answer, 'macro:qa-year'), AnswerError, name)
  }
})

/* ---------- Which addresses get the page ---------- */

type Sent = { status: number; body: unknown; headers?: Record<string, string> }
async function withBackend(reply: (path: string, search: URLSearchParams) => Sent | Error | Promise<Sent>, run: (asked: string[], said: string[]) => Promise<void>) {
  const keep = { fetch: globalThis.fetch, base: process.env.BACKEND_BASE_URL, key: process.env.CLERK_SECRET_KEY, open: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, error: console.error }, asked: string[] = [], said: string[] = []
  delete process.env.CLERK_SECRET_KEY
  delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
  process.env.BACKEND_BASE_URL = 'https://backend.example.test'
  console.error = (...words) => { said.push(words.join(' ')) }
  globalThis.fetch = async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    asked.push(decodeURIComponent(url.pathname) + url.search)
    const answer = await reply(decodeURIComponent(url.pathname), url.searchParams)
    if (answer instanceof Error) throw answer
    return Response.json(answer.body, { status: answer.status, headers: answer.headers })
  }
  forgetListedFunds()
  try { await run(asked, said) } finally {
    globalThis.fetch = keep.fetch
    console.error = keep.error
    for (const [name, value] of [['BACKEND_BASE_URL', keep.base], ['CLERK_SECRET_KEY', keep.key], ['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY', keep.open]] as const) if (value === undefined) delete process.env[name]; else process.env[name] = value
    forgetListedFunds()
  }
}
const INDEX = '/v1/instruments/index'
const whole = (path: string, search: URLSearchParams): Sent => (path === INDEX ? { status: 200, body: { items: instrumentIndicatorRows() } } : instrumentIndicatorFixture(path, search) ?? { status: 404, body: {} })

test('an indicator the backend knows has the page; every other address has none, and is no error', () => withBackend(whole, async (asked, said) => {
  const found = await findIndicator('qa-prices')
  assert.deepEqual([found!.name, found!.tab, found!.days], ['Qa Land prices', false, ['2026-12-08']])
  assert.equal((await findIndicator('qa-year'))!.tab, true)
  for (const slug of ['qa-unread', 'qa-quiet', 'qa-nobody']) assert.equal(await findIndicator(slug), null, slug)
  asked.length = 0
  for (const slug of ['QA-PRICES', 'qa_prices', '../index', 'qa:prices']) assert.equal(await findIndicator(slug), null, slug)
  assert.deepEqual([asked, said], [[], []])
}))

test('the page comes by itself with the backend that has it', async () => {
  let here = false
  await withBackend((path, search) => (here ? whole(path, search) : { status: 404, body: {} }), async (_, said) => {
    assert.equal(await findIndicator('qa-prices'), null)
    here = true
    assert.ok(await findIndicator('qa-prices'))
    assert.deepEqual(said, [])
  })
})

test('figures that do not load leave the page, and each failure is one the page knows', () => withBackend(whole, async (_, said) => {
  for (const [slug, state] of [['qa-down', 'failed'], ['qa-broken', 'failed'], ['qa-limit', 'limit']] as const) {
    const found = await findIndicator(slug)
    assert.deepEqual([found!.study, found!.name.startsWith('Qa ')], [null, true], slug)
    assert.equal((await indicatorStudy(`macro:${slug}`, null)).state, state)
  }
  assert.ok(said.some((line) => /^\[indicator\].*every/.test(line)), said.join())
  const limited = await indicatorReleases('macro:qa-limit', null)
  assert.ok(limited.state === 'limit' && /4 minutes/.test(limited.wait))
}))

test('nobody says a page does not exist when nobody could look', () => withBackend(() => ({ status: 500, body: {} }), async () => {
  await assert.rejects(findIndicator('qa-prices'))
}))

const slow = (end: string) => (path: string, search: URLSearchParams) => (path.endsWith(end) ? new Promise<Sent>((resolve) => { setTimeout(() => resolve(whole(path, search)), 3_200) }) : whole(path, search))
test('slow releases hold back neither the band nor the page', () => withBackend(slow('/releases'), async () => {
  const found = await findIndicator('qa-year')
  assert.ok(found!.study && found!.tab instanceof Promise && found!.days instanceof Promise)
  assert.equal(await found!.tab, true)
  assert.equal((await found!.days)[0], '2026-12-01')
}))

test('the past days come with figures that are too slow for the band', () => withBackend(slow('/study'), async () => {
  const found = await findIndicator('qa-prices')
  assert.ok(!found!.study && found!.days instanceof Promise)
  assert.deepEqual(await found!.days, ['2026-12-08'])
}))

test('a list that does not load leaves its tab, which says so', () => withBackend((path, search) => (path.endsWith('/releases') ? { status: 500, body: {} } : whole(path, search)), async () => {
  const found = await findIndicator('qa-prices')
  assert.ok(found!.study)
  assert.deepEqual([found!.tab, found!.days], [true, []])
}))

test('an answer still being prepared is asked for once more', async () => {
  let asked = 0
  await withBackend((path, search) => (path.endsWith('/study') && ++asked === 1 ? { status: 503, body: {}, headers: { 'retry-after': '1' } } : whole(path, search)), async () => {
    assert.equal((await indicatorStudy('macro:qa-prices', null)).state, 'ready')
    assert.equal(asked, 2)
  })
})

test('the search list names what is no listing, by an id that says its kind and its address', () => {
  const items = [{ kind: 'macro', id: 'macro:qa', slug: 'qa', name: 'Qa', line: 'Indicator' }, { kind: 'country', id: 'country:qa', slug: 'qa', code: 'QA', name: 'Qa Land' }, { kind: 'macro', id: 'macro:other', slug: 'other' }, { kind: 'country', id: 'currency:qa', slug: 'qa', name: 'Wrong kind' }, { kind: 'company', id: 'QAA', name: 'Qa A' }, null]
  assert.deepEqual([...othersOf({ items })], [['macro:qa', { name: 'Qa', code: null, line: 'Indicator' }], ['country:qa', { name: 'Qa Land', code: 'QA', line: null }]])
})

test('a past day is asked of both reads, and one that is not kept is said to be so', () => withBackend(whole, async (asked) => {
  const [then, list] = await Promise.all([indicatorStudy('macro:qa-year', '2026-12-01'), indicatorReleases('macro:qa-year', '2026-12-01')])
  assert.ok(then.state === 'ready' && list.state === 'ready')
  assert.deepEqual(asked, ['/v1/instruments/macro:qa-year/study?known_on=2026-12-01', '/v1/instruments/macro:qa-year/releases?known_on=2026-12-01'])
  assert.equal(then.data.value!.dateLabel, 'Early estimate')
  assert.ok(typeof list.data.next === 'object' && list.data.next!.again)
  assert.deepEqual(await indicatorStudy('macro:qa-year', '2020-01-01'), { state: 'unkept', day: '2020-01-01' })
}))
