import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { insiderTradesFixture } from '../e2e/fixtures/insider-trades.mjs'

/* The block of what insiders bought and sold, drawn from the answers of the fixture backend. */

const packages = createRequire(import.meta.url), loaded = new Map()
const BACKEND = { status: 200, asked: [] }
class BackendDataError extends Error { constructor(status) { super('test'); this.status = status } }
const STANDINS = {
  'server-only': {},
  '@/lib/backend': {
    BackendDataError,
    fetchBackendJson: async (url) => { BACKEND.asked.push(url); if (BACKEND.status !== 200) throw new BackendDataError(BACKEND.status); const { pathname, searchParams } = new URL(url, 'https://x.test'); return insiderTradesFixture(decodeURIComponent(pathname.split('/')[3]), Number(searchParams.get('limit'))) },
  },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/navigation': { usePathname: () => '/', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
}
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    const own = name === './backend' ? '@/lib/backend' : name
    if (STANDINS[own]) return { __esModule: true, ...STANDINS[own] }
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : String(key)) })
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}
const { getInsiderTrades } = load('lib/insider-trades-source.ts'), Chapter = load('components/stocks/ownership/InsidersChapter.tsx').default
const draw = async (ticker, status = 200) => {
  Object.assign(BACKEND, { status, asked: [] })
  return renderToStaticMarkup(React.createElement(Chapter, { ticker, trades: await getInsiderTrades(ticker) }))
}
const textOf = (html) => html.replace(/<[^>]+>/g, '|').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\u00a0/g, ' ').replace(/\|+/g, '|')

test('the block says how many filers bought and sold, who, and the newest trades with their form', async () => {
  const html = await draw('QAS'), text = textOf(html)
  assert.match(text, /\|What insiders bought and sold\|/)
  assert.match(text, /\|Bought\|2 filers\|5 trades\|/)
  assert.match(text, /\|Sold\|3 filers\|10 trades\|/)
  assert.match(text, /\|Lind Erik\|President and CEO · 180,000 shares\|.*?\$32\.1M\|/)
  // Those who filed together are one, and an amount that the form leaves out is not zero.
  assert.match(text, /\|Qa Harbour Fund LP and 1 other\|Owner of over 10% · 150,000 shares\|/)
  assert.match(text, /\|Okafor Chidi\|[^|]+· 800 shares\|Not reported\|/)
  // What a later amendment may change says so, in the list and in the period.
  assert.match(text, /\|Sold 800 shares, price not reported\|Okafor Chidi\|[^|]+\| · \|Form 4\|.{0,90}\|A later amendment may change this\.\|/)
  assert.equal(text.match(/A later amendment may change this/g).length, 2)
  assert.match(text, /grants or gifts\. A later amendment may change this\. US Securities/)
  assert.match(text, /\|Sold 30,000 shares at \$189\.40\|/)
  assert.equal(html.match(/<li><p class="said">/g).length, 5)
  assert.match(html, /href="https:\/\/www\.sec\.gov\/Archives\/[^"]+" target="_blank"/)
  assert.doesNotMatch(text, /Being built/)
  assert.deepEqual(BACKEND.asked, ['/v1/tickers/QAS/insider-trades?limit=5'])
})

test('no trade: zero is said as a figure, and until which day it was read', async () => {
  const text = textOf(await draw('QAM'))
  assert.match(text, /\|Bought\|0 filers\|/)
  assert.match(text, /\|Sold\|0 filers\|/)
  assert.match(text, /\|[A-Z][a-z]{2} \d+[^|]* – [^|]*\d+, \d{4}\|/)
  assert.doesNotMatch(text, /amendment|could not be read/)
  assert.doesNotMatch(text, /Being built|Latest trades/)
})

test('none is not said alone of a company with a form that could not be read', async () => {
  const text = textOf(await draw('QAF'))
  assert.match(text, /\|Sold\|0 filers\|/)
  assert.match(text, /A form could not be read\./)
})

test('while the history is being read there is one period, named by its first day', async () => {
  const text = textOf(await draw('QAL'))
  assert.match(text, /\|[A-Z][a-z]{2} \d+[^|]* – [^|]*\d+, \d{4}\|/)
  assert.doesNotMatch(text, /3 months|12 months/)
})

test('not there yet is being built, also from a backend that does not have it; a failure and a company outside the SEC are not', async () => {
  for (const text of [textOf(await draw('QAE')), textOf(await draw('QAS', 404))]) {
    assert.match(text, /Being built/)
    assert.doesNotMatch(text, /Bought|filers/)
  }
  for (const status of [500, 503, 429]) assert.match(textOf(await draw('QAS', status)), /Insider trades didn’t load.*Try again/)
  const outside = textOf(await draw('QAK'))
  assert.match(outside, /No SEC insider filings for QAK/)
  assert.doesNotMatch(outside, /Being built|\b0\b/)
})
