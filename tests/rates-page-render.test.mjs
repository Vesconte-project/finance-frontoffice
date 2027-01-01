import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentBondFundsFixture } from '../e2e/fixtures/instrument-bond-funds.mjs'
import { setAuctions } from '../e2e/fixtures/instrument-auctions.mjs'
import { instrumentEventsFixture } from '../e2e/fixtures/instrument-events.mjs'
import { instrumentCommoditiesFixture } from '../e2e/fixtures/instrument-commodities.mjs'
import { instrumentCountriesFixture } from '../e2e/fixtures/instrument-countries.mjs'
import { instrumentMarketCompaniesFixture } from '../e2e/fixtures/instrument-market-companies.mjs'
import { linkOf } from '../e2e/fixtures/links.mjs'
import { instrumentFundFixture } from '../e2e/fixtures/instrument-funds.mjs'
import { gapPoints, instrumentYieldGapsFixture } from '../e2e/fixtures/instrument-yield-gaps.mjs'
import { BANKS, instrumentRatesFixture, interestOn, yieldOn } from '../e2e/fixtures/instrument-rates.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The pages of government bonds and central banks, drawn as the site draws them: which blocks are real, which wait, and what a choice in the address changes. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** An answer that is here: read at once, and also what comes of it. */
const settled = (value) => ({ settled: value, then: (next) => { const made = next(value); return made && typeof made === 'object' && 'then' in made ? made : settled(made) } })
let size = 900
const chart = ({ children }) => children({ width: size, height: 320 })
/** The address the reader is at, and what the backend has. */
let address = '', found = null, listed = null
const answers = {}
const answer = (name) => (...asked) => (typeof answers[name] === 'function' ? answers[name](...asked) : answers[name])
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/times-source': { timesOf: (...asked) => times(...asked) },
  '@/lib/instruments/events-source': { instrumentEvents: answer('events'), instrumentAuctions: answer('auctions'), inHand: async (came) => (came.late ? null : 'settled' in came ? came.settled : Promise.race([came, new Promise((none) => { setTimeout(none, 50, null) })])) },
  '@/lib/instruments/positions-source': { positionsOf: answer('positions') },
  '@/lib/instruments/probabilities-source': { rateProbabilities: () => ({ settled: { state: 'ready', data: null } }) },
  '@/lib/instruments/rates-source': { findCurve: async () => found, findBank: async () => found, yieldStudy: answer('study'), bankStudy: answer('study'), curveNow: answer('now'), curveHistory: answer('history'), bankMoves: answer('moves'), bankRates: answer('rates') },
  '@/lib/instruments/country-source': { yieldsByCountry: answer('ranking'), companiesAbove: answer('above') },
  '@/lib/instruments/bond-funds-source': { bondFunds: answer('holders') },
  '@/lib/instruments/yield-gap-source': { bondsRelated: answer('near'), gapAnswer: answer('gap') },
  '@/lib/instruments/fund-source': { fundMoves: answer('fund') },
  // The rate path has a test of its own (forecasts-render.test.mjs).
  '@/lib/instruments/forecasts-source': { instrumentForecasts: () => settled({ state: 'ready', data: null }) },
  '@/lib/instruments/listed-page': { listedPage: async () => listed },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children, 'aria-current': current }) => React.createElement('a', { href, className, 'aria-current': current }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/yields/qa', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams(address) },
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
  // A new context has a clock of its own: this one follows the test's, also while a test holds it on a day.
  runInNewContext(code, { get Date() { return Date }, exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}

const read = load('lib/instruments/rates-reader.ts')
const positions = load('lib/instruments/positions-reader.ts')
const { BeingBuiltTab } = load('components/instruments/BeingBuiltPage.tsx')
const { BEING_BUILT } = load('lib/instruments/being-built.ts')
const curves = load('components/instruments/pages/yields.tsx').default, banks = load('components/instruments/pages/central-bank.tsx').default
const sent = (address) => { const url = new URL(address, 'https://x.test'); return structuredClone(instrumentRatesFixture(url.pathname, url.searchParams).body) }
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
/** The falls and the periods: what the stub has of one page of the kind stands for every other, and `untimed` is a backend that does not know the question. */
let untimed = false
const times = (kind, id) => {
  if (untimed) return ready(null)
  const { body } = instrumentTimesFixture(`/v1/instruments/${instrumentTimesFixture(`/v1/instruments/${id}/times`).status === 200 ? id : 'yields:qa-land'}/times`)
  return ready(load('lib/instruments/times-reader.ts').readTimes({ ...body, instrument: { ...body.instrument, id, kind } }, id, kind))
}
const { tabsOf } = load('lib/instruments/page.ts')
const { readInstrumentEvents } = load('lib/instruments/events-reader.ts')
/** What the stub has of an instrument's events; a backend that does not know the question has none. */
const events = (id, on, which) => { const { status, body } = instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(`${which === 'due' ? 'from=2026-12-25&to=2027-01-22' : which === 'meetings' ? `kind=meeting&from=${on ?? '2026-12-25'}` : ''}${on ? `&known_on=${on}` : ''}`)); return status === 500 ? FAILED : ready(status === 200 ? readInstrumentEvents(body, id) : null) }
/** Its auctions, which are asked for by name, as the stub has them in one of its states. */
const auctions = (id, from) => { const { status, body } = instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(`kind=auction${from ? `&from=${from}` : ''}`)); return status === 200 ? ready(readInstrumentEvents(body, id)) : status === 429 ? LIMIT : status === 500 ? FAILED : ready(null) }
/** The positions the stub backend has of an instrument, or that it has none. */
const held = (id, line = 'positions') => { const { status, body } = instrumentCommoditiesFixture(`/v1/instruments/${id}/study`, new URLSearchParams(`line=${line}`)); return ready(status === 200 ? positions.readPositions(structuredClone(body), id, id.split(':')[0]) : null) }
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** Each block that waits, by its title: its own, or its chapter's. */
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
const between = (text, from, to) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from) + from.length))
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const VALUES = '/v1/instruments/values'
/** The companies the stub has beside the bonds of one address; a backend that does not know the question has none. */
const above = (id, on, line) => { const { status, body } = instrumentMarketCompaniesFixture(`/v1/instruments/${id}/market-companies`, new URLSearchParams(`over=${line}`)); return ready(status === 200 && !on ? load('lib/instruments/country-companies-reader.ts').readCompaniesAbove(structuredClone(body), id, line) : null) }
/** The funds the stub has that hold the bonds of one address; a backend that does not know the question has none. */
const holders = (kind, id) => { const came = instrumentBondFundsFixture(`/v1/instruments/${id}/related`); return came?.status === 500 ? FAILED : ready(came && load('lib/instruments/bond-funds-reader.ts').readBondFunds(came.body, id, kind)) }
async function curve(slug, tab, at = '', more = {}) {
  const id = `yields:${slug}`, study = (line) => read.readYieldStudy(sent(`/v1/instruments/${id}/study${line ? `?line=${line}` : ''}`), id), own = study(), { days } = own
  Object.assign(answers, {
    events, auctions, above, holders, positions: held, ranking: ready(null), near: ready(null), gap: () => assert.fail('no gap is asked for'),
    study: (_, line) => ready(study(line)), now: ready(read.readCurveNow(sent(`${VALUES}?instrument=${id}&${read.curveQuery(days, slug === 'qa-older' ? [] : undefined)}`), days)),
    history: (_, figure) => { const body = sent(`${VALUES}?instrument=${id}&every=month&figures=${figure}`); return ready(body.rows.length ? read.readCurveHistory(body) : null) }, ...more,
  })
  found = { id, name: own.name, study: own }
  return drawn(curves, slug, tab, at)
}
async function bank(slug, at = '', more = {}, tab = 'overview') {
  const id = `central-bank:${slug}`, study = read.readBankStudy(sent(`/v1/instruments/${id}/study`), id)
  Object.assign(answers, { events, study: ready(study), moves: ready(read.readBankMoves(sent(`${VALUES}?kind=central-bank&every=month&from=2023-12-01`), id)), rates: ready(read.readBankRates(sent(`${VALUES}?kind=central-bank&dates=2026-12-25,2025-12-25`), id)), ...more })
  found = { id, name: study.name, study }
  return drawn(banks, slug, tab, at)
}
async function drawn(source, slug, tab, at) {
  const content = await source.find(slug)
  address = at
  try { return { content, html: renderToStaticMarkup(await content.tabs[tab](Object.fromEntries(new URLSearchParams(at)))) } } finally { address = '' }
}

/* ---------- Real blocks among those that wait ---------- */

const TAB = { lead: { id: 'study', title: 'Rate', panels: [{ title: 'Rate', says: 'S.', height: { phone: 200, wide: 280 } }], aside: { title: 'Key readings', says: 'R.', height: { phone: 130, wide: 130 } } }, chapters: [{ id: 'pay', title: 'Pay', panels: [{ title: 'One', says: 'A.', height: { phone: 130, wide: 170 } }, { title: 'Two', says: 'B.', height: { phone: 130, wide: 170 } }] }] }
const tabOf = (props) => renderToStaticMarkup(React.createElement(BeingBuiltTab, { tab: TAB, name: 'Qa', ...props }))
const REAL = React.createElement('b', null, 'REAL')

test('a tab without a real block has every place', () => {
  const html = tabOf({})
  assert.deepEqual(waiting(html), ['-', 'Key readings', 'One', 'Two'])
  assert.ok(!html.includes('data-mixed'))
})

test('a real block takes its own place by chapter and title, and its neighbours wait, low', () => {
  const html = tabOf({ real: { pay: { actions: 'ACTS', measure: 'red', blocks: { Two: () => REAL } } }, foot: 'FOOT' })
  assert.deepEqual(waiting(html), ['-', 'Key readings', 'One'])
  assert.match(textOf(html), /Pay ACTS One Being built A\. REAL FOOT/)
  assert.match(html, /data-mixed="true"/)
  assert.match(html, /--chapter-measure:red/)
})

test('a block whose answer has nothing for it draws the place that waits, and a whole chapter is given the place of its card', () => {
  assert.deepEqual(waiting(tabOf({ real: { pay: { blocks: { Two: (place) => place } } } })), ['-', 'Key readings', 'One', 'Two'])
  const html = tabOf({ real: { study: { whole: (card) => React.createElement('section', null, 'WHOLE', card) } } })
  assert.deepEqual(waiting(html), ['Key readings', 'One', 'Two'])
  assert.match(textOf(html), /^ ?WHOLE Key readings/)
})

test('a name that is no chapter or block of the tab is a mistake, never a block that waits unseen', () => {
  assert.throws(() => tabOf({ real: { paid: { blocks: {} } } }), /No chapter «paid»/)
  assert.throws(() => tabOf({ real: { pay: { blocks: { Three: () => REAL } } } }), /No block «Three» in «pay»/)
  assert.throws(() => tabOf({ real: { study: { blocks: { Readings: () => REAL } } } }), /No block «Readings»/)
})

/* ---------- Government bonds ---------- */

test('the overview of a government has its figures, and only what no source gives still waits', async () => {
  const { html, content } = await curve('qa-land', 'overview'), text = textOf(html)
  assert.deepEqual(waiting(html), ['10-year, by country', '-', 'Closest'])
  assert.deepEqual(headings(html), ['10-year yield', 'Falls of 20% or more', 'Change by period', 'Yields by maturity', 'Interest on $1,000', 'Change in yields', 'Yields by country', 'Gap to the euro area', 'Daily changes', '10-year yield, daily change', 'Events', 'Futures positions', 'Net position by holder', 'Net position over time', 'Related government bonds'])
  assert.equal(content.mark, undefined)
  assert.match(text, new RegExp(`${yieldOn('yields:qa-land', '10y', '2026-12-22').toFixed(2)}% Dec 22, 2026 The yield (rose|fell) \\d\\.\\d\\d pts since Jan 2, 1985`))
  assert.match(text, /· Source: Qa Land Debt Office, table L-1 · our calculation: Inflation priced in, Slope, Gap to the euro area and Interest /)
  assert.match(text, /Gap to the euro area · Source: Qa Coast Statistics, curves \(QC\) · our calculation /)
  assert.match(text, /Policy rate · Source: Qa Bank of Records, policy rates\. Falls of 20% or more and Change by period · Source: Qa Exchange · our calculation Inflation · Source: Qa Office · our calculation Inflation · Source: Qa Land Statistics, prices \(P-1\) · our calculation Unemployment · Source: Qa Land Statistics, work \(W-1\)\. Futures positions and Net positions · Source: Qa Futures Commission, positions of traders, futures only · our calculation: Net positions Changes are worked out from the published yields\./)
  assert.match(text, /Against coast governments rated QQ\. Both yields are counted the same way/)
  assert.equal(text.split('Qa Land Debt Office').length, 2, 'the source is said once')
})

const COUNTRIES = load('lib/instruments/country-reader.ts'), PLACE = '10-year, by country'
const ranked = (own = 'country:qa-north', change = () => {}) => { const { body } = instrumentCountriesFixture('/v1/instruments/values', new URLSearchParams('kind=country&figures=ten_year_yield&every=month&from=2026-07-01')), sentNow = structuredClone(body); change(sentNow); return ready(COUNTRIES.readYieldsByCountry(sentNow, own)) }
const listIn = (html) => html.slice(html.indexOf('aria-label="10-year yield by country"')).split('</ol>')[0]
test('the bonds of a country have what every government pays, the highest first, with the page’s own marked', async () => {
  const { html } = await curve('qa-land', 'overview', '', { ranking: ranked() }), text = textOf(html), list = listIn(html), rows = list.split('<li').slice(1)
  assert.deepEqual([waiting(html), rows.length], [['-', 'Closest'], 19])
  assert.match(text, /10-year, by country Oct 2026 /)
  assert.ok(rows.every((row) => /href="\/countries\/[a-z0-9-]+"/.test(row)))
  assert.deepEqual(rows.filter((row) => row.includes('aria-current="true"')).map((row) => /href="([^"]+)"/.exec(row)[1]), ['/countries/qa-north'])
  // One with an older month says it, has no bar, and is last.
  assert.match(textOf(`<li${rows.at(-1)}`), /Qa Place 7 Aug 2026 3\.77%/)
  assert.ok(!rows.at(-1).includes('RankedBars.bar') && rows.slice(0, -1).every((row) => row.includes('RankedBars.bar') && !textOf(`<li${row}`).includes('2026')))
  assert.match(text, /Average of the month, with interest counted once a year in every country\. The page’s other yields count it twice a year, which gives a slightly lower figure for the same bond\./)
  assert.match(html, /data-place="column"/)
  assert.match(text, /Yields by country · Source: Qa Bank of Records/)
  // Bonds that several countries share are those of none, and a page that counts otherwise does not say that it counts twice.
  const shared = await curve('qa-coast', 'overview', '', { ranking: ranked(null) })
  assert.ok(!listIn(shared.html).includes('aria-current') && !textOf(shared.html).includes('twice a year, as markets'))
})

/* ---------- One government beside others ---------- */

const GAPS = load('lib/instruments/yield-gap-reader.ts'), NORTH = 'country:qa-north'
const comparedSent = (id, end, query = '') => structuredClone(instrumentYieldGapsFixture(`/v1/instruments/${id}/${end}`, new URLSearchParams(`line=ten_year_yield${query}`)).body)
const near = (id = NORTH, change = () => {}) => { const body = comparedSent(id, 'related'); change(body); return ready(GAPS.readBondsRelated(body, id)) }
const gapOf = (id, against) => ready(GAPS.readCountryGap(comparedSent(id, 'study', `&against=${against}`), id, against))
const optionsIn = (html, label) => { const [, list] = new RegExp(`<span>${label}</span><select[^>]*>(.*?)</select>`).exec(html) ?? []; return list ? [...list.matchAll(/<option value="([^"]*)"( selected="")?>(.*?)<\/option>/g)].map(([, key, chosen, name]) => ({ key, name, chosen: Boolean(chosen) })) : null }

test('the gap of the page’s own curve opens first, and every other country can take its place', async () => {
  const { html } = await curve('qa-land', 'overview', '', { ranking: ranked(), near: near() }), options = optionsIn(html, 'Country')
  assert.ok(headings(html).includes('Gap to the euro area'))
  assert.match(textOf(html), /not the difference of the two as published\. Above zero, this page’s yield is the higher one\./)
  assert.equal(options.length, 19, 'the euro area and the 18 others')
  assert.deepEqual(options.slice(0, 3), [{ key: 'euro-area', name: 'Euro area', chosen: true }, { key: 'hungary', name: 'Qa Hungary', chosen: false }, { key: 'iceland', name: 'Qa Iceland', chosen: false }])
  assert.ok(!options.some(({ key }) => key === 'qa-north'), 'never less itself')
  assert.match(textOf(html), /10-year yield, points/)
})

test('the gap to the euro area waits for nothing but its own curve, with room for the countries', async () => {
  const never = new Promise(() => {})
  const { html } = await curve('qa-land', 'overview', '', { ranking: ranked(), near: never })
  assert.ok(headings(html).includes('Gap to the euro area'))
  assert.match(html, /<span>Country<\/span><select[^>]*disabled=""[^>]*><option value="euro-area" selected="">Euro area<\/option>/)
})

test('without a curve to compare with, the gap opens on a country and says what is taken from what', async () => {
  const asked = []
  const { html } = await curve('qa-slow', 'overview', '', { positions: ready(null), ranking: ranked('country:qa-place-2'), near: near('country:qa-place-2'), gap: (...ids) => { asked.push(ids); return gapOf(...ids) } }), text = textOf(html), [last] = gapPoints('country:qa-place-2', 'country:hungary').slice(-1)
  assert.deepEqual(asked, [['country:qa-place-2', 'country:hungary']], 'one gap is asked for, and no other')
  assert.ok(headings(html).includes('Qa Place 2 minus Qa Hungary'))
  assert.match(text, /Average of each month, with interest counted once a year in both countries\. Above zero, the first country pays more\./)
  assert.ok(text.includes(`${last.value < 0 ? '−' : ''}${Math.abs(last.value).toFixed(2)}`) && text.includes('Oct 2026'))
  assert.deepEqual(optionsIn(html, 'Country').filter(({ chosen }) => chosen).map(({ key }) => key), ['hungary'])
})

test('the gap opens on Germany, or on the United States, where one of them is among the countries', async () => {
  const asked = [], as = (names) => (body) => { for (const [from, to] of Object.entries(names)) for (const one of [...body.rows, ...body.instruments]) for (const key of ['instrument', 'id']) if (one[key] === from) one[key] = to }
  const at = (own, names) => curve('qa-slow', 'overview', '', { positions: ready(null), ranking: ranked(own, as(names)), near: near('country:qa-place-2'), gap: (...ids) => { asked.push(ids[1]); return FAILED } })
  await at('country:qa-place-2', { 'country:qa-place-5': 'country:germany', 'country:qa-place-6': 'country:united-states' })
  await at('country:germany', { 'country:qa-place-5': 'country:germany', 'country:qa-place-6': 'country:united-states' })
  assert.deepEqual(asked, ['country:germany', 'country:united-states'])
})

test('a month without a gap is said under the line', async () => {
  const { html } = await curve('qa-slow', 'overview', '', { positions: ready(null), ranking: ranked('country:qa-place-2'), near: near('country:qa-place-2'), gap: () => gapOf('country:qa-place-2', 'country:qa-place-3') })
  assert.match(textOf(html), /Jan 2015 to Mar 2015: not published/)
})

test('a gap that cannot be drawn says why in its place, and the choice of another stays', async () => {
  const at = (gap) => curve('qa-slow', 'overview', '', { positions: ready(null), ranking: ranked('country:qa-place-2'), near: near('country:qa-place-2'), gap: () => gap })
  const few = await at(gapOf('country:qa-place-2', 'country:qa-place-7')), failed = await at(FAILED), limit = await at(LIMIT)
  assert.match(textOf(few.html), /Too few shared months/)
  assert.match(textOf(failed.html), /Qa Place 2 minus Qa Hungary didn.t load/)
  assert.match(textOf(limit.html), /in about 4 minutes/)
  for (const { html } of [few, failed, limit]) assert.equal(optionsIn(html, 'Country').length, 18)
})

test('the countries are offered only where the backend can answer, and a page of none waits', async () => {
  const older = await curve('qa-land', 'overview', '', { ranking: ranked() }), shared = await curve('qa-coast', 'overview', '', { ranking: ranked(null) })
  assert.equal(optionsIn(older.html, 'Country'), null)
  assert.ok(headings(older.html).includes('Gap to the euro area'), 'the block of before')
  assert.deepEqual(waiting(shared.html), ['Gap between countries', 'Events', '-', 'Closest'])
  // Its country is known and the backend is one without the question.
  assert.ok(waiting((await curve('qa-slow', 'overview', '', { positions: ready(null), ranking: ranked('country:qa-place-2') })).html).includes('Gap between countries'))
  const failed = await curve('qa-coast', 'overview', '', { ranking: FAILED })
  assert.match(textOf(failed.html), /Gap between countries didn.t load/)
})

test('the related bonds are countries alone, with how alike they moved said plainly', async () => {
  const { html } = await curve('qa-land', 'overview', '', { ranking: ranked(), near: near() }), text = textOf(html), list = html.slice(html.indexOf('Closest')).split('</ul>')[0]
  assert.deepEqual(waiting(html), [])
  assert.match(text, /The nearer, the more it moves with|Moves with the Qa North 10-year/)
  assert.match(text, /How alike the yields moved from month to month, Oct 2021 to Oct 2026\./)
  assert.equal(list.split('<li').length - 1, 8)
  assert.ok([...list.matchAll(/href="([^"]+)"/g)].every(([, href]) => href.startsWith('/countries/')))
  assert.match(textOf(list), /Qa Place 1 \+0\.93 \([^)]+\), luck less than 1 in 100 \+0\.04 pts/)
  assert.ok(!/correlat/i.test(text))
  assert.match(text, /Related government bonds · Source: Qa Bank of Records/)
})

test('a list of too few countries says so, one that failed keeps its room, and one that nobody can ask for waits', async () => {
  const few = await curve('qa-land', 'overview', '', { near: near('country:qa-place-8') }), failed = await curve('qa-land', 'overview', '', { near: FAILED })
  assert.match(textOf(few.html), /Related government bonds Too few countries|Related government bonds: Too few countries/)
  assert.match(textOf(failed.html), /Related government bonds didn.t load/)
  assert.deepEqual(waiting((await curve('qa-land', 'overview')).html).slice(-2), ['-', 'Closest'])
})

test('on a phone the list opens on seven rows, wherever the page’s own country stands', async () => {
  const open = async (own, change) => listIn((await curve('qa-land', 'overview', '', { ranking: ranked(own, change) })).html).split('<li').slice(1).filter((row) => !row.includes('data-late="phone"')).length
  assert.deepEqual([await open('country:qa-north'), await open('country:qa-place-4'), await open(null), await open('country:qa-north', (body) => { body.rows = body.rows.filter(({ instrument }) => instrument !== 'country:qa-place-7') })], [7, 7, 7, 7])
})

test('without the yields of two countries the place is the one it was, and a list that fails or is late keeps its room', async () => {
  const none = await curve('qa-land', 'overview'), failed = await curve('qa-land', 'overview', '', { ranking: FAILED })
  assert.deepEqual([waiting(none.html)[0], none.html.includes('data-place="column"')], [PLACE, false])
  assert.match(textOf(none.html), /What each government pays to borrow for ten years, the highest first\./)
  assert.match(textOf(failed.html), /10-year, by country didn.t load/)
  // The room is a list as long as the real one, unseen.
  assert.match(failed.html, /class="InPlaceOf\.place" aria-hidden="true"/)
  assert.equal(listIn(failed.html).split('<li').length - 1, 19)
  assert.ok(!listIn(failed.html).includes('href='))
})

test('the maturity of the address holds in every block, and another one is no maturity', async () => {
  const { html } = await curve('qa-land', 'overview', 'maturity=30y')
  assert.deepEqual(headings(html).filter((title) => /year/.test(title)), ['30-year yield', '30-year yield, daily change'])
  assert.match(textOf(html), new RegExp(`${yieldOn('yields:qa-land', '30y', '2026-12-22').toFixed(2)}% Dec 22, 2026`))
  assert.ok(headings((await curve('qa-land', 'overview', 'maturity=8y')).html).includes('10-year yield'))
  // Futures are of some maturities: the page has those of its own, or none.
  assert.ok(headings(html).includes('Futures positions'))
  assert.ok(!headings((await curve('qa-land', 'overview', 'maturity=5y')).html).includes('Futures positions'))
})

test('a curve without bonds that follow prices, and whose yields are no price of a bond, keeps those blocks waiting', async () => {
  const { html } = await curve('qa-coast', 'overview')
  assert.deepEqual(waiting(html), ['10-year, by country', 'Gap between countries', 'Events', '-', 'Closest'])
  assert.ok(headings(html).includes('Change in yields'))
  const lower = await curve('qa-coast', 'curve')
  assert.deepEqual(waiting(lower.html), ['Break-even yield rise', 'Bond price change'])
  assert.ok(!textOf(lower.html).includes('Before inflation'), 'one kind is no choice')
})

test('the interest of a year is said in the money of the bonds, and waits on a backend that has none', async () => {
  for (const [slug, money] of [['qa-land', '$'], ['qa-coast', '€']]) {
    const { html } = await curve(slug, 'overview'), text = textOf(html)
    assert.ok(headings(html).includes(`Interest on ${money}1,000`), slug)
    assert.ok(text.includes(`${money}${interestOn(`yields:${slug}`, '10y', '2026-12-22').toFixed(2)}`), slug)
    assert.match(text, /In a year, by years to repayment/)
    assert.match(text, /A yearly rate at every maturity, also under a year\./)
    assert.doesNotMatch(text, /Worked out from the yield/)
    assert.match(text, /our calculation: [^·]*Interest /)
    assert.doesNotMatch(textOf((await curve(slug, 'curve')).html), /Interest /)
  }
  const { html } = await curve('qa-older', 'overview')
  assert.deepEqual(waiting(html), ['Interest by maturity', '10-year, by country', 'Events', '-', 'Closest'])
})

test('the curve draws past dates, two kinds, prices and every maturity', async () => {
  const { html } = await curve('qa-land', 'curve'), text = textOf(html)
  assert.deepEqual(waiting(html), [])
  assert.deepEqual(headings(html), ['Yield curve', 'Yield history', 'Yield', 'Yield sensitivity', 'Break-even yield rise', 'Bond price change', 'Implied 1-year rates', 'All maturities', 'Yield and change'])
  assert.match(text, /Last close, Dec 22, 2026/)
  assert.match(text, /A month ago, Nov 20, 2026/)
  // One source needs no list of its figures, but those that are ours are named.
  assert.match(text, /Source: Qa Land Debt Office, table L-1 · our calculation: Bond price change, Break-even yield rise and Implied 1-year rates Changes and gaps to the 10-year/)
  assert.match(text, /Before inflation/)
  assert.ok(!text.includes('10-year range'))
  assert.equal([...html.matchAll(/aria-label="Qa Land government bond yields by maturity"/g)].length, 2)
})

test('the implied rates say what they are, beside the past day that the curve is compared with', async () => {
  const part = async (slug, at = '') => { const { html } = await curve(slug, 'curve', at), from = html.indexOf('data-research-chapter="ahead"'); return html.slice(from, html.indexOf('data-research-chapter="maturities"', from)) }
  const html = await part('qa-land'), text = textOf(html)
  assert.match(text, /Implied 1-year rates Percent a year, paid in two halves Last close, Dec 22, 2026 A month ago, Nov 20, 2026/)
  assert.match(text, /The rate that the yields of a day imply for those years, not a forecast\./)
  assert.doesNotMatch(text, /expected|No rates/i)
  for (const line of ['measure', 'ink']) assert.equal(html.split(`<g data-line="${line}"`).length, 2, line)
  // The steps run from today to the end of year 10.
  const xs = [...html.match(/<path d="([^"]+)"/)[1].matchAll(/[MH]([\d.]+)/g)].map(([, x]) => Number(x)), [, left, right] = html.match(/<line x1="([\d.]+)" x2="([\d.]+)"/)
  assert.deepEqual([xs[0], xs.at(-1)].map(Math.round), [left, right].map((x) => Math.round(Number(x))))
  assert.equal(Math.round(xs.at(-2)), Math.round(Number(left) + (Number(right) - Number(left)) * 0.7), 'the last step is three years long')
  assert.match(textOf(await part('qa-land', 'compare=5Y')), /5 years ago, Dec 22, 2021/)
  for (const [at, why] of [['compare=5Y', 'No rates on Dec 22, 2021: a maturity has no yield that day.'], ['compare=10Y', 'No rates on Dec 21, 2016: the yields of that day imply no possible rate.']]) {
    const gone = await part('qa-gaps', at)
    assert.ok(textOf(gone).includes(why), why)
    assert.equal(gone.split('<g data-line="ink"').length, 1)
  }
  assert.deepEqual(waiting((await curve('qa-older', 'curve')).html), ['-'])
})

test('each choice of the curve opens from the address', async () => {
  const at = async (address) => textOf((await curve('qa-land', 'curve', address)).html)
  assert.match(await at('date=1999-08&compare=5Y'), /Chosen date, Aug 1999 .*Last close, Dec 22, 2026 .*5 years ago, Dec 22, 2021/)
  assert.match(await at('at=1995-03'), /Pressed date, Mar 1995/)
  assert.match(await at('yield=real&date=1999-08'), /Chosen date, Jan 2003/)
  const { html } = await curve('qa-land', 'curve', 'held=3&rise=2&shade=gap')
  for (const label of ["Rise in yield that takes three years' income away, by maturity", "Change of a bond's price if yields rise 2 points, by maturity"]) assert.ok(html.includes(`aria-label="${label.replace(/'/g, '&#x27;')}"`), label)
  assert.ok(headings(html).includes('Gap to the 10-year'))
  // What is not there opens as if nothing was asked.
  assert.ok(!(await at('date=1899-01&compare=9Y&held=7')).includes('Chosen date'))
})

test('a maturity that was not published is blank in the field, and says so', async () => {
  const { CurveField, terms, dates, measure } = { CurveField: load('components/charts/CurveField.tsx').default, terms: [{ key: 'a', label: '1Y', name: '1 year', at: 1 }], dates: ['2020-03', '2020-06', '2020-09'], measure: { key: 'yield', label: 'Yield', unit: { kind: 'percent', decimals: 2 }, signed: false, rows: [[1, null, -0.5]] } }
  const of = (rows) => renderToStaticMarkup(React.createElement(CurveField, { terms, dates, ariaLabel: 'x', measure: { ...measure, rows } }))
  assert.equal([...of([[1, null, -0.5]]).matchAll(/class="CurveField\.cell"/g)].length, 2)
  assert.equal([...of([[1, null, 1]]).matchAll(/class="CurveField\.cell"/g)].length, 2, 'a blank parts two cells of one shade')
  assert.equal([...of([[null, null, 1]]).matchAll(/class="CurveField\.blank"/g)].length, 1, 'one place for all of a hole')
  assert.match(of([[1, 1, null]]), /aria-valuetext="Sep 2020, 1 year: not published"/)
  assert.match(textOf(of([[1, null, -0.5]])), /[-−]0\.50% 1\.00%/)
  assert.match(textOf(of([[1, null, 0.5]])), /0\.00% 1\.00%/)
})

test('past dates that did not load are said to be missing; the curve stays', async () => {
  const { html } = await curve('qa-land', 'curve', '', { history: FAILED }), text = textOf(html)
  assert.match(text, /Past dates didn’t load\. Reload the page to see them\./)
  assert.match(text, /Last close, Dec 22, 2026/)
  assert.match(text, /Yield history didn’t load/)
  assert.ok(!(await curve('qa-coast', 'curve')).html.includes('Past dates'))
})

test('the changes and the table write what is missing as missing', async () => {
  const TermTable = load('components/instruments/bonds/TermTable.tsx').default, row = { key: '1y', name: '1 year', yield: 2, day: 0.01, month: null, year: 0.3 }
  const html = renderToStaticMarkup(React.createElement(TermTable, { ariaLabel: 'x', rows: [row, { ...row, key: '2y', name: '2 years', yield: null }] }))
  assert.equal(html.split('Not published').length > 2, true)
  assert.ok(!/NaN|null/.test(textOf(html)))
})

test('a change that starts before its period says since when, beside it or in the head it stands under', () => {
  const draw = (file, name, props) => { const made = renderToStaticMarkup(React.createElement(load(file)[name], props)); return { html: made, text: textOf(made).trim() } }
  const change = { value: 3.2, unit: 'percent', tone: 'price', period: 'in 12 months' }, late = 'since Nov 3, 2025', since = { ...change, late }
  const both = (drawn, usual, says) => { assert.match(drawn(change).text, usual); assert.ok(!drawn(change).text.includes('since')); assert.match(drawn(since).text, says) }
  both((moved) => draw('components/instruments/LastYear.tsx', 'default', { name: 'Qa', change: moved }), /3\.2% in 12 months$/, /3\.2% since Nov 3, 2025$/)
  const ties = (moved) => [{ key: 'a', kind: 'index', name: 'Qa One', short: 'One', href: '/indexes/a', group: 'Indexes', link: linkOf(0.8, 60, 1), basis: '60 months', mini: [1, 2], change: moved }]
  both((moved) => draw('components/instruments/Related.tsx', 'default', { label: 'related', name: 'Qa', line: [1, 2], connections: ties(moved) }), /Closest 12 months Qa One \+0\.80 \([^)]+\), luck less than 1 in 100 \+3\.2%/, /Closest 12 months Qa One \+0\.80 \([^)]+\), luck less than 1 in 100 since Nov 3, 2025 \+3\.2%/)
  const { yearFigure } = load('components/instruments/blocks/fund-cells.tsx')
  both((moved) => { const html = renderToStaticMarkup(yearFigure(undefined).cell({ change: moved, line: null, without: {}, name: 'Qa' })); return { html, text: textOf(html).trim() } }, /^\+3\.2%$/, /^\+3\.2% since Nov 3, 2025$/)
  // A column whose every row starts on one day says it once, in its head.
  const row = { key: '1y', name: '1 year', yield: 2, day: 0.01, month: 0.1, year: 0.3 }, table = (late) => draw('components/instruments/bonds/TermTable.tsx', 'default', { ariaLabel: 'x', rows: [row], late })
  assert.deepEqual([table(undefined).text, table({ day: null, week: late, month: null, year: null }).text].map((text) => text.includes('since')), [false, false])
  assert.match(table({ day: null, week: null, month: null, year: late }).html, /<button[^>]*aria-label="1 year, since Nov 3, 2025"/)
  assert.match(table({ day: null, week: null, month: null, year: late }).text, /1 year 1Y since Nov 3, 2025/)
  const columns = (late) => draw('components/instruments/bonds/YieldBlocks.tsx', 'YieldChanges', { pay: [{ key: '10y', label: '10 years', name: '10 years', week: 0.1, month: 0.2, year: 0.3 }], late, selected: '10y' }).text
  assert.match(columns(undefined), /In 1 week In 1 month/)
  assert.match(columns({ day: null, week: null, month: late, year: null }), /In 1 week In 1 month, since Nov 3, 2025/)
  const map = (member) => draw('components/charts/Treemap.tsx', 'default', { ariaLabel: 'x', period: 'in 1 year', groups: [{ key: 'g', name: 'Qa group', weight: 100, members: [{ key: 'm', name: 'Qa firm', weight: 100, change: 3.2, ...member }] }] }).html
  assert.match(map({}), /3\.2% in 1 year"/)
  assert.match(map({ late }), /3\.2% in 1 year, since Nov 3, 2025"/)
})

test('a policy rate whose year starts early says since when under its change', async () => {
  const data = read.readBankRates(sent(`${VALUES}?kind=central-bank&dates=2026-12-25,2025-12-25`), 'central-bank:qa-reserve'), of = async (late) => textOf((await bank('qa-reserve', '', { rates: ready({ ...data, rows: data.rows.map((row) => (row.key.endsWith('qa-union') ? { ...row, late } : row)) }) })).html)
  assert.ok(!/In 1 year \+0\.25 since/.test(await of(null)))
  assert.match(await of('since Nov 3, 2025'), /In 1 year \+0\.25 since Nov 3, 2025/)
})

/* ---------- Central banks ---------- */

test('a bank with many moves has its rate, every bank, its rounds and the other banks', async () => {
  const { html, content } = await bank('qa-reserve'), text = textOf(html)
  assert.deepEqual(waiting(html), ['Next meeting', 'Closest'])
  assert.deepEqual(headings(html), ['Policy rate', 'Falls of 20% or more', 'Change by period', 'Rate decisions', 'Rate moves by bank', 'Rate cycles', 'Policy rate', 'World shares', 'Related central banks', 'Rate and change'])
  assert.match(text, /4\.125% Dec 21, 2026 The rate fell 3\.88 pts since Jan 2, 1990/)
  assert.deepEqual([content.identity.value.date, content.identity.change.period], ['2026-12-21', 'in force since Dec 10, 2026'])
  assert.ok(!/decided/i.test(text))
  assert.match(text, /Points since before the first cut/)
  assert.match(textOf((await bank('qa-reserve', 'turn=rises')).html), /Points since before the first rise/)
  assert.match(text, /Rates by bank/)
  // The page's own bank is not beside itself.
  const table = /<table role="table"[^]*?<\/table>/.exec(html)[0]
  assert.ok(!table.includes('Qa Reserve') && table.includes('href="/central-banks/qa-union"'))
})

test('a bank has the falls of shares of its place and how far its rate moved, and one of no place says that it has no inflation', async () => {
  const text = textOf((await bank('qa-reserve')).html), falls = between(text, 'Falls of 20% or more', 'Change by period'), changes = between(text, 'Change by period', 'Rate decisions')
  assert.match(falls, /^Falls of 20% or more Qa Prices, in US dollars, high to low, and .*, in points, over the same dates/)
  assert.match(falls, /−4\.25/)
  assert.match(changes, /Years of inflation above 5%, Qa Land/)
  assert.match(changes, /To Dec 2026, inflation to Nov 2026/)
  assert.match(changes, /Highest/)
  assert.doesNotMatch(changes, /\breturns?\b|Deepest fall|after inflation/i)
  const world = load('lib/instruments/times-reader.ts').readTimes(instrumentTimesFixture('/v1/instruments/central-bank:qa-still/times').body, 'central-bank:qa-still', 'central-bank')
  assert.deepEqual([world.falls.list.index.name, world.periods.inflation, world.periods.moneyInflation], ['Qa World', null, null])
})

test('world shares stand beside the rounds, lit by the same choice, and nothing says why they moved', async () => {
  const { html } = await bank('qa-reserve', 'turn=rises&cycle=2004-06-30'), text = textOf(html)
  assert.match(text, /World shares Change since before the first rise, in US dollars/)
  assert.match(text, /Qa World, without dividends\. It shows when shares moved, not why\./)
  assert.match(html, /aria-label="World shares after the first rise"/)
  assert.equal([...html.matchAll(/class="FallsChart\.case" data-lit="true"/g)].length, 2)
  assert.match(text, /World shares · Source: Qa Index House, world shares · our calculation/)
  assert.doesNotMatch(text, /because|caus|led to|effect/i)
  assert.deepEqual(waiting((await bank('qa-union')).html).filter((title) => title === 'World shares'), ['World shares'])
})

test('a round or a side without shares says so', async () => {
  const id = 'central-bank:qa-reserve', without = (gone) => { const body = sent(`/v1/instruments/${id}/study`); for (const turn of body.cycles.turns) if (gone(turn)) delete turn.shares; return { study: ready(read.readBankStudy(body, id)) } }
  assert.match(textOf((await bank('qa-reserve', '', without(({ newest }) => newest))).html), /not why\. None for the round of Sep 2024\./)
  const none = textOf((await bank('qa-reserve', '', without(({ kind }) => kind === 'cuts'))).html)
  assert.match(none, /World shares .*No figures of world shares for these rounds\./)
  assert.deepEqual(waiting((await bank('qa-reserve', '', without(() => true))).html).filter((title) => title === 'World shares'), [])
})

test('a bank without a rate a year ago has its change marked as not published', async () => {
  const marks = ({ html }) => html.split('Not published').length, whole = marks(await bank('qa-reserve')), { data } = answers.rates.settled
  const rows = data.rows.map((row) => (row.key === 'central-bank:qa-union' ? { ...row, year: null } : row))
  assert.notDeepEqual(rows, data.rows)
  assert.ok(marks(await bank('qa-reserve', '', { rates: ready({ ...data, rows }) })) > whole)
})

test('the rate is drawn in steps, and holds between two moves', async () => {
  const { html } = await bank('qa-reserve'), [, line] = /<path d="([^"]*)" class="InstrumentHero\.line"/.exec(html)
  // Every piece goes along or up and down, never aslant.
  const places = [...line.matchAll(/([MLHV])(-?[\d.]+)(?:[ ,](-?[\d.]+))?/g)].reduce((list, [, way, one, two]) => { const [x, y] = list.at(-1) ?? []; return [...list, way === 'H' ? [one, y] : way === 'V' ? [x, one] : [one, two]] }, [])
  assert.ok(places.length > 8, line)
  assert.ok(places.every(([x, y], index) => !index || x === places[index - 1][0] || y === places[index - 1][1]), line)
})

test('the months are named by their years, wherever in a year they start', () => {
  const HeatStrip = load('components/charts/HeatStrip.tsx').default, months = Array.from({ length: 36 }, (_, at) => ({ key: String(at), label: at % 12 === 11 ? String(2024 + (at + 1) / 12) : '' }))
  const html = renderToStaticMarkup(React.createElement(HeatStrip, { ariaLabel: 'x', columns: months, rows: [{ key: 'a', label: 'A bank', cells: months.map(() => ({ state: 'hold' })) }], scale: { kind: 'states', states: [{ key: 'hold', label: 'Held', mark: 'hold' }] } }))
  assert.deepEqual([...html.matchAll(/class="HeatStrip\.columnName"([^>]*)><span>(\d+)/g)].map(([, more, year]) => [year, more.includes('data-second')]), [['2025', false], ['2026', false], ['2027', false]])
})

test('a rate that once moved every day has its newest rounds, and says how many there were', async () => {
  const id = 'central-bank:qa-reserve', body = sent(`/v1/instruments/${id}/study`), [cut] = body.cycles.turns.filter(({ kind }) => kind === 'cuts')
  body.cycles.turns.unshift(...Array.from({ length: 200 }, (_, at) => ({ ...cut, newest: false, from: new Date(Date.UTC(1986, 0, 6 + at)).toISOString().slice(0, 10) })))
  const { html } = await bank('qa-reserve', '', { study: ready(read.readBankStudy(body, id)) })
  assert.match(textOf(html), /The newest 12 of 204 rounds of cuts\./)
  // The rate and world shares, on the same rounds.
  assert.equal([...html.matchAll(/class="FallsChart\.case"/g)].length, 24)
  assert.ok(!textOf((await bank('qa-reserve')).html).includes('The newest'))
})

test('the line of a round stops where a month has no rate', () => {
  const OverlayChart = load('components/charts/OverlayChart.tsx').default, line = (opens) => /<path d="([^"]*)" class="FallsChart\.case"/.exec(renderToStaticMarkup(React.createElement(OverlayChart, { ariaLabel: 'x', unit: { kind: 'points' }, stepName: 'month', lines: [{ key: 'a', label: 'A', path: [{ step: 0, value: 1 }, { step: 1, value: 2 }, { step: 4, value: 3, ...opens }, { step: 5, value: 3 }] }] })))[1]
  assert.deepEqual([line({}).split('M').length - 1, line({ opens: true }).split('M').length - 1], [1, 2])
})

test('a bank whose source stopped, without a round or a reading, says each of those', async () => {
  const { html, content } = await bank('qa-still'), text = textOf(html)
  assert.deepEqual(waiting(html), ['Key readings', 'Next meeting', 'World shares', 'Closest'])
  assert.match(text, /The rate has not gone a point one way and then a point the other since Aug 2019, so there are no rounds to compare\./)
  assert.equal(content.identity.value.date, '2026-10-19')
  assert.match(textOf((await bank('qa-reserve')).html), /Latest rate Qa Reserve \S+ Qa Union Bank \S+ Qa Still Bank Oct 19, 2026 3\.65% Qa Once Bank/)
})

test('a bank whose country counts prices by the quarter has both readings, each named by its quarter', async () => {
  const text = textOf((await bank('qa-calm')).html)
  assert.match(text, /Inflation Q3 2026 .*Less inflation Q3 2026 /)
  assert.match(text, /Qa Calm Statistics, table QC-1/)
})

test('a bank with one level since its first day is whole', async () => {
  const { html, content } = await bank('qa-once')
  assert.equal(content.identity.change, null)
  assert.match(textOf(html), /1\.50% Dec 21, 2026 The rate is unchanged since Feb 1, 2024/)
})

test('a rate that became the main one says since when, wherever an older day is drawn', async () => {
  const { html } = await bank('qa-union')
  assert.equal(headings(html)[0], 'Qa Union deposit rate')
  assert.ok(textOf(html).split('Its main rate since Sep 18, 2024.').length >= 3)
  assert.match(textOf((await bank('qa-reserve')).html), /Qa Union Bank: Qa Union deposit rate, its main rate since Sep 18, 2024\./)
})

test('the note of a bank stands only while its row does', () => {
  const { BankMoves } = load('components/instruments/economy/BankBlocks.tsx'), rows = (count, at) => Array.from({ length: count }, (_, index) => ({ key: String(index), label: `Bank number ${index}`, href: `/${index}`, cells: [{ state: 'hold' }], ...(index === at ? { note: 'NOTE' } : {}) }))
  const note = (count, at) => /<p class="HeatStrip\.note"([^>]*)>NOTE/.exec(renderToStaticMarkup(React.createElement(BankMoves, { months: [{ key: 'a', label: '2026' }], banks: rows(count, at) })))[1]
  assert.deepEqual([note(38, 0), note(38, 10), note(38, 20)], ['', ' data-late="phone"', ' data-late="always"'])
})

test('a round without a range is not said to be the middle of one', async () => {
  const id = 'central-bank:qa-reserve', body = sent(`/v1/instruments/${id}/study`)
  body.rate.name = 'Policy rate of the central bank: Federal Reserve'
  const cycles = async (at) => textOf((await bank('qa-reserve', at, { study: ready(read.readBankStudy(body, id)) })).html).split('Rate cycles')[1].split('Related central banks')[0]
  assert.match(await cycles(''), /The middle of the range it sets\./)
  assert.match(await cycles('cycle=2007-09-19'), /From Dec 16, 2008, the middle of the range it sets\./)
  assert.doesNotMatch(await cycles('cycle=2001-01-04'), /middle of the range/)
})

test('no name of a round is crossed by a line, at any width', () => {
  const { RateCycles } = load('components/instruments/economy/BankBlocks.tsx'), { crossesBox } = load('lib/instruments/charts-time-geometry.ts')
  // The Federal Reserve's rounds of cuts, from their published months: the case where a name stood on another line.
  const from = { '1989-06-06': [-0.25, -0.56, -0.75, -0.81, -1, -1.31, -1.5, -1.56, -1.56, -1.56, -1.56, -1.56, -1.56, -1.81, -1.81, -1.81, -2.06, -2.31, -2.81, -3.56, -3.56, -3.81, -4.06, -4.06, -4.06, -4.31, -4.56, -5.06, -5.81, -5.81, -5.81, -5.81, -6.06, -6.06, -6.06, -6.06, -6.81], '1995-07-06': [-0.25, -0.25, -0.25, -0.25, -0.25, -0.5, -0.75, ...Array(13).fill(-0.75), ...Array(17).fill(-0.5)], '2001-01-03': [-1, -1, -1.5, -2, -2.5, -2.75, -2.75, -3, -3.5, -4, -4.5, -4.75, ...Array(10).fill(-4.75), ...Array(7).fill(-5.25), ...Array(8).fill(-5.5)], '2007-09-18': [-0.5, -0.75, -0.75, -1, -2.25, -2.25, -3, -3.25, -3.25, -3.25, -3.25, -3.25, -3.25, -4.25, -4.25, ...Array(22).fill(-5.12)], '2019-08-01': [-0.25, -0.5, -0.75, -0.75, -0.75, -0.75, -0.75, ...Array(24).fill(-2.25), -2, -2, -1.5, -0.75, 0, 0], '2024-09-19': [-0.5, -0.5, -0.75, -1, ...Array(8).fill(-1), -1.25, -1.5, -1.5, -1.75, -1.75] }
  const cuts = Object.entries(from).map(([key, path], index, all) => ({ key, label: key.slice(0, 4), path: path.map((value, step) => ({ step, value })), ...(index === all.length - 1 ? { current: true } : {}) }))
  for (const width of [320, 390, 560, 900]) for (const lit of Object.keys(from)) {
    size = width
    address = `cycle=${lit}`
    const html = renderToStaticMarkup(React.createElement(RateCycles, { cycles: { lines: { cuts: cuts.map((line) => ({ ...line, label: `Month ${line.label}` })), rises: [] }, opens: 'cuts' } }))
    address = ''; size = 900
    const lines = [...html.matchAll(/<path d="([^"]*)" class="FallsChart\.case"/g)].map(([, d]) => d.split(/[ML]/).filter(Boolean).map((at) => { const [x, y] = at.trim().split(/[ ,]/).map(Number); return { x, y } }))
    const names = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle" class="FallsChart\.name"[^>]*>([^<]*)/g)].map(([, x, y, label]) => ({ label, left: x - label.length * 3.2, right: Number(x) + label.length * 3.2, top: y - 10, bottom: Number(y) + 1 }))
    assert.equal(lines.length, 6)
    assert.ok(names.length >= 4 && names.some(({ label }) => label.endsWith(lit.slice(0, 4))), `${width} ${lit}: ${names.map(({ label }) => label)}`)
    for (const name of names) assert.ok(!lines.some((line) => crossesBox(line, name)), `${width} ${lit}: ${name.label}`)
  }
})

test('each failure is said in its place, and a limit once', async () => {
  const limit = textOf((await bank('qa-reserve', '', { study: LIMIT, moves: LIMIT, rates: LIMIT })).html)
  assert.equal(limit.split('in about 4 minutes').length, 2)
  const failed = textOf((await bank('qa-reserve', '', { moves: FAILED })).html)
  assert.match(failed, /Rate moves by bank didn’t load/)
  assert.match(failed, /Policy rate 4\.125%/)
  const down = await curve('qa-land', 'curve', '', { now: LIMIT, history: LIMIT })
  assert.equal(textOf(down.html).split('in about 4 minutes').length, 2)
  // Each later block draws nothing at all, by which the stylesheet takes its chapter away.
  assert.equal([...down.html.matchAll(/<div class="BeingBuiltPage\.real"><\/div>/g)].length, 5)
})

test('over the limit the yields by country draw nothing either, and those that came stand', async () => {
  const limited = { study: LIMIT, now: LIMIT }, none = await curve('qa-land', 'overview', '', { ...limited, ranking: LIMIT })
  assert.equal(textOf(none.html).split('in about 4 minutes').length, 2)
  assert.doesNotMatch(textOf(none.html), /10-year, by country/)
  assert.match(textOf((await curve('qa-land', 'overview', '', { ...limited, ranking: ranked() })).html), /10-year, by country/)
})

test('a tab where every block waits is the one a kind without figures has', async () => {
  const { html } = await bank('qa-reserve', '', {}, 'path')
  // Its foot is empty: it tells the band the figures of the page, and draws nothing.
  assert.equal(html.replace('<div class="InstrumentPage.foot"></div>', ''), renderToStaticMarkup(React.createElement(BeingBuiltTab, { tab: BEING_BUILT['central-bank'].path, name: 'Qa Reserve' })))
})

test('one the list names without figures keeps the page that waits, and an unknown one has none', async () => {
  found = null
  assert.equal(await curves.find('qa-nobody'), null)
  listed = { name: 'Qa area', code: null, line: 'Government bonds' }
  const { mark, identity } = await curves.find('qa-area')
  listed = null
  assert.ok(mark)
  assert.equal(identity.value, null)
})

test('the bonds of a country whose shares have a fund stand beside them, and those of another wait', async () => {
  const { readMoves } = load('lib/instruments/fund-reader.ts'), moves = (change = () => undefined) => { const answer = structuredClone(instrumentFundFixture('/v1/instruments/SPY/exposure', new URLSearchParams({ currency: 'USD' })).body); change(answer); return ready(readMoves(answer, 'SPY')) }
  const asked = [], at = async (slug, fund) => (await curve(slug, 'stocks', '', { fund: (...of) => { asked.push(of.join()); return fund } })).html
  const html = await at('united-states', moves()), text = textOf(html), part = text.slice(text.indexOf('Correlation'), text.indexOf('Large yield moves'))
  assert.match(part, /SPY, a fund of large US companies/)
  // What stood in for a fund is named, and who published it.
  assert.match(part, /US bonds AGG; Qa government bonds before 2007/)
  assert.match(part, /Long US government bonds TLT/)
  assert.match(part, /Through time Exact figures Qa Reserve · our calculation/)
  assert.ok(!part.includes('IWM'), 'only funds of its bonds')
  assert.match(part, /lists of 3 unrelated others .* The ranges and the luck count all 3 that were compared\. In 95% of lists like this one, every range holds its link\./)
  assert.match(part, /Weekly moves, with payouts, in US dollars/)
  const waits = waiting(html).length
  assert.equal(waiting(await at('qa-land', moves())).length, waits + 1)
  assert.equal(asked.length, 1, 'a page without funds asks for none')
  for (const none of [moves((answer) => { answer.others = answer.others.slice(0, 1) }), ready({ link: null, currency: null })]) assert.equal(waiting(await at('united-states', none)).length, waits + 1)
  assert.match(textOf(await at('united-states', FAILED)), /Correlation didn.t load/)
  // What stood in for a fund that is not here is not credited.
  const both = textOf(await at('united-states', moves((answer) => {
    const [small] = answer.others
    small.earlier = structuredClone(answer.others.find(({ earlier }) => earlier.some(({ standIn }) => standIn)).earlier); small.standIn = { id: 'index:qa-small', kind: 'index', name: 'Qa small', line: null, basis: 'without_dividends', before: 2001 }
    answer.sources.push({ ...answer.sources[0], provider: 'yfinance', attribution: 'Qa Quotes' })
  })))
  assert.match(both, /Qa Reserve/)
  assert.doesNotMatch(both, /Qa Quotes/)
  // One on its way holds the whole body: nothing is drawn that it would move.
  const late = await at('united-states', new Promise(() => {}))
  assert.match(late, /^<div class="BeingBuiltPage\.awaited">/)
  assert.deepEqual([headings(late), waiting(late)], [[], []])
})

test('no code of an answer reaches a page', async () => {
  for (const slug of ['qa-land', 'qa-coast']) for (const tab of ['overview', 'curve', 'stocks']) assert.doesNotMatch(textOf((await curve(slug, tab)).html), /_|undefined|null|NaN|yields:/, `${slug} ${tab}`)
  for (const slug of ['qa-reserve', 'qa-union', 'qa-still', 'qa-once']) assert.doesNotMatch(textOf((await bank(slug)).html), /_|undefined|null|NaN|central-bank:/, slug)
})

test('the band of a government or a bank whose figures are late keeps their place', async () => {
  const Band = load('components/instruments/InstrumentBand.tsx').default
  for (const [open, slug, find] of [[curve, 'qa-land', () => curves.find('qa-land')], [bank, 'qa-reserve', () => banks.find('qa-reserve')]]) {
    await open(slug, 'overview')
    const known = found
    // One whose figures are known to have failed has nothing to wait for.
    for (const [late, rooms] of [[true, 3], [false, 0]]) {
      found = { ...known, study: null, late }
      const { identity } = await find()
      assert.equal(renderToStaticMarkup(React.createElement(Band, { identity, basePath: `/qa/${slug}` })).split('InstrumentBand.room"').length - 1, rooms, slug)
    }
  }
})

test('a notice of the limit has the room of the block it stands for', async () => {
  const frames = (html) => [...html.matchAll(/--panel-min-height:([^";]+)"[^>]*data-instrument-panel="notice"/g)].map((match) => match[1])
  assert.deepEqual(frames((await curve('qa-land', 'overview', '', { study: LIMIT, now: LIMIT, history: LIMIT })).html), ['30rem'])
})

/* ---------- Events ---------- */

const listOf = (html, label) => { const from = html.indexOf(`${label}</caption>`); return from < 0 ? null : textOf(html.slice(from, html.indexOf('</table>', from))) }
test('the events of a government are those of the month its chart shows', async () => {
  const shown = listOf((await curve('qa-land', 'overview')).html, 'Events in Dec 2026')
  assert.match(shown, /Dec 4, 2026 .*Qa Land unemployment Nov 2026 4\.4% as it stands today/)
  assert.match(shown, /Dec 10, 2026 first day in force Qa Reserve (Raised|Cut) \d\.\d+% from \d\.\d+%/)
  assert.doesNotMatch(shown, /Nov 12|Jan \d+, 2027/)
  const older = (await curve('qa-land', 'overview', 'month=2026-10')).html
  assert.match(listOf(older, 'Events in Oct 2026'), /Oct 14, 2026 .*Sep 2026 2\.6% 2\.7% today/)
  assert.match(textOf((await curve('qa-land', 'overview', 'month=2026-08')).html), /No rate change in Aug 2026\. Release dates start on Oct 14, 2026\./)
})

test('a bank has every change of its rate, the newest first, and says once what they are', async () => {
  const { html } = await bank('qa-union', '', {}, 'rate-changes'), text = textOf(html), { moves } = BANKS['central-bank:qa-union']
  assert.deepEqual([headings(html), waiting(html)], [['Rate changes'], []])
  assert.match(text, /In force since Change Rate/)
  assert.equal(html.split('<tr').length - 1, moves.length, 'the heads and one row for each change after the first level')
  assert.match(text, /Jun 11, 2025 Cut 2\.00% from 3\.50% Sep 18, 2024 Cut/)
  assert.equal(text.split('not when it was decided').length, 2)
  assert.doesNotMatch(text, /Only rate changes are listed/, 'on the page of a bank there is nothing else to list')
  assert.ok(!html.includes('href="/central-banks/qa-union/rate-changes"'))
  assert.match(textOf((await bank('qa-still', '', {}, 'rate-changes')).html), /The whole history of Qa Still Bank has gaps of more than a month in its source: a change may be missing\./)
  assert.match(textOf((await bank('qa-once', '', {}, 'rate-changes')).html), /The rate has not changed since its first day here\./)
})

test('a past day is asked for as it is, and today as none', async () => {
  for (const at of ['', 'known=2026-12-20']) for (const page of [(more) => bank('qa-union', at, more, 'rate-changes'), (more) => curve('qa-land', 'overview', at, more)]) {
    const asked = []
    await page({ events: (...one) => { if (one[2] !== 'meetings') asked.push(one[1]); return events(...one) } })
    assert.ok(asked.length && asked.every((on) => on === (at ? '2026-12-20' : null)), JSON.stringify([at, asked]))
  }
})

test('a bank with meetings has its decisions in the place of its rate changes, drawn first and then listed', async () => {
  const { html, content } = await bank('qa-vote', '', {}, 'rate-changes'), text = textOf(html)
  assert.deepEqual([headings(html), waiting(html)], [['Rate and votes', 'Decisions', 'Coming meetings'], []])
  assert.equal(tabsOf(content).find(({ key }) => key === 'rate-changes').label, 'Decisions')
  assert.match(html, /role="slider"[^>]*aria-label="Rate and votes of Qa Vote Bank"[^>]*aria-valuetext="Dec 9, 2026: Decision Raised, Qa Reserve policy rate 4\.125%, For 9, Against 0"/)
  assert.match(text, /Dec 9, 2026 14:00, New York time Raised In force Dec 10, 2026 9 for Names come with the minutes 4\.125% from 3\.875%/)
  assert.match(text, /9 for, 3 against Ana Qa and Bento Qa preferred no change to the rate at this meeting Carla Qa preferred to lower/)
  // A change from before the first meeting here is in the same list.
  assert.match(text, /first day in force (Raised|Cut)/)
  assert.equal(text.split('What each meeting did to the rate is our calculation.').length, 2)
  const council = await bank('qa-council', '', {}, 'rate-changes'), said = textOf(council.html)
  assert.deepEqual(headings(council.html), ['Rate and meetings', 'Decisions', 'Coming meetings'])
  assert.equal(said.split('does not publish its votes').length, 2)
  assert.match(said, /Raised and cut Qa Union main rate raised, in force Jun 6, 2003 Qa Union deposit rate cut to 1\.00% from 2\.25%/)
  assert.doesNotMatch(council.html, /data-mark="(for|against)"/)
})

test('the tab keeps its name for a bank without meetings, and where nobody can say in time', async () => {
  const label = async (slug, more) => tabsOf((await bank(slug, '', more, 'rate-changes')).content).find(({ key }) => key === 'rate-changes').label
  assert.equal(await label('qa-union'), 'Rate changes')
  for (const none of [ready(null), FAILED, LIMIT, new Promise(() => {})]) assert.equal(await label('qa-vote', { events: (...one) => (one[2] === 'meetings' ? none : events(...one)) }), 'Rate changes')
  // What comes after the page is laid out is there for the reader's next tab.
  const slow = (answer) => new Promise((come) => { setTimeout(come, 120, answer) }), after = async (answer) => { const { content } = await bank('qa-vote', '', { events: (...one) => (one[2] === 'meetings' ? slow(answer) : events(...one)) }, 'rate-changes'); return { ...await content.laterLabels } }
  assert.deepEqual([await after(events('central-bank:qa-vote', null, 'meetings').settled), await after({ state: 'ready', data: null }), await after({ state: 'failed' })], [{ 'rate-changes': 'Decisions' }, {}, {}])
  assert.equal((await bank('qa-vote', '', {}, 'rate-changes')).content.laterLabels, undefined)
})

test('the next meeting is a day, its hour where there is one, and nothing on what is expected', async () => {
  const seen = async (slug, at = '', more = {}) => { const { html } = await bank(slug, at, more); return { html, text: textOf(html) } }
  const vote = await seen('qa-vote')
  assert.match(vote.text, /Next meeting Wednesday Jan 27, 2027 14:00, New York time/)
  assert.ok(!waiting(vote.html).includes('Next meeting'))
  assert.match((await seen('qa-council')).text, /Next meeting Thursday Feb 4, 2027 hour not known Starts on Feb 3, 2027\./)
  for (const none of [ready(null), events('central-bank:qa-union', null)]) assert.ok(waiting((await seen('qa-union', '', { events: none })).html).includes('Next meeting'))
  assert.match((await seen('qa-vote', '', { events: FAILED })).text, /Next meeting didn’t load/)
  const changed = (id, change) => { const { settled: came } = events(id, null, 'meetings'); return ready({ ...came.data, ...change(came.data) }) }
  assert.match((await seen('qa-vote', '', { events: changed('central-bank:qa-vote', ({ meetings }) => ({ meetings: meetings.slice(1) })) })).text, /Wednesday Mar 17, 2027 hour not known · the day may still move Starts on Mar 16, 2027\./)
  assert.match((await seen('qa-vote', '', { events: changed('central-bank:qa-vote', () => ({ meetings: [] })) })).text, /No coming meeting of Qa Vote Bank is published\./)
  assert.match((await seen('qa-vote', '', { events: changed('central-bank:qa-vote', ({ of }) => ({ meetings: [], of: of.map((one) => ({ ...one, missing: 'no_calendar_then' })) })) })).text, /What was due for Qa Vote Bank is not known for that day\./)
  const asked = []
  await seen('qa-vote', 'known=2026-12-08', { events: (...one) => { asked.push(one.slice(1)); return events(...one) } })
  assert.deepEqual(asked, [[null, 'meetings'], ['2026-12-08', 'meetings']])
})

test('a list opens short, and one whose older rows were not sent does not promise them all', async () => {
  const rowsOf = (html) => [...html.matchAll(/<tr data-late="(\w+)"/g)].map((match) => match[1])
  const more = async (cut) => (await bank('qa-union', '', { events: (...one) => { if (one[2] === 'meetings') return ready(null); const { settled: came } = events(...one), [row] = came.data.rows; return ready({ ...came.data, more: cut, rows: Array.from({ length: 20 }, (_, index) => ({ ...row, key: `${index}` })) }) } }, 'rate-changes')).html
  assert.deepEqual(rowsOf(await more(false)), [...Array(4).fill('phone'), ...Array(8).fill('always')])
  assert.match(await more(false), />Show all 20</)
  assert.match(await more(true), />Show 20 most recent</)
})

test('an answer that is here and is no list is said in its place', async () => {
  const { default: Answered } = load('components/instruments/Answered.tsx')
  const drawnOf = (answer, more = {}) => textOf(renderToStaticMarkup(React.createElement(Answered, { answer, name: 'Events', ticker: 'Qa', page: '/countries/qa', limit: 'instrument', ...more }, () => 'the list')))
  assert.match(drawnOf(FAILED.settled), /Events didn’t load/)
  assert.match(drawnOf(LIMIT.settled), /in about 4 minutes/)
  assert.equal(drawnOf(LIMIT.settled, { first: LIMIT }).trim(), '', 'the first block says it for the page')
  assert.equal(drawnOf({ state: 'ready', data: 1 }), 'the list')
})

test('rate changes that fail are said where they are, and a backend that does not know them has their place', async () => {
  assert.match(textOf((await bank('qa-union', '', { events: FAILED }, 'rate-changes')).html), /Rate changes didn’t load/)
  assert.deepEqual(waiting((await bank('qa-union', '', { events: ready(null) }, 'rate-changes')).html), ['Rate changes'])
})

test('over the limit, which the first block says, the events draw nothing and keep no room', async () => {
  assert.doesNotMatch((await curve('qa-land', 'overview', '', { study: LIMIT, events: LIMIT })).html, /EventList\.room/)
  assert.match((await curve('qa-land', 'overview', '', { events: LIMIT })).html, /EventList\.room"[^]*?in about 4 minutes/)
})

test('a figure that holds until the next list is read as far as its line is drawn, also long after the last list', () => {
  const { LowerPane, MainPane } = load('components/instruments/StudyPanes.tsx'), { timed, timeOf } = load('lib/instruments/series.ts'), point = (date, value) => ({ date, value }), nothing = () => undefined
  const size = (draw, gaps) => ({ key: 'size', label: 'Fund size', name: 'Fund size', unit: { kind: 'percent', decimals: 1 }, draw, gaps, points: [point('2025-12-31', 30), point('2026-03-31', 31), point('2026-06-30', 32)] })
  const price = ['2026-01-02', '2026-04-01', '2026-06-30', '2026-08-31', '2026-10-20', '2026-12-24'].map((date, index) => point(date, 1 + index)), panes = { width: 900, height: 200, from: timeOf('2026-01-02'), to: timeOf('2026-12-24'), onRead: nothing, onLeave: nothing }
  const read = (date, measure) => {
    const at = { ...panes, measure, reading: { date, time: timeOf(date), gap: null } }, under = renderToStaticMarkup(React.createElement(LowerPane, at))
    const over = renderToStaticMarkup(React.createElement(MainPane, { ...at, view: { unit: measure.unit, series: [{ key: 'price', label: 'Price', points: price }] }, lines: [timed(price, -Infinity)], marks: [], mark: null, log: false }))
    return [/<circle[^>]*data-line="under"/.test(under), /Fund size<\/span><strong>([^<]*)/.exec(over)?.[1] ?? null]
  }
  for (const date of ['2026-06-30', '2026-10-01', '2026-10-20', '2026-12-24']) assert.deepEqual(read(date, size('steps')), [true, '32.0%'], date)
  // A figure of a day is drawn to its last day, and grows old after it.
  assert.deepEqual([read('2026-10-01', size('line')), read('2026-10-20', size('line'))], [[true, '32.0%'], [false, null]])
  // Where the line stops for what nobody published, so does the reading.
  const holed = size('steps', [{ from: '2026-09-01', to: '2026-09-30', reason: 'Not published' }])
  assert.deepEqual([read('2026-08-31', holed), read('2026-09-10', holed), read('2026-10-05', holed)], [[true, '32.0%'], [false, null], [false, null]])
  const [, line] = /<path d="([^"]*)" class="InstrumentHero\.line" data-line="under"/.exec(renderToStaticMarkup(React.createElement(LowerPane, { ...panes, measure: holed, reading: null })))
  assert.equal(line.split('M').length, 2, 'one piece, up to the hole')
})

test('a stretch nobody published that is open as the range starts leaves the line of the first chapter off until it ends', () => {
  const Hero = load('components/instruments/InstrumentHero.tsx').default, point = (date, value) => ({ date, value })
  const view = { unit: { kind: 'percent', decimals: 2 }, measures: [], ranges: [{ key: '10Y', from: '2016-12-24', changes: [] }], series: [{ key: 'rate', label: 'Rate', draw: 'steps', points: [point('2008-01-01', 1), point('2015-12-23', 1), point('2018-12-24', 2), point('2026-12-24', 2)] }] }
  const starts = (gaps) => { const html = renderToStaticMarkup(React.createElement(Hero, { id: 'study', label: 'Rate', view: { ...view, gaps }, level: true })); return Number(/<path d="M([\d.]+)[^"]*" class="InstrumentHero\.line"/.exec(html)[1]) }
  // The line begins with the range, or where its next known figure does: a fifth of the way.
  assert.ok(starts([]) < 10)
  assert.ok(starts([{ from: '2015-12-24', to: '2018-12-23', reason: 'Not published' }]) > 100)
})

test('interest and world shares that are not what the contract says did not load, and those nobody sent wait', () => {
  const block = (file, name, props) => textOf(renderToStaticMarkup(React.createElement(load(`components/instruments/blocks/${file}.tsx`)[name], { name: 'Qa Land', page: '/', waiting: 'WAITS', ...props })))
  for (const [part, said] of [[FAILED.settled, /didn.t load/], [{ state: 'ready', data: null }, /^WAITS$/]]) assert.match(block('yield-curve', 'ImpliedBlock', { now: { state: 'ready', data: { implied: part } } }), said)
  const bare = { terms: [], now: { key: 'now', label: 'Last close', date: '2026-12-22', values: { 1: null }, why: 'there are no yields of that day' }, past: [] }
  assert.match(block('yield-curve', 'ImpliedBlock', { now: { state: 'ready', data: { implied: { state: 'ready', data: bare } } } }), /No rates No rates on Dec 22, 2026: there are no yields of that day\./)
  // Without the choice of a past day nothing is said of one.
  const past = [{ key: '5Y', label: '5 years ago', date: '2021-12-22', values: { 1: null }, why: 'a maturity has no yield that day' }]
  assert.doesNotMatch(block('yield-curve', 'ImpliedBlock', { now: { state: 'ready', data: { implied: { state: 'ready', data: { ...bare, past } } } } }), /2021/)
  const some = { ...bare, terms: [{ key: '1y', label: '1', name: 'Year 1', at: 0, to: 1 }, { key: '2y', label: '2', name: 'Year 2', at: 1, to: 2 }], now: { ...bare.now, values: { '1y': 3, '2y': null }, why: 'the yields of that day imply no possible rate' } }
  assert.match(block('yield-curve', 'ImpliedBlock', { now: { state: 'ready', data: { implied: { state: 'ready', data: some } } } }), /No rates for the later years on Dec 22, 2026: the yields of that day imply no possible rate\./)
  const { cycles } = read.readBankStudy(sent('/v1/instruments/central-bank:qa-reserve/study'), 'central-bank:qa-reserve')
  for (const [part, said] of [[FAILED.settled, /didn.t load/], [{ state: 'ready', data: null }, /^WAITS$/]]) {
    assert.match(block('yield-tabs', 'InterestBlock', { now: { state: 'ready', data: { interest: part } }, line: '10y' }), said)
    assert.match(block('bank-tabs', 'SharesBlock', { study: { state: 'ready', data: { cycles, shares: part, rounds: { cuts: 4, rises: 4 }, newest: 'cuts' } } }), said)
  }
})

test('the companies above a bond are counted, drawn around its yield and listed', async () => {
  const text = textOf((await curve('qa-land', 'stocks')).html), first = text.slice(text.indexOf('Companies above bonds'))
  assert.match(first, /^Companies above bonds .*119 of 230 have a dividend yield above the 10-year, 2\.79% on Dec 22, 2026/)
  assert.match(first, / None 0% 1%.* 10-year, 2\.79% Dividend yield/)
  assert.match(first, /Dividend yield 119 companies, in US dollars/)
  assert.doesNotMatch(first, /Based in the country|pays? more/)
  assert.match(textOf((await curve('qa-land', 'stocks', 'maturity=2y')).html), /above the 2-year, 2\.45% on Dec 22, 2026/, 'the maturity of the page')
  assert.match(textOf((await curve('euro-area', 'stocks')).html), /beside bonds of the governments rated AAA alone/)
})

test('the profits of the companies over their price are drawn around the yield of the bond, with the losses apart', async () => {
  const whole = (await curve('qa-land', 'stocks')).html, { profits } = above('yields:qa-land', null, '10y').settled.data
  const part = (html) => { const text = textOf(html), from = text.indexOf('Profit and bond yields'); return text.slice(from, text.indexOf('Correlation', from)) }
  assert.match(part(whole), new RegExp(`^Profit and bond yields Today, 9 in 10 values from Dec 23, 2026 or later 3\\.30% of the share price is the profit of the middle company ${profits.companies} of ${profits.of + profits.losses} companies counted are above the 10-year, 2\\.79% on Dec 22, 2026`))
  assert.match(part(whole), / Loss 0% .* 10-year, 2\.79% Profit over price/)
  assert.doesNotMatch(part(whole), / None |cheap|expensive/)
  assert.ok(Math.abs(profits.middle - 3.3) < 0.006)
  const { bars, line } = spread(whole, 'Companies by profit over price')
  assert.equal(bars.filter(({ quiet }) => !quiet).reduce((sum, bar) => sum + bar.count, 0), profits.companies)
  assert.ok(line > bars[0].x)
  assert.match(part((await curve('qa-land', 'stocks', 'maturity=2y')).html), /above the 2-year, 2\.45% on Dec 22, 2026/)
  assert.match(part((await curve('qa-few', 'stocks')).html), /Fewer than 5 companies/)
  assert.match(part((await curve('qa-old', 'stocks')).html), /is the profit of the middle company Companies above the bond: No bond yield of the last week/)
  assert.match(part((await curve('qa-land', 'stocks', '', { above: FAILED })).html), /Profit and bond yields didn.t load/)
  // A backend that counts the dividends alone.
  const before = (id, on, line) => { const came = structuredClone(above(id, on, line).settled); came.data.profits = null; return settled(came) }, html = (await curve('qa-land', 'stocks', '', { above: before })).html
  assert.ok(waiting(html).includes('Profit and bond yields') && !waiting(whole).includes('Profit and bond yields'))
  assert.match(textOf(html), /119 of 230 have a dividend yield/)
})

test('each reason for no count is said in its block, and the list stays', async () => {
  const few = textOf((await curve('qa-few', 'stocks')).html), old = textOf((await curve('qa-old', 'stocks')).html), under = textOf((await curve('qa-under', 'stocks')).html)
  assert.match(few, /1 company, in US dollars/)
  assert.doesNotMatch(few, /0 of/)
  for (const [slug, label] of [['qa-old', 'beside Qa Old'], ['qa-land', 'above Qa Land']]) assert.match((await curve(slug, 'stocks')).html, new RegExp(`<table[^>]*aria-label="Companies ${label} government bond yields"`))
  assert.match(old, /No bond yield of the last week.*260 companies.*every company is here/)
  assert.match(under, /230 of 230 have a dividend yield above the 10-year, −0\.43%.*38 paid nothing, which is above a yield under zero/)
  const nobody = (id, on, line) => { const came = structuredClone(above('yields:qa-land', null, line).settled); came.data.list = { ...came.data.list, rows: [], count: 0 }; came.data.over = { ...came.data.over, companies: 0 }; return settled(came) }
  assert.match(textOf((await curve('qa-land', 'stocks', '', { above: nobody })).html), /0 of 230 have.*No company with a known dividend yield is above it\./)
  // Too few of many, with the yield they are too few beside.
  const lost = (id, on, line) => { const came = structuredClone(above('yields:qa-few', null, line).settled); came.data.companies = 40; return settled(came) }
  assert.match(textOf((await curve('qa-few', 'stocks', '', { above: lost })).html), /Companies above bonds .*Too few dividend yields 10-year, 1\.\d\d% on Dec 22, 2026/)
})

/** The chart of them: each bar with how many it is of and where it begins, and where the line of the bond stands. */
const spread = (html, label = 'Companies by dividend yield') => {
  const svg = new RegExp(`aria-label="${label}[^]*?<svg[^]*?</svg>`).exec(html)[0], bars = [...svg.matchAll(/<rect x="([\d.-]+)"[^>]*?class="Histogram\.bar"([^>]*?)data-count="(\d+)"/g)].map(([, x, quiet, count]) => ({ x: Number(x), quiet: quiet.includes('data-quiet'), count: Number(count) }))
  return { bars, line: Number(/<line x1="([\d.-]+)"[^>]*class="Histogram\.marker"/.exec(svg)[1]) }
}
test('the coloured bars are those above the bond, whose line is on the axis wherever it falls', async () => {
  for (const [slug, count] of [['qa-land', 119], ['qa-under', 230]]) {
    const { bars, line } = spread((await curve(slug, 'stocks')).html), lit = bars.filter(({ quiet }) => !quiet)
    assert.equal(lit.reduce((sum, bar) => sum + bar.count, 0), count, slug)
    assert.ok(line >= 4 && line < Math.max(...lit.map(({ x }) => x)), slug)
  }
  const { bars, line } = spread((await curve('qa-under', 'stocks')).html)
  assert.ok(line < bars[0].x, 'a yield under zero is left of every bar')
  // The last bar has no end: a yield past where it is drawn cuts it as any other.
  const high = (id, on, line) => { const came = structuredClone(above('yields:qa-land', null, line).settled), last = came.data.over.steps.at(-1); Object.assign(came.data.over, { value: last.from + 0.9, companies: 2 }); last.companies = 3; came.data.over.steps[1].companies -= 3; return settled(came) }
  assert.equal(spread((await curve('qa-land', 'stocks', '', { above: high })).html).bars.filter(({ quiet }) => !quiet).reduce((sum, bar) => sum + bar.count, 0), 2)
})

test('the list of those above has a bar for each dividend yield, and its foot says who published it and the bonds', async () => {
  const { html } = await curve('qa-land', 'stocks'), bars = [...html.matchAll(/data-bar=""[^>]*><i style="width:([\d.]+)%/g)].map((match) => Number(match[1]))
  assert.deepEqual([bars.length, bars[0], bars.every((width) => width <= 100)], [100, 100, true])
  assert.match(textOf(html), /Companies · Source: company filings · our calculation Companies · Source: Yahoo Finance · our calculation Yields · Source: Qa Land Debt Office, table L-1\. $/)
})

test('without an answer the companies wait where they did, and one that fails is of their blocks alone', async () => {
  const known = waiting((await curve('qa-land', 'stocks')).html).length
  for (const slug of ['qa-older', 'qa-unplaced', 'qa-coast']) assert.equal(waiting((await curve(slug, 'stocks')).html).length, known + 3, slug)
  const failed = textOf((await curve('qa-land', 'stocks', '', { above: FAILED })).html)
  assert.match(failed, /Companies above bonds didn.t load/)
  assert.match(failed, /Dividend yield didn.t load/)
})

/* ---------- Bond funds ---------- */

const fundsIn = (html) => html.slice(html.indexOf('data-research-chapter="funds"'))
/** The bars of the years, in percent of the scale, by fund. */
const barsIn = (html) => [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].flatMap(([, row]) => { const bar = row.match(/--from:([\d.]+)%;width:([\d.]+)%/), mark = row.match(/data-average="" style="left:([\d.]+)%/); return bar ? [{ row: textOf(row), from: Number(bar[1]), width: Number(bar[2]), average: Number(mark[1]) }] : [] })

test('the funds that hold the bonds have their years on one scale, the soonest repaid first, and a group for those linked to inflation', async () => {
  const html = fundsIn((await curve('qa-held', 'stocks')).html), text = textOf(html), bars = barsIn(html)
  assert.match(text, /^[^>]*> Bond funds .*Years until the bonds are repaid Middle 80% of the bonds Average Not linked to inflation Fund 0 years 10 20 30 Average years Yearly cost Size 1 year, with payouts Qa Treasury Bill ETF/)
  assert.ok(text.indexOf('Qa Longest Government') < text.indexOf('Linked to inflation Fund') && text.indexOf('Linked to inflation Fund') < text.indexOf('Qa Short Inflation-Linked'))
  const longest = bars.find(({ row }) => row.includes('Qa Longest'))
  assert.deepEqual([longest.from, longest.width, longest.average].map((value) => Math.round(value * 10) / 10), [73.3, 24, 86.7])
  assert.match(longest.row, /Average years 26\.0 Aug 31, 2026 Yearly cost 0\.15% Size \$5\.25B/)
  assert.match(html, /aria-label="26\.0 years on average, the middle 80% from 22\.0 to 29\.2"/)
  assert.match(html, /<a href="\/funds\/QHXLG"/)
  const plain = bars.slice(0, bars.findIndex(({ row }) => row.includes('Inflation-Linked'))).map(({ average }) => average)
  assert.deepEqual(plain, [...plain].sort((a, b) => a - b))
  assert.match(text, /At least 80% of each fund is in these bonds\. Size is the net assets of every share class, on each fund’s date: Aug 31, 2026 to Sep 30, 2026\. Where it says Yahoo, size is Yahoo’s figure, as of Dec 23, 2026\. A fee waiver can end\./)
  assert.match(text, /Qa New Government Bond ETF .*?Size \$310M Yahoo 1 year/)
  assert.doesNotMatch(text, /yield|coupon|quality|undefined|NaN|_/i)
  assert.equal(waiting(html).length, 0)
})

test('what a fund lacks is marked with its reason, in its own place', async () => {
  const html = fundsIn((await curve('qa-held', 'stocks')).html), row = (name) => html.match(new RegExp(`<li[^>]*>(?:(?!</li>).)*${name}.*?</li>`))[0]
  for (const [name, missing] of [['Qa New', ['Yearly cost of Qa New Government Bond ETF: Not known', '1 year of Qa New Government Bond ETF: Not known']], ['Qa Unsorted', ['Years of Qa Unsorted Government Bond Fund: Few repayment dates', 'Size of Qa Unsorted Government Bond Fund: Not known']]]) {
    assert.deepEqual([...row(name).matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map(([, label]) => label.split('. ')[0]), missing)
  }
  assert.doesNotMatch(row('Qa Unsorted'), /data-held|data-average/)
  assert.match(textOf(row('Qa Short Government')), /0\.07% after waiver/)
})

test('the note, the key and the lines of the year are of the funds that came', async () => {
  const { readBondFunds } = load('lib/instruments/bond-funds-reader.ts'), id = 'yields:qa-held'
  const drawn = async (change) => { const body = structuredClone(instrumentBondFundsFixture(`/v1/instruments/${id}/related`).body); change(body); return fundsIn((await curve('qa-held', 'stocks', '', { holders: () => ready(readBondFunds(body, id, 'yields')) })).html) }
  const all = await drawn(() => {}), most = await drawn((body) => { body.peers = Array.from({ length: 60 }, (_, at) => ({ ...body.peers[0], instrument: { ...body.peers[0].instrument, id: `QX${at}` } })) })
  assert.match(textOf(most), /At most the 60 largest are listed\./)
  assert.doesNotMatch(textOf(all), /At most the/)
  // Said once, and in no row.
  const across = await drawn((body) => { for (const peer of body.peers) if (peer.change) peer.change.acrossRateSources = true })
  assert.equal(textOf(across).split('Changes over 1 year have exchange rates from two sources.').length, 2)
  assert.equal(textOf(across).split('two sources').length, 2)
  assert.doesNotMatch(textOf(all), /two sources/)
  // No bar, and so nothing to say of one, and no scale over it.
  const without = await drawn((body) => { for (const peer of body.peers) { delete peer.yearsFrom; delete peer.yearsTo; delete peer.years; peer.noYears = 'few_dated' } })
  assert.match(all, /aria-label="Years until repaid"/)
  assert.doesNotMatch(without, /aria-label="Years until repaid"|0 years/)
  // One scale for every line: a fund that hardly moved is drawn flat beside one that did.
  const flat = await drawn((body) => { body.peers = body.peers.slice(0, 3); body.peers[0].line.values = [100, 100.5, 100]; body.peers[1].line.values = [100, 150, 100]; body.peers[2].line.values = [100, 120, 100] })
  const heights = [...flat.matchAll(/ d="M0\.00 ([\d.]+)L50\.00 ([\d.]+)L/g)].map(([, from, to]) => Math.round(from - to))
  assert.deepEqual(heights.slice(0, 3), [1, 100, 40])
})

test('too few funds wait as before, bonds that no list tells have no such chapter, and what failed says so', async () => {
  const known = waiting((await curve('qa-held', 'stocks')).html).length, chapters = (html) => html.includes('data-research-chapter="funds"')
  // The place of the funds alone, or of a backend from before them.
  for (const slug of ['qa-held-few', 'qa-held-old']) { const { html } = await curve(slug.replace('-old', '-long-old'), 'stocks'); assert.equal(waiting(html).length, known + 1, slug); assert.match(textOf(fundsIn(html)), /Being built Funds that hold these bonds, by years to repayment, with their cost and size\./) }
  const away = (await curve('qa-held-away', 'stocks')).html
  assert.deepEqual([chapters(away), waiting(away).length], [false, known])
  assert.match(textOf(fundsIn((await curve('qa-held-down', 'stocks')).html)), /Bond funds didn’t load/)
})

test('bonds that no list tells, known only once the page is laid out, say so in the place they had', async () => {
  const late = { then: () => new Promise(() => {}), settled: null, late: true }
  const came = holders('yields', 'yields:qa-held-away').settled
  late.settled = came
  const html = fundsIn((await curve('qa-held-away', 'stocks', '', { holders: () => late })).html)
  assert.match(html, /aria-label="Bond funds: Not known\. No public list tells which funds hold them\."/)
})

/* ---------- The auctions of its bonds ---------- */

const SOLD = 'united-states'
const monthOf = (html) => { const part = html.slice(html.indexOf('data-research-chapter="month"')); return part.slice(0, part.indexOf('data-research-chapter', 30)) }
const heroOf = (html) => html.slice(0, html.indexOf('data-research-chapter="pay"'))
/** On the day the rows were read, whichever day this is, and in one state of the stub. */
const onItsDay = (t, state = 'here') => { t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-27T12:00:00Z') }); setAuctions(state); t.after(() => setAuctions('here')) }
const LATE_AUCTIONS = { auctions: (...asked) => ({ settled: auctions(...asked), late: true }) }

test('the auctions of a month stand among its other events, with who bought where the reader asks', async (t) => {
  onItsDay(t)
  const { html } = await curve(SOLD, 'overview'), month = monthOf(html), text = textOf(month)
  assert.match(text, /10-year bond auction \$2\.64 bid for each \$1, usually \$2\.58/)
  assert.match(text, /4\.977% highest yield/)
  assert.match(text, /Buyers , 10-year bond auction, Dec 8, 2026 Of what was sold by bidding 73\.4% through others, foreign central banks among them 22\.6% bidding for themselves 4\.0% banks that must bid/)
  assert.ok(month.includes('<details') && !month.includes('<details open'))
  assert.match(text, /7-year bond auction \$44B offered/)
  assert.match(text, /Policy rate or auction/)
  assert.match(textOf(html), /Auctions and Usual bids and buyers · Source: US Department of the Treasury[^·]* · our calculation: Usual bids and buyers/)
})

test('only bonds whose auctions the backend can have are asked about, and no other page waits, keeps room or says anything for them', async () => {
  for (const slug of ['qa-land', 'qa-coast']) {
    const month = monthOf((await curve(slug, 'overview', '', { auctions: () => assert.fail('no auctions are asked for') })).html)
    assert.doesNotMatch(textOf(month), /auction/i, slug)
    // The room of its list is the one it has always had, and its chart shares the height of its row.
    assert.match(month, /style="--room:28rem;--room-phone:30rem" data-kept="true"/, slug)
    assert.ok(!month.includes('decisions.short'), slug)
  }
})

test('auctions are asked for from the first month that the chart has, and without a chart as the other events are', async (t) => {
  onItsDay(t)
  const asked = [], noting = { auctions: (id, from) => { asked.push(from); return auctions(id, from) } }
  await curve(SOLD, 'overview', '', noting)
  const first = read.readYieldStudy(sent(`/v1/instruments/yields:${SOLD}/study`), `yields:${SOLD}`).months[0].key
  assert.ok(first < '2026-12')
  const text = textOf(monthOf((await curve(SOLD, 'overview', '', { ...noting, study: () => FAILED })).html))
  assert.deepEqual(asked, [`${first}-01`, null])
  assert.match(text, /5-year bond auction Pays above inflation/)
})

test('without auctions the rest of the block is whole, and only what is missing is said', async (t) => {
  onItsDay(t)
  for (const [state, words] of [['down', /Auctions didn’t load\. Reload the page to see them\./], ['limit', /Auctions didn’t load\. More pages like this open in about 4 minutes without an account\./], ['soon', /Auctions are not listed yet\./], ['apart', null]]) {
    setAuctions(state)
    const month = monthOf((await curve(SOLD, 'overview')).html), text = textOf(month)
    if (words) assert.match(text, words, state); else assert.doesNotMatch(text, /auction/i)
    assert.equal(text.includes('Reload the page'), state === 'down')
    assert.ok(text.includes('Qa Land'), state)
    assert.ok(!text.includes('rate or auction'), state)
    // Both answers were here: the list has the height it has.
    assert.ok(!month.includes('data-kept'), state)
  }
  setAuctions('limit')
  assert.match(textOf(monthOf((await curve(SOLD, 'overview', '', { auctions: () => settled({ ...LIMIT.settled, signedIn: true }) })).html)), /Auctions didn’t load\. More pages like this open in about 4 minutes\. /)
})

test('a list whose auctions are late has the room of rows like its own, and one that has all has none', async (t) => {
  onItsDay(t)
  const kept = async (more) => monthOf((await curve(SOLD, 'overview', '', more)).html), like = /data-kept="like"><div class="EventList\.like" aria-hidden="true">/
  assert.match(await kept(LATE_AUCTIONS), like)
  // Late events leave the auctions waiting for them.
  assert.match(await kept({ events: (...asked) => ({ settled: events(...asked), late: true }) }), like)
  assert.ok(!(await kept()).includes('data-kept'))
  // Those that are known not to come take no room of theirs.
  setAuctions('apart')
  assert.match(await kept({ events: (...asked) => ({ settled: events(...asked), late: true }) }), /style="--room:28rem;--room-phone:30rem" data-kept="true"/)
})

test('the chart beside a list with auctions keeps its own height', async (t) => {
  onItsDay(t)
  assert.match(monthOf((await curve(SOLD, 'overview')).html), /<div class="decisions\.short">/)
})

test('the next auction of the bonds that are drawn is under the chart, and only one that is announced', async (t) => {
  onItsDay(t)
  const next = async (at, more) => heroOf((await curve(SOLD, 'overview', at, more)).html)
  assert.match(textOf(await next('maturity=2y')), /Next: 2-year auction, Dec 28/)
  assert.doesNotMatch(await next('maturity=10y'), /Next:/)
  // Late, its place is kept, unseen and unread, whether there will be one or not.
  assert.match(await next('maturity=10y', LATE_AUCTIONS), /class="InstrumentHero\.unknown" aria-hidden="true">Next:/)
})
