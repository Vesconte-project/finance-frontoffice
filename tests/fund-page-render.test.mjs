import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentFundFixture } from '../e2e/fixtures/instrument-funds.mjs'

/* The tabs of a fund, drawn as the page draws them, from the answers of a backend and in each way one can fail. */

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
  '@/components/instruments/Related': { default: ({ label, connections }) => React.createElement('section', null, `${label} ${connections.length}`) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/dynamic': { default: () => () => null },
  'next/navigation': { usePathname: () => '/stocks/QAFLC', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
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

const { Exposure, Holdings, Income, Overview } = load('components/instruments/pages/fund-tabs.tsx')
const read = load('lib/instruments/fund-reader.ts')
const { SIMILAR } = load('tests/fixtures/fund-tabs.ts')
const answer = (id, end) => instrumentFundFixture(`/v1/instruments/${id}/${end}`).body
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), REFUSED = settled({ state: 'refused' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
const draw = (Tab, props) => renderToStaticMarkup(React.createElement(Tab, props))
/** Apostrophes and marks as a reader sees them, without the markup. */
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())

const today = '2026-12-19'
const overviewOf = (id, other = {}) => ({ code: id, page: `/stocks/${id}`, study: ready(read.readStudy(answer(id, 'study'), id, false)), inside: ready({ map: read.readMembers(answer(id, 'members'), id, today).map, next: null }), related: ready(read.readRelated(answer(id, 'related'), id, false)), ...other })
const holdingsOf = (id, other = {}) => ({ code: id, page: `/stocks/${id}`, holdings: ready(read.readMembers(answer(id, 'members'), id, today).holdings), through: ready(read.readThrough(answer(id, 'members/history'), id)), overlap: ready(read.readOverlap(answer(id, 'overlap'), id)), ...other })

test('a real fund draws the blocks it has figures for, and no empty one', () => {
  const overview = draw(Overview, overviewOf('QAFLC'))
  assert.deepEqual(headings(overview), ['Growth', 'Holdings'])
  assert.match(textOf(overview), /Related funds/)
  assert.doesNotMatch(textOf(overview), /Return breakdown|Cost and size|soon/i)
  const holdings = draw(Holdings, holdingsOf('QAFLC'))
  assert.deepEqual(headings(holdings), ['Largest holdings', 'Concentration', 'All holdings', 'Fund overlap'])
  assert.doesNotMatch(textOf(holdings), /Valuation|Yield/)
  // The day, the filing it comes from, and what the list leaves out.
  assert.match(textOf(holdings), /As of Sep 30, 2026 , from the fund’s filing \. Not shown: 2 contracts, 1 of them to exchange currencies\. The filing gives no size in US dollars for 1\./)
  assert.match(holdings, /href="https:\/\/example\.com\/QAFLC\/2026-09-30"/)
  assert.match(textOf(holdings), /1,230 in all/)
})

test('a fund of bonds starts with the years they fall due, and says when no fund is near it', () => {
  const text = textOf(draw(Holdings, holdingsOf('QAFLB')))
  assert.match(text, /Bond maturities/)
  assert.match(text, /None of the 60 other funds compared shares 5% or more with QAFLB\./)
  assert.doesNotMatch(text, /Not shown/)
})

test('a block that did not come says so in its own place, and the others are drawn', () => {
  const page = draw(Overview, overviewOf('QAFLC', { inside: FAILED }))
  assert.deepEqual(headings(page), ['Growth', 'Holdings'])
  assert.match(textOf(page), /Related funds 1\d/)
  assert.equal(textOf(page).match(/Try again/g).length, 1)
})

test('prices that may not be shown leave the holdings on the page', () => {
  const page = draw(Overview, overviewOf('QAFLC', { study: REFUSED, related: ready(null) }))
  assert.match(textOf(page), /Qa Company 1 /)
  assert.doesNotMatch(textOf(page), /Related funds/)
  assert.equal(textOf(page).match(/Try again/g).length, 1)
})

test('a reader over the limit is told once, with when it frees up', () => {
  for (const page of [draw(Overview, overviewOf('QAFLC', { study: LIMIT, inside: LIMIT, related: LIMIT })), draw(Holdings, holdingsOf('QAFLC', { holdings: LIMIT, through: LIMIT, overlap: LIMIT }))]) assert.equal(textOf(page).match(/in about 4 minutes/g).length, 1)
})

test('what stands under a list says what the list does not', () => {
  const ListNote = load('components/instruments/fund/ListNote.tsx').default, list = { date: '2026-09-30', source: 'the fund’s filing', url: null, old: false, contracts: null }
  const note = (props) => textOf(draw(ListNote, { list, ...props })).replace(/ (?=[.,])/g, '').trim(), start = 'As of Sep 30, 2026, from the fund’s filing.'
  const contracts = (given) => note({ contracts: true, list: { ...list, contracts: { exchange: 0, share: null, currency: 'US dollars', ...given } } }).slice(start.length + 1)
  assert.equal(note({}), start)
  assert.equal(note({ list: { ...list, old: true } }), 'No newer list than Sep 30, 2026, from the fund’s filing.')
  assert.equal(note({ countries: true }), `${start} Countries are those in the filing, not always where a company does business.`)
  assert.equal(note({ owed: 75 }), `${start} Not drawn: what the fund owes, 75.0% of its size.`)
  assert.equal(note({ smaller: 1331 }), `${start} 1,331 smaller issuers are drawn with the others.`)
  assert.equal(note({ smaller: 1 }), `${start} 1 smaller issuer is drawn with the others.`)
  assert.equal(contracts({ count: 28, exchange: 25, unsized: 3 }), 'Not shown: 28 contracts, 25 of them to exchange currencies. The filing gives no size in US dollars for 3.')
  assert.equal(contracts({ count: 1, unsized: 1 }), 'Not shown: 1 contract. The filing gives no size in US dollars for it.')
  assert.equal(contracts({ count: 4, exchange: 4, unsized: 4, currency: null }), 'Not shown: 4 contracts to exchange currencies. The filing gives no size for them.')
  assert.equal(contracts({ count: 3, share: 40, unsized: 0 }), 'Not shown: 3 contracts. Their size is 40.0% of the fund.')
})

test('a fund without prices says so where its growth stands, and one fund compared is one', () => {
  const text = textOf(draw(Overview, overviewOf('QAFMI')))
  assert.match(text, /Growth .*No prices for QAFMI/)
  assert.doesNotMatch(text, /Try again/)
  const one = draw(Holdings, holdingsOf('QAFLB', { overlap: ready({ data: null, compared: 1, floor: 5 }) }))
  assert.match(textOf(one), /The one other fund compared shares less than 5% with QAFLB\./)
})

test('the part that waits for figures still draws them', () => {
  const cost = textOf(draw(Overview, overviewOf('QAFLC', { similar: SIMILAR })))
  for (const words of ['Cost and size', 'Yearly cost', 'Qa World Leaders']) assert.ok(cost.includes(words), words)
})

const exposureOf = (id, other = {}) => ({ code: id, page: `/stocks/${id}`, river: ready(read.readMembers(answer(id, 'members'), id, today).river), moves: ready(read.readMoves(answer(id, 'exposure'), id)), ...other })
const incomeOf = (id) => ({ code: id, page: `/stocks/${id}`, income: ready(read.readIncome(answer(id, 'income'), id).income) })

test('exposure says how much of the fund has a sector, and draws only what is known', () => {
  const shares = draw(Exposure, exposureOf('QAFLC')), text = textOf(shares)
  assert.deepEqual(headings(shares), ['Exposure per $100', 'Correlation', 'Currency effect'])
  assert.match(text, /Sectors are known for \d\d\.\d% of the fund\. As of Sep 30, 2026 , from the fund’s filing \. Countries are those in the filing/)
  assert.match(text, /Weekly moves, with payouts, in US dollars/)
  assert.match(text, /2026 goes to Dec 18, 2026 \. Only the currency the fund trades in is counted/)
  // One country and no sector: the first block is what it moved with.
  assert.deepEqual(headings(draw(Exposure, exposureOf('QAFLB'))), ['Correlation', 'Currency effect'])
  assert.deepEqual(headings(draw(Exposure, exposureOf('QAFMI'))), ['Exposure per $100'])
  const few = exposureOf('QAFLC'), known = few.river.settled.data
  known.sectors = { share: 12, drawn: false }
  assert.match(textOf(draw(Exposure, few)), /Sectors are known for only 12\.0% of the fund, so they are left out\./)
  known.sectors = { share: 0.01, drawn: false }
  assert.match(textOf(draw(Exposure, few)), /Sectors are not known\. As of/)
})

test('income leads with the last whole year, and says how far the open one goes', () => {
  const page = draw(Income, incomeOf('QAFLC')), text = textOf(page)
  assert.deepEqual(headings(page), ['Payouts by year', 'Value and payouts'])
  assert.match(text, /\$2\.62 a share in 2025/)
  assert.match(text, /2026 goes to Dec 18, 2026 \. A payout counts on the first day the share trades without it\./)
  assert.match(text, /With payouts as cash \+/)
  assert.doesNotMatch(text, /Next payout|[Yy]ield|came from dividends/)
  assert.match(textOf(draw(Income, incomeOf('QAFLB'))), /Payouts of 2022 are not confirmed\./)
  assert.match(textOf(draw(Income, incomeOf('QAFOW'))), /No payouts of QAFOW are known\./)
})

test('both tabs say each way an answer can fail once, and keep what came', () => {
  for (const page of [draw(Exposure, exposureOf('QAFLC', { river: LIMIT, moves: LIMIT })), draw(Income, { ...incomeOf('QAFLC'), income: LIMIT })]) assert.equal(textOf(page).match(/in about 4 minutes/g).length, 1)
  for (const state of [FAILED, REFUSED]) {
    const exposure = draw(Exposure, exposureOf('QAFLC', { moves: state })), income = textOf(draw(Income, { ...incomeOf('QAFLC'), income: state }))
    assert.deepEqual(headings(exposure), ['Exposure per $100', 'Correlation'])
    for (const text of [textOf(exposure), income]) assert.equal(text.match(/Try again/g).length, 1)
  }
})
