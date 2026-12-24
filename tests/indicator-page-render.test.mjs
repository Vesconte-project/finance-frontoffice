import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentIndicatorFixture } from '../e2e/fixtures/instrument-indicators.mjs'

/* The tabs of an indicator, drawn as the page draws them, from the answers of a backend and in each way one can fail. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** An answer that has come, for a server drawing in one pass. */
const settled = (value) => ({ settled: value })
const chart = ({ children }) => children({ width: 900, height: 320 })
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/dynamic': { default: () => () => null },
  'next/navigation': { usePathname: () => '/economy/qa-prices', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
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
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout }, { filename: file })
  return exports
}

const { Overview, Releases } = load('components/instruments/pages/indicator-tabs.tsx')
const read = load('lib/instruments/indicator-reader.ts')
const answer = (slug, end, on) => structuredClone(instrumentIndicatorFixture(`/v1/instruments/macro:${slug}/${end}`, new URLSearchParams(on ? { known_on: on } : {})).body)
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
const draw = (Tab, props) => renderToStaticMarkup(React.createElement(Tab, props))
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const rowsOf = (html) => [...html.matchAll(/<tr>(.*?)<\/tr>/g)].slice(1).map((match) => textOf(match[1]).trim())
const from = (slug, { on = null, ...other } = {}) => ({
  name: 'Qa', page: `/economy/${slug}`, option: on ?? 'today', tab: false,
  study: ready(read.readIndicatorStudy(answer(slug, 'study', on), `macro:${slug}`)), releases: ready(read.readIndicatorReleases(answer(slug, 'releases', on), `macro:${slug}`)), ...other,
})
/** The pieces of the first line: each starts with its own move. */
const pieces = (html) => [...html.matchAll(/<path d="([^"]*)" class="InstrumentHero\.line"/g)].map((match) => match[1].split('M').length - 1)

test('one release is read whole on the overview, beside the next one', () => {
  const html = draw(Overview, from('qa-prices')), text = textOf(html)
  assert.deepEqual(headings(html), ['Rate', 'Next release', 'Releases'])
  assert.match(text, /Jan 8, 2027 09:30, Lisbon time/)
  assert.match(text, /Month Dec 2026 Last figure \S+% Nov 2026/)
  assert.equal(rowsOf(html).length, 1)
  assert.match(rowsOf(html)[0], /^Nov 2026 Not recorded.* Dec 1, 2026 \S+% Full figures Dec 17, 2026$/)
  assert.ok(!text.includes('All releases'))
  assert.equal(text.split('Qa Statistics Office').length, 2, 'the source is said once')
})

test('the first chapter stands without readings: its own dates, and no empty card', () => {
  const html = draw(Overview, from('qa-prices'))
  assert.ok(!html.includes('Key readings'))
  assert.match(html, />2020<\/text>/)
  assert.match(textOf(draw(Overview, from('qa-gap'))), /Key readings Last 3 months/)
})

test('a month without a figure breaks the line, its shade and its reading', () => {
  const html = draw(Overview, from('qa-gap'))
  assert.deepEqual(pieces(html), [3, 3])
  // The last piece is one month alone, which still has a mark.
  assert.match(html, /class="InstrumentHero\.line"/)
  assert.match(html, /M[\d. ]+h0" class="InstrumentHero\.line"/)
  assert.deepEqual(pieces(draw(Overview, from('qa-prices'))), [1])
})

test('a gap after the last figure keeps its place, and the last figure is the one spoken', () => {
  const html = draw(Overview, from('qa-gap', { on: '2026-12-08' }))
  assert.match(html, /aria-valuetext="Sep 2026: /)
  const [, now, max] = /aria-valuemax="(\d+)" aria-valuenow="(\d+)"/.exec(html)
  assert.equal(Number(now) - Number(max), 1)
})

test('with a tab of their own, the overview keeps the last three and leads to it', () => {
  const html = draw(Overview, from('qa-year', { tab: true }))
  assert.deepEqual(headings(html), ['Rate', 'Next release', 'Latest releases'])
  assert.equal(rowsOf(html).length, 3)
  assert.match(html, /href="\/economy\/qa-year\/releases"/)
  assert.match(draw(Overview, from('qa-year', { tab: true, on: '2026-12-01' })), /href="\/economy\/qa-year\/releases\?known=2026-12-01"/)
})

test('the tab has every release, newest first, with both figures of a month', () => {
  const html = draw(Releases, from('qa-year')), rows = rowsOf(html)
  assert.equal(rows.length, 13)
  assert.match(rows[0], /^Nov 2026 \S+% Early estimate Dec 1, 2026 \S+% Full figures Dec 17, 2026$/)
  assert.match(rows[12], /^Nov 2025 /)
  assert.deepEqual(headings(html), ['Releases', 'Next release'])
})

test('on a past day the page says that day, and offers no date to save', () => {
  const html = draw(Releases, from('qa-year', { on: '2026-12-01' })), text = textOf(html)
  assert.match(text, /On Dec 1, 2026/)
  assert.match(rowsOf(html)[0], /Early estimate Dec 1, 2026 \S+% Early estimate$/)
  assert.match(text, /Dec 17, 2026 09:30, Lisbon time Full figures for Nov 2026 Last figure \S+% Nov 2026, early estimate/)
  assert.ok(!text.includes('Save date'))
  assert.match(textOf(draw(Releases, from('qa-year', { on: '2025-11-20' }))), /None of these releases was out on Nov 20, 2025/)
})

test('without a planned date the panel says so; without a calendar it is not there', () => {
  const list = (next) => ready({ ...read.readIndicatorReleases(answer('qa-prices', 'releases'), 'macro:qa-prices'), next })
  assert.match(textOf(draw(Overview, from('qa-prices', { releases: list('none') }))), /Next release No date yet Last figure \S+% Nov 2026/)
  assert.deepEqual(headings(draw(Overview, from('qa-prices', { releases: list(null) }))), ['Rate', 'Releases'])
})

test('two sources say which figure each is for, and one says nothing more', () => {
  assert.match(textOf(draw(Overview, from('qa-gap'))), /Rate · Source: Qa Statistics Office, table QA-1 .* Last 3 months · Source: Qa Statistics Office, table QA-2/)
  assert.ok(!textOf(draw(Overview, from('qa-prices'))).includes('·'))
})

test('a saved date is the hour of the release, wherever the reader is', () => {
  const file = decodeURIComponent(/href="data:text\/calendar;charset=utf-8,([^"]*)"/.exec(draw(Overview, from('qa-prices')))[1])
  assert.match(file, /\r\nDTSTART:20270108T093000Z\r\nSUMMARY:Qa: Dec 2026\r\n/)
})

test('each failure is said once, in words that fit an indicator', () => {
  const limit = textOf(draw(Overview, from('qa-prices', { study: LIMIT, releases: LIMIT })))
  assert.equal(limit.split('in about 4 minutes').length, 2)
  assert.match(limit, /More pages like this open/)
  const later = textOf(draw(Overview, from('qa-prices', { releases: LIMIT })))
  assert.match(later, /More pages like this open in about 4 minutes/)
  for (const text of [limit, later]) assert.ok(!/compan/i.test(text))
  const failed = textOf(draw(Overview, from('qa-prices', { study: FAILED })))
  assert.match(failed, /Qa didn’t load/)
  assert.match(failed, /Next release/)
  assert.match(textOf(draw(Overview, from('qa-prices', { releases: FAILED }))), /Releases didn’t load/)
})

test('no code of an answer reaches the page', () => {
  for (const slug of ['qa-prices', 'qa-year', 'qa-gap']) for (const Tab of [Overview, Releases]) assert.doesNotMatch(textOf(draw(Tab, from(slug))), /_|undefined|null|NaN|flash|macro:/, slug)
})
