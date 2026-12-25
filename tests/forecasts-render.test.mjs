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

/* The forecasts of an indicator and the rate path of a central bank, drawn as the pages draw them, from the answers of a backend and in each way one can fail. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
const settled = (value) => ({ settled: value })
let size = 900
const chart = ({ children }) => children({ width: size, height: 320 })
/** What the backend has at the address. */
let found = null, held = null, tab = false, late = false
const asked = []
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/forecasts-source': { instrumentForecasts: (id, on) => { asked.push([id, on]); return held }, hasForecasts: async () => tab },
  '@/lib/instruments/events-source': { instrumentEvents: () => null, inHand: async (answer) => (late ? null : answer?.settled ?? answer) },
  '@/lib/instruments/indicator-source': { findIndicator: async () => found, indicatorStudy: () => null, indicatorReleases: () => null, indicatorLinks: () => null, indicatorCountries: () => null },
  '@/lib/instruments/rates-source': { findBank: async () => found, bankStudy: () => null, bankMoves: () => null, bankRates: () => null },
  '@/lib/instruments/listed-page': { listedPage: async () => null },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/dynamic': { default: () => () => null },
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
  assert.deepEqual(headings(html), ['Qa Reserve Board: participants of the committee', 'Expected in Dec 2026', 'Expected over time', 'Qa Survey Office: survey of professional forecasters', 'Expected in Nov 2026', 'Expected over time'])
  assert.match(text, /participants of the committee Source: Qa Reserve Board, Summary of Projections\. Measure .*? Expected in Dec 2026 Unemployment rate, average of the fourth quarter/)
  assert.match(text, /survey of professional forecasters Source: Qa Survey of Forecasters/)
  assert.equal(waiting(html).length, 0)
  assert.match(text, /What followed: \d\.\d%, our average of the months, with an early estimate\./)
  const said = spoken(html)
  assert.deepEqual(Object.keys(said), ['Unemployment rate, average of the fourth quarter: edition of Dec 2026', 'Unemployment rate, average of the fourth quarter expected for 2025, by edition', 'Unemployment rate: edition of Nov 2026', 'Unemployment rate expected for Q4 2026, by edition'])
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
  assert.deepEqual(asked, [['central-bank:qa-reserve', '2010-01-01']])
  assert.equal(textOf(day).split('Jan 1, 2010').length - 1, 1)
})

/* ---------- The drawing ---------- */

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
  assert.ok(editions.includes('>Dec 2010</text>') && editions.includes('>Dec 2023</text>'))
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
