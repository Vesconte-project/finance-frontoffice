import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { outcomeOf } from '../scripts/check-investor-pages.mjs'

/* The link to a company's own investor page on the Business tab, and the hand-kept list it comes from. */

const LIST = 'lib/investor-pages.json'
const read = (file) => readFileSync(file, 'utf8')
const { confirmed, pages } = JSON.parse(read(LIST))
const NAMES = new Map(JSON.parse(read('tests/fixtures/search-names.json')).filter(([kind]) => kind === 'company').map(([, symbol, , name]) => [symbol, name]))

/* ---- The list ---- */

/** Sites that are not the company's own, with the one listed company whose own site it is, if any. */
const NOT_ITS_OWN = {
  // Aggregators and news
  'yahoo.com': null, 'google.com': null, 'bing.com': null, 'msn.com': null, 'bloomberg.com': null, 'reuters.com': null, 'ft.com': null, 'wsj.com': null, 'cnbc.com': null, 'barrons.com': null,
  'marketwatch.com': null, 'investing.com': null, 'morningstar.com': null, 'seekingalpha.com': null, 'tipranks.com': null, 'marketbeat.com': null, 'marketscreener.com': null, 'zonebourse.com': null,
  'boursorama.com': null, 'stockanalysis.com': null, 'simplywall.st': null, 'finviz.com': null, 'zacks.com': null, 'fool.com': null, 'benzinga.com': null, 'macrotrends.net': null, 'gurufocus.com': null,
  'companiesmarketcap.com': null, 'tradingview.com': null, 'stocktwits.com': null, 'koyfin.com': null, 'alphaspread.com': null, 'quartr.com': null, 'annualreports.com': null, 'wikipedia.org': null, 'linkedin.com': null,
  'businesswire.com': null, 'prnewswire.com': null, 'globenewswire.com': null,
  // Bank research
  'jpmm.com': null, 'markets.jpmorgan.com': null, 'marquee.gs.com': null, 'publishing.gs.com': null, 'matrix.ms.com': null, 'globalmarkets.bnpparibas.com': null,
  // Exchanges
  'nasdaq.com': 'NDAQ', 'nyse.com': null, 'cboe.com': 'CBOE', 'cmegroup.com': 'CME', 'otcmarkets.com': null, 'tmx.com': null, 'euronext.com': null, 'borsaitaliana.it': null,
  'londonstockexchange.com': null, 'deutsche-boerse.com': 'DB1.DE', 'boerse-frankfurt.de': null, 'xetra.com': null, 'six-group.com': null, 'bolsasymercados.es': null, 'bolsamadrid.es': null,
  'wienerborse.at': null, 'gpw.pl': null, 'hkex.com.hk': null, 'hkexnews.hk': null, 'hkexgroup.com': '0388.HK', 'jpx.co.jp': null, 'krx.co.kr': null, 'twse.com.tw': null, 'sse.com.cn': null,
  'szse.cn': null, 'nseindia.com': null, 'bseindia.com': null, 'asx.com.au': null, 'b3.com.br': 'B3SA3.SA', 'saudiexchange.sa': null,
  // Regulators, besides every government host
  'europa.eu': null, 'cmvm.pt': null, 'cnmv.es': null, 'amf-france.org': null, 'bafin.de': null, 'consob.it': null, 'afm.nl': null, 'fsma.be': null, 'finma.ch': null, 'fca.org.uk': null,
  'finanstilsynet.dk': null, 'finanstilsynet.no': null, 'fi.se': null, 'sfc.hk': null, 'fss.or.kr': null,
}
const GOVERNMENT = /\.(gov|go|gob|gouv|gc)(\.[a-z]{2})?$/
const TRACKING = /(^|[^a-z])(utm|gclid|fbclid|msclkid|mc_?[ce]id|aff|affiliates?|ref|referr?er|campaigns?|click|redirect|track|tracker|tracking)([^a-z]|$)/i
const within = (host, site) => host === site || host.endsWith(`.${site}`)

/** What is wrong with one address, in words. */
function faultsOf(symbol, address) {
  const url = URL.canParse(address) ? new URL(address) : null
  if (!url || url.protocol !== 'https:') return ['not https']
  const { hostname: host, pathname } = url
  const owned = Object.entries(NOT_ITS_OWN).find(([site]) => within(host, site))
  return [
    !NAMES.has(symbol) && 'not a company of the site',
    /[?#]/.test(address) && 'a query or a fragment',
    /[;=]/.test(pathname) && 'a parameter in the path',
    (url.username || url.password || address.includes('@')) && 'user info',
    /^https:\/\/[^/]*:\d/i.test(address) && 'a port',
    !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(host) && 'no host name',
    url.href !== address && 'not written as a browser writes it',
    TRACKING.test(host + pathname) && 'a tracking word',
    ((owned && owned[1] !== symbol) || GOVERNMENT.test(host)) && 'not the company’s own site',
    (host.split('.').includes('research') || pathname.split('/').includes('research')) && 'research',
    /analyst/i.test(address) && 'analysts',
  ].filter(Boolean)
}

/** A name without its share class or its city: "Alphabet Inc. Class A" and "Alphabet Inc. Class C" are one company, and so are "Barclays PLC" and "Barclays PLC (London)". */
const companyOf = (symbol) => (NAMES.get(symbol) ?? symbol).replace(/ (Class [A-Z]|(Ordinary|Common|Preferred|Preference)( Shares| Stock)?|\((London|Hong Kong)\))$/i, '')

/** The addresses that two symbols have without being shares of one company. */
function sharedIn(list) {
  const first = new Map()
  return Object.entries(list).flatMap(([symbol, address]) => {
    const holder = first.get(address)
    if (holder === undefined) first.set(address, symbol)
    return holder === undefined || companyOf(holder) === companyOf(symbol) ? [] : [`${holder} and ${symbol}`]
  })
}

test('every address is the plain address of a company’s own site', () => {
  assert.deepEqual(Object.entries(pages).flatMap(([symbol, address]) => faultsOf(symbol, address).map((fault) => `${symbol} ${address}: ${fault}`)), [])
  assert.deepEqual(sharedIn(pages), [])
})

test('the list is sorted, has each symbol once, and says when it was last confirmed', () => {
  // From the text: a parsed object has already lost a symbol written twice.
  const written = [...read(LIST).matchAll(/^ {4}"([^"]+)": "/gm)].map((match) => match[1])
  assert.deepEqual(written, Object.keys(pages))
  assert.deepEqual(written, [...new Set(written)].sort())
  assert.ok(written.length > 0)
  assert.match(confirmed, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(new Date(confirmed).toISOString().slice(0, 10), confirmed)
  assert.ok(Date.parse(confirmed) <= Date.now(), 'confirmed on a day to come')
})

test('the rules refuse what does not belong in the list', () => {
  const refused = (symbol, address, fault) => assert.ok(faultsOf(symbol, address).includes(fault), `${address}: ${fault}, not ${faultsOf(symbol, address)}`)
  refused('AAPL', 'http://investor.apple.com/', 'not https')
  refused('AAPL', 'investor.apple.com', 'not https')
  refused('SPY', 'https://www.ssga.com/', 'not a company of the site')
  refused('AAPL', 'https://investor.apple.com/?', 'a query or a fragment')
  refused('AAPL', 'https://investor.apple.com/#top', 'a query or a fragment')
  refused('AAPL', 'https://investor.apple.com/home;id=1', 'a parameter in the path')
  refused('AAPL', 'https://me@investor.apple.com/', 'user info')
  refused('AAPL', 'https://investor.apple.com:443/', 'a port')
  refused('AAPL', 'https://127.0.0.1/', 'no host name')
  refused('AAPL', 'https://Investor.Apple.com', 'not written as a browser writes it')
  refused('AAPL', 'https://investor.apple.com/utm_source/', 'a tracking word')
  refused('AAPL', 'https://click.apple.com/', 'a tracking word')
  refused('AAPL', 'https://finance.yahoo.com/quote/AAPL', 'not the company’s own site')
  refused('AAPL', 'https://www.nasdaq.com/market-activity/stocks/aapl', 'not the company’s own site')
  refused('AAPL', 'https://www.sec.gov/edgar', 'not the company’s own site')
  refused('EDP.LS', 'https://www.cmvm.pt/', 'not the company’s own site')
  refused('AAPL', 'https://research.somebank.com/', 'research')
  refused('NVDA', 'https://investor.nvidia.com/Analyst-Coverage/', 'analysts')
  assert.deepEqual(faultsOf('NDAQ', 'https://ir.nasdaq.com/'), [], 'an exchange that is a listed company has its own page')
  assert.deepEqual(faultsOf('LRCX', 'https://investor.lamresearch.com/'), [])
  assert.deepEqual(sharedIn({ 'BRK.A': 'https://a.com/', 'BRK.B': 'https://a.com/', GOOG: 'https://b.com/', GOOGL: 'https://b.com/', 'VOW.DE': 'https://c.com/', 'VOW3.DE': 'https://c.com/', BCS: 'https://d.com/', 'BARC.L': 'https://d.com/', TM: 'https://e.com/', '7203.T': 'https://e.com/' }), [])
  assert.deepEqual(sharedIn({ 'EDP.LS': 'https://a.com/', 'EDPR.LS': 'https://a.com/' }), ['EDP.LS and EDPR.LS'])
})

test('only the server reads the list', () => {
  const sources = ['app', 'components', 'lib'].flatMap((folder) => readdirSync(folder, { recursive: true }).map((file) => path.join(folder, file)))
    .filter((file) => /\.(tsx?|mjs|js)$/.test(file))
  assert.deepEqual(sources.filter((file) => read(file).includes('investor-pages.json')), ['lib/investor-pages.ts'])
  assert.match(read('lib/investor-pages.ts'), /^import 'server-only'$/m)
})

/* ---- The line ---- */

const packages = createRequire(import.meta.url)
const loaded = new Map()
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(read(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    if (name === 'server-only') return {}
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : String(key)) })
    if (base.endsWith('.json')) return JSON.parse(read(base))
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL }, { filename: file })
  return exports
}
const Business = load('components/stocks/StockBusinessResearch.tsx').default
const draw = (ticker, { kind = 'equity', ...other } = {}) => renderToStaticMarkup(React.createElement(Business, { data: {
  ticker, kind, name: 'Qa Company', description: null, coverageLabel: 'Available',
  summary: { asset: { assetType: kind === 'fund' ? 'etf' : 'equity', exchange: 'NMS' }, latestFundamentals: [] },
  fundamentals: { aboutSource: null, aboutFetchedAt: null, holdings: [], sectorWeights: [], distributions: [], risk: [] },
  profileFacts: [{ label: 'Sector', value: 'Technology' }], identifiers: [{ label: 'ISIN', value: 'US0000000000' }], ...other,
} }))
const labels = (html) => [...html.matchAll(/<dt>(.*?)<\/dt>/g)].map((match) => match[1])
const LINE = (address) => `<div data-investor-page=""><dt>Investor relations</dt><dd><a href="${address}" target="_blank" rel="noreferrer">Company’s investor page<span aria-hidden="true">\u00a0↗</span><span class="sr-only"> (opens in a new tab)</span></a></dd></div></dl>`

test('a company on the list has the line, last in Company facts', () => {
  for (const [symbol, address] of Object.entries(pages)) assert.ok(draw(symbol).includes(LINE(address)), symbol)
  assert.deepEqual(labels(draw('AAPL')), ['Type', 'Exchange', 'Sector', 'ISIN', 'Investor relations'])
  assert.ok(draw(' edp.ls ').includes(LINE(pages['EDP.LS'])))
})

test('a company that is not on the list, and a fund, have no line', () => {
  for (const html of [draw('QAS'), draw('SPY', { kind: 'fund' }), draw('AAPL', { kind: 'fund' })]) {
    assert.doesNotMatch(html, /investor/i)
    assert.deepEqual(labels(html), ['Type', 'Exchange', 'Sector', 'ISIN'])
  }
})

test('the line follows the type when nothing else is reported, and a page is sent no other company’s address', () => {
  const html = draw('AAPL', { profileFacts: [], identifiers: [], summary: { asset: null, latestFundamentals: [] } })
  assert.match(html, />Company facts</)
  assert.deepEqual(labels(html), ['Type', 'Investor relations'])
  for (const [symbol, address] of Object.entries(pages)) assert.equal(html.includes(address), symbol === 'AAPL', symbol)
})

test('the line under the description names who wrote it, by the name in the answer', () => {
  const under = (fundamentals) => draw('QAS', { description: 'It makes things.', fundamentals: { aboutFetchedAt: '2026-10-30T23:55:00Z', holdings: [], sectorWeights: [], distributions: [], risk: [], ...fundamentals } }).match(/data-description-source="">(.*?)<\/p>/)?.[1]
  assert.equal(under({ aboutSource: 'yahoo_finance' }), 'Source: Yahoo Finance · retrieved Oct 30, 2026')
  assert.equal(under({ aboutSource: 'yahoo_finance', aboutSourceName: 'Yahoo Finance' }), 'Source: Yahoo Finance · retrieved Oct 30, 2026')
  assert.equal(under({ aboutSource: 'another_source', aboutSourceName: 'Another source' }), 'Source: Another source · retrieved Oct 30, 2026')
  assert.equal(under({ aboutSource: 'another_source', aboutSourceName: null }), undefined)
})

/* ---- The check run by hand ---- */

test('the check tells a refusal to robots from an address that is wrong', () => {
  const from = 'https://investor.example.com/'
  assert.equal(outcomeOf(from, { status: 200, url: `${from}home` }), 'opens')
  assert.equal(outcomeOf(from, { status: 200, url: 'https://ir.example.com/' }), 'moved')
  assert.equal(outcomeOf(from, { status: 403 }), 'refused')
  assert.equal(outcomeOf(from, { status: 503, challenged: true }), 'refused')
  assert.equal(outcomeOf(from, { status: 404 }), 'missing')
  assert.equal(outcomeOf(from, { status: 404, url: 'https://ir.example.com/' }), 'missing')
  assert.equal(outcomeOf(from, { status: 500 }), 'silent')
  assert.equal(outcomeOf(from, { status: null }), 'silent')
})
