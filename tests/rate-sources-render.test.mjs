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

test('a year over two sources says so in its reading and in the table', () => {
  const Columns = load('components/charts/Columns.tsx').default, items = [2024, 2025, 2026].map((year) => ({ key: `${year}`, label: `${year}`, values: [4, 2], total: 6, ...(year === 2026 ? { said: 'with exchange rates from two sources', open: 'to Dec 18' } : {}) }))
  const drawn = html(Columns, { ariaLabel: 'Years', unit: { kind: 'percent', decimals: 1 }, series: ['Own', 'Exchange rate'], items, totalLabel: 'Return' })
  assert.match(drawn, /aria-valuetext="2026, to Dec 18, with exchange rates from two sources: /)
  assert.deepEqual(table.map(({ cells }) => /two sources/.test(cells[0])), [false, false, true])
})
