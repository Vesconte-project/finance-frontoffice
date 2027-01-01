import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

/* Where a company is from and where its listing trades, in Company facts on the Business tab, each with the way to the page of that country. */

const read = (file) => readFileSync(file, 'utf8')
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
const country = (code, slug, name, hasPage = true) => ({ code, page: { id: `country:${slug}`, kind: 'country', name, hasPage } })
const GERMANY = country('DE', 'germany', 'Germany'), STATES = country('US', 'united-states', 'United States')
const STORED = [{ label: 'Exchange', value: 'NMS' }, { label: 'Country', value: 'US' }, { label: 'Sector', value: 'Technology' }]
const draw = (summary, profileFacts = STORED) => renderToStaticMarkup(React.createElement(Business, { data: {
  ticker: 'QAS', name: 'Qa Company', description: null, coverageLabel: 'Available', summary: { asset: null, latestFundamentals: [], ...summary },
  fundamentals: { aboutSource: null, aboutFetchedAt: null, holdings: [], sectorWeights: [], distributions: [], risk: [] }, profileFacts, identifiers: [],
} }))
const facts = (html) => [...html.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map(([, label, value]) => [label, value])
const link = (slug, name) => `<a href="/countries/${slug}">${name}</a>`

test('a company listed abroad has the page of its home and of the country of its exchange', () => {
  assert.deepEqual(facts(draw({ homeCountry: GERMANY, listedCountry: STATES })), [
    ['Type', 'Stock'], ['Based in', link('germany', 'Germany')], ['Exchange', 'NMS'], ['Listed in', link('united-states', 'US')], ['Sector', 'Technology']])
})

test('a company listed at home has one link', () => {
  const found = facts(draw({ homeCountry: STATES, listedCountry: STATES }))
  assert.deepEqual(found.slice(1, 4), [['Based in', link('united-states', 'US')], ['Exchange', 'NMS'], ['Listed in', 'US']])
})

test('without a known home there is no line of it, and where it trades is not taken for it', () => {
  assert.deepEqual(facts(draw({ homeCountry: null, listedCountry: STATES })), [['Type', 'Stock'], ['Exchange', 'NMS'], ['Listed in', 'US'], ['Sector', 'Technology']])
})

test('the country of the exchange is said only where the facts have it', () => {
  assert.deepEqual(facts(draw({ homeCountry: GERMANY, listedCountry: STATES }, [{ label: 'Sector', value: 'Technology' }])), [['Type', 'Stock'], ['Based in', link('germany', 'Germany')], ['Sector', 'Technology']])
})

test('a backend that does not send the countries changes nothing', () => {
  assert.deepEqual(facts(draw({})), [['Type', 'Stock'], ['Exchange', 'NMS'], ['Country', 'US'], ['Sector', 'Technology']])
})

test('a country without a page is a name without a link', () => {
  for (const homeCountry of [country('XK', 'qa-none', 'Kosovo', false), { code: 'NO', page: null }]) {
    const [, home] = facts(draw({ homeCountry }))
    assert.deepEqual(home, ['Based in', homeCountry.page ? 'Kosovo' : 'Norway'])
  }
})

test('an answer of another shape, or a code that nobody knows, leaves the line out and the page whole', () => {
  const said = [], error = console.error
  console.error = (...words) => { said.push(words.join(' ')) }
  try {
    for (const homeCountry of ['DE', {}, { code: 'DE', page: { id: 'germany', name: 'Germany', hasPage: true } }, { code: 'ZZZ', page: null }]) {
      assert.deepEqual(facts(draw({ homeCountry })), [['Type', 'Stock'], ['Exchange', 'NMS'], ['Country', 'US'], ['Sector', 'Technology']], JSON.stringify(homeCountry))
    }
  } finally { console.error = error }
  assert.equal(said.length, 4)
})
