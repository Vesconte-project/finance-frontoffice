import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { renderToReadableStream } from 'react-dom/server.edge'
import { instrumentCompaniesFixture } from '../e2e/fixtures/instrument-companies.mjs'

/* What companies say they depend on, drawn: the list of a country's foreign companies, and one company's own block. */

const packages = createRequire(import.meta.url), loaded = new Map()
/** What the page of a company asks, set by its test. */
const ASKED = {}
const STANDINS = {
  '@/lib/instruments/dependence-source': { companyDependencies: (ticker) => ASKED.depends(ticker) },
  '@/lib/instruments/events-source': { inHand: (answer) => answer },
  '@/lib/stock-research': { getStockResearchData: (ticker) => ASKED.research(ticker) },
  '@/lib/display-currency-server': { resolveDisplayCurrency: async () => null },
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
const read = load('lib/instruments/dependence-reader.ts'), { ForeignCompaniesBlock: Foreign, SellersBlock: Sellers, DebtChapter: Debt } = load('components/instruments/pages/companies.tsx'), DependsOn = load('components/stocks/WhatItDependsOn.tsx').default
const sent = (at) => { const url = new URL(`/v1/instruments/${at}`, 'https://x.test'); return structuredClone(instrumentCompaniesFixture(url.pathname, url.searchParams).body) }
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim()
const WAITING = React.createElement('p', null, 'The whole block waits.')
const foreign = (id, change = () => {}) => { const body = sent(`${id}/companies?home=elsewhere`); change(body); return renderToStaticMarkup(React.createElement(Foreign, { name: body.instrument.name, page: '/x', answer: null, here: { state: 'ready', data: read.readCompanies(body, id) }, waiting: WAITING })) }
const naming = (id, change = () => {}) => { const body = sent(`${id}/companies`); change(body); return { state: 'ready', data: read.readCompanies(body, id) } }
const ready = (data) => ({ state: 'ready', data })
const sellers = (came) => renderToStaticMarkup(React.createElement(Sellers, { name: 'Qa oil', page: '/x', came }))
const debt = (here, answer = null) => renderToStaticMarkup(React.createElement(Debt, { answer, here, money: 'euros' }))
const headsOf = (html) => [...between(html, '<thead', '</thead>').matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(([, head]) => textOf(head))
const depends = (id, change = () => {}) => { const body = sent(`${id}/dependencies`); change(body); return company({ state: 'ready', data: read.readDependencies(body, id) }, body.instrument.name) }
const company = (here, name = 'Qa Company') => renderToStaticMarkup(React.createElement(DependsOn, { ticker: 'QAX', name, answer: null, here, waiting: WAITING }))
const between = (html, start, end) => { const from = html.indexOf(start); assert.ok(from >= 0, start); return html.slice(from, html.indexOf(end, from)) }
const rowsOf = (html) => [...between(html, '<tbody', '</tbody>').matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, row]) => row)
const bars = (html) => [...html.matchAll(/<li class="item"[^>]*>(.*?)<\/li>/g)].map(([, row]) => row)

test('one list: each share has its bar in its row, all on one scale, and a row without one has none', () => {
  const html = foreign('country:qa-north'), rows = rowsOf(html), widths = rows.map((row) => row.match(/data-bar="" aria-hidden="true"><i style="width:([\d.]+)%"/)?.[1])
  assert.equal(bars(html).length, 0, 'no second list')
  assert.equal(Number(widths[0]), 100)
  assert.ok(Math.abs(Number(widths[5]) - (30.2 / 62.3) * 100) < 0.01)
  assert.deepEqual(widths.slice(-6), Array(6).fill(undefined))
  assert.equal(html.split('Includes Qa Harbour, a special region').length, 2, 'a note is written once')
  const none = foreign('country:qa-south', (body) => { for (const { amounts: [one] } of body.measures[0].companies) one.share = null; body.measures[0].companies.sort((a, b) => a.company.name.localeCompare(b.company.name)) })
  assert.ok(rowsOf(none).length === 6 && !none.includes('data-bar'))
})

test('every row of the list has its own amount, its note, and its document', () => {
  const rows = rowsOf(foreign('country:qa-north'))
  assert.equal(rows.length, 184)
  for (const row of rows) assert.match(row, /<a href="https:\/\/www\.sec\.gov\/[^"]+" target="_blank" rel="noreferrer"/)
  const row = (name) => rows.find((one) => one.includes(name))
  assert.match(textOf(row('Qa Phones Inc.')), /Includes Qa Harbour and Qa Strait.*15\.5%.*\$64\.38B.*Sep 2025 ↗ , 10-K of Qa Phones Inc\. \(opens in a new tab\)$/)
  assert.match(textOf(row('Quality Assurance')), /\$412M One of 3 amounts/)
  assert.match(textOf(row('Qa Lithography')), /€10\.2B/)
  assert.match(textOf(row('Qa Brewers')), /\$1\.84B Also given as €1\.61B/)
  assert.match(textOf(row('Qa Memory')), /^Qa Memory Corp\. A newer report could not be read/)
  assert.match(textOf(row('Qa Ferries')), /Port calls only/)
})

test('a company without a share is last, by name, and says so where the share would be', () => {
  const html = foreign('country:qa-north'), last = rowsOf(html).slice(-6)
  for (const row of last) assert.match(row, /data-reason="No share"/)
  assert.deepEqual(last.map((row) => /Qa [A-Z]\w+/.exec(textOf(row))[0]), ['Qa Agricultural', 'Qa Brewers', 'Qa Ferries', 'Qa Glass', 'Qa Rail', 'Qa Seeds'])
  assert.doesNotMatch(between(html, '<thead', '</thead>').match(/<th[^>]*>(?:(?!<\/th>).)*Sales counted there/)[0], /<button/, 'amounts in several units have no order')
})

test('whose reports they are is said once', () => {
  const text = textOf(foreign('country:qa-north'))
  assert.equal(text.match(/companies on this site that file accounts in the US/g).length, 1)
  assert.equal(foreign('country:qa-north').match(/Each company decides where a sale counts/g).length, 1)
})

test('one table lists companies on every kind of page, each in its own words', () => {
  const oil = sellers(naming('commodity:qa-oil')), euro = debt(naming('currency:qa-mark'))
  assert.deepEqual(headsOf(foreign('country:qa-north')), ['Company', 'Share of sales', 'Sales counted there', 'Sector', 'Based in', 'Year to'])
  assert.deepEqual(headsOf(oil), ['Company', 'Share of sales', 'Amount sold', 'Sector', 'Based in', 'Year to'])
  assert.deepEqual(headsOf(euro), ['Company', 'Share of debt', 'Amount owed', 'Sector', 'Based in', 'Year to'])
  assert.match(oil, /<table[^>]*aria-label="Qa oil sellers"/)
  assert.match(euro, /<table[^>]*aria-label="Company debt in euros"/)
  assert.match(textOf(oil), /^Qa oil sellers Share of each company’s sales/)
  assert.match(textOf(euro), /^Company debt in euros Share of the debt each company splits by currency/)
  assert.doesNotMatch(textOf(oil), /country|counted there|earn/i)
  assert.match(rowsOf(oil)[1], /<small>Includes natural gas liquids and what it sells for its partners<\/small>/)
  assert.match(textOf(rowsOf(euro)[0]), /Carried at \$15\.47B Also given as €500M at face value, one of 3 amounts/)
})

test('the companies that sell a commodity open on a few rows, and a failure is said', () => {
  const late = (html) => rowsOf(html).length - (html.match(/data-late="always"/g) ?? []).length
  assert.equal(late(sellers(naming('commodity:qa-oil'))), 10)
  assert.match(textOf(sellers({ state: 'failed' })), /Qa oil sellers didn’t load/)
})

test('sellers in hand are drawn in one go, also when they failed', () => {
  // `<!--$` opens a boundary, which the browser may fill later than what stands under it.
  const drawn = (came) => renderToString(React.createElement(Sellers, { name: 'Qa oil', page: '/x', came }))
  for (const came of [naming('commodity:qa-oil'), { state: 'failed' }, { state: 'limit', wait: 'in about 4 minutes', signedIn: false }]) assert.doesNotMatch(drawn(came), /<!--\$/, came.state)
  const Answered = load('components/instruments/Answered.tsx').default, limit = { state: 'limit', wait: 'in about 4 minutes', signedIn: false }
  assert.match(renderToString(React.createElement(Answered, { answer: limit, first: Object.assign(Promise.resolve(limit), { settled: limit }), name: 'x', ticker: 'x', page: '/x' }, () => null)), /<!--\$/)
})

test('an answer without companies draws no debt chapter, and breaks nothing', async () => {
  // A boundary hides what throws inside it from a static drawing, so the errors are asked for.
  for (const here of [ready(null), { state: 'failed' }, { state: 'limit', wait: 'in about 4 minutes', signedIn: false }]) {
    const errors = [], stream = await renderToReadableStream(React.createElement(Debt, { answer: null, here, money: 'euros' }), { onError: (error) => { errors.push(error.message) } })
    await stream.allReady
    assert.deepEqual([errors, textOf(await new Response(stream).text()).trim()], [[], ''], here.state)
  }
})

test('a company has a bar for each share, on all of its sales', () => {
  const html = depends('QAQ'), rows = bars(html)
  assert.match(textOf(rows[1]), /^Qa North \$64\.38B · Includes Qa Harbour and Qa Strait 15\.5%$/)
  assert.match(rows[0], /--size:42\.86%/)
  assert.ok(rows[1].includes('href="/countries/qa-north"') && !rows[2].includes('<a '))
  assert.match(textOf(rows[2]), /\$28\.7B, one of 2 amounts/)
  assert.match(textOf(rows[3]), /€910M No share$/)
  assert.ok(!rows[3].includes('class="bar"'))
  assert.match(textOf(html), /The company decides where a sale counts, for example where the customer is or where it produces\. Other places in the report are not listed\. Some of its figures could not be read\./)
  assert.match(textOf(html), /Year to Sep 2025 ↗ , 10-K of Qa Fifteen Years of Quarters Inc\. \(opens in a new tab\) Split of profit By its own categories Split of debt No other currency found/)
  assert.doesNotMatch(textOf(html), /in USD|dollars/i, 'nothing says that all of it is in one currency')
})

test('a debt is said in the unit it is carried in, not in its currency', () => {
  const [euro, , peso] = bars(depends('QAL')).map(textOf)
  assert.equal(euro, 'Euro Carried at $15.47B, also given as €500M at face value, one of 3 amounts 35.2%')
  assert.match(peso, /^Qa peso .*750M.* at face value No share$/)
  assert.match(textOf(depends('QAL')), /Split of sales Could not be read Split of profit None found/)
})

test('a debt in the currency of the report itself is no dependence, and a split of it is said to be one', () => {
  assert.match(textOf(depends('QAL')), /Debt owed in USD, the currency of its report, is not listed\./)
  assert.doesNotMatch(textOf(depends('QAL', (body) => { body.report.reportingCurrency = null })), /is not listed/)
  const own = textOf(depends('QAS', (body) => { body.measures[2].state = 'stated_otherwise' }))
  assert.match(own, /Split of debt By its own categories/)
  assert.match(textOf(depends('QAS', (body) => { body.measures[0].state = 'stated_otherwise' })), /Split of sales By its own categories/)
})

test('a profit is called what the company measures, not a name of its own', () => {
  const html = textOf(depends('QAQ', (body) => { body.measures[1] = { ...body.measures[0], measure: 'operating_profit' } }))
  assert.match(html, /Profit Share of profit, as the company measures it/)
  assert.doesNotMatch(html, /operating/i)
})

test('a report that says nothing, one that was refused and one nobody read are three things', () => {
  const silent = textOf(depends('QAS')), refused = depends('QAF'), never = textOf(depends('QAHIST'))
  assert.match(silent, /Report Year to Sep 2025.*Split of sales None found Split of profit None found Split of debt None found/)
  assert.match(textOf(refused), /Annual report Last report Could not be read Filed Mar 3, 2026/)
  assert.ok(refused.includes('https://www.sec.gov/Archives/edgar/data/qa/refused.htm'))
  assert.match(never, /Annual report Report Not read Being built/)
  assert.doesNotMatch(never, /None found|Could not/)
  assert.doesNotMatch(silent, /disclosed/, 'what was looked for under the usual names and not found may be there')
  const old = depends('QARECOVER')
  assert.match(textOf(old), /Annual report Last readable report Too old to use Year to Jun 2014 ↗ , 10-K of Qa Recovering Co\. \(opens in a new tab\) Newer report Could not be read Filed Mar 3, 2026/)
  assert.doesNotMatch(textOf(old), /Not read|Split of/)
  assert.match(textOf(depends('QAGX')), /Newer report Could not be read Filed Mar 3, 2026/)
})

test('suppliers, energy and customers still wait, in words of their own', () => {
  for (const id of ['QAQ', 'QAS', 'QAF', 'QAHIST', 'QARECOVER']) assert.match(textOf(depends(id)), /Being built Its main suppliers, its exposure to energy and the concentration of its customers are being added\.$/, id)
})

test('without an answer each block is what it is today, and a failure offers to try again', () => {
  assert.equal(textOf(company({ state: 'ready', data: null })), 'What it depends on The whole block waits.')
  assert.equal(textOf(company(null)), 'What it depends on The whole block waits.')
  assert.match(textOf(company({ state: 'failed' })), /What it depends on didn’t load.*(Try again|Retry|Reload)/i)
  const none = renderToStaticMarkup(React.createElement(Foreign, { name: 'Qa', page: '/x', answer: null, here: { state: 'ready', data: null }, waiting: WAITING }))
  assert.equal(textOf(none), 'The whole block waits.')
})

test('until figures come, and when they do not, a block is laid out over the place that waits', () => {
  const late = Promise.resolve(), place = (html) => assert.match(html, /<div class="root"><div class="place" aria-hidden="true"><p>The whole block waits\.<\/p><\/div><section/)
  late.settled = { state: 'failed' }
  place(renderToStaticMarkup(React.createElement(Foreign, { name: 'Qa', page: '/x', answer: late, here: null, waiting: WAITING })))
  place(renderToStaticMarkup(React.createElement(DependsOn, { ticker: 'QAX', name: 'Qa', answer: late, here: null, waiting: WAITING })))
  assert.ok(!depends('QAQ').includes('class="place"') && !foreign('country:qa-north').includes('class="place"'))
})

/* ---- The page of a company asks ---- */

test('a company page asks at once for what the company depends on, and a fund draws none of it', async () => {
  const steps = [], answer = Promise.resolve({ state: 'ready', data: null })
  const { default: Page } = load('app/(app)/stocks/[ticker]/business/page.tsx')
  for (const [kind, has] of [['company', true], ['fund', false]]) {
    steps.length = 0
    Object.assign(ASKED, {
      depends: (ticker) => { steps.push(`depends ${ticker}`); return answer },
      research: async () => { steps.push('research'); await 0; steps.push('research came'); return { kind } },
    })
    const element = await Page({ params: Promise.resolve({ ticker: 'qaq' }), searchParams: Promise.resolve({}) })
    assert.deepEqual(steps, ['depends QAQ', 'research', 'research came'], kind)
    assert.equal(element.props.data.kind, kind)
    assert.equal(element.props.dependsOn?.answer, has ? answer : undefined, kind)
  }
})
