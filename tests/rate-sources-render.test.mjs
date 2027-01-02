import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentRateBreaksFixture, TURNED } from '../e2e/fixtures/instrument-rate-breaks.mjs'

/* An exchange rate from another source since a day, as the charts draw it: the mark of a new way of counting, one sentence, and a line that goes on. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** The rows of the table that was drawn last, which a page builds once it is opened. */
let table = []
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/components/charts/ChartContainer': { default: ({ children }) => children({ width: 900, height: 320 }) },
  '@/components/charts/ChartTable': { default: ({ rows }) => { table = rows(); return null } },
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

const html = (Part, props) => renderToStaticMarkup(React.createElement(Part, props)), textOf = (markup) => markup.replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const marks = (markup) => markup.match(/data-apart=""/g)?.length ?? 0, NOTE = 'Exchange rate from another source since Sep 16, 2026.'
const sent = (at, query) => structuredClone(instrumentRateBreaksFixture(`/v1/instruments/${at}`, new URLSearchParams(query)).body)
/** The same answer as a backend sends it that has no such field. */
const without = (body) => JSON.parse(JSON.stringify(body, (key, value) => (key === 'rateBreaks' || key === 'acrossRateSources' ? undefined : value)))
const Hero = load('components/instruments/InstrumentHero.tsx').default, { readMarketStudy } = load('lib/instruments/market-reader.ts')
const hero = (body) => { const { chapter } = readMarketStudy(body, 'crypto:qa-two-rates', { kind: 'crypto', money: 'EUR' }); return html(Hero, { id: 'study', label: 'Price', view: chapter.view, context: chapter.context }) }
const lineOf = (markup) => [...markup.matchAll(/<path d="([^"]*)" class="InstrumentHero\.line" data-line="measure"/g)].map(([, d]) => d)

test('the first chapter marks the day once, says it once, and its line is the one it was', () => {
  const body = sent('crypto:qa-two-rates/study', 'currency=EUR'), drawn = hero(body), plain = hero(without(body))
  assert.deepEqual([marks(drawn), textOf(drawn).split(NOTE).length - 1], [1, 1])
  assert.match(drawn, /<ul[^>]*aria-label="Exchange rate"/)
  assert.deepEqual([marks(plain), /another source|two sources|aria-label="Exchange rate"/.test(plain)], [0, false])
  assert.ok(lineOf(drawn).length && lineOf(drawn).every((d) => d.split('M').length === 2), 'in one piece')
  assert.match(textOf(drawn), /with exchange rates from two sources/)
})

test('who hears the chart is told of the day too', () => {
  const heard = (rateBreaks) => /aria-valuetext="([^"]*)"/.exec(html(Hero, { id: 'study', label: 'Price', level: true, view: { unit: { kind: 'percent', decimals: 1 }, measures: [], ranges: [{ key: 'All', from: '2026-09-14', changes: [] }], series: [{ key: 'one', label: 'One', points: ['2026-09-14', '2026-09-15', TURNED].map((date, at) => ({ date, value: 10 + at })), ...(rateBreaks ? { rateBreaks } : {}) }] } }))[1]
  assert.deepEqual([heard([TURNED]), heard()], ['Sep 16, 2026: 12.0%, exchange rate from another source', 'Sep 16, 2026: 12.0%'])
})

test('a day before the range that is drawn is neither marked nor said', () => {
  const body = sent('crypto:qa-two-rates/study', 'currency=EUR')
  body.ranges = body.ranges.filter(({ key }) => key === '1M')
  const drawn = hero(body)
  assert.deepEqual([marks(drawn), /another source|two sources/.test(drawn)], [0, false])
})

test('a new way of counting and another rate stand in one list, each with its own words', () => {
  const { RecountNotes } = load('components/charts/Recounted.tsx'), counted = [{ key: 'one', from: ['2024-05-02'] }], list = (props) => html(RecountNotes, props)
  assert.equal(textOf(list({ lines: counted, rates: [TURNED] })).trim().replace(/\s+/g, ' '), `Counted in another way since May 2, 2024. ${NOTE}`)
  assert.match(list({ lines: counted, rates: [TURNED] }), /aria-label="Way of counting"/)
  assert.equal(list({ lines: counted }), list({ lines: counted, rates: [] }))
  assert.equal(list({ lines: [{ key: 'one', from: [] }] }), '')
})

test('the day keeps its own point where the line is evened, so that it can be read', () => {
  const day = (at) => new Date(Date.UTC(2026, 0, 1 + at)).toISOString().slice(0, 10)
  // By the week, then by the day: most of those days are left out, and the highest is not among them.
  const points = [...Array.from({ length: 30 }, (_, at) => ({ date: day(at * 7), value: 10 + at })), ...Array.from({ length: 12 }, (_, at) => ({ date: day(204 + at), value: 20 + at / 10 }))]
  const drawn = (rateBreaks) => lineOf(html(Hero, { id: 'study', label: 'Price', level: true, view: { unit: { kind: 'percent', decimals: 1 }, measures: [], ranges: [{ key: 'All', from: day(0), changes: [] }], series: [{ key: 'one', label: 'One', points, ...(rateBreaks ? { rateBreaks } : {}) }] } }))[0].split('L').length
  assert.equal(drawn([day(206)]), drawn() + 1)
})

test('where a return came from says it once, under the parts', () => {
  const { ReturnPartsBlock } = load('components/instruments/blocks/return-parts.tsx'), { partsOfCountry } = load('lib/instruments/return-parts.ts'), { readCountryMarket } = load('lib/instruments/country-market-reader.ts')
  const drawn = (body) => { const here = partsOfCountry({ state: 'ready', data: readCountryMarket(body, 'country:qa-two-rates', 'USD') }); return textOf(html(ReturnPartsBlock, { title: 'Return by source', name: 'Qa', page: '/', first: here, answer: here, here, rate: true, waiting: null })) }
  const body = sent('country:qa-two-rates/study', 'line=market&currency=USD')
  assert.equal(drawn(body).split('Exchange rates from two sources.').length, 2)
  assert.doesNotMatch(drawn(without(body)), /two sources/)
})

test('a country on the map keeps the name of its colour, and says the rest after it', () => {
  const CountryMap = load('components/instruments/country/CountryMap.tsx').default
  const bubble = (key, more) => ({ key, name: key, code: 'QQQ', region: 'Europe', longitude: 0, latitude: 50, sizes: { size: [1] }, shades: { '1Y': [4] }, ...more })
  const view = { years: ['2026-12-24'], regions: ['Europe'], sizes: [{ key: 'size', label: 'Size', unit: { kind: 'count' }, most: 1, totals: [2] }], shades: [{ key: '1Y', label: '1Y', name: 'Change in 1 year', unit: { kind: 'percent' }, signed: true, steps: [[0, 'down', 'Below 0'], [Infinity, 'up', 'Above 0']], note: 'Colour' }], bubbles: [bubble('One', { acrossRates: ['1M', '1Y'] }), bubble('Other', { acrossRates: ['1M'] })] }
  const said = [...html(CountryMap, { view }).matchAll(/data-country="[^"]*"[^>]*aria-label="([^"]*)"/g)].map(([, words]) => words)
  assert.deepEqual(said, ['One: Size 1, Change in 1 year +4.0%, with exchange rates from two sources', 'Other: Size 1, Change in 1 year +4.0%'])
  assert.deepEqual([...table.map(({ cells }) => cells[2])], ['+4.0%, with exchange rates from two sources', '+4.0%'])
})

test('a year over two sources says so in its reading and in the table', () => {
  const Columns = load('components/charts/Columns.tsx').default, items = [2024, 2025, 2026].map((year) => ({ key: `${year}`, label: `${year}`, values: [4, 2], total: 6, ...(year === 2026 ? { said: 'with exchange rates from two sources', open: 'to Dec 18' } : {}) }))
  const drawn = html(Columns, { ariaLabel: 'Years', unit: { kind: 'percent', decimals: 1 }, series: ['Own', 'Exchange rate'], items, totalLabel: 'Return' })
  assert.match(drawn, /aria-valuetext="2026, to Dec 18, with exchange rates from two sources: /)
  assert.deepEqual(table.map(({ cells }) => /two sources/.test(cells[0])), [false, false, true])
})
