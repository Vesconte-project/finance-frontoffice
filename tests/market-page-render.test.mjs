import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentMarketsFixture, levelOn } from '../e2e/fixtures/instrument-markets.mjs'

/* The pages of indexes, coins and company credit, drawn as the site draws them: which blocks are real, which wait, and what a choice changes. */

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
  '@/lib/instruments/market-source': { OWN_MONEY: 'USD', findMarket: async () => found, marketStudy: answer('study'), marketRelated: answer('related'), worldMarkets: answer('world'), coinYears: answer('years'), coinMoney: async () => ['USD', 'EUR', 'KRW'], dailyMoves: answer('moves') },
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
const PAGES = Object.fromEntries([['index', 'equity-index'], ['crypto', 'crypto'], ['credit', 'credit']].map(([kind, file]) => [kind, load(`components/instruments/pages/${file}.tsx`).default]))
const sent = (path, query = '') => structuredClone(instrumentMarketsFixture(`/v1/instruments/${path}`, new URLSearchParams(query)).body)
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
for (const kept of [FAILED, LIMIT]) kept.then = () => kept
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** Each block that waits, by its title: its own, or its chapter's. */
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const between = (text, from, to) => text.slice(text.indexOf(from), to ? text.indexOf(to, text.indexOf(from) + from.length) : undefined)
const studyOf = (id, kind, query, money = 'USD') => read.readMarketStudy(sent(`${id}/study`, query), id, { kind, money })
/** A page of the fixture. `late`: the figures come after the band. */
async function draw(kind, slug, { at = '', tab = 'overview', late = false, ...more } = {}) {
  const id = `${kind}:${slug}`, coin = kind === 'crypto', asked = (money) => (coin ? `currency=${money}` : '')
  Object.assign(answers, {
    study: ({ money, line }) => { const value = ready(studyOf(id, kind, line ? `line=${line}` : asked(money), money)); return { ...value, then: (next) => { const came = next(value.settled); return { ...(came?.settled ? came : settled(came)), then: undefined } } } },
    related: ({ money }) => ready(read.readMarketRelated(sent(`${id}/related`, asked(money)), id, { kind, money })),
    world: () => ready(read.readWorldMarkets(sent('values', 'kind=index&figures=change_1d,change_1w,change_1m,change_1y,change_5y&dates=2026-12-25'))),
    years: (_, money) => ready(read.readCoinYears(sent('values', `instrument=${id}&figures=price&every=year&currency=${money}`), id, money)),
    moves: () => ready({ rows: [read.readDailyMove(sent(`${id}/study`), id), read.readDailyMove(sent('index:qa-prices/study'), 'index:qa-prices')], sources: [] }), ...more,
  })
  const own = studyOf(id, kind, '')
  found = { id, name: own.name, study: late ? null : own, late }
  const content = await PAGES[kind].find(slug)
  address = at
  const route = load('lib/view-params.ts').heldIn(content.choices ?? {}, new URLSearchParams(at), content.awaited), view = Object.fromEntries(['figure', 'currency'].flatMap((param) => (route.get(param) === null ? [] : [[param, route.get(param)]])))
  try { return { content, html: renderToStaticMarkup(content.tabs[tab](view)) } } finally { address = '' }
}

test('an index of shares has its growth, the markets of the world and its orbit, and the blocks nobody answers wait in their places', async () => {
  const { html, content } = await draw('index', 'qa-prices'), text = textOf(html)
  assert.deepEqual(headings(html), ['Growth', 'Return breakdown', 'Members by size', 'World markets', 'Events, next four weeks', 'Related indexes'])
  assert.deepEqual(waiting(html), ['-', '-', '-'])
  assert.deepEqual(Object.keys(content.tabs), ['overview', 'members'])
  assert.match(text, /in 5 years, without dividends/)
  // Its own line has a second sentence; one whose figures are all published ends there.
  assert.match(text, /Source: Yahoo Finance · our calculation/)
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
  assert.equal(content.identity.follows, choice)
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
  assert.match(text, /expected swings in share prices, Dec 24, 2026 (Up|Down) [\d.]+ pts in 5 years/)
  assert.match(text, /% of days lower/)
  for (const never of ['dividends', 'Return', 'Related', 'World markets', 'Growth']) assert.ok(!text.includes(never), never)
  assert.ok(!/data-tone/.test(html), 'points have no colour')
})

test('when the figures of an index in points come late, what is only of shares leaves and its days stay', async () => {
  const { html, content } = await draw('index', 'qa-swings', { late: true })
  assert.deepEqual(headings(html).filter((title) => ['Related indexes', 'Growth'].includes(title)), [])
  assert.deepEqual(waiting(html), [])
  assert.ok(headings(html).includes('Days at each level'))
  assert.match(textOf(html), /Source: Qa Exchange[^·]*retrieved from Yahoo Finance\.\s*$/, 'nothing that is not on the page is credited')
  assert.deepEqual([content.identity.late, content.identity.follows, content.identity.value, content.unsure.members.settled, Object.keys(content.later.settled)], [true, 'tab', null, false, []])
  const shares = await draw('index', 'qa-prices', { late: true })
  assert.deepEqual([waiting(shares.html).length, shares.content.unsure.members.settled, shares.content.later.settled.overview.length], [3, true, 1])
  assert.ok(!headings(shares.html).includes('Days at each level'))
})

test('the line of the address is the one that is read, on every tab, also when the figures come late', async () => {
  for (const late of [false, true]) {
    const { html, content } = await draw('index', 'qa-prices', { at: 'figure=total_return', late })
    const chapter = between(textOf(html), 'Growth', 'Return breakdown')
    assert.match(chapter, /in 5 years, with dividends/, `late ${late}`)
    assert.doesNotMatch(chapter, /without dividends/)
    for (const [figure, line] of [['total_return', 'total_return'], ['level', 'level'], ['price_only', 'level'], [undefined, 'level']]) {
      const said = content.says({ figure }).study.settled.data
      assert.equal(said.value.value, levelOn('index:qa-prices', line, '2026-12-24'), `${figure} late ${late}`)
    }
  }
  const { content } = await draw('index', 'qa-prices', { at: 'figure=total_return' })
  assert.deepEqual([content.says({ figure: 'total_return' }).option, content.says({ figure: 'price_only' }).option, content.says({}).option], ['total_return', 'level', 'level'])
  assert.equal((await draw('crypto', 'qa-bit')).content.says({ currency: 'XYZ' }).option, 'USD')
})

test('the page is its own row of the markets of the world, and the other line of its index a link', async () => {
  for (const [at, own, other] of [['', 'level', 'figure=total_return'], ['figure=total_return', 'total_return', ''], ['figure=nothing', 'level', 'figure=total_return']]) for (const late of [false, true]) {
    const { html } = await draw('index', 'qa-prices', { at, late }), world = between(html, 'World markets', 'Events, next four weeks'), [prices, paid] = [between(world, 'Without dividends', 'With dividends'), between(world, 'With dividends')]
    assert.deepEqual([prices.includes('<strong>Qa Prices</strong>'), paid.includes('<strong>Qa Prices</strong>')], [own === 'level', own !== 'level'], at)
    assert.ok((own === 'level' ? paid : prices).includes(`<a href="/indices/qa-prices${other && `?${other}`}">Qa Prices</a>`), at)
  }
})

test('the page’s own row is there from the start, wherever the order puts it', async () => {
  const answer = read.readWorldMarkets(sent('values', 'kind=index&figures=change_1d,change_1w,change_1m,change_1y,change_5y&dates=2026-12-25')), [prices, paid] = answer.groups
  const many = Array.from({ length: 30 }, (_, place) => ({ ...prices.rows[0], key: `index:qa-${place} level`, id: `index:qa-${place}`, name: `Qa ${place}`, changes: { ...prices.rows[0].changes, '1Y': 900 - place } }))
  const own = prices.rows.find(({ id }) => id === 'index:qa-small'), low = { ...own, changes: { ...own.changes, '1Y': -99 } }
  const { html } = await draw('index', 'qa-small', { world: ready({ ...answer, groups: [{ ...prices, rows: [...many, low] }, paid] }) })
  const rows = [...html.matchAll(/<tr([^>]*)>(?:(?!<\/tr>).)*?(Qa \d+|<strong>Qa Small)/g)]
  const late = (match) => /data-late|data-rest|hidden/.test(match[1])
  assert.ok(rows.some(late), 'some rows wait')
  assert.ok(!late(rows.find((match) => match[2].includes('Small'))))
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
  assert.deepEqual(headings(html), ['Price', 'Portfolio with Qa Bit', 'Returns by holding period', 'Return per year', 'Qa Bit and other assets', 'Correlation', 'Usual daily move', 'Related coins'].filter((title) => headings(html).includes(title)))
  for (const title of ['Price', 'Returns by holding period', 'Qa Bit and other assets', 'Related coins']) assert.ok(headings(html).includes(title), title)
  assert.deepEqual(waiting(html), ['-', 'Correlation'])
  assert.match(text, /in 5 years, in euros/)
  assert.match(text, /Key readings In euros/)
  assert.match(text, /Return per year In euros/)
  assert.match(text, /Usual daily move In US dollars, over 3 months/)
  assert.match(text, /12 months, in euros/)
  assert.equal(content.identity.value.value, levelOn('crypto:qa-bit', 'price', '2026-12-23'))
  assert.deepEqual({ ...content.choices.overview[0] }, { param: 'currency', own: 'USD', note: 'Daily price', codes: ['USD', 'EUR', 'KRW'] })
})

test('a money without a rate is no price, and leads back to dollars', async () => {
  const { html } = await draw('crypto', 'qa-bit', { at: 'currency=KRW' }), text = textOf(html)
  assert.match(text, /No rate in South Korean won/)
  assert.match(html, /<a href="\/crypto\/qa-bit"[^>]*>See in dollars/)
  assert.match(text, /Return per year In South Korean won Return per year: No rate/)
  assert.doesNotMatch(text, /Too new/)
  assert.ok(!headings(html).includes('Related coins'))
  assert.match(textOf((await draw('crypto', 'qa-fresh')).html), /Return per year In US dollars Return per year: Too new/)
  assert.doesNotMatch(textOf((await draw('crypto', 'qa-fresh')).html), /No rate/)
})

test('the years open on five years back, or on the first whole year of a younger coin', async () => {
  for (const [slug, year] of [['qa-bit', 2021], ['qa-young', 2025]]) assert.match((await draw('crypto', slug)).html, new RegExp(`Bought at the start of ${year}"`), slug)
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
  assert.match(text, /pts over US government bonds, Nov 2026 (Up|Down) [\d.]+ pts in 10 years/)
  assert.match(text, /Not explained by defaults , \w+ its usual range of/)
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
