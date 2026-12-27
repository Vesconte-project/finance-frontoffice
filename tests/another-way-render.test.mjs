import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentBreaksFixture } from '../e2e/fixtures/instrument-breaks.mjs'
import { instrumentCountriesFixture } from '../e2e/fixtures/instrument-countries.mjs'

/* Figures counted in another way, as every kind of page draws them: a line that stops and starts again, one sentence, and no figure across it. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/components/charts/ChartContainer': { default: ({ children }) => children({ width: 900, height: 320 }) },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/dynamic': { default: () => () => null },
  'next/navigation': { usePathname: () => '/', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams(address) },
}
let address = ''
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

const ready = (data) => ({ settled: { state: 'ready', data } }), html = (Part, props) => renderToStaticMarkup(React.createElement(Part, props))
const textOf = (markup) => markup.replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const sent = (at, query = '') => structuredClone(instrumentBreaksFixture(`/v1/instruments/${at}`, new URLSearchParams(query)).body)
const marks = (markup) => markup.match(/data-apart=""/g)?.length ?? 0
/** The pieces of each line of a chart. */
const pieces = (markup, name) => [...markup.matchAll(new RegExp(`<path[^>]*class="${name}"[^>]*>`, 'g'))].map(([path]) => /d="([^"]*)"/.exec(path)[1].split('M').length - 1)
const SeriesChart = load('components/charts/SeriesChart.tsx').default, Hero = load('components/instruments/InstrumentHero.tsx').default
const PERCENT = { kind: 'percent', decimals: 1 }, year = (first, last, step = 1) => Array.from({ length: last - first + 1 }, (_, at) => ({ date: String(first + at), value: 10 + at * step }))
const series = (key, breaks, points = year(2000, 2025)) => ({ key, label: key, points, ...(breaks ? { breaks } : {}) })
const chart = (list, props = {}) => html(SeriesChart, { ariaLabel: 'Two lines', unit: PERCENT, series: list, ...props })
const hero = (view) => html(Hero, { id: 'study', label: 'Rate', view: { unit: PERCENT, measures: [], ranges: [{ key: 'All', from: '2000', changes: [] }], ...view }, level: true })

test('two lines on one chart each stop at their own period, and neither is a gap', () => {
  const two = chart([series('Shops', ['2010']), series('Market', ['2018'])])
  // Each piece is a path of its own.
  assert.deepEqual([pieces(two, 'SeriesChart.line'), marks(two)], [[1, 1, 1, 1], 2])
  assert.match(textOf(two), /Shops: counted in another way since 2010\. Market: counted in another way since 2018\./)
  assert.doesNotMatch(two, /data-series-gap|Missing dates|Not published/)
  // Alone it needs no name, and the same period of two lines is one mark.
  assert.match(textOf(chart([series('Shops', ['2010'])])), /Counted in another way since 2010\./)
  assert.equal(marks(chart([series('Shops', ['2010']), series('Market', ['2010'])])), 1)
})

test('a chart without another way of counting has no word and no mark of it', () => {
  for (const drawn of [chart([series('Shops')]), chart([series('Shops', [])]), chart([series('Shops', ['2000'])]), hero({ series: [series('Shops')] })]) {
    assert.equal(marks(drawn), 0)
    assert.doesNotMatch(drawn, /another way/i)
  }
})

test('only a period that the range shows is said', () => {
  const ranges = [{ key: '5Y', from: '2020', changes: [] }, { key: 'All', from: '2000', changes: [] }], over = (defaultRange) => chart([series('Shops', ['2010'])], { ranges, defaultRange })
  assert.deepEqual([marks(over('5Y')), marks(over('All'))], [0, 1])
  assert.doesNotMatch(over('5Y'), /another way/i)
})

test('a line that ended with its way of counting is drawn up to it, and rests on its last figure', () => {
  const ended = chart([series('Shops', ['2026'])])
  assert.deepEqual([pieces(ended, 'SeriesChart.line'), marks(ended)], [[1], 1])
  assert.match(ended, /aria-valuetext="[^"]*2025: 35/)
})

test('the first chapter stops its line and that of the reading under it, and says each', () => {
  const drawn = hero({ series: [series('Rate', ['2012'])], measures: [{ key: 'left', label: 'After inflation', name: 'Rate after inflation', unit: PERCENT, points: year(2000, 2025), breaks: ['2019'] }] }), text = textOf(drawn)
  assert.equal(marks(drawn), 2)
  const cuts = [...drawn.matchAll(/<path d="([^"]*)" class="InstrumentHero\.line"( data-line="under")?/g)].map(([, d, under]) => [under ? 'under' : 'over', d.split('M').length - 1])
  assert.deepEqual(Object.entries(Object.groupBy(cuts, ([where]) => where)).map(([where, all]) => [where, all.reduce((sum, [, count]) => sum + count, 0)]).sort(), [['over', 2], ['under', 2]])
  assert.match(text, /Counted in another way since 2012\. After inflation: counted in another way since 2019\./)
  // Without a place it has no usual range and no dot among the others.
  assert.doesNotMatch(drawn, /InstrumentHero\.usual"|--now/)
})

test('a range over a new way of counting has no change, and says the value as it stands', () => {
  const { readCurrencyStudy } = load('lib/instruments/currency-reader.ts'), { chapter } = readCurrencyStudy(sent('currency:qa-anew/study', 'currency=USD'), 'currency:qa-anew', { code: 'QAA', money: 'USD' })
  const drawn = (range) => { address = `range=${range}`; return html(Hero, { id: 'study', label: 'Qa anew', view: chapter.view, context: chapter.context, defaultRange: range }) }
  const long = drawn('5Y'), short = drawn('1Y')
  address = ''
  assert.match(textOf(short).slice(0, 400), /[+−]\d+\.\d+%/)
  assert.doesNotMatch(textOf(long).slice(0, 400), /[+−]\d|0\.0+%/)
  assert.match(textOf(long).slice(0, 400), /0\.95/)
})

test('an indicator, a country and a commodity with no figure for it say so in the place of the chart', () => {
  const { readIndicatorStudy } = load('lib/instruments/indicator-reader.ts'), { Overview } = load('components/instruments/pages/indicator-tabs.tsx')
  const nothing = ready({ rows: [], next: null, unit: PERCENT, sources: [] }), study = ready(readIndicatorStudy(sent('macro:qa-anew-only/study'), 'macro:qa-anew-only'))
  const page = textOf(html(Overview, { name: 'Qa Anew', label: 'Inflation rate', page: '/', here: '/', option: 'today', study, releases: nothing, countries: ready(null), links: ready({ links: [] }), tab: false }))
  assert.match(page, /Inflation rate.*Counted in another way since Mar 2026/)
  const { InflationPartBlock } = load('components/instruments/pages/consumer-prices.tsx')
  const part = textOf(html(InflationPartBlock, { name: 'Qa anew', came: { state: 'ready', data: { recounted: ['2025-12'], sources: [] } }, waiting: 'WAITS' }))
  assert.match(part, /Counted in another way since Dec 2025/)
  for (const text of [page, part]) assert.doesNotMatch(text, /Being built|WAITS|Not reported|No figure for/)
})

test('a country without a figure is the last of its list, with its reason, and the others stay', () => {
  const { readIndicatorCountries } = load('lib/instruments/indicator-reader.ts'), CountriesOf = load('components/instruments/economy/CountriesOf.tsx').default
  const id = 'macro:qa-anew-lands', drawn = html(CountriesOf, readIndicatorCountries(instrumentBreaksFixture('/v1/instruments/values', new URLSearchParams(`instrument=${id}&every=month&from=2000-01-01`)).body, id))
  const rows = [...drawn.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, row]) => textOf(row)).slice(1), at = rows.findIndex((row) => /Counted in another way/.test(row))
  assert.equal(rows.length, 6)
  assert.ok(at >= 4, `${at} of ${rows.length}`)
  assert.equal(rows.filter((row) => /Ended/.test(row)).length, 1)
  assert.ok(rows.slice(0, 4).every((row) => /\d\.\d%/.test(row)))
})

test('the table of countries stops a small line at the year, and says it of the figure', () => {
  const { readCountriesTable } = load('lib/instruments/country-reader.ts'), Table = load('components/instruments/country/CountryTable.tsx').default
  const draw = (change) => { const body = structuredClone(instrumentCountriesFixture('/v1/instruments/values', new URLSearchParams('kind=country&figures=growth,inflation&every=year&from=2000-01-01')).body); change(body.rows.find((row) => row.instrument === 'country:qa-north' && row.figure === 'growth')); return html(Table, { view: readCountriesTable(body, 'Economy'), set: 'Economy', onSet() {} }) }
  const row = (drawn) => /<tr[^>]*>(?:(?!<\/tr>).)*Qa North.*?<\/tr>/.exec(drawn)[0], small = (drawn) => pieces(drawn, 'MiniLine.line')[0]
  const plain = row(draw(() => {})), anew = row(draw((one) => { one.breaks = ['2021-01-01'] }))
  assert.equal(small(anew), small(plain) + 1)
  assert.match(textOf(anew), /, counted in another way since 2021/)
  assert.doesNotMatch(textOf(plain), /another way/)
  // With no figure left it says why, and not that nobody has one.
  assert.match(row(draw((one) => { Object.assign(one, { breaks: ['2021-01-01'], newest: null, values: one.values.map(() => null) }) })), /Counted in another way/)
})
