import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentCommoditiesFixture } from '../e2e/fixtures/instrument-commodities.mjs'
import { instrumentMarketsFixture, levelOn } from '../e2e/fixtures/instrument-markets.mjs'

/* The pages of indexes, coins, commodities and company credit, drawn as the site draws them: which blocks are real, which wait, and what a choice changes. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
const settled = (value) => ({ settled: value })
let size = 900
const chart = ({ children }) => children({ width: size, height: 320 })
/** The address the reader is at, and what the backend has. */
let address = '', found = null
const answers = {}
const answer = (name) => (...asked) => (typeof answers[name] === 'function' ? answers[name](...asked) : answers[name])
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/positions-source': { positionsOf: answer('positions') },
  '@/lib/instruments/market-source': { OWN_MONEY: 'USD', findMarket: async () => found, marketStudy: answer('study'), marketRelated: answer('related'), worldMarkets: answer('world'), coinYears: answer('years'), dailyMoves: answer('moves'), deliveries: answer('deliveries') },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/dynamic': { default: () => () => null },
  'next/navigation': { usePathname: () => '/indices/qa', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams(address) },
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
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}

const read = load('lib/instruments/market-reader.ts')
const positions = load('lib/instruments/positions-reader.ts')
const PAGES = Object.fromEntries([['index', 'equity-index'], ['crypto', 'crypto'], ['commodity', 'commodity'], ['credit', 'credit']].map(([kind, file]) => [kind, load(`components/instruments/pages/${file}.tsx`).default]))
const sent = (path, query = '') => structuredClone((instrumentCommoditiesFixture(`/v1/instruments/${path}`, new URLSearchParams(query)) ?? instrumentMarketsFixture(`/v1/instruments/${path}`, new URLSearchParams(query))).body)
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
/** The positions the stub backend has of an instrument, or that it has none. */
const held = (id, line = 'positions') => { const { status, body } = instrumentCommoditiesFixture(`/v1/instruments/${id}/study`, new URLSearchParams(`line=${line}`)); return ready(status === 200 ? positions.readPositions(structuredClone(body), id, id.split(':')[0]) : null) }
for (const kept of [FAILED, LIMIT]) kept.then = () => kept
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** Each block that waits, by its title: its own, or its chapter's. */
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const between = (text, from, to) => text.slice(text.indexOf(from), to ? text.indexOf(to, text.indexOf(from) + from.length) : undefined)
const studyOf = (id, kind, query, money = 'USD') => read.readMarketStudy(sent(`${id}/study`, query), id, { kind, money })
/** A page of the fixture. `late`: the figures come after the band. */
async function draw(kind, slug, { at = '', tab = 'overview', late = false, ...more } = {}) {
  const id = `${kind}:${slug}`, coin = kind === 'crypto' || kind === 'commodity', asked = (money) => (coin ? `currency=${money}` : '')
  Object.assign(answers, {
    positions: held,
    deliveries: (_, line, money) => ready(read.readDeliveries(sent('values', `instrument=${id}&figures=curve&dates=2026-12-24,2025-12-24&currency=${money}`), id, { line, money })),
    study: ({ money, line }) => { const value = ready(studyOf(id, kind, [line && `line=${line}`, asked(money)].filter(Boolean).join('&'), money)); return { ...value, then: (next) => { const came = next(value.settled); return { ...settled(came), then: undefined } } } },
    related: ({ money }) => ready(read.readMarketRelated(sent(`${id}/related`, asked(money)), id, { kind, money })),
    world: () => ready(read.readWorldMarkets(sent('values', 'kind=index&figures=change_1d,change_1w,change_1m,change_1y,change_5y&dates=2026-12-25'))),
    years: (_, money) => ready(read.readCoinYears(sent('values', `instrument=${id}&figures=price&every=year&currency=${money}`), id, money)),
    moves: () => ready({ rows: [read.readDailyMove(sent(`${id}/study`), id), read.readDailyMove(sent('index:qa-prices/study'), 'index:qa-prices')], sources: [] }), ...more,
  })
  const own = studyOf(id, kind, '')
  found = { id, name: own.name, study: late ? null : own }
  const content = await PAGES[kind].find(slug)
  address = at
  try { return { content, html: renderToStaticMarkup(content.tabs[tab](Object.fromEntries(new URLSearchParams(at)))) } } finally { address = '' }
}

test('an index of shares has its growth, the markets of the world and its orbit, and the blocks nobody answers wait in their places', async () => {
  const { html, content } = await draw('index', 'qa-prices'), text = textOf(html)
  assert.deepEqual(headings(html), ['Growth', 'Return breakdown', 'Members by size', 'World markets', 'Events, next four weeks', 'Futures positions', 'Net position by holder', 'Net position over time', 'Related indexes'])
  assert.deepEqual(waiting(html), ['-', '-', '-'])
  assert.deepEqual(Object.keys(content.tabs), ['overview', 'members'])
  assert.match(text, /in 5 years, without dividends/)
  assert.match(text, /Source: Yahoo Finance\./)
  assert.ok(!text.includes('?'), 'no title is a question')
  assert.equal(content.identity.change.basis, 'without dividends')
  // A large change of a price is written as the two levels.
  assert.equal(content.identity.value.unit.kind, 'index')
})

test('the markets of the world are two tables, and none holds an index of the other sort', async () => {
  const text = textOf((await draw('index', 'qa-prices')).html), world = between(text, 'World markets', 'Events, next four weeks')
  const [prices, paid] = [between(world, 'Without dividends', 'With dividends'), between(world, 'With dividends')]
  assert.match(world, /Each in its own currency, to Dec 24, 2026/)
  for (const [table, own, other] of [[prices, 'Qa Small', 'Qa Reward'], [paid, 'Qa Reward', 'Qa Small']]) { assert.ok(table.includes(own), own); assert.ok(!table.includes(other), other) }
  assert.ok(prices.includes('to Dec 21, 2026'))
  assert.ok(!world.includes('Qa Swings'))
})

test('the reader chooses whether dividends count, and the chapter says which it is', async () => {
  const { content } = await draw('index', 'qa-prices'), [choice] = content.choices.overview
  assert.deepEqual([choice.param, choice.label, choice.options.length], ['figure', 'Dividends', 2])
  assert.deepEqual([content.identity.follows.length, content.identity.follows[0]], [1, choice])
  const chapter = async (at) => between(textOf((await draw('index', 'qa-prices', { at })).html), 'Growth', 'Return breakdown')
  assert.match(await chapter('figure=total_return'), /in 5 years, with dividends/)
  assert.doesNotMatch(await chapter('figure=total_return'), /without dividends/)
  // What is no line of this one opens it as it is quoted.
  assert.match(await chapter('figure=price_only'), /in 5 years, without dividends/)
  assert.equal((await draw('index', 'qa-small')).content.choices, undefined)
})

test('an index in points has its level and the days at each, and no block that is not true of it', async () => {
  const { html, content } = await draw('index', 'qa-swings'), text = textOf(html)
  assert.deepEqual([headings(html), waiting(html), Object.keys(content.tabs)], [['Level', 'Days at each level'], [], ['overview']])
  assert.match(text, /Qa Swings (rose|fell) [\d.]+ pts in 5 years/)
  assert.match(text, /% of days lower/)
  for (const never of ['dividends', 'Return', 'Related', 'World markets', 'Growth']) assert.ok(!text.includes(never), never)
  assert.ok(!/data-tone/.test(html), 'points have no colour')
})

test('when the figures of an index in points come late, what is only of shares leaves and its days stay', async () => {
  const { html, content } = await draw('index', 'qa-swings', { late: true })
  assert.deepEqual(headings(html).filter((title) => ['Related indexes', 'Growth'].includes(title)), [])
  assert.deepEqual(waiting(html), [])
  assert.ok(headings(html).includes('Days at each level'))
  assert.deepEqual([content.identity.late, content.identity.follows, content.identity.value, content.unsure.members.settled, Object.keys(content.later.settled)], [true, 'tab', null, false, []])
  const shares = await draw('index', 'qa-prices', { late: true })
  assert.deepEqual([waiting(shares.html).length, shares.content.unsure.members.settled, shares.content.later.settled.overview.length], [3, true, 1])
  assert.ok(!headings(shares.html).includes('Days at each level'))
})

test('the orbit says what each change counts, and marks the one that counts something else', async () => {
  const html = (await draw('index', 'qa-prices')).html, closest = between(textOf(html), 'Closest')
  assert.match(closest, /12 months, without dividends/)
  assert.match(html, /Qa Reward<small>with dividends<\/small>/)
  assert.doesNotMatch(html, /Qa Paid<small>/)
  assert.doesNotMatch(html, /Qa Swings/)
})

test('a coin is read in the reader’s money, with its years, its usual move and its orbit', async () => {
  const { html, content } = await draw('crypto', 'qa-bit', { at: 'currency=EUR' }), text = textOf(html)
  assert.deepEqual(headings(html), ['Price', 'Portfolio with Qa Bit', 'Returns by holding period', 'Return per year', 'Qa Bit and other assets', 'Correlation', 'Usual daily move', 'Futures positions', 'Net position by holder', 'Net position over time', 'Related coins'].filter((title) => headings(html).includes(title)))
  for (const title of ['Price', 'Returns by holding period', 'Qa Bit and other assets', 'Related coins']) assert.ok(headings(html).includes(title), title)
  assert.deepEqual(waiting(html), ['-', 'Correlation'])
  assert.match(text, /in 5 years, in euros/)
  assert.match(text, /Return per year In euros/)
  assert.match(text, /Usual daily move In US dollars, over 3 months/)
  assert.match(text, /12 months, in euros/)
  assert.equal(content.identity.value.value, levelOn('crypto:qa-bit', 'price', '2026-12-23'))
  assert.deepEqual({ ...content.choices.overview[0] }, { param: 'currency', own: 'USD', note: 'Daily price' })
})

test('a money without a rate is no price, and leads back to dollars', async () => {
  const { html } = await draw('crypto', 'qa-bit', { at: 'currency=JPY' }), text = textOf(html)
  assert.match(text, /No rate in Japanese yen/)
  assert.match(html, /<a href="\/crypto\/qa-bit"[^>]*>See in dollars/)
  assert.ok(!headings(html).includes('Related coins'))
  assert.match(textOf((await draw('crypto', 'qa-fresh')).html), /Too new/)
})

test('the tabs nobody answers wait whole, without a figure', async () => {
  for (const [kind, slug, tab, blocks] of [['index', 'qa-prices', 'members', 5], ['crypto', 'qa-bit', 'funds-companies', 6], ['credit', 'qa-bonds', 'refinancing', 5], ['credit', 'qa-bonds', 'companies', 4]]) {
    const { html } = await draw(kind, slug, { tab })
    assert.ok(waiting(html).length >= blocks - 1, `${tab} ${waiting(html).length}`)
    assert.ok(!/\d/.test(textOf(html)), tab)
  }
})

test('company credit has its extra yield by month and how many months were lower, and the only market has no wheel', async () => {
  const { html } = await draw('credit', 'qa-bonds'), text = textOf(html), { below } = sent('credit:qa-bonds/study').levels.at(-1)
  assert.deepEqual(waiting(html), ['Yield breakdown', '-', 'Closest'])
  assert.match(text, /The extra yield (rose|fell) [\d.]+ pts in 10 years over US government bonds/)
  assert.ok(text.includes(`${below}% of months since 1973 were lower than Nov 2026`))
  assert.doesNotMatch(html, /Nearer is stronger|The nearer/)
})

test('each block fails, or reaches a limit, by itself', async () => {
  const text = textOf((await draw('index', 'qa-prices', { world: FAILED, related: FAILED })).html)
  assert.match(text, /World markets didn.t load/)
  assert.match(text, /Related indexes didn.t load/)
  assert.match(text, /in 5 years, without dividends/)
  const limit = textOf((await draw('crypto', 'qa-bit', { study: LIMIT, related: LIMIT, years: LIMIT, moves: LIMIT })).html)
  assert.equal(limit.split('in about 4 minutes').length, 2, 'a limit is said once')
})

test('a commodity has its price, its change by period, its months of delivery and who holds them, and the rest waits', async () => {
  const { html, content } = await draw('commodity', 'qa-oil'), text = textOf(html), changes = between(text, 'Change by period', 'Price by delivery month')
  assert.deepEqual(headings(html), ['Price', 'Change by period', 'Price by delivery month', 'Futures positions', 'Net position by holder', 'Net position over time', 'Deepest falls', 'Qa oil and other assets', 'Related companies'])
  assert.match(text, /in 5 years, nearest contract, in US dollars a barrel/)
  for (const period of ['1 week', '1 month', '6 months', '1 year', '5 years', '10 years']) assert.ok(changes.includes(period), period)
  assert.doesNotMatch(changes, /Since/)
  assert.match(changes, /Qa light oil \(QAX\), front futures contract, daily close, to Dec 24, 2026/)
  assert.doesNotMatch(text, /\breturns?\b.*Deepest falls/i)
  assert.deepEqual([content.identity.line, content.identity.change.basis], ['US dollars a barrel', 'nearest contract'])
  assert.deepEqual([...content.choices.overview].map(({ param }) => param), ['currency', 'grade'])
  assert.match(text, /Source: Yahoo Finance\./)
  assert.match(text, /Source: Qa Futures Commission/)
  assert.ok(!text.includes('?'), 'no title is a question')
})

test('the months of delivery are the prices of one day, with their holes counted, and never a forecast or a change', async () => {
  const months = between(textOf((await draw('commodity', 'qa-oil')).html), 'Price by delivery month', 'Futures positions')
  assert.match(months, /Paid on one day, in US dollars a barrel\. Not a forecast/)
  assert.match(months, /2 months without a price that day/)
  assert.match(months, /Latest close/)
  assert.match(months, /A year before/)
  assert.doesNotMatch(months, /%|rise|gain|return|expected/i)
  // Nothing is drawn across a month without a price.
  const { html } = await draw('commodity', 'qa-oil')
  assert.doesNotMatch(html.slice(html.indexOf('data-research-chapter="deliveries"'), html.indexOf('data-research-chapter="positions"')), /data-dashed="true"/)
  const none = await draw('commodity', 'qa-oil', { deliveries: ready({ missing: 'no_source', terms: [], lines: [], without: 0, unit: { kind: 'money', currency: 'USD' }, counted: '', sources: [] }) })
  assert.doesNotMatch(none.html, /data-research-chapter="deliveries"/)
  const corn = between(textOf((await draw('commodity', 'qa-corn')).html), 'Price by delivery month', 'Futures positions')
  assert.match(months, /Jan '27/)
  assert.match(corn, /No prices kept from a year before/)
  assert.match(corn, /in US cents a bushel/)
})

test('contracts not read yet wait in their place, and a commodity without futures has no such blocks and no other money', async () => {
  const gold = await draw('commodity', 'qa-gold'), never = () => assert.fail('a commodity without futures is not asked about them'), coal = await draw('commodity', 'qa-coal', { positions: never, deliveries: never })
  assert.ok(waiting(gold.html).includes('-') && headings(gold.html).includes('Price by delivery month'))
  assert.equal(waiting(gold.html).length, waiting((await draw('commodity', 'qa-oil')).html).length + 1)
  for (const title of ['Price by delivery month', 'Futures positions']) assert.ok(!textOf(coal.html).includes(title), title)
  assert.match(textOf(coal.html), /average of the month, in US dollars a metric ton/)
  assert.equal(coal.content.choices, undefined)
  assert.equal(coal.content.identity.value.date, '2026-11')
})

test('the grade and the money a reader chooses are of every block of a commodity', async () => {
  const text = textOf((await draw('commodity', 'qa-oil', { at: 'currency=EUR&grade=front_brent' })).html)
  assert.match(text, /in 5 years, nearest contract, in euros a barrel/)
  assert.match(between(text, 'Change by period'), /Qa sea oil \(QAX\)/)
  const months = between(text, 'Price by delivery month', 'Futures positions')
  assert.match(months, /Paid on one day, in euros a barrel/)
  // This grade has fewer months than the first.
  assert.match(months, /Apr '27/)
  assert.doesNotMatch(months, /Dec '27/)
  const late = await draw('commodity', 'qa-oil', { late: true, at: 'grade=monthly_brent' })
  assert.match(textOf(late.html), /average of the month, in US dollars a barrel/)
  assert.deepEqual([...late.content.later.settled.overview].map(({ param }) => param), ['currency', 'grade'])
  assert.match(textOf((await draw('commodity', 'qa-corn', { at: 'currency=JPY' })).html), /No rate in Japanese yen/)
})

test('a period that starts from a price below zero says so and has no percent', async () => {
  const answer = studyOf('commodity:qa-oil', 'commodity', ''), ranges = answer.chapter.view.ranges.map((range) => (range.key === '5Y' ? { ...range, changes: [] } : range))
  const { html } = await draw('commodity', 'qa-oil', { study: ready({ ...answer, chapter: { ...answer.chapter, view: { ...answer.chapter.view, ranges } } }) })
  assert.match(between(textOf(html), 'Change by period', 'Price by delivery month'), /5 years ?[^%]*Price below zero/)
})

test('positions say who, on which days, what long means, and colour no side', async () => {
  const chapter = async (kind, slug, more) => { const { html } = await draw(kind, slug, more); return html.slice(html.indexOf('data-research-chapter="positions"')).split('data-research-chapter="', 2)[0] || html.slice(html.indexOf('data-research-chapter="positions"'), html.indexOf('data-research-chapter="', html.indexOf('data-research-chapter="positions"') + 40)) }
  const oil = await chapter('commodity', 'qa-oil'), text = textOf(oil)
  assert.match(text, /Long gains when the price rises, short when it falls\./)
  assert.match(text, /1,800,000 open\. Counted Dec 21, 2026, public Dec 23, 2026/)
  assert.match(text, /Usual range, 20 years/)
  for (const said of ['Producers and users', 'Hedge funds', '+24.5%', '801,000', '360,000', '566,100 toward long', 'The highest in 20 years']) assert.ok(text.includes(said), said)
  assert.doesNotMatch(oil, /data-tone="(up|down)"/)
  assert.doesNotMatch(textOf(await chapter('commodity', 'qa-corn')), /public/)
  assert.match(textOf(await chapter('index', 'qa-prices')), /Long gains when the index rises/)
  const young = textOf(await chapter('crypto', 'qa-bit'))
  assert.doesNotMatch(young, /Usual range|Higher than/)
})

test('positions and months of delivery fail, or reach a limit, by themselves', async () => {
  const text = textOf((await draw('commodity', 'qa-oil', { positions: FAILED, deliveries: FAILED })).html)
  for (const title of ['Futures positions', 'Price by delivery month']) assert.match(text, new RegExp(`${title} didn.t load`))
  assert.match(text, /in 5 years, nearest contract/)
  assert.equal(textOf((await draw('commodity', 'qa-oil', { study: LIMIT, positions: LIMIT, deliveries: LIMIT })).html).split('in about 4 minutes').length, 2)
})
