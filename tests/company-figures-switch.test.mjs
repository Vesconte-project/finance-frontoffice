import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { tickerOhlcFixture, tickerSummaryFixture } from '../e2e/fixtures/ticker-page.mjs'

/*
 * The Overview shows our score or the company's figures, on the answer that opens /companies and no
 * other. This runs the page itself, with its reads replaced, and draws what it sends. How a session
 * becomes that answer is in tests/personal-routes.test.mjs.
 */

const packages = createRequire(import.meta.url)
const SCORE = { hasScorecard: true, hasRealScorecard: true, readiness: 'scorecard_ready', source: 'v2_product_scorecards',
  overall: { score: 61, grade: 'B', label: 'Solid mix' },
  axes: [{ key: 'quality', label: 'Quality', score: 73, grade: 'B+', available: true, notes: [] }] }

/** The page's module and what it draws, with `access` as the answer for a page. `asked` lists the reads as they start. */
function site(access, summary) {
  const loaded = new Map(), asked = []
  const nothing = async () => null
  const standins = {
    'server-only': {},
    'next/headers': { headers: async () => new Headers() },
    'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
    'next/dynamic': { default: () => () => null },
    'next/navigation': { usePathname: () => '/', useRouter: () => ({}), useSearchParams: () => new URLSearchParams() },
    './surface-access': { surfaceAccess: (page) => { asked.push(page); return access() } },
    '@/lib/ticker-data': { getTickerPageSummary: async () => { asked.push('summary'); return summary } },
    '@/lib/finance': { getOhlcData: async () => ({ rows: tickerOhlcFixture(summary.ticker, 365), status: 'loaded', reason: null, cacheKey: '', resolution: 'daily' }), getConvertedOhlc: nothing, getTickerFundamentals: nothing },
    '@/lib/atlas': { getAtlasCompany: async () => ({ status: 'unavailable' }) },
    '@/lib/canonical-research': { getTickerFinancialStatements: async () => ({ available: false }) },
    '@/lib/display-currency-server': { resolveDisplayCurrency: nothing },
    '@/lib/backend': { BackendDataError: class extends Error {} },
    '@/components/instruments/InstrumentRoute': { findInstrument: nothing, InstrumentTab: () => null, fundMetadata: () => ({}) },
    '@/components/instruments/pages/fund': { default: [] },
    '@/components/stocks/SuspendedStockHistory': { default: () => null },
    '@/components/charts/ChartContainer': { default: ({ children }) => children({ width: 900, height: 320 }) },
    '@/components/charts/TemporalLineChart': { default: () => null },
    '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
    '@/lib/read-client': { browserRead: () => new Promise(() => {}) },
    '@/lib/auth': { getViewerUserId: nothing },
    '@/lib/watchlist': { isTickerInWatchlist: nothing },
    '@/lib/platform-client': { isAccountClosing: () => false },
  }
  const load = (file) => {
    if (loaded.has(file)) return loaded.get(file)
    const exports = {}
    loaded.set(file, exports)
    const code = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
    }).outputText
    const require = (name) => {
      if (Object.hasOwn(standins, name)) return { __esModule: true, ...standins[name] }
      if (!/^(@|\.+)\//.test(name)) return packages(name)
      const base = name.startsWith('@/') ? name.slice(2) : path.join(path.dirname(file), name)
      if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : String(key)) })
      return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
    }
    runInNewContext(code, { exports, require, crypto, URL, URLSearchParams, Headers, setTimeout, clearTimeout,
      console: { info() {}, warn() {}, error() {}, log() {} }, process: { env: { NODE_ENV: 'production' } } }, { filename: file })
    return exports
  }
  return { asked, load, page: load('app/(app)/stocks/[ticker]/page.tsx') }
}

const summaryOf = (ticker) => ({ ...tickerSummaryFixture(ticker), scorecard: SCORE })

/** What the page sends the browser for its Overview, and how that is drawn before anything loads. */
async function overview(access, ticker = 'QAS') {
  const { page, asked } = site(access, summaryOf(ticker))
  const tree = await page.default({ params: Promise.resolve({ ticker }), searchParams: Promise.resolve({}) })
  const sent = React.Children.toArray(tree.props.children).find(({ props }) => 'scorecard' in props)
  return { asked, sent: sent.props, html: renderToStaticMarkup(React.createElement(sent.type, sent.props)) }
}

const answers = (state) => async () => ({ state })
const OLD = /data-overview-grade|Research score/
const NEW = /data-company-figures="loading"/
/** The amount beside the next earnings, under the chart. */
const MARKET_CAP = /Market cap<[^$]{0,80}>\$/

test('open, the figures take the place of the score, and no score is sent', async () => {
  const { asked, sent, html } = await overview(answers('open'))
  assert.equal(sent.scorecard, null)
  assert.doesNotMatch(JSON.stringify(sent), /Solid mix|"score"|"grade"/)
  assert.match(html, NEW)
  assert.doesNotMatch(html, OLD)
  assert.doesNotMatch(html, /standing/)
  assert.doesNotMatch(html, MARKET_CAP, 'its market cap is one of the figures')
  assert.deepEqual(asked.toSorted(), ['/companies', 'summary'], 'one question, for the page of the companies')
})

test('closed, not for this reader or unreadable, the Overview stays as it is, score included', async () => {
  const known = await overview(answers('closed'))
  assert.equal(known.sent.scorecard.overall.label, 'Solid mix')
  assert.match(known.html, OLD)
  assert.match(known.html, /Solid mix/)
  assert.match(known.html, MARKET_CAP)
  assert.doesNotMatch(known.html, NEW)
  for (const state of ['unavailable', 'sign-in']) assert.equal((await overview(answers(state))).html, known.html, state)
})

test('the header knows of the score as long as the Overview shows it', async () => {
  for (const [state, hasScore] of [['open', false], ['closed', true], ['sign-in', true], ['unavailable', true]]) {
    const { getStockTickerChromeData } = site(answers(state), summaryOf('QAS')).load('lib/stock-ticker-chrome.ts')
    assert.equal((await getStockTickerChromeData('QAS')).hasScore, hasScore, state)
  }
})

test('a fund has no figures and no score once open, and what it has today until then', async () => {
  const open = await overview(answers('open'), 'QAFUND')
  assert.equal(open.sent.isFund, true)
  assert.doesNotMatch(open.html, OLD)
  assert.doesNotMatch(open.html, /data-company-figures/)
  const closed = await overview(answers('closed'), 'QAFUND')
  assert.match(closed.html, /Funds are not scored as companies/)
})

test('the switch is asked beside the summary, and an answer that takes too long is one that was not read', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { page, asked } = site(() => new Promise(() => {}), summaryOf('QAS'))
  let tree = null
  const done = page.default({ params: Promise.resolve({ ticker: 'QAS' }), searchParams: Promise.resolve({}) }).then((it) => { tree = it })
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(asked.toSorted(), ['/companies', 'summary'])
  assert.equal(tree, null)
  t.mock.timers.tick(1_500)
  await done
  assert.ok(React.Children.toArray(tree.props.children).some(({ props }) => props.scorecard?.overall.label === 'Solid mix'))
})
