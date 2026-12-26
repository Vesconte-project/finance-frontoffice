import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentCompaniesFixture } from '../e2e/fixtures/instrument-companies.mjs'

/* What companies say they depend on, drawn: the list of a country's foreign companies, and one company's own block. */

const packages = createRequire(import.meta.url), loaded = new Map()
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/navigation': { usePathname: () => '/', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
}
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null
    if (STANDINS[name]) return { __esModule: true, ...STANDINS[name] }
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : String(key)) })
    if (base.endsWith('.json')) return JSON.parse(readFileSync(base, 'utf8'))
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}
const read = load('lib/instruments/dependence-reader.ts'), Foreign = load('components/instruments/pages/foreign-companies.tsx').default, DependsOn = load('components/stocks/WhatItDependsOn.tsx').default
const sent = (at) => { const url = new URL(`/v1/instruments/${at}`, 'https://x.test'); return structuredClone(instrumentCompaniesFixture(url.pathname, url.searchParams).body) }
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
const WAITING = React.createElement('p', null, 'The whole block waits.')
const foreign = (id, change = () => {}) => { const body = sent(`${id}/companies?home=elsewhere`); change(body); return renderToStaticMarkup(React.createElement(Foreign, { name: body.instrument.name, page: '/x', foreign: null, here: { state: 'ready', data: read.readForeignCompanies(body, id) }, waiting: WAITING })) }
const depends = (id, change = () => {}) => { const body = sent(`${id}/dependencies`); change(body); return company({ state: 'ready', data: read.readDependencies(body, id) }, body.instrument.name) }
const company = (here, name = 'Qa Company') => renderToStaticMarkup(React.createElement(DependsOn, { ticker: 'QAX', name, answer: null, here, waiting: WAITING }))
const between = (html, start, end) => { const from = html.indexOf(start); assert.ok(from >= 0, start); return html.slice(from, html.indexOf(end, from)) }
const rowsOf = (html) => [...between(html, '<tbody', '</tbody>').matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, row]) => row)
const bars = (html) => [...html.matchAll(/<li class="item"[^>]*>(.*?)<\/li>/g)].map(([, row]) => row)

test('the picture is the seven largest shares, and only shares have a bar', () => {
  const html = foreign('country:qa-north'), drawn = bars(html)
  assert.equal(drawn.length, 7)
  assert.ok(drawn.every((row) => row.includes('class="bar"')))
  assert.match(textOf(drawn[0]), /^Qa Casino Resorts Corp\. US · Consumer Cyclical · Includes Qa Harbour, a special region 62\.3%$/)
  assert.match(textOf(drawn[4]), /Year to Aug 2024/)
  assert.doesNotMatch(textOf(drawn[1]), /Year to/, 'the common year is said once')
  const none = foreign('country:qa-south', (body) => { for (const { amounts: [one] } of body.measures[0].companies) one.share = null; body.measures[0].companies.sort((a, b) => a.company.name.localeCompare(b.company.name)) })
  assert.equal(bars(none).length, 0)
  assert.equal(rowsOf(none).length, 6)
})

test('every row of the list has its own amount, its note, and its document', () => {
  const rows = rowsOf(foreign('country:qa-north'))
  assert.equal(rows.length, 184)
  for (const row of rows) assert.match(row, /<a href="https:\/\/www\.sec\.gov\/[^"]+" target="_blank" rel="noreferrer"/)
  const row = (name) => rows.find((one) => one.includes(name))
  assert.match(textOf(row('Qa Phones Inc.')), /Includes Qa Harbour and Qa Strait.*15\.5%.*\$64\.38B.*Sep 2025 ↗ , 10-K of Qa Phones Inc\. \(opens in a new tab\)$/)
  assert.match(textOf(row('Quality Assurance')), /\$412M Largest of 3 amounts/)
  assert.match(textOf(row('Qa Lithography')), /€10\.2B/)
  assert.match(textOf(row('Qa Brewers')), /\$1\.84B Also given as €1\.61B/)
  assert.match(textOf(row('Qa Ferries')), /Port calls only/)
})

test('a company without a share is last, by name, and says so where the share would be', () => {
  const html = foreign('country:qa-north'), last = rowsOf(html).slice(-6)
  for (const row of last) assert.match(row, /data-reason="No share"/)
  assert.deepEqual(last.map((row) => /Qa [A-Z]\w+/.exec(textOf(row))[0]), ['Qa Agricultural', 'Qa Brewers', 'Qa Ferries', 'Qa Glass', 'Qa Rail', 'Qa Seeds'])
  assert.doesNotMatch(between(html, '<thead', '</thead>').match(/<th[^>]*>(?:(?!<\/th>).)*Sales in Qa North/)[0], /<button/, 'amounts in several units have no order')
})

test('whose reports they are is said once', () => {
  const text = textOf(foreign('country:qa-north'))
  assert.equal(text.match(/companies on this site that file accounts in the US/g).length, 1)
  assert.equal(foreign('country:qa-north').match(/Each company decides which country a sale counts in/g).length, 1)
})

test('a company has a bar for each share, on all of its sales', () => {
  const html = depends('QAQ'), rows = bars(html)
  assert.match(textOf(rows[1]), /^Qa North \$64\.38B · Includes Qa Harbour and Qa Strait 15\.5%$/)
  assert.match(rows[0], /--size:42\.86%/)
  assert.ok(rows[1].includes('href="/countries/qa-north"') && !rows[2].includes('<a '))
  assert.match(textOf(rows[2]), /\$28\.7B, largest of 2 amounts/)
  assert.match(textOf(rows[3]), /€910M No share$/)
  assert.ok(!rows[3].includes('class="bar"'))
  assert.match(textOf(html), /The company decides which country a sale counts in\. Some of its figures could not be read\./)
  assert.match(textOf(html), /Year to Sep 2025 ↗ , 10-K of Qa Fifteen Years of Quarters Inc\. \(opens in a new tab\) Split of operating profit By its own segments or regions Split of debt Not disclosed/)
})

test('a debt is said in the unit it is carried in, not in its currency', () => {
  const [euro, , peso] = bars(depends('QAL')).map(textOf)
  assert.equal(euro, 'Euro Carried at $15.47B, also given as €500M at face value, largest of 3 amounts 35.2%')
  assert.match(peso, /^Qa peso .*750M.* at face value No share$/)
  assert.match(textOf(depends('QAL')), /Split of sales Could not be read Split of operating profit Not disclosed/)
})

test('a debt in the currency of the report itself is no dependence, and is never said to be undisclosed', () => {
  assert.match(textOf(depends('QAL')), /Debt owed in USD, the currency of its report, is not listed\./)
  assert.doesNotMatch(textOf(depends('QAL', (body) => { body.report.reportingCurrency = null })), /is not listed/)
  const own = textOf(depends('QAS', (body) => { body.measures[2].state = 'stated_otherwise' }))
  assert.match(own, /Split of debt By its own loans and notes/)
  assert.match(textOf(depends('QAS', (body) => { body.measures[0].state = 'stated_otherwise' })), /Split of sales By its own segments or regions/)
})

test('a report that says nothing, one that was refused and one nobody read are three things', () => {
  const silent = textOf(depends('QAS')), refused = depends('QAF'), never = textOf(depends('QAHIST'))
  assert.match(silent, /Report Year to Sep 2025.*Split of sales Not disclosed Split of operating profit Not disclosed Split of debt Not disclosed/)
  assert.match(textOf(refused), /Annual report Last report Could not be read Filed Mar 3, 2026/)
  assert.ok(refused.includes('https://www.sec.gov/Archives/edgar/data/qa/refused.htm'))
  assert.match(never, /Annual report Report Not read Being built/)
  assert.doesNotMatch(never, /disclosed|Could not/)
  assert.match(textOf(depends('QAGX')), /Newer report Could not be read Filed Mar 3, 2026/)
})

test('suppliers, energy and customers still wait, in words of their own', () => {
  for (const id of ['QAQ', 'QAS', 'QAF', 'QAHIST']) assert.match(textOf(depends(id)), /Being built Its main suppliers, its exposure to energy and the concentration of its customers are being added\.$/, id)
})

test('without an answer each block is what it is today, and a failure offers to try again', () => {
  assert.equal(textOf(company({ state: 'ready', data: null })), 'What it depends on The whole block waits.')
  assert.equal(textOf(company(null)), 'What it depends on The whole block waits.')
  assert.match(textOf(company({ state: 'failed' })), /What it depends on didn’t load.*(Try again|Retry|Reload)/i)
  const none = renderToStaticMarkup(React.createElement(Foreign, { name: 'Qa', page: '/x', foreign: null, here: { state: 'ready', data: null }, waiting: WAITING }))
  assert.equal(textOf(none), 'The whole block waits.')
})
