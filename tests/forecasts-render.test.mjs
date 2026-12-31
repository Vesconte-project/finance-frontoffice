import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentForecastsFixture } from '../e2e/fixtures/instrument-forecasts.mjs'
import { instrumentProbabilitiesFixture } from '../e2e/fixtures/instrument-probabilities.mjs'

/* The forecasts of an indicator and the rate path of a central bank, drawn as the pages draw them, from the answers of a backend and in each way one can fail. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
const settled = (value) => ({ settled: value })
let size = 900
const chart = ({ children }) => children({ width: size, height: 320 })
/** What the backend has at the address. */
let found = null, held = null, tab = false, late = false, opened = false
/** A table as it is when the reader opens it. */
const Table = ({ caption, head, rows }) => (opened ? React.createElement('table', null, React.createElement('caption', null, caption), rows().map(({ key, cells }) => React.createElement('tr', { key }, cells.map((cell, at) => React.createElement('td', { key: head[at], 'data-head': head[at] }, cell))))) : null)
const asked = []
/** The chances of a bank's rate: none, until a test has some. */
let likely = settled({ state: 'ready', data: null })
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/forecasts-source': { instrumentForecasts: (id, on) => { asked.push([id, on]); return held }, hasForecasts: async () => tab },
  '@/lib/instruments/probabilities-source': { rateProbabilities: (id, on) => { asked.push([id, on, 'chances']); return likely } },
  '@/lib/instruments/events-source': { instrumentEvents: () => Promise.resolve({ state: 'ready', data: null }), inHand: async (answer) => (late ? null : answer?.settled ?? answer) },
  '@/lib/instruments/indicator-source': { findIndicator: async () => found, indicatorStudy: () => null, indicatorReleases: () => null, indicatorLinks: () => null, indicatorCountries: () => null },
  '@/lib/instruments/rates-source': { findBank: async () => found, bankStudy: () => null, bankMoves: () => null, bankRates: () => null },
  '@/lib/instruments/listed-page': { listedPage: async () => null },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartTable': { default: Table },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/economy/qa-jobs/expected', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
}
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null
    const standin = STANDINS[name] ?? (base && STANDINS[`@/${base}`])
    if (standin) return { __esModule: true, ...standin }
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : `${path.basename(base, '.module.css')}.${String(key)}`) })
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}

const { readInstrumentForecasts } = load('lib/instruments/forecasts-reader.ts')
const macro = load('components/instruments/pages/macro.tsx').default, banks = load('components/instruments/pages/central-bank.tsx').default
const RangeColumns = load('components/charts/RangeColumns.tsx').default, ExpectedPath = load('components/charts/ExpectedPath.tsx').default
const ready = (data) => settled({ state: 'ready', data })
const answer = (id, on) => ready(readInstrumentForecasts(structuredClone(instrumentForecastsFixture(`/v1/instruments/${id}/forecasts`, new URLSearchParams(on ? { known_on: on } : {})).body), id))
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
/** The values a chart speaks at rest, by its name. */
const spoken = (html) => Object.fromEntries([...html.matchAll(/role="slider"[^>]*aria-label="([^"]*)"[^>]*aria-valuetext="([^"]*)"/g)].map((match) => [match[1], match[2]]))
async function indicator(slug, came, view = {}) {
  tab = true; found = { id: `macro:${slug}`, name: 'Qa Land jobs', study: null, late: false, days: [], tab: false }; held = came
  const content = await macro.find(slug)
  return { content, html: renderToStaticMarkup(await content.tabs.expected(view)) }
}
async function bank(slug, came, view = {}) {
  found = { id: `central-bank:${slug}`, name: 'Qa Reserve', study: null, late: false }; held = came
  const content = await banks.find(slug)
  return renderToStaticMarkup(await content.tabs.path(view))
}
const PLACES = ['Expected rate path', 'Expected rate history', 'Past paths', 'Average error', '-'], STILL = ['Average error', '-']

/* ---------- An indicator ---------- */

test('the forecasts of an indicator: a chapter for each forecaster, with whose they are in sight and how each is counted beside its name', async () => {
  const { html } = await indicator('qa-jobs', answer('macro:qa-jobs')), text = textOf(html)
  assert.deepEqual(headings(html), ['Qa Reserve Board: participants of the committee', 'Expected in Dec 2026', 'Expected over time', 'Qa Survey Office: survey of professional forecasters', 'Expected in Oct 2026', 'Expected over time'])
  assert.match(text, /participants of the committee Source: Qa Reserve Board, Summary of Projections\. Measure .*? Expected in Dec 2026 Unemployment rate, average of the fourth quarter/)
  assert.match(text, /survey of professional forecasters Source: Qa Survey of Forecasters/)
  assert.equal(waiting(html).length, 0)
  assert.match(text, /What followed: \d\.\d%, our average of the months, with an early estimate\./)
  const said = spoken(html)
  assert.deepEqual(Object.keys(said), ['Unemployment rate, average of the fourth quarter: edition of Dec 2026', 'Unemployment rate, average of the fourth quarter: expected for 2025, by edition', 'Unemployment rate, average of the year: edition of Oct 2026', 'Unemployment rate, average of the year: expected for 2025, by edition'])
  assert.match(Object.values(said)[0], /^Longer run: Median 4\.2%, Central range 4\.0% to 4\.4%, Lowest to highest 3\.8% to 4\.8%$/)
  assert.match(Object.values(said)[1], /^Dec 2025: Median \d\.\d%, Central range .* What followed \d\.\d%$/)
  assert.match(text, /Qa Statistics Office, table QA-3 \(free to use with its name\) · our calculation/)
})

test('a measure with no figure to compare says why, and a page that is one of our days before says so', async () => {
  const { html } = await indicator('qa-prices', answer('macro:qa-prices'))
  // Its answer does not say whose they are: the title says who, and the credit line whose.
  assert.equal(headings(html)[0], 'Participants of the committee')
  assert.match(textOf(html), /Participants of the committee Source: Qa Reserve Board, Summary of Projections\. Measure/)
  assert.match(textOf(html), /PCE inflation, fourth quarter to fourth quarter/)
  assert.match(textOf(html), /2026 has not ended\./)
  assert.ok(!html.includes('What followed'))
  asked.length = 0
  const past = await indicator('qa-year', answer('macro:qa-year', '2025-12-31'), { known: '2025-12-31' })
  assert.match(textOf(past.html), /None of these forecasts was known on Dec 31, 2025\./)
  assert.deepEqual(asked, [['macro:qa-year', '2025-12-31']])
})

test('an indicator left with none of the measure it is about shows what it has, by its name', async () => {
  const came = answer('macro:qa-jobs').settled.data
  const { html } = await indicator('qa-jobs', ready({ ...came, forecasts: came.forecasts.filter(({ main }) => !main) }))
  assert.deepEqual(headings(html), ['Qa Reserve Board: participants of the committee', 'Expected in Dec 2026', 'Expected over time'])
  assert.match(textOf(html), /PCE inflation without food and energy, fourth quarter to fourth quarter/)
})

test('one figure an edition has no range in its legend, its table or its words', async () => {
  const { html } = await indicator('qa-union', answer('macro:qa-union')), text = textOf(html)
  assert.ok(!/Central range|Lowest to highest|Median/.test(text))
  assert.match(Object.values(spoken(html))[0], /^2029: Expected \d\.\d%$/)
})

test('a survey of meetings that the site has no words for shows its own title and its credit', async () => {
  const { html } = await indicator('qa-gap', answer('macro:qa-gap'))
  assert.deepEqual(headings(html), ['Forecasts', 'Expected in Dec 2026', 'Expected over time'])
  assert.match(textOf(html), /Qa rate after the meeting: median projection of those asked/)
  assert.match(Object.values(spoken(html))[0], /^Jun 16, 2027: Median/)
})

test('an indicator has the tab when it has forecasts, and waits for no answer to say so', async () => {
  tab = false; late = false; found = { id: 'macro:qa-quiet', name: 'Qa', study: null, late: false, days: [], tab: true }
  let content = await macro.find('qa-quiet')
  assert.deepEqual([Object.keys(content.tabs), Object.keys(content.unsure)], [['overview', 'releases'], []])
  tab = true
  content = await macro.find('qa-quiet')
  assert.deepEqual([Object.keys(content.tabs), Object.keys(content.unsure), Object.keys(content.choices)], [['overview', 'expected', 'releases'], [], ['overview', 'expected', 'releases']])
  late = true
  content = await macro.find('qa-quiet')
  late = false
  assert.deepEqual(Object.keys(content.unsure), ['expected'])
  assert.equal(await content.unsure.expected, true)
})

/* ---------- A central bank ---------- */

test('the rate path of a bank has three real blocks, and what nobody gives still waits', async () => {
  const html = await bank('qa-reserve', answer('central-bank:qa-reserve')), text = textOf(html), said = spoken(html)
  assert.deepEqual(waiting(html), STILL)
  assert.deepEqual(headings(html), ['Expected rate path', 'Expected rate history', 'Forecast record', 'Past paths', 'Rate probabilities'])
  assert.match(text, /Expected rate path Policy rate, end of the year, edition of Dec 2026 Qa Reserve Board: participants of the committee\. Source: Qa Reserve Board/)
  assert.ok(!/GDP|Growth/.test(text))
  assert.match(text, /What followed: \d\.\d+%, the rate at the end of 2025\./)
  assert.match(text, /Other editions/)
  assert.ok(!text.includes('Other dates'))
  assert.match(said['Past paths: Policy rate, end of the year'], /^2025: What followed \d\.\d+%/)
  // The year before it stands first, with the rate that it ended at.
  assert.match(html, /<text[^>]*>2025<\/text><text[^>]*>2026<\/text>[^]*?>Longer run<\/text>/)
})

test('a rate that is assumed is never called expected, and its paths stand without a rate that is another', async () => {
  const html = await bank('qa-union', answer('central-bank:qa-union')), text = textOf(html)
  assert.deepEqual(headings(html).slice(0, 2), ['Assumed rate path', 'Assumed rate history'])
  assert.match(text, /Taken as given, from what markets expected\. Interest rate assumed in the Qa Union projections, not a forecast of the bank: three-month QAIBOR, average of the year\./)
  assert.match(text, /We hold no figure of this measure to set beside it\./)
  // Each of the three blocks says which rate it is, and none calls it expected.
  assert.equal(text.split('three-month QAIBOR').length - 1, 3)
  assert.deepEqual(Object.keys(spoken(html)), ['Assumed interest rate, average of the year: edition of Dec 2026', 'Assumed interest rate, average of the year: assumed for 2026, by edition', 'Past paths: Assumed interest rate, average of the year'])
  assert.ok(!/xpected/.test(text.replace('from what markets expected.', '')), text)
  assert.ok(!text.includes('What followed'))
  assert.match(spoken(html)['Past paths: Assumed interest rate, average of the year'], /^2023: Edition \d\.\d%/)
  assert.ok(!/NaN|Infinity/.test(html))
})

test('each block of a bank waits in its place without forecasts, with none collected and with a backend that does not know the question', async () => {
  for (const came of [answer('central-bank:qa-once'), answer('central-bank:qa-still'), ready(null)]) assert.deepEqual(waiting(await bank('qa-once', came)), PLACES)
  const none = answer('central-bank:qa-reserve').settled.data
  assert.deepEqual(waiting(await bank('qa-once', ready({ ...none, forecasts: none.forecasts.filter(({ main }) => !main) }))), PLACES)
})

test('a block on its way has room that it keeps whatever comes, and one that is here takes the height it has', async () => {
  late = true
  try {
    for (const came of [answer('central-bank:qa-reserve'), answer('central-bank:qa-once')]) assert.equal((await bank('qa-reserve', came)).split('class="Forecasts.room"').length - 1, 3)
    assert.deepEqual(waiting(await bank('qa-once', answer('central-bank:qa-once'))), PLACES)
    assert.equal((await indicator('qa-jobs', answer('macro:qa-jobs'))).html.split('class="Forecasts.room"').length - 1, 1)
  } finally { late = false }
  assert.ok(!(await bank('qa-reserve', answer('central-bank:qa-reserve'))).includes('Forecasts.room'))
})

test('a limit is said once for the tab, and one that did not load in each place', async () => {
  const limited = await bank('qa-limit', settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false }))
  assert.equal(limited.split('in about 4 minutes').length - 1, 1)
  assert.deepEqual(waiting(limited), STILL)
  const failed = await bank('qa-down', settled({ state: 'failed' }))
  for (const title of ['Expected rate path', 'Expected rate history', 'Past paths']) assert.ok(textOf(failed).includes(title), title)
  asked.length = 0
  const day = await bank('qa-reserve', settled({ state: 'unkept', day: '2010-01-01' }), { known: '2010-01-01' })
  assert.deepEqual(asked, [['central-bank:qa-reserve', '2010-01-01'], ['central-bank:qa-reserve', '2010-01-01', 'chances']])
  assert.equal(textOf(day).split('Jan 1, 2010').length - 1, 1)
})

test('an indicator that is assumed says so in its titles, and what it is', async () => {
  const [assumed] = answer('central-bank:qa-union').settled.data.forecasts, came = answer('macro:qa-union').settled.data
  const { html } = await indicator('qa-union', ready({ ...came, forecasts: [assumed] }))
  assert.deepEqual(headings(html).slice(1), ['Assumed in Dec 2026', 'Assumed over time'])
  assert.match(textOf(html), /Taken as given, from what markets expected\. Interest rate assumed in the Qa Union projections/)
  // With a rate that followed, the part of the past paths still to come is assumed too.
  const known = { ...assumed, targets: assumed.targets.map((target) => (target.period < '2026' ? { ...target, followed: { value: 2, says: 'average', early: false }, missing: null } : target)) }, paths = await bank('qa-union', ready({ ...came, forecasts: [known] }))
  assert.match(paths, />Assumed<\/text>/)
  assert.ok(!/>Expected<\/text>/.test(paths))
})

test('a survey of a rate is a choice beside the committee, and one asked by meeting is drawn whole', async () => {
  const came = answer('central-bank:qa-asked').settled.data, all = textOf(await bank('qa-asked', ready(came)))
  // The committee's own first, and each by who made it and its rhythm.
  assert.match(all, /Expected rate path Policy rate, end of the year, edition of Dec 2026 /)
  assert.equal(all.split('Forecast Committee, by year Survey, by meeting Survey, by quarter Survey, by year').length - 1, 3)
  const text = textOf(await bank('qa-asked', ready({ ...came, forecasts: [came.forecasts[1]] })))
  assert.match(text, /Expected rate path Policy rate, after each meeting, edition of Dec 2026 Qa Exchange Office: survey of market expectations\. Qa Exchange Office, Survey of Rates, subject to its terms of use\./)
  assert.match(text, /Middle half of the answers/)
  assert.ok(!/Central range|Lowest to highest/.test(text))
  assert.match(text, /Each one named the outcome they hold most likely\. Meetings held since are left out\./)
  assert.match(text, /Older meetings are left out\./)
  // Where every one was held all are drawn, and it is said.
  const held = { ...came.forecasts[1], targets: came.forecasts[1].targets.map((one) => ({ ...one, missing: 'not_counted' })) }, past = textOf(await bank('qa-asked', ready({ ...came, forecasts: [held] })))
  assert.match(past, /most likely\. Every meeting of this edition has been held\./)
  assert.ok(!past.includes('held since'))
})

test('the path of a bank begins at the rate that the last meeting left, and leaves out what was expected of those held, and a mean is drawn with one decimal in every block', async () => {
  const came = answer('central-bank:qa-asked').settled.data, [, meetings] = came.forecasts
  const first = async (forecasts) => tableOf(await bank('qa-asked', ready({ ...came, forecasts })), 'Policy rate, after each meeting: edition of Dec 2026')
  opened = true
  try {
    const drawn = await first([meetings])
    assert.deepEqual(drawn.slice(0, 2).map((row) => row.Meeting), ['Dec 10, 2026', 'Jan 29, 2027'])
    // Of the last one held only the rate that it left, where the path begins.
    assert.deepEqual([drawn[0].Median, /^\d\.\d+%$/.test(drawn[0]['What followed']), drawn[1]['What followed']], ['', true, ''], JSON.stringify(drawn.slice(0, 2)))
  } finally { opened = false }
  const long = (said) => said.map((one) => ({ ...one, middle: 2.991, inner: { low: 2.881, high: 3.123 } }))
  const mean = { ...meetings, drawnUnit: { ...meetings.unit, most: 1 }, targets: meetings.targets.map((one) => ({ ...one, said: long(one.said) })), longer: long(meetings.longer) }
  const read = Object.entries(spoken(await bank('qa-asked', ready({ ...came, forecasts: [mean] })))).filter(([name]) => name.includes('Policy rate'))
  assert.equal(read.length, 3)
  for (const [name, text] of read) assert.ok(/3\.0%/.test(text) && !/2\.991|2\.881/.test(text), `${name}: ${text}`)
})

test('a forecast of one far year is no path of its own', async () => {
  const came = answer('macro:qa-jobs').settled.data, [, , near, far] = came.forecasts, bankCame = answer('central-bank:qa-reserve').settled.data
  const past = async (forecasts) => spoken(await bank('qa-reserve', ready({ ...bankCame, forecasts })))
  assert.ok(Object.keys(await past([far, near])).includes('Past paths: Unemployment rate, average of the year'))
  assert.ok(Object.keys(await past([far])).includes('Past paths: Unemployment rate in the longer term, average of the year'))
})

test('what followed is that of the year on show, and what the source corrected is said', async () => {
  const sent = instrumentForecastsFixture('/v1/instruments/macro:qa-jobs/forecasts').body.forecasts[0], of = (year) => sent.targets.find(({ period }) => period === `${year}-01-01`)
  assert.notEqual(of(2025).followed.value, of(2024).followed.value)
  const { html } = await indicator('qa-jobs', answer('macro:qa-jobs')), value = `${of(2025).followed.value.toFixed(1)}%`
  assert.ok(Object.values(spoken(html))[1].endsWith(`What followed ${value}`), Object.values(spoken(html))[1])
  assert.ok(textOf(html).includes(`What followed: ${value}, our average`))
  // The diamond before the newest edition stands at the same figure.
  const plot = html.slice(html.indexOf('edition of Dec 2026"'), html.indexOf('Expected over time'))
  near(diamonds(plot)[0], scale(plot)(of(2025).followed.value))
  const came = answer('macro:qa-jobs').settled.data, [first] = came.forecasts, touched = { ...first, targets: first.targets.map((target) => ({ ...target, said: target.said.map((one) => ({ ...one, corrected: true })) })) }
  assert.match(Object.values(spoken((await indicator('qa-jobs', ready({ ...came, forecasts: [touched] }))).html))[1], /\. Corrected by its source since$/)
})

test('on a past day the history says what had not ended by then', async () => {
  const { html } = await indicator('qa-prices', answer('macro:qa-prices', '2024-10-01'), { known: '2024-10-01' })
  assert.match(textOf(html), /2024 had not ended on Oct 1, 2024\./)
  assert.match(textOf(await bank('qa-union', answer('central-bank:qa-union', '2014-01-15'), { known: '2014-01-15' })), /had not ended on Jan 15, 2014\./)
})

test('the newest edition is not among the past ones, and the table has it and the one on show', async () => {
  const came = answer('central-bank:qa-reserve').settled.data
  opened = true
  try {
    const html = await bank('qa-reserve', ready({ ...came, forecasts: came.forecasts.slice(0, 1) })), past = html.slice(html.indexOf('>Past paths<'))
    assert.deepEqual([marksOf(past, 'ExpectedPath.faint'), marksOf(past, 'ExpectedPath.past')], [44, 1])
    const rows = tableOf(past, 'Past paths: Policy rate, end of the year'), of = (label) => rows.filter((row) => row.Source === label)
    assert.deepEqual(of('Newest edition').map((row) => [row.Date, row.Edition]), ['2026', '2027', '2028', '2029'].map((year) => [year, 'Dec 2026']))
    assert.deepEqual(of('Edition').map((row) => [row.Date, row.Edition]), ['2023', '2024', '2025'].map((year) => [year, 'Jun 2023']))
    const [first] = came.forecasts
    assert.deepEqual(of('Edition').map((row) => row.Value), ['2023', '2024', '2025'].map((year) => `${first.targets.find(({ period }) => period === year).said.find(({ edition }) => edition === '2023-06').middle.toFixed(1)}%`))
    assert.ok(!/ublished/.test(textOf(past)))
  } finally { opened = false }
})

/* ---------- The drawing ---------- */

/** Where a value stands in a drawing, by two lines of its scale and the values written on them. */
function scale(html) {
  const ticks = [...html.matchAll(/<line x1="[\d.]+" x2="[\d.]+" y1="([\d.]+)" y2="[\d.]+" class="[^"]*"><\/line><text[^>]*>([^<]*)<\/text>/g)].map((match) => [Number(match[1]), Number(match[2].replace('%', ''))]), [a, b] = [ticks[0], ticks.at(-1)]
  assert.ok(ticks.length > 1 && a[1] !== b[1])
  return (value) => a[0] + ((value - a[1]) / (b[1] - a[1])) * (b[0] - a[0])
}
const near = (is, should, what = '') => assert.ok(Math.abs(is - should) < 0.6, `${what} ${is} and not ${should}`)
const diamonds = (html) => [...html.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="9" height="9"/g)].map((match) => Number(match[1]) + 4.5)
const marksOf = (html, name) => html.split(`class="${name}"`).length - 1
const tableOf = (html, caption) => { const from = html.indexOf(`<caption>${caption}</caption>`); return [...html.slice(from, html.indexOf('</table>', from)).matchAll(/<tr>(.*?)<\/tr>/g)].map((row) => Object.fromEntries([...row[1].matchAll(/<td data-head="([^"]*)">(.*?)<\/td>/g)].map((cell) => [cell[1], textOf(cell[2]).trim()]))) }

const UNIT = { kind: 'percent', decimals: 1, most: 3 }, WORDS = { middle: 'Median', inner: 'Central range', outer: 'Lowest to highest', met: 'What followed', none: 'Not published' }
const column = (key, more = {}) => ({ key, label: key, middle: 3, inner: { low: 2.5, high: 3.5 }, outer: { low: 1, high: 5 }, ...more })
const draw = (columns, more = {}, width = 900) => { size = width; try { return renderToStaticMarkup(React.createElement(RangeColumns, { columns, unit: UNIT, ariaLabel: 'Qa', head: 'Year', words: WORDS, ...more })) } finally { size = 900 } }
const marks = (html, name) => html.split(`class="RangeColumns.${name}"`).length - 1

test('the middle, most of the range and all of it are three shapes, and a column without one of them has none drawn', () => {
  const html = draw([column('2026'), column('2027', { middle: null }), column('2028', { inner: null, outer: null })])
  assert.deepEqual(['middle', 'inner', 'outer', 'met', 'across', 'rule'].map((name) => marks(html, name)), [2, 2, 2, 0, 0, 0])
  assert.deepEqual([...html.matchAll(/data-look="(\w+)"/g)].map((match) => match[1]), ['measure', 'band', 'ink'])
  assert.ok(!/NaN|Infinity/.test(html))
})

/** The values written in a drawing, with where each is. */
const written = (html) => [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" class="RangeColumns\.value">([^<]*)</g)].map((match) => [match[3], Number(match[1]), Number(match[2])])
const middles = (html) => [...html.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="4"/g)].map((match) => ({ left: Number(match[1]), right: Number(match[1]) + Number(match[3]), y: Number(match[2]) + 2 }))

test('a value stands beside its middle, never at the end of its range', () => {
  for (const width of [900, 296, 246]) {
    const years = ['2026', '2027', '2028', '2029'].map((key, place) => column(key, { middle: [4.1, 4.2, 4.2, 4.2][place], inner: { low: 4, high: 4.4 }, outer: { low: 3.8, high: 4.6 } })), html = draw([...years, column('longer', { label: 'Longer run', apart: true })], {}, width), values = written(html), bars = middles(html)
    assert.equal(values.length, 5, String(width))
    values.forEach(([, x, y], place) => { assert.ok(Math.abs(y - 4 - bars[place].y) <= 8, `${width}: ${y} by ${bars[place].y}`); assert.ok(x > bars[place].right || x < bars[place].left, String(width)) })
  }
})

test('a scale of percent spans a point at least, and one of prices what it has', () => {
  const near = (unit) => draw([2.1, 2.3, 2].map((middle, place) => column(`${2023 + place}`, { middle, inner: null, outer: null })), { unit })
  const spread = (html) => { const all = middles(html).map(({ y }) => y); return Math.max(...all) - Math.min(...all) }
  assert.ok(spread(near(UNIT)) < 100 && spread(near({ kind: 'rate', currency: 'USD' })) > 200, `${spread(near(UNIT))}`)
})

test('each mark stands at its figure on the scale', () => {
  for (const width of [900, 260]) {
    const columns = [column('2025', { middle: null, inner: null, outer: null, met: 4.125 }), column('2026', { middle: 3.1, inner: { low: 2.4, high: 3.6 }, outer: { low: 1.2, high: 5.3 } }), column('2027', { middle: 2.2, inner: { low: 1.9, high: 2.9 }, outer: { low: 0.7, high: 4.4 } })]
    const html = draw(columns, {}, width), at = scale(html), bars = middles(html), said = columns.slice(1)
    const boxes = [...html.matchAll(/y="([\d.]+)" width="[\d.]+" height="([\d.]+)" rx="2" class="RangeColumns\.inner"/g)].map((match) => [Number(match[1]), Number(match[1]) + Number(match[2])])
    const lines = [...html.matchAll(/<path d="M[-\d.]+ ([\d.]+)H[\d.]+M0 ([\d.]+)V([\d.]+)M[-\d.]+ ([\d.]+)H[\d.]+" class="RangeColumns\.outer"/g)].map((match) => match.slice(1).map(Number))
    assert.deepEqual([bars.length, boxes.length, lines.length], [2, 2, 2])
    said.forEach(({ middle, inner, outer }, place) => {
      near(bars[place].y, at(middle), 'middle')
      near(boxes[place][0], at(inner.high), 'inner high'); near(boxes[place][1], at(inner.low), 'inner low')
      const [top, from, to, low] = lines[place]
      for (const [is, should, what] of [[top, outer.high, 'upper end'], [from, outer.high, 'line from'], [to, outer.low, 'line to'], [low, outer.low, 'lower end']]) near(is, at(should), what)
    })
    near(diamonds(html)[0], at(4.125), 'what followed')
    // The line between the middles goes through them.
    const [, line] = /<path d="([^"]*)" class="RangeColumns\.between"/.exec(html)
    ;[...line.matchAll(/[ML][\d.]+[ ,]([\d.]+)/g)].forEach((match, place) => near(Number(match[1]), at(said[place].middle), 'line'))
    const across = draw(said, { across: 4.375 }, width), [, y1, y2] = /y1="([\d.]+)" y2="([\d.]+)" class="RangeColumns\.across"/.exec(across)
    near(Number(y1), scale(across)(4.375), 'across'); near(Number(y2), scale(across)(4.375), 'across')
  }
})

test('the table has each figure in its own column', () => {
  opened = true
  try {
    const html = draw([column('2026', { inner: { low: 2.4, high: 3.6 }, outer: { low: 1.2, high: 5.3 }, note: 'Corrected by its source since' })], { across: 4.375 })
    assert.deepEqual(tableOf(html, 'Qa'), [{ Year: '2026 Corrected by its source since', Median: '3.0%', 'Central range': '2.4% to 3.6%', 'Lowest to highest': '1.2% to 5.3%', 'What followed': '4.375%' }])
  } finally { opened = false }
})

test('no line runs to a column of no date, which stands behind a rule', () => {
  const html = draw([column('2026'), column('2027'), column('longer', { label: 'Longer run', apart: true })]), [, line] = /<path d="([^"]*)" class="RangeColumns\.between"/.exec(html)
  assert.equal(line.split('L').length, 2)
  assert.equal(marks(html, 'rule'), 1)
})

test('what came true is a line through all columns or a mark in its own, and is spoken with each', () => {
  const across = draw([column('Dec 2025'), column('Mar 2026')], { across: 4.375 }), met = draw([column('2025', { middle: null, inner: null, outer: null, met: 4.375 }), column('2026')])
  assert.deepEqual([marks(across, 'across'), marks(across, 'met'), marks(met, 'across'), marks(met, 'met')], [1, 0, 0, 1])
  assert.match(across, /aria-valuetext="Mar 2026: Median 3\.0%, Central range 2\.5% to 3\.5%, Lowest to highest 1\.0% to 5\.0%, What followed 4\.375%"/)
})

test('on a phone every year of a path has its name and its value, and fourteen editions keep their columns', () => {
  const years = ['2025', '2026', '2027', '2028', '2029'].map((key) => column(key)), path = draw([...years, column('longer', { label: 'Longer run', apart: true })], {}, 260)
  for (const name of ['2025', '2026', '2027', '2028', '2029', 'Longer', 'run']) assert.ok(path.includes(`>${name}</text>`), name)
  assert.equal(marks(path, 'value'), 6)
  const editions = draw(Array.from({ length: 14 }, (_, index) => column(`e${index}`, { label: `Dec ${2010 + index}` })), {}, 260), places = [...editions.matchAll(/<g transform="translate\(([\d.]+) 0\)"/g)].map((match) => Number(match[1]))
  assert.deepEqual([places.length, marks(editions, 'middle'), marks(editions, 'value')], [14, 14, 0])
  assert.ok(places.every((place, index) => index === 0 || place - places[index - 1] >= 14))
  assert.ok(editions.includes('>2010</text>') && editions.includes('>2023</text>'))
  // Of a path by meeting the first day, the last one and the longer run have their names.
  const days = ['Jan 27, 2027', 'Mar 17, 2027', 'Apr 28, 2027', 'Jun 9, 2027', 'Jul 28, 2027'].map((key) => column(key)), byDay = draw([...days, column('longer', { label: 'Longer run', apart: true })], {}, 262)
  for (const name of ['Jan 27', 'Jul 28', '2027', 'Longer', 'run']) assert.ok(byDay.includes(`>${name}</text>`), name)
})

test('a value keeps its sign unless every one has room without it', () => {
  // Eight steep columns on a phone: one has room without its sign, and stands for none of the others.
  const steep = draw([4.0, 4.3, 4.4, 4.5, 4.5, 4.5, 4.4, 4.2].map((middle, index) => column(`e${index}`, { label: `Dec ${2010 + index}`, middle, inner: { low: middle - 0.5, high: middle + 0.4 }, outer: null })), {}, 260)
  const values = [...steep.matchAll(/RangeColumns\.value"[^>]*>([^<]+)</g)].map((match) => match[1])
  assert.deepEqual(values.filter((value) => !value.endsWith('%')), [])
})

test('a path is joined to what followed only right before it', () => {
  const at = (date, value) => ({ date, value }), path = (after) => ({ key: `p${after}`, label: 'Newest edition', asOf: '2026-10', points: [at('2027', 4), at('2028', 5)], ...(after === undefined ? {} : { after }) })
  const drawn = (after) => /ExpectedPath\.expected"[^>]*><path d="([^"]*)"/.exec(renderToStaticMarkup(React.createElement(ExpectedPath, { ariaLabel: 'Qa', unit: UNIT, data: { actual: { label: 'What followed', points: [at('2024', 2), at('2025', 3)] }, expected: [path(after)] } })))[1]
  const points = (d) => d.match(/[ML]/g).length
  assert.deepEqual([points(drawn(null)), points(drawn('2025')), points(drawn('2020')), points(drawn(undefined))], [2, 3, 2, 3])
  // One figure alone makes no line, and has its dot.
  const alone = (points) => renderToStaticMarkup(React.createElement(ExpectedPath, { ariaLabel: 'Qa', unit: UNIT, data: { actual: { label: 'What followed', points }, expected: [path(null)] } })).includes('data-only')
  assert.deepEqual([alone([at('2025', 3)]), alone([at('2024', 2), at('2025', 3)])], [true, false])
})

test('the last known rate holds to the first meeting after it whose rate is not known, and stops there', () => {
  const at = (date, value) => ({ date, value }), known = [at('2026-09-16', 3.625), at('2026-10-28', 3.875)], unknown = ['2026-12-09', '2027-01-27'], newest = (...points) => ({ key: 'n', label: 'Newest edition', asOf: '2026-10', after: '2026-10-28', points })
  const drawn = (width, points, more) => {
    size = width
    try {
      const html = renderToStaticMarkup(React.createElement(ExpectedPath, { ariaLabel: 'Qa', unit: UNIT, stepped: true, data: { actual: { label: 'What followed', points, ...more }, expected: more.expected ?? [] } }))
      const lines = [...html.matchAll(/<path d="([^"]*)" class="ExpectedPath\.actual"/g)].map((match) => match[1]), divide = Number(/<line x1="([\d.]+)"[^>]*class="ExpectedPath\.divide"/.exec(html)[1])
      const ahead = /<rect x="([\d.]+)"[^>]*? width="([\d.]+)"[^>]*class="ExpectedPath\.ahead"/.exec(html), dated = />([^<]+)<\/text>/.exec(html.slice(html.indexOf('ExpectedPath.label')))[1]
      return { html, lines, end: Number(lines.at(-1).match(/H([\d.]+)V[\d.]+$/)?.[1]), divide, ahead: ahead.slice(1).map(Number), dated }
    } finally { size = 900 }
  }
  for (const width of [900, 300]) for (const expected of [undefined, [newest(at('2026-12-09', 4))], [newest(at('2026-12-09', 4), at('2027-01-27', 4), at('2027-03-17', 4.25))]]) {
    const { html, lines, end, divide, ahead, dated } = drawn(width, known, { unknown, expected }), why = `${width}, ${expected?.[0].points.length ?? 0}`
    assert.equal(lines.length, 1, why)
    // The rate of October is a line up to December, and what is expected begins there.
    assert.ok(Math.abs(end - divide) < 0.1 && Math.abs(ahead[0] - divide) < 0.1 && end > Number(lines[0].match(/H([\d.]+)V/)[1]) + 5, `${why}: ${lines[0]}, ${divide}`)
    assert.ok(end <= width - 40, why)
    assert.equal(dated, 'Dec 9, 2026', why)
    // At rest the chart is read where the last rate is known.
    assert.match(html, /aria-valuetext="Oct 28, 2026: What followed 3\.875%/, why)
    assert.ok(!html.includes('data-only'), why)
  }
  // Its table has a row for each meeting whose rate is not known, in its place, and never the rate from before it.
  opened = true
  try {
    const rows = tableOf(drawn(900, [...known, at('2027-03-17', 4)], { unknown: ['2026-12-09', '2027-01-27'] }).html, 'Qa').filter((row) => row.Source === 'What followed')
    assert.deepEqual(rows.map((row) => [row.Date, row.Value]), [['Mar 17, 2027', '4.0%'], ['Jan 27, 2027', 'Not known'], ['Dec 9, 2026', 'Not known'], ['Oct 28, 2026', '3.875%'], ['Sep 16, 2026', '3.625%']])
  } finally { opened = false }
  // One rate alone is a line too. With none unknown after it, it ends on its own day.
  assert.match(drawn(300, known.slice(1), { unknown }).lines[0], /^M[\d. ]+H/)
  assert.equal(drawn(900, known, { unknown: ['2026-10-01'], expected: [newest(at('2026-12-09', 4))] }).dated, 'Oct 28, 2026')
})

test('a survey that begins two years after the last figure has no line to it, on the page too', async () => {
  const came = answer('central-bank:qa-reserve').settled.data, [rate] = came.forecasts, before = await bank('qa-reserve', ready(came))
  // The newest edition says nothing of this year.
  const later = { ...rate, targets: rate.targets.map((one) => (one.period === '2026' ? { ...one, said: one.said.filter(({ edition }) => edition !== '2026-12') } : one)) }
  const after = await bank('qa-reserve', ready({ ...came, forecasts: [later] })), points = (html) => /ExpectedPath\.expected"[^>]*><path d="([^"]*)"/.exec(html)[1].match(/[ML]/g).length
  assert.deepEqual([points(before), points(after)], [5, 3])
})

test('a mean is written with one decimal in the drawing and whole in its table', () => {
  const more = { drawnUnit: { ...UNIT, most: 1 } }
  opened = true
  try {
    const html = draw([column('2025', { middle: null, inner: null, outer: null, met: 3.375 }), column('2026', { middle: 2.991, inner: null, outer: null })], more)
    assert.deepEqual(written(html).map(([value]) => value), ['3.375%', '3.0%'])
    assert.match(html, /aria-valuetext="[^"]*Median 3\.0%/)
    assert.equal(tableOf(html, 'Qa')[1].Median, '2.991%')
  } finally { opened = false }
})

test('paths with nothing that happened are read on their own dates', () => {
  const line = (key, asOf, dates) => ({ key, label: 'Edition', asOf, points: dates.map((date, index) => ({ date, value: 2 + index })) })
  const html = renderToStaticMarkup(React.createElement(ExpectedPath, { ariaLabel: 'Qa', unit: UNIT, data: { actual: { label: 'What followed', points: [] }, expected: [line('b', '2024-12', ['2024', '2025'])], earlier: [line('a', '2022-12', ['2022', '2023'])] } }))
  assert.match(html, /aria-valuemax="3"/)
  assert.match(html, /aria-valuetext="2022: Edition 2\.0%"/)
  assert.ok(!/NaN|Infinity|What followed/.test(html))
  // No date parts what happened from what was expected.
  assert.ok(!/>Expected<|ExpectedPath\.(divide|ahead)/.test(html))
})

/* ---------- How likely each range of the rate is ---------- */

const { readProbabilities } = load('lib/instruments/probabilities-reader.ts')
const chancesOf = (id) => readProbabilities(structuredClone(instrumentProbabilitiesFixture(`/v1/instruments/${id}/probabilities`).body), id)
/** The tab with these chances, in front of the forecasts of a bank that has them, or of one that has none. */
async function withChances(came, slug = 'qa-reserve', view) { likely = came; try { return await bank(slug, slug === 'qa-limit' ? LIMITED : answer(`central-bank:${slug}`), view) } finally { likely = ready(null) } }
const LIMITED = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
const block = (html) => html.slice(html.indexOf('data-research-chapter="outcomes"'))
const rowsOf = (html) => [...html.matchAll(/<li class="RankedBars\.item"[^>]*>(.*?)<\/li>/g)].map((match) => textOf(match[1]).trim())

test('the chances of the nearest date to come: the largest said, each range with its own, today\'s rate marked and what moved', async () => {
  const html = block(await withChances(ready(chancesOf('central-bank:qa-odds')))), text = textOf(html)
  assert.match(text, /^[^A-Z]*Rate probabilities Average answer of dealers and investors, survey of October 2026 Date Oct 28, 2026 End of 2026 End of 2027 Longer run/)
  assert.match(html, /<span>Date<\/span><select[^>]*>.*<option value="[^"]*" selected="">End of 2026<\/option>/)
  assert.ok(!html.includes('role="radio"'), 'the dates are a list')
  assert.match(text, /61% chance of a policy rate of 1\.26% to 1\.50% at the end of 2026 Survey of September 2026/)
  assert.deepEqual(rowsOf(html), ['1.76% or more 1% in September 2026 1%', '1.51% to 1.75% 17% in September 2026 19%', '1.26% to 1.50% Policy rate, 1.50% on Dec 21, 2026 · 21% in September 2026 61%', '1.01% to 1.25% 57% in September 2026 17%', '0.76% to 1.00% 4% in September 2026 1%', '0.51% to 0.75% 0% in September 2026 0%', '0.50% or less 0% in September 2026 0%'])
  assert.equal(html.split('data-current="true"').length - 1, 1)
  // A mark for what each was, zero among them, and no row left out on a phone.
  assert.equal(html.split('data-before=""').length - 1, 7)
  assert.ok(!/data-late="/.test(html) && !html.includes('Show all'))
  assert.ok(!/100%|market|99%|101%/i.test(text.replace(/\d+% in /g, '')), text)
  // Its credit stands once, at the foot, with the pages of the source.
  assert.equal(text.split('Qa Exchange Office').length - 1, 1)
  assert.match(html, /<a href="https:\/\/example\.com\/qa-terms"[^>]*>Licence<\/a>/)
  assert.match(text, /Rate probabilities · © \d{4} Qa Exchange Office/)
})

test('without a rate, an edition before or a path, the chances stand by themselves', async () => {
  const html = await withChances(ready(chancesOf('central-bank:qa-odds-first')), 'qa-once'), text = textOf(block(html))
  assert.deepEqual(waiting(html), PLACES.slice(0, 4))
  assert.match(text, /32% chance each of a policy rate of −0\.24% to 0\.00% and −0\.49% to −0\.25% at the end of 2027/)
  assert.ok(!block(html).includes('data-current') && !block(html).includes('data-before'))
  assert.doesNotMatch(block(html), /<select|role="radio"/, 'one date is no choice')
  assert.match(text, /14\.25% .* 4\.5% /)
})

test('a newer survey that is not whole is said in one line, and what is known of an edition under the rows', async () => {
  const text = textOf(block(await withChances(ready(chancesOf('central-bank:qa-odds-newer')))))
  assert.equal(text.split('The survey of December 2026 is not complete here yet.').length - 1, 1)
  assert.match(text, /Published Nov 5, 2026\. Corrected by its source since\./)
})

test('the place of the chances waits as it did for everything else, and a limit is said once', async () => {
  assert.deepEqual(waiting(await withChances(ready(null))), STILL)
  const limited = await withChances(LIMITED, 'qa-limit')
  assert.equal(limited.split('in about 4 minutes').length - 1, 1)
  assert.equal((await withChances(LIMITED)).split('in about 4 minutes').length - 1, 1)
  const day = await withChances(settled({ state: 'unkept', day: '2026-11-01' }), 'qa-reserve', { known: '2026-11-01' })
  assert.match(textOf(block(day)), /Nov 1, 2026/)
})
