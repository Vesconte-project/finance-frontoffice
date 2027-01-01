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
import { instrumentCommoditiesFixture } from '../e2e/fixtures/instrument-commodities.mjs'
import { instrumentFundFixture } from '../e2e/fixtures/instrument-funds.mjs'
import { instrumentRatesFixture } from '../e2e/fixtures/instrument-rates.mjs'
import { instrumentCurrenciesFixture, instrumentCurrenciesRows, rateOn } from '../e2e/fixtures/instrument-currencies.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The pages of currencies, drawn as the site draws them: which blocks are real, which wait, and what the reader's money changes. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** An answer that is here: read at once, and also what comes of it. */
const settled = (value) => ({ settled: value, then: (next) => { const made = next(value); return made && typeof made === 'object' && 'then' in made ? made : settled(made) } })
let size = 900
const chart = ({ children }) => children({ width: size, height: 320 })
/** The address the reader is at, and what the backend has. */
let address = '', found = null
const answers = {}
const answer = (name) => (...asked) => (typeof answers[name] === 'function' ? answers[name](...asked) : answers[name])
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/dependence-source': { companiesOf: answer('companies') },
  '@/lib/instruments/times-source': { timesOf: (...asked) => times(...asked) },
  '@/lib/instruments/events-source': { inHand: async (came) => ('settled' in came ? came.settled : Promise.race([came, new Promise((none) => { setTimeout(none, 50, null) })])) },
  '@/lib/instruments/positions-source': { positionsOf: answer('positions') },
  '@/lib/instruments/currency-source': { OWN_MONEY: 'USD', findCurrency: async () => found, currencyStudy: answer('study'), currencyChanges: answer('changes'), currencyRelated: answer('related'), currencyShares: answer('shares'), currencyUsers: answer('users') },
  '@/lib/instruments/two-places-source': { ratesOfTwo: answer('rates') },
  '@/lib/instruments/fund-in-moneys-source': { fundInTwo: answer('returns') },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/currencies/qa', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams(address) },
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

const read = load('lib/instruments/currency-reader.ts'), { currencyCode } = load('lib/instruments/currency-code.ts')
const positions = load('lib/instruments/positions-reader.ts')
const page = load('components/instruments/pages/currency.tsx').default
const sent = (address) => { const url = new URL(address, 'https://x.test'); return structuredClone(instrumentCurrenciesFixture(url.pathname, url.searchParams).body) }
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
/** The falls and the periods: what the stub has of one page of the kind stands for every other, and `untimed` is a backend that does not know the question. */
let untimed = false
const times = (kind, id) => {
  if (untimed) return ready(null)
  const { body } = instrumentTimesFixture(`/v1/instruments/${instrumentTimesFixture(`/v1/instruments/${id}/times`).status === 200 ? id : 'currency:qa-mark'}/times`)
  return ready(load('lib/instruments/times-reader.ts').readTimes({ ...body, instrument: { ...body.instrument, id } }, id, kind))
}
/** The positions the stub backend has of an instrument, or that it has none. */
const held = (id, line = 'positions') => { const { status, body } = instrumentCommoditiesFixture(`/v1/instruments/${id}/study`, new URLSearchParams(`line=${line}`)) ?? { status: 404 }; return ready(status === 200 ? positions.readPositions(structuredClone(body), id, id.split(':')[0]) : null) }
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** Each block that waits, by its title: its own, or its chapter's. */
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const codes = new Map(instrumentCurrenciesRows().map((row) => [row.id, currencyCode(row)]))
const { twoPlaces } = load('lib/instruments/two-places.ts'), { readBankStudy, readYieldStudy } = load('lib/instruments/rates-reader.ts'), { fundInMoneys } = load('lib/instruments/fund-in-moneys.ts'), { readMoves } = load('lib/instruments/fund-reader.ts')
/** The bank of each invented currency. */
const BANK = { USD: 'qa-reserve', EUR: 'qa-union', ISK: 'qa-still', TWD: 'qa-calm' }
const rate = (id) => structuredClone(instrumentRatesFixture(`/v1/instruments/${id}/study`).body)
const pairOf = (own, other) => { const places = [own, other].map((code) => BANK[code] && { code, bank: readBankStudy(rate(`central-bank:${BANK[code]}`), `central-bank:${BANK[code]}`) }); return places.every(Boolean) ? twoPlaces(...places, readYieldStudy(rate('yields:qa-land'), 'yields:qa-land')) : null }
const returnsOf = (own, other) => { const code = own === 'USD' ? other : own, { body } = instrumentFundFixture('/v1/instruments/SPY/exposure', new URLSearchParams({ currency: code })), found = body.effects && fundInMoneys([readMoves(structuredClone(body), 'SPY')], 'USD', [own, other]); return found ? { ...found, fund: 'Qa Tracker of 500' } : null }
const { readCompanies } = load('lib/instruments/dependence-reader.ts'), { isShown } = load('lib/instruments/dependence.ts')
/** The companies the stub has: too few, or a backend that does not know the question, are none. */
const companies = (id) => { const { status, body } = instrumentCompaniesFixture(`/v1/instruments/${id}/companies`), came = status === 200 ? readCompanies(structuredClone(body), id) : null; return ready(isShown(came) ? came : null) }
/** The room that keeps the height of the shares: laid out, and neither seen nor read. */
const ROOM = /<div class="InPlaceOf\.place" aria-hidden="true"><section[^]*?<\/section><\/div>/
async function currency(slug, at = '', more = {}, tab = 'overview') {
  const id = `currency:${slug}`, code = codes.get(id), study = (money) => read.readCurrencyStudy(sent(`/v1/instruments/${id}/study?currency=${money}`), id, { code, money })
  Object.assign(answers, {
    companies, positions: held, rates: (own, other) => ready(pairOf(own, other)), returns: (own, other) => ready(returnsOf(own, other)),
    study: ({ money }) => ready(study(money)),
    changes: (own) => ready(read.readCurrencyChanges(sent(`/v1/instruments/values?kind=currency&currency=${own}&figures=change_1d,change_1w,change_1m,change_1y,change_5y&dates=2026-12-25`))),
    related: ({ money }) => ready(read.readCurrencyRelated(sent(`/v1/instruments/${id}/related?currency=${money}`), id, { money, codes })),
    shares: () => ready(read.readCurrencyShares(sent(`/v1/instruments/${id}/exposure`), id)),
    users: () => ready(read.readCurrencyUsers(sent(`/v1/instruments/${id}/links?kind=country`), id)), ...more,
  })
  const own = study('USD')
  found = { id, name: own.name, study: own, code, codes: [...codes.values()] }
  const content = await page.find(slug)
  address = at
  try { const whole = renderToStaticMarkup(await content.tabs[tab](Object.fromEntries(new URLSearchParams(at)))); return { content, whole, html: whole.replace(ROOM, '') } } finally { address = '' }
}

test('a currency has its rate, the others in it, its days at each rate and its orbit, and only what nobody answers waits', async () => {
  const { html, content } = await currency('qa-mark'), text = textOf(html)
  assert.deepEqual(waiting(html), [])
  assert.deepEqual(headings(html), ['Exchange rate', 'Falls of 20% or more', 'Change by period', 'Currency comparison', 'Change by currency', 'Days at each rate', 'Qa mark and shares', 'Futures positions', 'Net position by holder', 'Net position over time', 'Related currencies', 'Countries that use it', 'Fund return by currency'])
  assert.deepEqual(Object.keys(content.tabs), ['overview', 'rates'])
  assert.equal(content.identity.value.lead, '1 EUR =')
  assert.match(text, new RegExp(`${rateOn('currency:qa-mark', 'USD', content.identity.value.date).toFixed(4)}`))
  assert.match(text, /Each in euros, to [A-Z][a-z]{2} \d+, 2026/)
  assert.match(text, /\d\.\d+ to \d\.\d+ most common/)
  assert.match(text, /In US dollars, Qa peg moves less than 0\.1% in a typical week, so it is not drawn\./)
  // A fall is drawn to the left of zero.
  assert.match(text, /← Fell\s*Rose →/)
  for (const gone of ['Companies', 'Cost of protection', 'Trade balance', 'Next decision', 'Being built soon']) assert.ok(!text.includes(gone), gone)
  assert.ok(!text.includes('?'), 'no title is a question')
})

const sharesIn = (html) => { const [, block] = html.match(/(<section[^>]*aria-label="Qa \w+ and shares"[^]*?<\/section>)/); return textOf(block) }

test('each market shows its two middles, their months and its own money, and how closely the two moved', async () => {
  const text = sharesIn((await currency('qa-mark')).html)
  assert.match(text, /^ ?Qa mark and shares Middle monthly change Qa Harbour 50 In euros, without dividends Feb 1999 to Nov 2026 Qa mark rose 161 months \+0\.4% Qa mark fell 173 months \+1\.5% Link with the Qa mark: \u22120\.31 Between \u22120\.\d\d and \u22120\.\d\d\. Luck alone gives a link at least this far from 0 in less than 1 of 100/)
  assert.match(text, /Qa 500 In US dollars, without dividends May 1996 to Nov 2026, 3 months left out Qa mark rose 178 months \+1\.1% Qa mark fell 189 months \+1\.3% Link with the Qa mark: \u22120\.06 Between \u22120\.\d\d and \+0\.\d\d\. Luck alone gives a link at least this far from 0 in \d\d of 100/)
  assert.doesNotMatch(text, /did better|tell the two sides/i)
  assert.match(text, /Each market is counted in its own money\. Qa mark is counted against its trade basket\./)
  assert.doesNotMatch(text, /because|due to|will |expect|\?/i)
  // All the bars of a block are on one scale: the sizes of two equal changes are equal.
  const { html } = await currency('qa-dollar'), sizes = [...html.slice(html.indexOf('Qa dollar and shares')).matchAll(/--size:([\d.]+)%/g)].map(([, size]) => Number(size)).slice(-6)
  assert.ok(Math.abs(sizes[1] / sizes[0] - 1.8034 / 0.6218) < 0.01 && Math.abs(sizes[4] / sizes[0] - 1.3307 / 0.6218) < 0.01, sizes.join())
  assert.match(sharesIn((await currency('qa-sen')).html), /Qa Sen 225 In Japanese yen, with dividends Qa Sen 225: Too few months Qa 500/)
})

test('a currency without such months says why in the place of its shares', async () => {
  assert.match(sharesIn((await currency('qa-peg')).html), /Held currency It was held to the US dollar for most of the time since 1996\. How it moved was then mostly how the US dollar moved\. ?$/)
  assert.match(sharesIn((await currency('qa-plain')).html), /No trade basket ?$/)
  assert.match(sharesIn((await currency('qa-late')).html), /No stock market ?$/)
  assert.deepEqual(waiting((await currency('qa-mark', '', { shares: ready(null) })).html), ['Qa mark and shares'])
  const failed = await currency('qa-mark', '', { shares: FAILED })
  assert.match(textOf(failed.html), /Qa mark and shares didn.t load/)
  assert.ok(headings(failed.html).includes('Days at each rate'))
  // Over the limit the page says it once, and keeps no empty place for the shares.
  const limit = await currency('qa-mark', '', { study: LIMIT, shares: LIMIT })
  assert.doesNotMatch(limit.whole, /CurrencyShares/)
  assert.equal(textOf(limit.html).split('in about 4 minutes').length, 2)
})

test('while its shares are read or did not load, the place is as tall as with every market, and what comes takes its own height', async () => {
  const roomOf = ({ whole }) => { const [room] = whole.match(ROOM); return room.split('<li class="CurrencyShares.market"').length - 1 }
  for (const [slug, count] of [['qa-mark', 2], ['qa-dollar', 3]]) for (const shares of [FAILED, () => new Promise(() => {})]) assert.equal(roomOf(await currency(slug, '', { shares })), count, slug)
  const drawn = async (slug, answers) => (await currency(slug, '', answers)).whole.split('<li class="CurrencyShares.market"').length - 1
  assert.deepEqual([await drawn('qa-mark'), await drawn('qa-dollar'), await drawn('qa-mark', { shares: ready({ ...read.readCurrencyShares(sent('/v1/instruments/currency:qa-slow/exposure'), 'currency:qa-slow') }) }), await drawn('qa-peg'), await drawn('qa-mark', { shares: ready(null) })], [2, 3, 1, 0, 0])
})

test('a change across two publishers names both, where it is read', async () => {
  const answer = sent('/v1/instruments/currency:qa-mark/study?currency=USD'), five = answer.ranges.find((range) => range.key === '5Y')
  five.changes[0].sources = answer.ranges.find((range) => range.key === 'All').changes[0].sources
  const study = ready(read.readCurrencyStudy(answer, 'currency:qa-mark', { code: 'EUR', money: 'USD' }))
  assert.match(textOf((await currency('qa-mark', '', { study })).html), /since Jan 4, 1999, from Qa Board and Qa Union Bank figures/)
})

test("the reader's money changes the rate, its days and the orbit, and leaves the others counted in the currency", async () => {
  const dollars = textOf((await currency('qa-mark')).html), yen = textOf((await currency('qa-mark', 'currency=JPY')).html)
  assert.match(yen, /Japanese yen for 1 qa mark|Japanese yen for 1 Qa mark/)
  const others = (text) => text.slice(text.indexOf('Change by currency'), text.indexOf('Days at each rate'))
  assert.equal(others(yen), others(dollars))
  assert.notEqual(yen, dollars)
  // A code no page has is not a money of this page.
  assert.equal(textOf((await currency('qa-mark', 'currency=XXX')).html).includes('US dollars for 1'), true)
})

test('read in itself a currency shows its basket, and one without a basket says so and leads to dollars', async () => {
  const own = textOf((await currency('qa-mark', 'currency=EUR')).html)
  assert.match(own, /[Aa]gainst its trade basket/)
  const none = await currency('qa-plain', 'currency=ISK'), text = textOf(none.html)
  assert.match(text, /No trade basket for Qa plain/)
  assert.match(none.html, /<a href="\/currencies\/qa-plain"[^>]*>See in dollars/)
  assert.ok(!headings(none.html).includes('Related currencies'), 'nothing to compare is no chapter')
  assert.ok(headings(none.html).includes('Change by currency'))
})

test('one known to have no basket says so before its own answer comes', async () => {
  const never = { study: () => new Promise(() => undefined), changes: () => new Promise(() => undefined), related: () => new Promise(() => undefined), users: () => new Promise(() => undefined) }
  const chapterOf = (html) => textOf(html.split('Currency comparison')[0])
  assert.match(chapterOf((await currency('qa-plain', 'currency=ISK', never)).html), /No trade basket for Qa plain/)
  for (const [slug, at] of [['qa-mark', 'currency=EUR'], ['qa-plain', 'currency=EUR'], ['qa-plain', '']]) assert.doesNotMatch(chapterOf((await currency(slug, at, never)).html), /No trade basket/, `${slug} ${at}`)
})

test('a money whose rate we may not show is no rate, and never another figure', async () => {
  const study = read.readCurrencyStudy({ ...sent('/v1/instruments/currency:qa-plain/study?currency=ISK'), missing: 'no_rate' }, 'currency:qa-plain', { code: 'ISK', money: 'GBP' })
  const text = textOf((await currency('qa-plain', 'currency=EUR', { study: ready(study) })).html)
  assert.match(text, /No rate in euros/)
})

test("one tied to the reader's money says there is nothing to compare, instead of an orbit of noise", async () => {
  const { html } = await currency('qa-peg'), text = textOf(html)
  assert.match(text, /Nothing to compare in US dollars/)
  assert.match(html, /href="\/currencies\/qa-peg\?currency=HKD"[^>]*>See trade basket/)
  assert.ok(headings(html).includes('Exchange rate'))
})

test('the countries that use a currency are links, and one tied to none says nothing', async () => {
  assert.match((await currency('qa-mark')).html, /<a href="\/countries\/qa-coast"[^>]*>Qa Coast<\/a>/)
  assert.ok(!textOf((await currency('qa-sen')).html).includes('Countries that use it'))
  assert.match(textOf((await currency('qa-sen', '', { users: FAILED })).html), /Countries that use it didn.t load/)
})

test('every tab tells the band the rate in the reader’s money', async () => {
  const { InstrumentTab } = load('components/instruments/InstrumentRoute.tsx'), { Said } = load('components/instruments/OfferedChoices.tsx'), { content } = await currency('qa-mark')
  const saidIn = (node) => (Array.isArray(node) ? node.flatMap(saidIn) : !node?.props ? [] : node.type === Said ? [node.props] : saidIn(node.props.children))
  for (const tab of ['overview', 'rates']) {
    const said = saidIn(await InstrumentTab({ basePath: '/currencies/qa-mark', content, tab, searchParams: Promise.resolve({ currency: 'JPY' }) }))
    assert.deepEqual([...said].map(({ option, study }) => [option, study.settled.data.value.unit.currency]), [['JPY', 'JPY']], tab)
  }
})

test('a currency keeps a place in the band only for a rate on its way', async () => {
  await currency('qa-mark')
  const { find } = load('components/instruments/pages/currency.tsx').default, known = found
  for (const late of [true, false]) {
    found = { ...known, study: null, late }
    assert.equal((await find('qa-mark')).identity.late, late)
  }
})

test('the band keeps the place of a rate on its way, and never says the one in dollars for it', () => {
  const band = (identity, at) => { address = at; try { return renderToStaticMarkup(React.createElement(load('components/instruments/InstrumentBand.tsx').default, { identity, basePath: '/currencies/qa-mark' })) } finally { address = '' } }
  const follows = { param: 'currency', own: 'USD', note: 'Daily rate', exact: true, codes: ['USD', 'EUR'] }
  const late = { kind: 'currency', name: 'Qa mark', code: 'EUR', line: 'Currency', value: null, change: null, follows, late: true }
  const here = { ...late, value: { value: 1.0695, unit: { kind: 'rate', currency: 'USD' }, dateLabel: 'Daily rate', date: '2026-12-24' }, change: { value: 0.2, unit: 'percent', period: 'since Dec 23, 2026', tone: 'price' } }
  assert.match(band(here, ''), /1\.0695 USD/)
  assert.doesNotMatch(band(here, ''), /aria-hidden="true" style|inline-size/)
  // One known to have no figure keeps no place for it.
  assert.doesNotMatch(band({ ...late, late: false }, ''), /inline-size/)
  // Under another money the line is on its way too.
  for (const [html, rooms] of [[band(late, ''), 3], [band(here, 'currency=EUR'), 4]]) {
    assert.equal(html.match(/inline-size:[\d.]+ch/g)?.length, rooms)
    assert.doesNotMatch(html, /1\.0695|Dec 2/)
  }
})

test('a rate after inflation by the quarter stands beside the last month of it, each named by its own date', async () => {
  const text = textOf((await currency('qa-late', '', {}, 'rates')).html), after = text.slice(text.indexOf('Policy rate after inflation'))
  assert.match(after, /Qa Calm Bank policy rate −?\d\.\d% Q3 2026 Qa Reserve policy rate −?\d\.\d% Sep 2026/)
  assert.match(after, /A quarter is compared with its last month\./)
})

test('each block fails, or reaches a limit, by itself', async () => {
  const failed = await currency('qa-mark', '', { changes: FAILED, related: FAILED }), text = textOf(failed.html)
  assert.match(text, /Change by currency didn.t load/)
  assert.match(text, /Related currencies didn.t load/)
  assert.ok(headings(failed.html).includes('Days at each rate'))
  const limit = textOf((await currency('qa-mark', '', { study: LIMIT, changes: LIMIT, related: LIMIT })).html)
  assert.equal(limit.split('in about 4 minutes').length, 2, 'a limit is said once')
})

const RATES = ['Policy rates', 'Yields in both currencies', 'Policy rate after inflation']
test('the Rates tab has the rates of both places, each line named, and the gap of the page’s currency to the other', async () => {
  const { html, content } = await currency('qa-mark', '', {}, 'rates'), text = textOf(html), parts = RATES.map((title) => text.slice(text.indexOf(title)))
  assert.deepEqual([waiting(html), headings(html)], [[], [...RATES, 'Company debt in euros']])
  assert.match(parts[0], /^Policy rates −2\.125 pts euro less US dollar Qa Union deposit rate 2\.00% Qa Reserve policy rate 4\.125% Dec 21, 2026/)
  assert.match(parts[0], /Qa Union deposit rate, its main rate since Sep 18, 2024\./)
  assert.match(parts[1], /10-year government bonds [+−]\d\.\d+ pts euro less US dollar, counted the same way Coast governments rated QQ \d\.\d+% Qa Land Treasury \d\.\d+%/)
  // A month nobody published is marked, and is a hole in both lines.
  const left = html.slice(html.indexOf('data-research-chapter="after-inflation"'))
  assert.equal(left.split('data-series-gap="2025-10"').length, 3)
  assert.deepEqual(['measure', 'ink'].map((look) => left.split(`class="SeriesChart.line" data-line="${look}"`).length - 1), [2, 2])
  assert.match(parts[2], /[+−]\d\.\d pts euro less US dollar Qa Union deposit rate −?\d\.\d% Qa Reserve policy rate −?\d\.\d%/)
  const said = text.slice(text.lastIndexOf('Policy rates and'))
  assert.match(said, /^Policy rates and Policy rate after inflation · Source: Qa Bank of Records, policy rates · our calculation: Policy rate after inflation/)
  assert.match(said, /Yields in both currencies · Source: Qa Coast Statistics, curves \(QC\)\. .*The gaps are our calculation\. ?$/)
  assert.doesNotMatch(said, /Less inflation|Gap to/)
  assert.deepEqual(content.choices.rates, content.choices.overview)
  assert.doesNotMatch(text, /_|undefined|null|NaN|central-bank:/)
})

test('a currency is read beside the reader’s own, and in itself beside the dollar, or the euro on the dollar’s page', async () => {
  const asked = []
  for (const [slug, at] of [['qa-mark', ''], ['qa-mark', 'currency=JPY'], ['qa-mark', 'currency=EUR'], ['qa-dollar', ''], ['qa-dollar', 'currency=EUR']]) for (const tab of ['overview', 'rates']) {
    const seen = []
    await currency(slug, at, { rates: (...pair) => { seen.push(pair.join()); return ready(null) }, returns: (...pair) => { seen.push(pair.join()); return ready(null) } }, tab)
    asked.push(...seen)
  }
  assert.deepEqual(asked, ['EUR,USD', 'EUR,USD', 'EUR,JPY', 'EUR,JPY', 'EUR,USD', 'EUR,USD', 'USD,EUR', 'USD,EUR', 'USD,EUR', 'USD,EUR'])
})

test('a pair without one side waits, block by block', async () => {
  const none = await currency('qa-sen', '', {}, 'rates')
  assert.deepEqual([waiting(none.html).length, headings(none.html)], [3, RATES])
  assert.doesNotMatch(textOf(none.html), /\d/)
  // A bank with no bonds and no prices of its place has its rate alone.
  const rate = await currency('qa-plain', '', {}, 'rates')
  assert.equal(waiting(rate.html).length, 2)
  assert.match(textOf(rate.html), /Qa Still Bank policy rate 3\.65%/)
  assert.deepEqual(waiting((await currency('qa-mark', '', { returns: ready(null) })).html), ['-'])
})

test('a limit is said once on the Rates tab, and a failure in each block', async () => {
  const limit = textOf((await currency('qa-mark', '', { rates: LIMIT }, 'rates')).html), failed = textOf((await currency('qa-mark', '', { rates: FAILED }, 'rates')).html)
  assert.equal(limit.split('in about 4 minutes').length, 2)
  for (const title of RATES) assert.match(failed, new RegExp(`${title} didn.t load`))
})

test('the Rates tab waits as one, and is drawn once', async () => {
  const late = (await currency('qa-mark', '', { rates: () => new Promise(() => {}) }, 'rates')).html
  assert.match(late, /^<div class="BeingBuiltPage\.awaited">/)
  assert.match(late, /role="status" aria-label="Loading /)
  assert.deepEqual([headings(late), waiting(late)], [[], []])
  // What companies owe comes after the rates, and holds nothing.
  assert.deepEqual(headings((await currency('qa-mark', '', { companies: () => new Promise(() => {}) }, 'rates')).html), RATES)
})

test('a late fund holds nothing but its own place, which is the last and as tall as what may stay there', async () => {
  const never = () => new Promise(() => {}), here = headings((await currency('qa-mark')).html)
  assert.equal(here.at(-1), 'Fund return by currency')
  for (const more of [{ returns: never }, { users: never }]) {
    const { html } = await currency('qa-mark', '', more), last = html.slice(html.indexOf('data-research-chapter="your-return"'))
    assert.deepEqual(headings(html), here.filter((title) => !more.users || title !== 'Countries that use it'))
    assert.match(last, /InPlaceOf\.place" aria-hidden="true"><div class="BeingBuiltPage\.place"[^>]*><div [^>]*data-being-built="true"/)
    assert.doesNotMatch(last, /In US dollars/)
  }
  assert.match(textOf((await currency('qa-mark', '', { returns: FAILED })).html), /Fund return by currency didn.t load/)
})

test('the fund’s return is told in both currencies, with the exchange rate’s part apart', async () => {
  const { html } = await currency('qa-mark'), part = html.slice(html.indexOf('Fund return by currency')), text = textOf(part)
  assert.match(text, /Qa Tracker of 500/)
  for (const words of ['In US dollars', 'Exchange rate', 'Return in euros, with payouts', '2026 goes to Dec 18, 2026', 'Exchange rate is the total less the return in US dollars.']) assert.ok(text.includes(words), words)
  assert.match(textOf((await currency('qa-mark', 'currency=JPY')).html), /In Japanese yen/)
})

test('what companies owe in a currency stands after its rates, over the sources, and is asked for on its own tab alone', async () => {
  const asked = [], { html } = await currency('qa-mark', '', { companies: (id) => { asked.push(id); return companies(id) } }, 'rates'), text = textOf(html)
  assert.deepEqual(asked, ['currency:qa-mark'])
  assert.deepEqual([headings(html), waiting(html)], [[...RATES, 'Company debt in euros'], []])
  assert.match(text, /112 companies report in euros, and debt in euros is not listed for them\./)
  assert.ok(text.indexOf('Company debt in euros') < text.indexOf('Policy rates and'))
  // Four of them, no such answer and no answer at all are one page: the rates alone.
  const none = await Promise.all([FAILED, LIMIT, () => ready(null)].map(async (came) => (await currency('qa-mark', '', { companies: came }, 'rates')).html))
  assert.equal(new Set(none).size, 1)
  assert.deepEqual(headings(none[0]), RATES)
  await currency('qa-mark', '', { companies: () => assert.fail('only its own tab asks') })
})

test('the money offered is the money of the list, and all of it while the list is not here', async () => {
  const { content } = await currency('qa-mark'), [choice] = content.choices.overview
  assert.deepEqual([choice.param, choice.own, choice.codes.length], ['currency', 'USD', codes.size])
  found = { ...found, codes: null }
  assert.equal('codes' in (await page.find('qa-mark')).choices.overview[0], false)
})

/* ---------- A rate in force, on the chart of two banks ---------- */

const { createElement } = packages('react'), YEARS = [{ key: '10Y', from: '2016-12-24', changes: [] }, { key: 'All', from: '2008-01-01', changes: [] }]
/** Each point opens on its figure and holds; the last one is the last day that is known. The first bank's answer has a point on the day the range starts, the second's has not. */
const EURO = [['2008-01-01', 4], ['2016-03-16', 0], ['2016-12-24', 0], ['2022-07-27', 0.5], ['2025-06-11', 2], ['2026-12-24', 2]], YEN = [['2008-01-01', 0.5], ['2010-10-05', 0.1], ['2025-01-24', 0.5], ['2026-12-18', 0.5]]
const line = (key, points, draw = 'steps') => ({ key, label: `Bank ${key}`, points: points.map(([date, value]) => ({ date, value })), draw })
function drawnOf(second, { cursor = null, gaps = [], range = '10Y', first = EURO } = {}) {
  const html = renderToStaticMarkup(createElement(load('components/charts/SeriesChart.tsx').default, { series: [line('one', first), second], unit: { kind: 'percent', decimals: 2 }, ariaLabel: 'Two rates', headline: 'none', ranges: YEARS, defaultRange: range, gaps, cursor }))
  /** Where each unbroken stretch of a line starts and ends across the plot, from 0 to 1. */
  const plot = Number(html.match(/<line x1="4" x2="([\d.]+)"/)[1]) - 4
  const spans = (look) => [...html.matchAll(new RegExp(`<path d="([^"]+)" class="SeriesChart\\.line" data-line="${look}"`, 'g'))].map(([, d]) => { const xs = [...d.matchAll(/[MLH]([\d.]+)/g)].map(([, x]) => (Number(x) - 4) / plot); return [Math.min(...xs), Math.max(...xs)].map((x) => Number(x.toFixed(2))) })
  return { one: spans('measure'), two: spans('ink'), said: html.match(/aria-valuetext="([^"]*)"/)[1] }
}

test('a rate set years ago is on the chart from the day the range starts, whichever bank’s last day the range counts from', () => {
  const { one, two } = drawnOf(line('two', YEN))
  assert.deepEqual([one, two], [[[0, 1]], [[0, 1]]])
})

test('a rate is read on every day it is in force, and its last known day is named only after it', () => {
  assert.equal(drawnOf(line('two', YEN), { cursor: '2025-06-11' }).said, 'Jun 11, 2025: Bank one 2.00%, Bank two 0.50%')
  assert.equal(drawnOf(line('two', YEN), { cursor: '2022-07-27' }).said, 'Jul 27, 2022: Bank one 0.50%, Bank two 0.10%')
  assert.equal(drawnOf(line('two', YEN), { cursor: '2026-12-24' }).said, 'Dec 24, 2026: Bank one 2.00%, Bank two 0.50% (Dec 18, 2026)')
  // A figure of a day still speaks for a hundred days and no more.
  assert.equal(drawnOf(line('two', YEN, 'line'), { cursor: '2022-07-27' }).said, 'Jul 27, 2022: Bank one 0.50%')
  // One that stopped long ago is not today's.
  assert.equal(drawnOf(line('two', [['2008-01-01', 0.5], ['2020-01-24', 0.1], ['2024-01-18', 0.1]]), { cursor: '2026-12-24' }).said, 'Dec 24, 2026: Bank one 2.00%')
})

test('a hole still stops a rate, also one that is open as the range starts', () => {
  const holed = [['2008-01-01', 0.5], ['2018-12-23', 0.5], ['2020-12-23', 0.3], ['2026-12-18', 0.3]], gap = { from: '2018-12-24', to: '2020-12-22', reason: 'Not published', series: 'two' }
  const { two } = drawnOf(line('two', holed), { gaps: [gap] })
  assert.deepEqual(two, [[0, 0.2], [0.4, 1]])
  assert.match(drawnOf(line('two', holed), { gaps: [gap], cursor: '2018-12-24' }).said, /Bank two Not published/)
  const across = [['2008-01-01', 0.5], ['2015-12-23', 0.5], ['2018-12-24', 0.3], ['2026-12-18', 0.3]]
  const open = drawnOf(line('two', across), { gaps: [{ ...gap, from: '2015-12-24', to: '2018-12-23' }] })
  assert.deepEqual(open.two, [[0.2, 1]])
  // One that was over before the range is not one of its missing dates, and stops nothing in it.
  assert.deepEqual(drawnOf(line('two', [['2008-01-01', 0.5], ['2012-12-23', 0.5], ['2013-12-24', 0.3], ['2026-12-18', 0.3]]), { gaps: [{ ...gap, from: '2012-12-24', to: '2013-12-23' }] }).two, [[0, 1]])
})

test('a rate that begins inside the range begins there, and one that ended before it is not drawn', () => {
  const late = line('two', [['2021-12-24', 1], ['2026-12-18', 1]])
  assert.deepEqual(drawnOf(late).two, [[0.5, 1]])
  assert.equal(drawnOf(late, { cursor: '2017-01-01', first: [...EURO.slice(0, 3), ['2017-01-01', 0], ...EURO.slice(3)] }).said, 'Jan 1, 2017: Bank one 0.00%')
  assert.deepEqual(drawnOf(line('two', [['2008-01-01', 0.5], ['2016-11-30', 0.5]])).two, [])
  assert.deepEqual(drawnOf(late, { range: 'All' }).one, [[0, 1]])
})
