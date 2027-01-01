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
import { instrumentCommodityCompaniesFixture } from '../e2e/fixtures/instrument-commodity-companies.mjs'
import { instrumentEventsFixture } from '../e2e/fixtures/instrument-events.mjs'
import { instrumentCompaniesFixture } from '../e2e/fixtures/instrument-companies.mjs'
import { instrumentCommoditiesFixture } from '../e2e/fixtures/instrument-commodities.mjs'
import { instrumentStudyLinesFixture } from '../e2e/fixtures/instrument-study-lines.mjs'
import { instrumentCompanyDebtFixture } from '../e2e/fixtures/instrument-company-debt.mjs'
import { instrumentLendingFixture } from '../e2e/fixtures/instrument-lending.mjs'
import { instrumentCommoditySupplyFixture } from '../e2e/fixtures/instrument-commodity-supply.mjs'
import { instrumentIndexFundsFixture } from '../e2e/fixtures/instrument-index-funds.mjs'
import { instrumentMarketsFixture, levelOn } from '../e2e/fixtures/instrument-markets.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The pages of indexes, coins, commodities and company credit, drawn as the site draws them: which blocks are real, which wait, and what a choice changes. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
const settled = (value) => ({ settled: value })
/** One that is already here, and that a page can go on from. */
const onward = (value) => ({ settled: value, then: (next) => { const came = next(value); return came && typeof came === 'object' && 'settled' in came ? onward(came.settled) : onward(came) } })
let size = 900
const chart = ({ children }) => children({ width: size, height: 320 })
/** The address the reader is at, and what the backend has. */
let address = '', found = null
/** What came of the lending of a page, in place of what the stub has. */
let lending = null
/** The same of the debt of companies. */
let debt = null
/** What the reader chose in the panels that hold their own choice. */
let chosen = {}
const answers = {}
const answer = (name) => (...asked) => (typeof answers[name] === 'function' ? answers[name](...asked) : answers[name])
const STANDINS = {
  react: { ...React, useState: (first) => React.useState(first && typeof first === 'object' && Object.getPrototypeOf(first)?.constructor?.name === 'Object' && !Object.keys(first).length ? chosen : first === 'traded' ? chosen.prices ?? first : first), use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/times-source': { timesOf: (...asked) => { const came = (answers.times ?? times)(...asked); return 'settled' in came && !('then' in came) ? Object.assign(onward(came.settled), came) : came } },
  '@/lib/instruments/events-source': { instrumentEvents: answer('events'), inHand: async (came) => (came.late ? null : 'settled' in came ? came.settled : Promise.race([came, new Promise((none) => { setTimeout(none, 50, null) })])) },
  '@/lib/instruments/commodity-supply-source': { supplyOf: async (id) => answers.supply(id), nationalOf: async (id) => answers.national(id) },
  '@/lib/instruments/fund-source': { fundMembers: (id) => onward(answers.members(id).settled), fundThrough: (id) => onward(answers.through(id).settled), fundChanges: (id) => answers.changes(id) },
  '@/lib/instruments/study-lines-source': { consumerPricesOf: answer('shops'), inflationPartOf: answer('part') },
  '@/lib/instruments/dependence-source': { companiesOf: (id) => { const asked = answers.companies(id); return 'settled' in asked ? Object.assign(Promise.resolve(asked.settled), { settled: asked.settled }) : Promise.resolve(asked).then((came) => came.settled ?? came) } },
  '@/lib/instruments/positions-source': { positionsOf: answer('positions') },
  '@/lib/instruments/bond-funds-source': { bondFunds: (kind, id) => { const came = instrumentBondFundsFixture(`/v1/instruments/${id}/related`); return ready(came && load('lib/instruments/bond-funds-reader.ts').readBondFunds(came.body, id, kind)) } },
  '@/lib/instruments/market-source': { OWN_MONEY: 'USD', findMarket: async () => found, marketStudy: answer('study'), marketRelated: answer('related'), worldMarkets: answer('world'), coinYears: answer('years'), coinFunds: async (...asked) => answers.funds(...asked).settled, coinCompanies: async (...asked) => answers.holders(...asked).settled, coinMoney: async () => ['USD', 'EUR', 'KRW'], dailyMoves: answer('moves'), coinLinks: answer('links'), indexLinks: answer('indexLinks'), coinPortfolio: answer('portfolio'), deliveries: answer('deliveries'), quartersBeside: answer('quarters'), linkedCurrencies: answer('currencies'), companiesAround: answer('around'), companiesMoved: answer('moved') },
  '@/lib/instruments/company-debt-source': { companyDebt: (id) => { const came = instrumentCompanyDebtFixture(`/v1/instruments/${id}/debt`); return onward((debt ?? ready(came?.status === 200 ? load('lib/instruments/company-debt-reader.ts').readCompanyDebt(structuredClone(came.body), id, 2026) : null)).settled) } },
  '@/lib/instruments/lending-source': { lendingStandards: (id) => { const came = instrumentLendingFixture(`/v1/instruments/${id}/study`, new URLSearchParams('line=lending_standards')); return onward((lending ?? ready(came?.status === 200 ? load('lib/instruments/lending-reader.ts').readLending(structuredClone(came.body), id) : null)).settled) } },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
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
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' }, cwd: () => process.cwd() }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout, Promise }, { filename: file })
  return exports
}

const read = load('lib/instruments/market-reader.ts')
const positions = load('lib/instruments/positions-reader.ts')
const { readCoinBeside, readCommodityBeside, readIndexBeside } = load('lib/instruments/beside-reader.ts')
const PAGES = Object.fromEntries([['index', 'index'], ['crypto', 'crypto'], ['commodity', 'commodity'], ['credit', 'credit']].map(([kind, file]) => [kind, load(`components/instruments/pages/${file}.tsx`).default]))
const sent = (path, query = '') => structuredClone((instrumentIndexFundsFixture(`/v1/instruments/${path}`, new URLSearchParams(query)) ?? instrumentCompanyDebtFixture(`/v1/instruments/${path}`, new URLSearchParams(query)) ?? instrumentLendingFixture(`/v1/instruments/${path}`, new URLSearchParams(query)) ?? instrumentCommodityCompaniesFixture(`/v1/instruments/${path}`) ?? instrumentCommoditySupplyFixture(`/v1/instruments/${path}`, new URLSearchParams(query)) ?? instrumentCommoditiesFixture(`/v1/instruments/${path}`, new URLSearchParams(query)) ?? instrumentMarketsFixture(`/v1/instruments/${path}`, new URLSearchParams(query))).body)
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
/** The falls and the periods: what the stub has of one page of the kind stands for every other, and `untimed` is a backend that does not know the question. */
let untimed = false
/** The lines that the falls and the periods were asked of. */
const linesAsked = []
const times = (kind, id, line = null) => {
  linesAsked.push(line)
  if (untimed) return ready(null)
  const { body } = instrumentTimesFixture(`/v1/instruments/${instrumentTimesFixture(`/v1/instruments/${id}/times`).status === 200 ? id : { index: 'index:qa-prices', crypto: 'crypto:qa-bit', commodity: 'commodity:qa-oil', credit: 'credit:qa-bonds' }[kind]}/times`)
  return ready(load('lib/instruments/times-reader.ts').readTimes({ ...body, instrument: { ...body.instrument, id } }, id, kind))
}
const { readInstrumentEvents } = load('lib/instruments/events-reader.ts')
/** What the stub has of an instrument's events; a backend that does not know the question has none. */
const events = (id, on, which) => { const { status, body } = instrumentEventsFixture(`/v1/instruments/${id}/events`, new URLSearchParams(`${which === 'due' ? 'from=2026-12-25&to=2027-01-22' : which === 'meetings' ? `kind=meeting&from=${on ?? '2026-12-25'}` : ''}${on ? `&known_on=${on}` : ''}`)); return status === 500 ? FAILED : ready(status === 200 ? readInstrumentEvents(body, id) : null) }
/** The positions the stub backend has of an instrument, or that it has none. */
const held = (id, line = 'positions') => { const { status, body } = instrumentCommoditiesFixture(`/v1/instruments/${id}/study`, new URLSearchParams(`line=${line}`)) ?? { status: 404 }; return ready(status === 200 ? positions.readPositions(structuredClone(body), id, id.split(':')[0]) : null) }
for (const kept of [FAILED, LIMIT]) kept.then = (next) => { next(kept.settled); return kept }
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
/** Each block that waits, by its title: its own, or its chapter's. */
const waiting = (html) => [...html.matchAll(/data-being-built="true"[^>]*><div[^>]*>(?:<h[23][^>]*>(.*?)<\/h[23]>)?/g)].map((match) => (match[1] ? textOf(match[1]).trim() : '-'))
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const between = (text, from, to) => text.slice(text.indexOf(from), to ? text.indexOf(to, text.indexOf(from) + from.length) : undefined)
const studyOf = (id, kind, query, money = 'USD') => read.readMarketStudy(sent(`${id}/study`, query), id, { kind, money })
const { readCompanies } = load('lib/instruments/dependence-reader.ts'), { isShown } = load('lib/instruments/dependence.ts')
/** The companies the stub has of an instrument: too few, or a backend that does not know the question, are none. */
const companies = (id) => { const { status, body } = instrumentCompaniesFixture(`/v1/instruments/${id}/companies`), came = status === 200 ? readCompanies(structuredClone(body), id) : null; return ready(isShown(came) ? came : null) }
/** What the stub has of a commodity's supply: nothing for one that no answer knows. */
const supply = (id) => { const came = instrumentCommoditySupplyFixture(`/v1/instruments/${id}/supply`); return came?.status === 200 ? load('lib/instruments/commodity-supply-reader.ts').readSupply(structuredClone(came.body), id) : null }
/** And of the weeks of one country. */
const national = (id) => { const came = instrumentCommoditySupplyFixture(`/v1/instruments/${id}/supply`); return came?.status === 200 ? opening(load('lib/instruments/commodity-national-reader.ts').readNational(structuredClone(came.body))) : null }
/** As the page has it: without the long lines. */
const opening = (came) => came && load('lib/instruments/commodity-national.ts').openingOf(came)
/** A line of `/study` that no page opens on, of one the stub has it of. */
const lineOf = (line, reader) => (slug) => { const id = `commodity:${slug}`; return ready(load('lib/instruments/consumer-prices-reader.ts')[reader](instrumentStudyLinesFixture(`/v1/instruments/${id}/study`, new URLSearchParams({ line })).body, id)) }
const shopsOf = lineOf('consumer_prices_euro_area', 'readConsumerPrices'), partOf = lineOf('inflation_part_euro_area', 'readInflationPart'), NOTHING = ready(null)
const industry = load('lib/instruments/commodity-companies-reader.ts')
/** The lists of the fund an index is seen through, as its source reads them. */
const fund = load('lib/instruments/fund-reader.ts'), DAY = '2026-12-19'
const listed = (id, end, reader) => { const came = instrumentIndexFundsFixture(`/v1/instruments/${id}/${end}`); return ready(came ? reader(structuredClone(came.body), id, DAY) : null) }
const lists = (id) => { const from = fund.listBefore(sent(`${id}/members`), id), pages = (date) => [0, 1].slice(0, from.pages).map((page) => sent(`${id}/members`, `date=${date}&page=${page}`)); return ready(from && fund.readChanges(pages(from.date), from.before ? pages(from.before).filter((_, page) => page === 0 || !id.endsWith('-gap')) : [], id, DAY)) }
/** A page of the fixture. `late`: the figures come after the band. */
async function draw(kind, slug, { at = '', tab = 'overview', late = false, ...more } = {}) {
  const id = `${kind}:${slug}`, coin = kind === 'crypto' || kind === 'commodity', asked = (money) => (coin ? `currency=${money}` : '')
  Object.assign(answers, { times: null,
    events, companies, supply, national, positions: held, members: (one) => listed(one, 'members', fund.readMembers), through: (one) => listed(one, 'members/history', fund.readThrough), changes: (one) => (instrumentIndexFundsFixture(`/v1/instruments/${one}/members`)?.body.list ? lists(one) : ready(null)), shops: () => NOTHING, part: () => NOTHING,
    around: (one) => ready(industry.readCompaniesAround(sent(`${one}/related`), one)), moved: (one) => ready(industry.readCompaniesMoved(sent(`${one}/exposure`), one)),
    quarters: (one) => ready(readCommodityBeside(sent(`${one}/exposure`), one).quarters), currencies: (one) => ready(readCommodityBeside(sent(`${one}/exposure`), one).currencies),
    indexLinks: (one) => { const came = instrumentMarketsFixture(`/v1/instruments/${one}/exposure`); return ready(came?.status === 200 ? readIndexBeside(structuredClone(came.body), one) : null) },
    links: (one, money) => ready(readCoinBeside(sent(`${one}/exposure`, `currency=${money}`), one, money).links), portfolio: (one, money) => ready(readCoinBeside(sent(`${one}/exposure`, `currency=${money}`), one, money).portfolio),
    deliveries: (_, line, money) => ready(read.readDeliveries(sent('values', `instrument=${id}&figures=curve&dates=2026-12-24,2025-12-24&currency=${money}`), id, { line, money })),
    funds: (one, money) => ready(load('lib/instruments/coin-funds-reader.ts').readCoinFunds(sent(`${one}/related`, `currency=${money}`), one, money)),
    holders: (one, money) => ready(load('lib/instruments/coin-companies-reader.ts').readCoinCompanies(sent(`${one}/related`, `currency=${money}`), one)),
    study: ({ money, line }) => onward(ready(studyOf(id, kind, [line && `line=${line}`, asked(money)].filter(Boolean).join('&'), money)).settled),
    related: ({ money }) => ready(read.readMarketRelated(sent(`${id}/related`, asked(money)), id, { kind, money })),
    world: () => ready(read.readWorldMarkets(sent('values', 'kind=index&figures=change_1d,change_1w,change_1m,change_1y,change_5y&dates=2026-12-25'))),
    years: (_, money) => ready(read.readCoinYears(sent('values', `instrument=${id}&figures=price&every=year&currency=${money}`), id, money)),
    moves: () => ready(read.readDailyMoves(sent('values', `instrument=${id},index:qa-prices&figures=usual_day&dates=2026-12-25,2021-12-25`), id)), ...more,
  })
  const own = studyOf(id, kind, '')
  found = { id, name: own.name, study: late ? null : own, late }
  const content = await PAGES[kind].find(slug)
  address = at
  const route = load('lib/view-params.ts').heldIn(content.choices ?? {}, new URLSearchParams(at), content.awaited), view = Object.fromEntries(['figure', 'currency', 'grade'].flatMap((param) => (route.get(param) === null ? [] : [[param, route.get(param)]])))
  try { return { content, html: renderToStaticMarkup(await content.tabs[tab](view)) } } finally { address = '' }
}

/** The rows of the Correlation block: of each its name, what is read of its bars and of its lines, and its text. */
const rowsOf = (html) => (html.match(/<li class="Correlation\.row">.*?<\/li>/g) ?? []).map((row) => ({ text: textOf(row), read: [...row.matchAll(/role="img" aria-label="([^"]*)"/g)].map(([, label]) => label.replaceAll('&#x27;', "'").replaceAll('&amp;', '&')), html: row }))
test('an index has what each other did in its worst weeks, its links, and its earlier ten years', async () => {
  const { html } = await draw('index', 'qa-prices'), part = html.slice(html.indexOf('data-research-chapter="moved-with"'), html.indexOf('data-research-chapter="positions"')), rows = rowsOf(part), answer = sent('index:qa-prices/exposure')
  assert.match(textOf(part), /Weekly moves, each in its own currency/)
  assert.match(textOf(part), /Qa Prices 156 weeks Qa Prices’s 31 worst weeks/)
  // The furthest from 0 first; the one of a year keeps its place, at the end.
  assert.deepEqual(rows.map(({ text }) => text.trim().match(/^(Qa Dollar|Commodities|US bonds|Gold|Qa New Fund)/)[1]), ['Qa Dollar', 'Commodities', 'US bonds', 'Gold', 'Qa New Fund'])
  const [dollar, goods, bonds, gold, young] = rows
  assert.match(dollar.text, /−0\.45 Opposite/)
  assert.match(dollar.text, /\+0\.8% −0\.7%/)
  assert.match(textOf(part), /Qa Prices’s 31 worst weeks −3\.0% Qa Prices’s 32 best weeks \+3\.2%/)
  assert.match(bonds.text, /AGG; Qa government bonds before 2007/)
  assert.match(gold.text, /\+0\.06 No clear direction/)
  assert.match(goods.text, /\+0\.28 Together/)
  assert.match(dollar.read[0], /^Qa Prices’s 31 worst weeks: \+\d\.\d% on average, middle half [+−]\d\.\d% to [+−]\d\.\d%\. Qa Prices’s 32 best weeks: −/)
  assert.match(bonds.read[1], /Earlier 10 years: 2007 to 2016 −0\.36, opposite, range .*; 1967 to 1976 \+0\.32, together/)
  // Of five earlier stretches the lowest and the highest are named, and each has its dot.
  assert.equal(bonds.html.match(/Correlation\.past/g).length, 5)
  assert.match(bonds.text, /−0\.36 in 2007–16/)
  assert.match(bonds.text, /\+0\.38 in 1987–96/)
  assert.doesNotMatch(bonds.text, /1977/)
  // What stands in for the fund is another line: the fund's one stretch is joined to none of them.
  assert.equal(bonds.html.match(/Correlation\.join/g).length, 3)
  // Without an earlier stretch it says so; one of a year says from when both have been there.
  assert.match(gold.read[1], /Earlier 10 years: Not measured/)
  assert.match(young.read[0], /^1 year: \+0\.55, together, range .*3 years: Both since Aug 2025\. 10 years: Both since Aug 2025\. Earlier 10 years: Both since Aug 2025$/)
  assert.doesNotMatch(young.text, /Being built/)
  assert.equal(answer.others.length, rows.length)
})
test('what is drawn is what was sent: which way each bar goes, where each link and its range are, and which are hollow', async () => {
  const { html } = await draw('index', 'qa-prices'), part = html.slice(html.indexOf('data-research-chapter="moved-with"'), html.indexOf('data-research-chapter="positions"')), answer = sent('index:qa-prices/exposure')
  const place = (value) => `${(value + 1) * 50}%`, styleOf = (tag) => Object.fromEntries((/style="([^"]*)"/.exec(tag)?.[1] ?? '').split(';').map((one) => one.split(':')))
  const tags = (row, name) => [...row.matchAll(new RegExp(`<i class="Correlation\\.${name}"[^>]*>`, 'g'))].map(([tag]) => tag)
  const names = { AGG: 'US bonds', DBC: 'Commodities', GLD: 'Gold', 'currency:qa-dollar': 'Qa Dollar' }
  // Always opposite is on the left, always together on the right.
  assert.match(part, /style="--at:0%"><b>Always opposite/)
  assert.match(part, /style="--at:100%"><b>Always together/)
  for (const other of answer.others.filter(({ instrument: { id } }) => names[id])) {
    const row = rowsOf(part).find(({ text }) => text.trim().startsWith(names[other.instrument.id])).html, chosen = other.windows[1], said = other.instrument.id
    assert.deepEqual(tags(row, 'bar').map((tag) => [tag.includes('data-under'), Number(styleOf(tag)['--size'])]), [chosen.worst, chosen.best].map(({ average }) => [average < 0, Math.abs(average)]), said)
    assert.deepEqual(tags(row, 'half').map((tag) => [Number(styleOf(tag)['--low']), Number(styleOf(tag)['--high'])]), [chosen.worst, chosen.best].map(({ low, high }) => [low, high]), said)
    assert.deepEqual(tags(row, 'range').map((tag) => [styleOf(tag)['--from'], styleOf(tag)['--to'], tag.includes('data-open')]), other.windows.map(({ link, acrossZero }) => [place(link.low), place(link.high), acrossZero]), said)
    assert.deepEqual(tags(row, 'dot').map((tag) => [styleOf(tag)['--at'], tag.includes('data-open')]), other.windows.map(({ link, acrossZero }) => [place(link.value), acrossZero]), said)
    assert.deepEqual(tags(row, 'past').map((tag) => [styleOf(tag)['--at'], tag.includes('data-open')]), other.earlier.map(({ link, acrossZero }) => [place(link.value), acrossZero]), said)
  }
})
test('weeks too few or too alike for a worst fifth are not measured, and are not being built', async () => {
  const few = structuredClone(sent('index:qa-prices/exposure'))
  Object.assign(few.moves[1], { worst: null, best: null, missing: 'few_weeks' })
  for (const other of few.others) for (const window of other.windows) if (window.key === '3Y') Object.assign(window, { worst: null, best: null })
  const { html } = await draw('index', 'qa-prices', { indexLinks: (one) => ready(readIndexBeside(few, one)) }), part = chapterOf(html, 'moved-with')
  assert.match(part, /Qa Prices 156 weeks Not measured/)
  assert.doesNotMatch(part, /Being built/)
})
test('a backend that does not send what each did in the worst weeks leaves the links, and says that the rest is being built', async () => {
  const old = structuredClone(sent('index:qa-prices/exposure'))
  delete old.moves
  for (const other of old.others) { delete other.earlier; delete other.standIn; delete other.weeks; delete other.through; for (const window of other.windows) for (const field of ['acrossZero', 'worst', 'best']) delete window[field] }
  const { html } = await draw('index', 'qa-prices', { indexLinks: (one) => ready(readIndexBeside(old, one)) }), rows = rowsOf(html)
  assert.equal(rows.length, 5)
  assert.match(rows[0].text, /Being built.*−0\.45/)
  for (const { text } of rows) assert.doesNotMatch(text, /Opposite|Together|No clear direction/)
})

test('an index of shares has its growth, the markets of the world and its orbit, and the blocks nobody answers wait in their places', async () => {
  const { html, content } = await draw('index', 'qa-prices'), text = textOf(html)
  assert.deepEqual(headings(html), ['Growth', 'Falls of 20% or more', 'Returns by period', 'Return breakdown', 'Fund holdings by size', 'World markets', 'Events, next four weeks', 'Correlation', 'Futures positions', 'Net position by holder', 'Net position over time', 'Related indexes'])
  assert.deepEqual(waiting(html), ['-'])
  assert.deepEqual(Object.keys(content.tabs), ['overview', 'members'])
  assert.match(text, /since Jan 2, 1990, without dividends/)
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
  assert.deepEqual([content.identity.follows.length, content.identity.follows[0]], [1, choice])
  const chapter = async (at) => between(textOf((await draw('index', 'qa-prices', { at })).html), 'Growth', 'Falls of 20% or more')
  assert.match(await chapter('figure=total_return'), /since Jan 2, 1990, with dividends/)
  assert.doesNotMatch(await chapter('figure=total_return'), /without dividends/)
  // What is no line of this one opens it as it is quoted.
  assert.match(await chapter('figure=price_only'), /since Jan 2, 1990, without dividends/)
  assert.equal((await draw('index', 'qa-small')).content.choices, undefined)
})

test('an index in points has its level and the days at each, and no block that is not true of it', async () => {
  const { html, content } = await draw('index', 'qa-swings'), text = textOf(html)
  assert.deepEqual([headings(html), waiting(html), Object.keys(content.tabs)], [['Level', 'Falls of 20% or more', 'Change by period', 'Days at each level'], [], ['overview']])
  assert.match(text, /expected swings in share prices, Dec 24, 2026 (Up|Down) [\d.]+ pts since Jan 3, 1995/)
  assert.match(text, /% of days lower/)
  // The shares beside it have dividends; it has none, and no return.
  for (const never of ['Return', 'Related', 'World markets', 'Growth']) assert.ok(!text.includes(never), never)
  assert.match(text, /Falls of 20% or more and Change by period · Source: /)
  assert.ok(!/data-tone/.test(html), 'points have no colour')
})

test('when the figures of an index in points come late, what is only of shares leaves and its days stay', async () => {
  const { html, content } = await draw('index', 'qa-swings', { late: true })
  // A chapter whose blocks all left is hidden by the style of the page.
  const LEFT = ['Fund holdings by size', 'World markets', 'Events, next four weeks', 'Correlation']
  assert.deepEqual(headings(html).filter((title) => !LEFT.includes(title)), ['Level', 'Falls of 20% or more', 'Change by period', 'Days at each level'])
  assert.match(textOf(html), /Change in points/)
  assert.match(textOf(html), /Falls of 20% or more and Change by period · Source: /)
  assert.ok(!textOf(html).includes('Returns by period'))
  assert.deepEqual(waiting(html), [])
  assert.ok(headings(html).includes('Days at each level'))
  assert.equal(textOf(html).match(/Source: /g).length, 3, 'nothing that is not on the page is credited')
  assert.deepEqual([content.identity.late, content.identity.follows, content.identity.value, content.unsure.members.settled, Object.keys(content.later.settled)], [true, 'tab', null, false, []])
  const shares = await draw('index', 'qa-prices', { late: true })
  assert.deepEqual([waiting(shares.html).length, shares.content.unsure.members.settled, shares.content.later.settled.overview.length], [1, true, 1])
  assert.ok(!headings(shares.html).includes('Days at each level'))
})

test('a level that does not come says nothing of what the index is: its falls and changes do, or nobody', async () => {
  // A chapter whose blocks all left is hidden by the style of the page.
  const LEFT = ['Fund holdings by size', 'World markets', 'Events, next four weeks', 'Correlation', 'Return breakdown'], shown = (html) => headings(html).filter((title) => !LEFT.includes(title))
  for (const state of [{ state: 'failed' }, { state: 'refused' }, { state: 'limit', wait: 'in about 4 minutes', signedIn: false }]) {
    const study = () => onward(state), { html, content } = await draw('index', 'qa-swings', { late: true, study })
    assert.deepEqual([shown(html), content.unsure.members.settled], [['Level', 'Falls of 20% or more', 'Change by period'], true], state.state)
    assert.match(textOf(html), /Falls of 20% or more and Change by period · Source: /)
    const unsaid = await draw('index', 'qa-swings', { late: true, study, times: () => onward({ state: 'failed' }) })
    assert.deepEqual([shown(unsaid.html).slice(0, 2), headings(unsaid.html).includes('Returns by period'), unsaid.content.unsure.members.settled], [['Growth', 'Falls of 20% or more'], true, true], state.state)
  }
})

test('the line of the address is the one that is read, on every tab, also when the figures come late', async () => {
  for (const late of [false, true]) {
    const { html, content } = await draw('index', 'qa-prices', { at: 'figure=total_return', late })
    const chapter = between(textOf(html), 'Growth', 'Falls of 20% or more')
    assert.match(chapter, /since Jan 2, 1990, with dividends/, `late ${late}`)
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
  assert.match(html, /Qa Reward<small>[^<]+ luck [^<]+<\/small><small>with dividends<\/small>/)
  assert.match(html, /Qa Paid<small>[^<]+<\/small><\/span>/)
  assert.doesNotMatch(html, /Qa Swings/)
})

test('a coin is read in the reader’s money, with its years, its usual move and its orbit', async () => {
  const { html, content } = await draw('crypto', 'qa-bit', { at: 'currency=EUR' }), text = textOf(html)
  assert.deepEqual(headings(html), ['Price', 'Falls of 20% or more', 'Returns by period', 'Portfolio with Qa Bit', 'Returns by holding period', 'Return per year', 'Qa Bit and other assets', 'Correlation', 'Usual daily move', 'Futures positions', 'Net position by holder', 'Net position over time', 'Related coins'].filter((title) => headings(html).includes(title)))
  for (const title of ['Price', 'Returns by holding period', 'Qa Bit and other assets', 'Related coins']) assert.ok(headings(html).includes(title), title)
  assert.deepEqual(waiting(html), [])
  assert.match(text, /since Sep 17, 2014, in euros/)
  assert.match(text, /Key readings In euros/)
  assert.match(text, /Return per year In euros/)
  assert.match(text, /Usual daily move In US dollars, over 3 months/)
  assert.match(text, /12 months, in euros/)
  assert.equal(content.identity.value.value, levelOn('crypto:qa-bit', 'price', '2026-12-23'))
  assert.deepEqual({ ...content.choices.overview[0] }, { param: 'currency', own: 'USD', note: 'Daily price', codes: ['USD', 'EUR', 'KRW'] })
})

const chapterOf = (html, id) => { const [, inside] = html.split(`data-research-chapter="${id}"`); return textOf(inside.slice(inside.indexOf('>') + 1).split('<section id="')[0]) }
test('a fund with a part of the coin says what happened, what it leaves out, and is no advice', async () => {
  const { html } = await draw('crypto', 'qa-bit', { at: 'currency=EUR' }), slice = chapterOf(html, 'slice'), { mixes } = sent('crypto:qa-bit/exposure', 'currency=EUR').portfolio.starts.find(({ year }) => year === 2021)
  assert.match(slice, /Part of Qa Bit in Qa World Shares ETF, in euros, Dec 30, 2020 to Dec 18, 2026/)
  assert.match(slice, /What happened in these years, not a forecast and not advice\. Qa Bit is brought back to its part each quarter\. Costs and taxes are left out\./)
  const order = ['Worst fall', 'Longest time below a high, weeks', 'Return per year', 'Swings from the coin'].map((question) => slice.indexOf(question))
  assert.ok(order.every((at, index) => at > (order[index - 1] ?? 0)), 'what it cost comes before what it brought')
  for (const part of ['0%', '1%', '2%', '5%', '10%']) assert.ok(slice.includes(` ${part} `), part)
  for (const { yearly, worst } of mixes) for (const value of [yearly, worst.value]) assert.ok(slice.includes(load('lib/instruments/format.ts').formatInstrumentValue(value, { kind: 'percent' })), String(value))
  assert.match(slice, /Not back at its high yet: with 10% /)
  assert.doesNotMatch(slice, /should|better|best|recommend|would|expect/i)
  assert.match(textOf(html), /Portfolio with Qa Bit/)
})

test('a coin without a portfolio says why, and what we lack is not said of the coin', async () => {
  const slice = async (slug, more) => chapterOf((await draw('crypto', slug, more)).html, 'slice'), without = (why) => ({ portfolio: () => ready({ mixes: null, why, money: 'EUR', sources: [] }) })
  assert.match(await slice('qa-young'), /Too new .*Qa Young does not have three whole calendar years of prices yet\./)
  for (const [why, said] of [['other', /We cannot show this for Qa Bit right now\./], ['price_gap', /We are missing some recent prices of Qa Bit\./], ['fund', /We are missing prices of the world shares fund/], ['no_rate', /We are missing some exchange rates in euros/]]) {
    const text = await slice('qa-bit', without(why))
    assert.match(text, said)
    assert.doesNotMatch(text, /Too new|does not have|\d%/, why)
  }
  assert.match(await slice('qa-bit', { portfolio: ready(null) }), /Being built/)
})

test('what a coin moved with has no headline, and each link has its range and its luck', async () => {
  const { html } = await draw('crypto', 'qa-bit'), others = chapterOf(html, 'others')
  assert.match(others, /Correlation Weekly moves, in US dollars/)
  for (const said of ['Large US companies', 'US bonds', 'Gold', 'Qa Dollar', 'against other currencies']) assert.ok(others.includes(said), said)
  assert.match(others, /By luck alone Luck : share of lists of 4 unrelated others with a link at least this far from 0\. All 4 ranges hold their links in 95% of lists like this one\. Through time Exact figures/)
  assert.doesNotMatch(others, /clear link|confidence|significant|by chance/i)
  // One too new to be measured says that there is none now.
  const fresh = chapterOf((await draw('crypto', 'qa-fresh')).html, 'others')
  assert.match(fresh, /Correlation: Not available now/)
  assert.doesNotMatch(fresh, /Correlation Being built/)
  assert.match(chapterOf((await draw('crypto', 'qa-bit', { at: 'currency=KRW' })).html, 'others'), /Correlation: No rate/)
  const alone = textOf((await draw('crypto', 'qa-bit', { links: FAILED, portfolio: FAILED })).html)
  assert.match(alone, /Correlation didn.t load/)
  assert.match(alone, /Portfolio with Qa Bit didn.t load/)
  assert.match(alone, /Usual daily move In US dollars/)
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

test('the funds of a coin stand first on their tab, each with its size and day, its cost and its year, and the rest waits', async () => {
  const all = { tab: 'funds-companies' }, { html } = await draw('crypto', 'qa-funds', all), text = textOf(html)
  assert.deepEqual(headings(html).slice(0, 2), ['Qa Funds funds', 'Qa Funds companies'])
  assert.equal(waiting(html).length, 6)
  assert.match(text, /Qa Funds funds In US dollars Fund Size beside the largest Size Yearly cost 1 year, with payouts/)
  assert.match(text, /Whole Market Two Size \$33\.8\d*B Yahoo, Dec 23, 2026 Yearly cost .*?1 year, with payouts −12\.3%/)
  assert.match(text, /Qa Bit Trust Size \$12\.64B Yahoo, Dec 22, 2026 Yearly cost 0\.25% after waiver/)
  assert.match(html, /aria-label="Yearly cost of Qa New Bit ETF: Not known\. No prospectus on file says it\."/)
  assert.match(html, /aria-label="1 year of Qa New Bit ETF: Not known\. Its prices do not cover the whole year\."/)
  assert.match(html, /aria-label="Size of Qa Bit Fund Without a Size: Not known"/)
  assert.match(text, /Each fund holds only the coin, and cash\. Not every such fund is listed\. Size is the net assets of every share class, as of Sep 30, 2026\. Where it says Yahoo, size is Yahoo’s figure, on each fund’s date: Dec 1, 2026 to Dec 23, 2026\. A fee waiver can end\./)
  assert.match(text, /\$11\.02B Sep 30, 2026/)
  assert.equal(html.match(/data-size-bar/g).length, 5)
  assert.deepEqual([...html.matchAll(/<a href="(\/funds\/[^"]+)"/g)].map(([, href]) => href), ['/funds/QCLNG', '/funds/QCWAI', '/funds/QCNEW', '/funds/QCNOS'])
  // What it must not say: that these are all, that they only follow the price, or how far each is from the coin.
  assert.doesNotMatch(text, /\ball (the )?funds\b|\bfollows?\b|\bflows?\b|nothing else|\b[Ww]e\b|\$0\b/)
})

test('one fund of a coin has no bar to be read beside, and the reader’s money is said', async () => {
  const one = await draw('crypto', 'qa-funds-one', { tab: 'funds-companies', at: 'currency=EUR' }), text = textOf(one.html)
  assert.match(text, /In euros/)
  // Its only size is Yahoo's: nothing is said of net assets or a filing.
  assert.match(text, /Size is Yahoo’s figure, as of Dec 23, 2026\./)
  assert.doesNotMatch(text, /net assets|share class|filing/)
  assert.match(text, /€2\d\.\d+B/)
  assert.doesNotMatch(one.html, /data-size-bar|Size beside the largest/)
  const none = await draw('crypto', 'qa-funds', { tab: 'funds-companies', at: 'currency=KRW' })
  assert.match(none.html, /aria-label="Size of Qa Bit Trust: Not known\. There is no exchange rate for it\."/)
  assert.match(none.html, /aria-label="1 year of Qa Bit Trust: Not known\. There is no exchange rate for it\."/)
  assert.doesNotMatch(textOf(none.html), /Yahoo/)
})

test('while sizes cannot be read, a missing one is not available now, never not known', async () => {
  const funds = (one, money) => {
    const came = structuredClone(sent(`${one}/related`, `currency=${money}`))
    came.pending = ['net_assets']
    delete came.funds[1].netAssets
    return ready(load('lib/instruments/coin-funds-reader.ts').readCoinFunds(came, one, money))
  }
  const { html } = await draw('crypto', 'qa-funds', { tab: 'funds-companies', funds }), text = textOf(html)
  assert.match(html, /aria-label="Size of Qa Bit Trust: Not available now"/)
  assert.match(text, /Qa Bit Trust Not available now Size/)
  assert.doesNotMatch(html, /Size not known|Size of [^"]*: Not known/)
  assert.match(html, /aria-label="Yearly cost of Qa New Bit ETF: Not known\./)
})

test('the companies that hold a coin stand under its funds, each number with its day, and each row says what its report leaves unsaid', async () => {
  const { html } = await draw('crypto', 'qa-held', { tab: 'funds-companies' }), all = textOf(html), text = between(all, 'Qa Held companies From')
  assert.deepEqual(headings(html).slice(0, 2), ['Qa Held funds', 'Qa Held companies'])
  assert.equal(waiting(html).length, 5)
  assert.match(text, /^Qa Held companies From each company’s own report Company Coins beside the largest Coins held Value that day Report/)
  assert.match(text, /International, Inc\. Includes coins loaned or pledged as collateral Coins held 41,250 Sep 30, 2026 Value that day \$3\.4B Sep 30, 2026 Report 10-Q filed Nov 5, 2026/)
  assert.match(text, /Qa Treasury Corp A later report, filed on Nov 12, 2026, could not be read\s?\. Coins held 12,034\.57 Jun 30, 2026 Value that day \$992\.4M Jun 30, 2026 Report 10-K filed Aug 14, 2026/)
  assert.match(text, /Vaults Ltd\. Coins held 0\.0422 Sep 30, 2026 Value that day 3\.48K CAD Sep 30, 2026/)
  assert.match(text, /Qa Former Holder PLC Coins held None Sep 30, 2026/)
  assert.match(text, /Qa Payments Group Its report for the period to Sep 30, 2026 gives no number for this coin\. A later report, filed on Dec 2, 2026, could not be read/)
  assert.match(text, /Qa Quiet Software No recent report\. The last one read is for the period to Mar 31, 2025\./)
  assert.match(text, /Qa Uneven Figures Co\. The figures of its report for the period to Sep 30, 2026 could not be confirmed\./)
  for (const said of ['Coins of Qa Payments Group: Not stated', 'Value of the coins of Qa Quiet Software: No recent report', 'Coins of Qa Uneven Figures Co.: Not confirmed']) assert.ok(html.includes(`aria-label="${said}"`), said)
  assert.match(text, /Not every company that holds it is listed\. 3 more say that they hold it and are not counted: .*? 2 others hold coins and are not counted: /)
  // A bar for each number over none, beside the five of the funds.
  assert.equal(html.match(/data-size-bar/g).length, 5 + 3)
  assert.equal([...html.matchAll(/<a href="(https:\/\/example\.org[^"]+)"/g)].length, 7 + 2)
  assert.doesNotMatch(between(text, 'Qa Held companies', 'unusable figures.'), /\b(latest|newest|now|today|total|sold|gains?|holds? \d|[Ww]e)\b/)
})

test('one company of a coin has no bar to be read beside, and companies without funds still take the width', async () => {
  const one = await draw('crypto', 'qa-held-one', { tab: 'funds-companies', at: 'currency=EUR' }), text = between(textOf(one.html), 'Qa Held One companies')
  assert.match(text, /Company Coins held Value that day Report/)
  // The money of the report, whatever the reader's is.
  assert.match(text, /\$3\.4B/)
  assert.doesNotMatch(text, /beside the largest|still to be checked/)
  const alone = (await draw('crypto', 'qa-held-alone', { tab: 'funds-companies' })).html
  assert.deepEqual(waiting(alone).slice(0, 1), ['Qa Held Alone funds'])
  assert.match(alone, /data-place="column"/)
  assert.match(textOf(alone), /Qa Treasury Corp/)
})

test('the companies of a coin that fail or reach a limit say so in their place, and without them it waits beside the funds', async () => {
  const tab = 'funds-companies', of = async (slug, more) => (await draw('crypto', slug, { tab, ...more })).html
  const down = await of('qa-held', { holders: () => FAILED })
  assert.match(textOf(down), /Qa Held companies didn.t load/)
  assert.match(textOf(down), /Qa Bit Trust Size/)
  assert.match(textOf(await of('qa-held', { holders: () => LIMIT })), /in about 4 minutes/)
  for (const [slug, name] of [['qa-held-none', 'Qa Held None'], ['qa-funds', 'Qa Funds']]) {
    const html = await of(slug)
    assert.equal(waiting(html)[0], `${name} companies`)
    assert.doesNotMatch(textOf(html), /[Nn]o company|still to be checked/)
  }
})

test('the funds of a coin that fail or reach a limit say so in their place, and without them both places wait', async () => {
  const tab = 'funds-companies'
  assert.match(textOf((await draw('crypto', 'qa-funds', { tab, funds: () => FAILED })).html), /Qa Funds funds didn.t load/)
  assert.match(textOf((await draw('crypto', 'qa-funds', { tab, funds: () => LIMIT })).html), /in about 4 minutes/)
  for (const [slug, name] of [['qa-bit', 'Qa Bit'], ['qa-ether', 'Qa Ether']]) assert.deepEqual(headings((await draw('crypto', slug, { tab })).html), [`${name} funds`, `${name} companies`, 'Price of coins held', 'Coins per share', `Fund return minus ${name}`, 'Price gap to holdings'])
})

test('company credit has its extra yield by month and how many months were lower, and the only market has no wheel', async () => {
  const { html } = await draw('credit', 'qa-bonds'), text = textOf(html), { below } = sent('credit:qa-bonds/study').levels.at(-1)
  assert.deepEqual(waiting(html), ['-', 'Closest'])
  assert.match(text, /Extra yield breakdown.*Explained by defaults.*Not explained by defaults/)
  assert.match(text, /“excess bond premium”/)
  assert.match(text, /pts over US government bonds, Nov 2026 (Up|Down) [\d.]+ pts since Jan 1973/)
  assert.match(text, /Not explained by defaults , \w+ its usual range of/)
  assert.ok(text.includes(`${below}% of months since 1973 were lower than Nov 2026`))
  assert.doesNotMatch(html, /Nearer is stronger|The nearer/)
})

test('each block fails, or reaches a limit, by itself', async () => {
  const text = textOf((await draw('index', 'qa-prices', { world: FAILED, related: FAILED })).html)
  assert.match(text, /World markets didn.t load/)
  assert.match(text, /Related indexes didn.t load/)
  assert.match(text, /since Jan 2, 1990, without dividends/)
  const limit = textOf((await draw('crypto', 'qa-bit', { study: LIMIT, related: LIMIT, years: LIMIT, moves: LIMIT, links: LIMIT, portfolio: LIMIT })).html)
  assert.equal(limit.split('in about 4 minutes').length, 2, 'a limit is said once')
})

test('a commodity has its price, the falls of shares, its periods, its months of delivery and who holds them, and the rest waits', async () => {
  const { html, content } = await draw('commodity', 'qa-oil'), text = textOf(html)
  assert.deepEqual(headings(html), ['Price', 'Falls of 20% or more', 'Change by period', 'Price by delivery month', 'Futures positions', 'Net position by holder', 'Net position over time', 'Qa oil and other assets', 'Related companies'])
  assert.match(text, /since Aug 23, 2000, front contract, in US dollars a barrel/)
  for (const title of ['Falls of 20% or more', 'Change by period']) assert.match(between(text, title), /The line joins one contract to the next\./, title)
  assert.equal((await draw('commodity', 'qa-gold')).content.identity.change, null)
  assert.match(textOf((await draw('commodity', 'qa-gold')).html), /Daily move: which contract each day was of is not known/)
  assert.doesNotMatch(textOf((await draw('commodity', 'qa-gas')).html), /which contract/)
  assert.doesNotMatch(text.slice(0, text.indexOf('Qa oil and other assets')).replace('Change by period', ''), /\breturns?\b/i)
  assert.deepEqual([content.identity.line, content.identity.change.basis], ['Front contract, US dollars a barrel', 'Feb 2027 contract'])
  assert.deepEqual([...content.choices.overview].map(({ param }) => param), ['currency', 'grade'])
  assert.match(text, /Source: Yahoo Finance · our calculation/)
  assert.match(text, /Source: Qa Futures Commission/)
  assert.ok(!text.includes('?'), 'no title is a question')
})

/** The first chapter of a commodity, once `prices` is chosen in it. */
const priceOf = async (slug, prices, more) => { chosen = prices ? { prices } : {}; try { const { html } = await draw('commodity', slug, more); return html.slice(html.indexOf('data-research-chapter="study"'), html.indexOf('data-research-chapter="falls"')) } finally { chosen = {} } }
const without = (after) => { delete after.series; delete after.moneyOf }
/** The oil with its price by month as `change` leaves it, or as `settled`. */
const byMonth = (change, settled) => ({ study: ({ money, line }) => { if (line === 'monthly' && settled) return onward(settled); const body = sent('commodity:qa-oil/study', line ? `line=${line}` : `currency=${money}`); if (line === 'monthly') change(body.afterInflation); return onward({ state: 'ready', data: read.readMarketStudy(body, 'commodity:qa-oil', { kind: 'commodity', money }) }) } })

/** How each line is drawn in the legend over the chart. */
const marksOf = (html) => [...between(html, 'aria-label="Lines"', '</ul>').matchAll(/<li><i[^>]*data-look="(\w+)"/g)].map(([, look]) => look)

test('a price by month says what it is of, and is set beside nothing where it is of the front contract', async () => {
  for (const slug of ['gasoline', 'palladium', 'lumber']) {
    const { html } = await draw('commodity', slug)
    // Why it is beside nothing, where the figures would be, and not that they are being built.
    assert.match(between(textOf(html), 'and other assets'), /^and other assets .{0,60}The monthly price is of the front contract, and one contract gives way to the next\. Its changes include the step between the two, so they are not compared with shares or bonds\./, slug)
    assert.ok(!waiting(html).some((title) => /other assets/.test(title)), slug)
    const economy = await draw('commodity', slug, { tab: 'economy' })
    assert.match(between(textOf(economy.html), 'Currencies and the price'), /so they are not compared with currencies\./, slug)
  }
  // The figure over the chart says of what goods it is, on the line by month and after inflation: it is not the price of the contract.
  for (const html of [await priceOf('lean-hogs', '', { at: 'grade=monthly' }), await priceOf('lean-hogs', 'real')]) assert.match(textOf(html), /a hundredweight Hogs in live weight, sold by US producers, cash price/)
})

test('an early estimate of a month is said once over the line that shows it, whichever line the page is on', async () => {
  const SAID = /The price in Nov 2026 is an early estimate\./g, count = (text) => (text.match(SAID) ?? []).length
  /** The hogs with `early` on their newest month, and the line after inflation brought to that month where `whole`. */
  const marked = (whole) => ({ study: ({ money, line }) => {
    const body = sent('commodity:lean-hogs/study', line ? `line=${line}` : `currency=${money}`), after = body.afterInflation
    if (line === 'monthly') body.value.early = true
    if (line === 'monthly' && whole === false) { after.series[0].points = after.series[0].points.filter(({ date }) => date < '2026-11-01'); after.moneyOf = after.series[0].points.at(-1).date; for (const { changes } of after.ranges) for (const change of changes) change.to = after.moneyOf; after.falls = after.falls.filter(({ low }) => low <= after.moneyOf); for (const fall of after.falls) delete fall.until }
    return onward({ state: 'ready', data: read.readMarketStudy(body, 'commodity:lean-hogs', { kind: 'commodity', money }) })
  } })
  const said = async (prices, more) => count(textOf(await priceOf('lean-hogs', prices, more)))
  const month = { at: 'grade=monthly' }
  assert.equal(await said('', { ...month, ...marked() }), 1)
  // The page of the contract has a price by day: only what is by month says it, and after inflation only where that line has the month too.
  assert.equal(await said('', marked()), 0)
  for (const more of [month, {}]) assert.deepEqual([await said('real', { ...more, ...marked(true) }), await said('real', { ...more, ...marked(false) })], [1, 0])
  // Without the mark nothing is said, and never that a figure is final.
  for (const prices of ['', 'real']) for (const more of [month, {}]) assert.doesNotMatch(textOf(await priceOf('lean-hogs', prices, more)), /\bearly|estimate|\bfinal\b/i)
})

test('the two parts of the extra yield wait where the backend has no such part or leaves months out unsaid, and fail or reach a limit in their place', async () => {
  const study = (change) => () => { const body = sent('credit:qa-bonds/study'); change(body); return onward(ready(read.readMarketStudy(body, 'credit:qa-bonds', { kind: 'credit', money: 'USD' })).settled) }
  const htmlOf = async (given) => (await draw('credit', 'qa-bonds', { study: given })).html
  const unsaid = (body) => { body.series[0].points = body.series[0].points.filter((_, at) => at === 0 || at % 5 !== 0 || at > 640) }
  for (const change of [(body) => { body.measures = []; body.lines = [{ key: 'spread' }] }, unsaid]) {
    const html = await htmlOf(study(change))
    assert.deepEqual(waiting(html), ['Extra yield breakdown', '-', 'Closest'])
    assert.doesNotMatch(textOf(html), /Explained by defaults/)
    assert.match(textOf(html), /of months since 1973 were lower than Nov 2026/, 'the months beside it stand')
  }
  // The premium has not the newest month: it comes as a line of its own, and stands with its months. Where that line fails, the block says it.
  const bodyOf = (query) => ready(read.readMarketStudy(sent('credit:qa-bonds-behind/study', query), 'credit:qa-bonds-behind', { kind: 'credit', money: 'USD' })).settled
  const behind = (line) => (asked) => onward(asked.line ? line() : bodyOf())
  const drawn = await htmlOf(behind(() => bodyOf('line=excess_premium')))
  assert.deepEqual(waiting(drawn), ['-', 'Closest'])
  assert.match(textOf(drawn), /Explained by defaults/)
  assert.match(textOf(await htmlOf(behind(() => FAILED))), /Extra yield breakdown didn.t load/)
  assert.match(textOf(await htmlOf(() => FAILED)), /Extra yield breakdown didn.t load/)
  const limited = textOf(await htmlOf(() => LIMIT))
  assert.equal(limited.match(/in about 4 minutes/g).length, 1)
})

test('company credit whose newest month is an early estimate says so over its line and under its months', async () => {
  const study = (early) => () => { const body = sent('credit:qa-bonds/study'); if (early) body.value.early = true; return onward({ state: 'ready', data: read.readMarketStudy(body, 'credit:qa-bonds', { kind: 'credit', money: 'USD' }) }) }
  const of = async (early) => textOf((await draw('credit', 'qa-bonds', { study: study(early) })).html), SAID = /The extra yield in \w{3} 2026 is an early estimate\./g
  assert.equal((await of(true)).match(SAID)?.length, 3)
  assert.doesNotMatch(await of(false), /early estimate/)
})

test('a source says the day it was last updated beside its name, and a month of ours that it is worked out from days', async () => {
  const of = async (slug) => textOf((await draw('commodity', slug, { at: 'grade=monthly' })).html)
  assert.match(await of('palladium'), /Price, Below high, Deepest falls and Change after inflation · Source: Insee, updated on Dec 17, 2026 · our calculation: Below high, Deepest falls and Change after inflation/)
  assert.match(await of('gasoline'), /Source: Yahoo Finance · our calculation from the daily prices/)
  for (const slug of ['lean-hogs', 'qa-oil', 'gasoline']) assert.doesNotMatch(await of(slug), /updated on/)
  assert.doesNotMatch(await of('palladium'), /published on/)
})

test('one month so far is its value, and the chart that needs two says so', async () => {
  const { html } = await draw('commodity', 'qa-month', { at: 'grade=monthly' }), text = textOf(html)
  assert.match(between(text, 'Price', 'Falls of 20% or more'), /Only one month/)
  assert.doesNotMatch(text, /NaN|undefined|null|No rate|Not published/)
})

test('the price after inflation is one press away, beside the price as traded, in the money of its last month', async () => {
  const traded = await priceOf('qa-oil'), real = await priceOf('qa-oil', 'real'), text = textOf(real)
  assert.match(textOf(traded), /^[^<]*Price As traded After inflation .+ since Aug 23, 2000, front contract, in US dollars a barrel/)
  assert.match(text, /Price As traded After inflation [−+][\d.]+% since Jan 1990, average of the month, in Oct 2026 US\$ a barrel After inflation As traded /)
  assert.match(real, /aria-valuetext="Oct 2026: After inflation \$[\d.]+, As traded \$[\d.]+"/)
  assert.equal(real.match(/class="InstrumentHero\.line"/g).length - traded.match(/class="InstrumentHero\.line"/g).length, 1)
  assert.deepEqual(marksOf(real), ['measure', 'ink'])
  // The readings are those of the price as traded, in the same place, and say so: over them, and over the one that is drawn.
  const aside = (html) => html.slice(html.indexOf('data-chapter-aside')), under = (html) => textOf(/class="InstrumentHero\.under">(.*?)<\/p>/.exec(html)[1]).trim()
  // The words of the other choice keep their room, unread.
  const days = /<small> Dec 24, 2026<\/small>/g
  assert.equal(aside(real).match(days).length, aside(real).match(/<li>/g).length, 'each newer than the line says its day')
  assert.equal(aside(real).replace('>As traded<', '><').replace(days, ''), aside(traded).replace(/<span class="InRoomOf\.root" data-room="As traded"><\/span>/, ''))
  assert.match(aside(traded), /data-room="As traded"/)
  assert.doesNotMatch(textOf(aside(traded)), /As traded/)
  const rooms = (html) => /class="InstrumentHero\.under"><span class="InRoomOf\.root" data-room="([^"]*)"/.exec(html)[1]
  assert.deepEqual([rooms(traded), rooms(real)], [under(real), under(traded)])
  assert.notEqual(aside(real), aside(traded))
  assert.deepEqual([under(traded), under(real)], ['across front contracts', 'as traded'].map((how) => `Below the last high, ${how}, in US dollars a barrel`))
  // In another money the average of a month stays in its own.
  assert.match(textOf(await priceOf('qa-oil', 'real', { at: 'currency=EUR' })), /in Oct 2026 US\$ a barrel/)
})

test('no sentence on the page of a commodity has more than 20 words, however many parts it is made of', async () => {
  const { sentences, words } = load('tests/copy-scan.ts')
  // A block ends a sentence; what only stresses a word in it does not. The credits are a list.
  const said = (html) => html.replace(/<(script|style|title)\b.*?<\/\1>/gs, ' ').replace(/<\/?(strong|em|b|i|a|time|small)\b[^>]*>/g, '').split(/<[^>]*>/).map((text) => text.replaceAll('&#x27;', "'").replaceAll('&amp;', '&').trim())
  const long = new Set()
  for (const slug of ['qa-oil', 'qa-gas', 'qa-gold', 'qa-corn', 'qa-partial', 'qa-cacao', 'qa-coal', 'gasoline', 'palladium', 'lean-hogs', 'lumber', 'qa-month']) for (const prices of ['traded', 'real']) {
    chosen = { prices }
    try { for (const text of said((await draw('commodity', slug, { deliveries: FAILED, positions: FAILED, quarters: FAILED })).html)) for (const sentence of sentences(text)) if (words(sentence).length > 20 && !sentence.includes('Source: ')) long.add(sentence) } finally { chosen = {} }
  }
  assert.deepEqual([...long], [])
})

test('a week of a commodity names its contract beside the change, or why there is none, and marks where the line goes to another', () => {
  const Hero = load('components/instruments/InstrumentHero.tsx').default
  // As a reader who chose the range: the longest that is offered is the one it opens on.
  const upTo = (view, range) => ({ ...view, ranges: [...view.ranges.filter(({ key }) => key !== range), view.ranges.find(({ key }) => key === range)] })
  const drawn = (slug, range) => { const { view, context } = studyOf(`commodity:${slug}`, 'commodity').chapter; return renderToStaticMarkup(React.createElement(Hero, { label: 'Price', view: upTo(view, range), context })) }
  const pins = (html) => (html.match(/class="InstrumentHero\.pin"/g) ?? []).length
  assert.match(textOf(drawn('qa-gas', '1W')), /^ Price \+3\.6% in 1 week, Feb 2027 contract alone, in US dollars a million Btu\. The line joins one contract to the next\. /)
  assert.match(textOf(drawn('qa-gas', '6M')), /in 6 months, between two contracts, front contract, in US dollars a million Btu /)
  assert.match(textOf(drawn('qa-gold', '1M')), /^ Price \$[\d,.]+ Dec 24, 2026, front contract, in US dollars a troy ounce\. No change over 1 month: the front contract is unknown /)
  assert.deepEqual(['1W', '1M', '6M', '1Y', '5Y', 'All'].map((range) => pins(drawn('qa-gas', range))), [1, 2, 7, 12, 0, 0])
  // Each is read, and touches the line, at the price of its own day.
  const year = drawn('qa-gas', '1Y'), touches = [...year.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="3" class="InstrumentHero\.touch"/g)]
  assert.equal(touches.length, 12)
  for (const [, x, y] of touches) assert.ok(year.includes(`${Number(x).toFixed(1)} ${Number(y).toFixed(1)}`), x)
  assert.match(textOf(drawn('qa-gas', '1M')), /Contract changes 1W 6M 1Y/)
  assert.match(textOf(drawn('qa-gas', '1Y')), /Contract changes, known since Jan 15, 2026 1W 1M 6M/)
  // Known from inside the range, with no other since: that is said, without the dot of a mark.
  const corn = drawn('qa-corn', '1M')
  assert.match(textOf(corn), /in 1 month, Mar 2027 contract alone, in US cents a bushel\. The line joins one contract to the next\. .*Contract known since Dec 15, 2026 1W 6M/)
  assert.match(corn, /<p class="InstrumentHero\.next"><span>Contract known since/)
  assert.doesNotMatch(textOf(drawn('qa-corn', '1W')), /known since|alone|joins|Events/)
  assert.doesNotMatch(textOf(drawn('qa-gas', '5Y')), /Contract changes|Events|alone|joins/)
  // The line keeps its height where nothing is marked.
  const top = (html) => /<svg.*?<path d="M[\d.]+ ([\d.]+)/.exec(html)[1]
  assert.equal(top(drawn('qa-gas', '5Y')), top(renderToStaticMarkup(React.createElement(Hero, { label: 'Price', view: upTo((({ ranges, ...view }) => ({ ...view, ranges: ranges.map((range) => ({ ...range, marks: undefined })) }))(studyOf('commodity:qa-gas', 'commodity').chapter.view), '5Y') }))))
  // What happened to the whole subject stays named as it was, over the line.
  const { view } = studyOf('commodity:qa-oil', 'commodity').chapter, whole = (marks) => top(renderToStaticMarkup(React.createElement(Hero, { label: 'Price', view: upTo({ ...view, marks }, '5Y') })))
  assert.ok(Number(whole([{ key: 'a', date: '2026-12-22', label: 'Meeting' }])) > Number(whole([])))
  assert.match(textOf(renderToStaticMarkup(React.createElement(Hero, { label: 'Price', view: { ...view, marks: [{ key: 'a', date: '2026-12-22', label: 'Meeting' }] } }))), / Events 1W/)
})

test('a line that lacks the month being read says of which month its price is, to the eye and to the ear', () => {
  const Hero = load('components/instruments/InstrumentHero.tsx').default, { MainPane } = load('components/instruments/StudyPanes.tsx'), { timed, timeOf } = load('lib/instruments/series.ts')
  const { view } = studyOf('commodity:qa-oil', 'commodity', 'line=monthly').byMonth.data.real.line, [real, traded] = view.series
  // Each line is thinned by itself.
  const month = real.points.find(({ date }) => !traded.points.some((point) => point.date === date)).date, before = traded.points.findLast(({ date }) => date < month)
  assert.deepEqual([month, before.date], ['1990-10', '1990-09'])
  const cut = { ...view, measures: [], series: view.series.map((one) => ({ ...one, points: one.points.filter(({ date }) => date <= month) })), ranges: view.ranges.slice(-1) }
  const price = (value) => `\\$${value.toFixed(2).replace('.', '\\.')}`, says = `As traded Sep 1990 ${price(before.value)}`
  assert.match(renderToStaticMarkup(React.createElement(Hero, { label: 'Price', view: cut, firstLeads: true })), new RegExp(`aria-valuetext="Oct 1990: After inflation \\$[\\d.]+, ${says}"`))
  const lines = cut.series.map(({ points }) => timed(points, -Infinity)), read = (date, own = cut, drawn = lines) => textOf(renderToStaticMarkup(React.createElement(MainPane, { width: 900, height: 320, from: drawn[0][0].time, to: timeOf(date), reading: { time: timeOf(date), date, gap: null }, view: own, lines: drawn, marks: [], mark: null, log: false, onRead() {}, onLeave() {} })))
  assert.match(read(month), new RegExp(`Oct 1990 After inflation \\$[\\d.]+ ${says}`))
  assert.doesNotMatch(read(before.date), /As traded [A-Z]/)
  // Of days it is the same, and one in force is of every day until the next.
  const days = (draw) => ({ unit: cut.unit, series: [{ key: 'a', label: 'One', points: [{ date: '2026-01-05', value: 1 }, { date: '2026-01-08', value: 2 }] }, { key: 'b', label: 'Other', points: [{ date: '2026-01-05', value: 3 }, { date: '2026-01-06', value: 4 }], ...(draw ? { draw } : {}) }] })
  const daily = (draw) => read('2026-01-08', days(draw), days(draw).series.map(({ points }) => timed(points, -Infinity)))
  assert.match(daily(), /Other Jan 6, 2026 \$4/)
  assert.doesNotMatch(daily('steps'), /Other Jan/)
})

test('a reading beside the price says its own day where the page is read by month', () => {
  const { MainPane } = load('components/instruments/StudyPanes.tsx'), { timed, timeOf } = load('lib/instruments/series.ts')
  const view = { unit: { kind: 'money', currency: 'USD' }, series: [{ key: 'a', label: 'One', points: [{ date: '2026-01', value: 1 }, { date: '2026-03', value: 2 }] }] }, lines = view.series.map(({ points }) => timed(points, -Infinity))
  const read = (points, draw) => textOf(renderToStaticMarkup(React.createElement(MainPane, { width: 900, height: 320, from: lines[0][0].time, to: timeOf('2026-03'), reading: { time: timeOf('2026-03'), date: '2026-03', gap: null }, view, lines, marks: [], mark: null, log: false, onRead() {}, onLeave() {}, measure: { key: 'm', label: 'Below high', name: 'Below the last high', unit: { kind: 'percent', decimals: 1 }, points, ...(draw ? { draw } : {}) } })))
  const own = [{ date: '2026-02-20', value: -5 }, { date: '2026-02-27', value: -4 }]
  assert.match(read(own), /Below high Feb 27, 2026 \u22124\.0%/)
  assert.doesNotMatch(read(own, 'steps'), /Below high Feb/)
})

test('the lower pane ends with the line over it: its dot, its scale and its name are of what is drawn', async () => {
  const { LowerPane } = load('components/instruments/StudyPanes.tsx'), { timeOf } = load('lib/instruments/series.ts')
  const from = timeOf('2026-01'), to = timeOf('2026-10'), points = [{ date: '2026-02-02', value: -10 }, { date: '2026-06-01', value: -20 }, { date: '2026-09-30', value: -25.4 }, { date: '2026-11-02', value: -90 }, { date: '2026-12-24', value: -27.4 }]
  const usual = { points: points.map(({ date, value }) => ({ date, low: value - 5, high: value + 5 })) }, short = ({ points: list }) => list.filter(({ date }) => date <= '2026-10-01')
  const pane = (own, reading = null) => renderToStaticMarkup(React.createElement(LowerPane, { width: 900, height: 120, from, to, reading, onRead() {}, onLeave() {}, measure: { key: 'm', label: 'Below high', name: 'Below the last high', unit: { kind: 'percent', decimals: 1 }, points, usual, ...own } }))
  const same = (html) => html.replace(/_R_\w*|:r\w*:/g, '')
  for (const draw of ['line', 'steps']) assert.equal(same(pane({ draw })), same(pane({ draw, points: short({ points }), usual: { points: short(usual) } })), draw)
  const dot = (html) => /<circle cx="([\d.]+)" cy="([\d.]+)"/.exec(html).slice(1).map(Number), rest = dot(pane()), read = dot(pane({}, { time: to, date: '2026-10', gap: null }))
  assert.equal(rest[1], read[1], 'the value that is read at the end')
  assert.ok(rest[0] <= read[0])
  assert.match(pane(), /aria-label="Below the last high: \u221225\.4%"/)
  // One in force is drawn to the end, and stands there.
  assert.equal(dot(pane({ draw: 'steps' }))[0], read[0])
  // One that begins after it has nothing to say.
  for (const usual of [undefined, { low: -30, high: 5 }]) assert.doesNotMatch(pane({ points: points.slice(3), usual }), /<circle|NaN|Infinity|%|Z"/)
  // On the page: the card has the newest figure and its day, the pane the one its line ends with.
  const real = await priceOf('qa-oil', 'real'), [, named] = /role="img" aria-label="Below the last high, as traded, in US dollars a barrel: ([^"]*)"/.exec(real)
  assert.ok(!textOf(real.slice(real.indexOf('data-chapter-aside'))).includes(named), named)
})

test('what happened to the price by day, and what comes next, are not of the line after inflation', () => {
  const { PriceChapter } = load('components/instruments/blocks/commodity-price.tsx'), own = studyOf('commodity:qa-oil', 'commodity')
  own.chapter.view = { ...own.chapter.view, marks: [{ key: 'a', date: '2026-06-01', label: 'Meeting' }], next: { date: '2027-01-20', label: 'Decision' } }
  const draw = (prices) => { chosen = prices ? { prices } : {}; try { return textOf(renderToStaticMarkup(React.createElement(PriceChapter, { name: 'Qa oil', page: '/commodities/qa-oil', study: ready(own), byMonth: ready(studyOf('commodity:qa-oil', 'commodity', 'line=monthly').byMonth.data) }))) } finally { chosen = {} } }
  assert.match(draw(), / Events Next: Decision/)
  assert.doesNotMatch(draw('real'), /Events|Next:/)
  // A reading says its day where that is not the last one of the line.
  const said = (last) => { own.chapter.view.measures = own.chapter.view.measures.map((one) => ({ ...one, points: one.points.map((point, index, all) => (index === all.length - 1 ? { ...point, date: last } : point)) })); return draw('real') }
  assert.match(said('2026-11'), / Below high Nov 2026 /)
  assert.doesNotMatch(said('2026-10'), / Below high Oct 2026 /)
})

test('without the line nothing more is offered', async () => {
  assert.match(await priceOf('qa-oil', ''), />After inflation</)
  assert.doesNotMatch(await priceOf('qa-oil', '', byMonth(without)), /After inflation/)
  for (const slug of ['qa-cacao', 'qa-corn', 'qa-partial']) assert.doesNotMatch(await priceOf(slug, '', { deliveries: FAILED, positions: FAILED, quarters: FAILED }), />After inflation</, slug)
})

test('a price after inflation that is late, limited or did not load says so in its place, and holds nothing back', async () => {
  assert.doesNotMatch((await lateMonths()).split('data-research-chapter="falls"')[0], />After inflation</)
  for (const [settled, says] of [[{ state: 'failed' }, /Price after inflation didn.t load/], [LIMIT.settled, /in about 4 minutes/]]) {
    const traded = await priceOf('qa-oil', '', byMonth(null, settled)), real = await priceOf('qa-oil', 'real', byMonth(null, settled))
    assert.match(textOf(traded), /As traded After inflation .+ [−+][\d.]+% since Aug 23, 2000/)
    assert.match(textOf(real), says)
    // As tall as what it stands for, which is there unseen.
    assert.match(real, /class="InPlaceOf\.place" aria-hidden="true"><div class="InstrumentHero\.whole" data-fits="">.*since Jan 2, 1986/)
    assert.match(real, /aria-label="Key readings"/)
  }
})

test('an index that is counted in another way parts the line, and says since when', async () => {
  chosen = { prices: 'real' }
  try {
    const { html } = await draw('commodity', 'qa-recounted'), price = html.slice(html.indexOf('data-research-chapter="study"'), html.indexOf('data-research-chapter="falls"'))
    assert.match(textOf(price), /After inflation \$[\d.]+ Oct 2026, average of the month, in Oct 2026 US\$ a barrel After inflation As traded /)
    // A line that is cut keeps its mark in the legend, as one that is whole.
    assert.deepEqual(marksOf(price), ['measure', 'ink'])
    assert.match(textOf(price), /After inflation: counted in another way since Jan 2008\./)
    assert.equal(price.match(/<line[^>]*data-apart=""/g).length, 1)
  } finally { chosen = {} }
})

/** The page while the price by month is on its way. */
const lateMonths = async () => (await draw('commodity', 'qa-oil', { study: ({ money, line }) => (line === 'monthly' ? new Promise(() => {}) : onward({ state: 'ready', data: studyOf('commodity:qa-oil', 'commodity', `currency=${money}`, money) })) })).html

test('a price that is late holds back only what is made of it', async () => {
  const never = Object.assign(new Promise(() => {}), { then: () => never }), { html } = await draw('commodity', 'qa-oil', { late: true, study: () => never }), text = textOf(html)
  assert.match(between(text, 'Futures positions'), /Long gains when the price rises/)
  assert.match(text, /Paid on one day, in US dollars a barrel/)
  assert.match(text, /Prices in 6 of 7 falls since 1970/)
})

test('one without a price by month has nothing to choose', async () => {
  assert.doesNotMatch(textOf((await draw('commodity', 'qa-partial', { deliveries: FAILED, positions: FAILED, quarters: FAILED })).html), /After inflation/)
})

test('a line of months asks for no second answer', async () => {
  const asked = []
  await draw('commodity', 'qa-coal', { study: ({ money, line }) => { asked.push(line); return onward({ state: 'ready', data: studyOf('commodity:qa-coal', 'commodity', `currency=${money}`, money) }) } })
  assert.deepEqual([...new Set(asked)], [undefined])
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
  // Nor is a grade of the address asked for before it is known that there is one.
  for (const [at, said] of [['grade=front_brent', 'front_brent'], ['grade=front_none', null]]) {
    linesAsked.length = 0
    const { content } = await draw('commodity', 'qa-oil', { at, late: true })
    assert.deepEqual([...new Set(linesAsked)], [said], at)
    assert.deepEqual([...content.awaited.overview].map(({ param }) => param), ['grade'])
  }
  const none = await draw('commodity', 'qa-oil', { deliveries: ready({ missing: 'no_source', terms: [], lines: [], without: 0, unit: { kind: 'money', currency: 'USD' }, counted: '', sources: [] }) })
  assert.doesNotMatch(none.html, /data-research-chapter="deliveries"/)
  const corn = between(textOf((await draw('commodity', 'qa-corn')).html), 'Price by delivery month', 'Futures positions')
  assert.match(months, /Jan '27/)
  assert.match(corn, /No prices kept from a year before/)
  assert.match(corn, /in US cents a bushel/)
})

test('each quarter stands beside shares or bonds, says what each axis counts, and is given no cause', async () => {
  const chapter = async (slug, more) => { const { html } = await draw('commodity', slug, more); return between(textOf(html), `${slug.replace('qa-', 'Qa ')} and other assets`, 'Deepest falls') }
  const oil = await chapter('qa-oil')
  assert.match(oil, /One dot for each quarter\. Qa light oil, average of the month\. Inflation is not known in 1 of them/)
  for (const said of ['Shares', 'Bonds', 'Qa World Shares ETF, return', 'Qa oil, price change', 'Qa inflation above 4%', 'Not above, or not known']) assert.ok(oil.includes(said), said)
  const last = sent('commodity:qa-oil/exposure').quarters
  // The price moves three times as far as the shares here: its scale is the one that stands up.
  assert.match(oil, /price change \u221220% .*20% \u221210% \u22125% 0% 5% Qa World Shares ETF, return/)
  const { html: drawn } = await draw('commodity', 'qa-oil'), marked = drawn.slice(drawn.indexOf('data-research-chapter="when-others-fall"')).match(/data-open="true"/g)
  assert.equal(marked.length, last.inflation.above.filter((above) => !above).length)
  await draw('commodity', 'qa-partial', { deliveries: FAILED, positions: FAILED, quarters: () => assert.fail('one without a price by month is not asked') })
  assert.doesNotMatch(await chapter('qa-coal'), /above|not known/)
  // Of the bonds, which are younger, the quarters without it are counted among their own.
  const early = structuredClone(last), { readCommodityBeside } = load('lib/instruments/beside-reader.ts')
  early.inflation.above[0] = null
  const { quarters } = readCommodityBeside({ ...sent('commodity:qa-oil/exposure'), quarters: early }, 'commodity:qa-oil')
  assert.deepEqual(quarters.beside.map(({ unknown }) => unknown), [2, 1])
  // One without a price by month keeps its place, and says nothing of the others.
  for (const slug of ['qa-corn', 'qa-gold']) assert.match(await chapter(slug), /Being built/, slug)
  assert.doesNotMatch(oil.split('Related companies')[0], /because|cause|drives?|moves? the|Being built/i)
  const { html } = await draw('commodity', 'qa-oil', { quarters: FAILED })
  assert.match(textOf(html), /Qa oil and other assets didn.t load/)
  assert.match(textOf(html), /since Aug 23, 2000, front contract/)
})

test('an early estimate is said beside the newest quarter and the newest month of a price, and nowhere without the mark', async () => {
  const parts = async (slug) => { const quarters = (await draw('commodity', slug, { deliveries: FAILED, positions: FAILED })).html, currencies = (await draw('commodity', slug, { tab: 'economy' })).html, from = (html, id) => textOf(html.slice(html.indexOf(`data-research-chapter="${id}"`))); return [between(from(quarters, 'when-others-fall'), 'and other assets', 'Shares'), between(from(currencies, 'currencies'), 'Currencies and the price', 'Luck alone')] }
  const [quarters, currencies] = await parts('qa-many-early'), plain = await parts('qa-many')
  assert.match(quarters, /One dot for each quarter, the last with an early estimate\. Qa/)
  assert.match(currencies, /by month, to Nov 2026, early estimate\. Qa/)
  for (const text of [quarters, currencies]) assert.equal(text.match(/early estimate/g).length, 1)
  assert.doesNotMatch(plain.join(), /early|estimate/i)
})

test('every currency that was compared is drawn, with its range and its luck, and no block of the tab is lost', async () => {
  const { html } = await draw('commodity', 'qa-oil', { tab: 'economy' }), text = textOf(html), raw = sent('commodity:qa-oil/exposure').currencies[1].currencies
  const block = html.slice(html.indexOf('data-research-chapter="currencies"'), html.indexOf('data-research-chapter="inflation"'))
  for (const { instrument, link: { value } } of raw) {
    assert.ok(block.includes(`href="/currencies/${instrument.id.split(':')[1]}"`), instrument.id)
    assert.ok(textOf(block).includes(`${value < 0 ? '\u2212' : '+'}${Math.abs(value).toFixed(2)}`), instrument.id)
  }
  assert.match(textOf(block), /7 currencies compared, each in US dollars, by month, to Nov 2026\. Qa light oil, average of the month/)
  assert.equal(textOf(block).match(/Luck alone gives a link at least this far from 0 in/g).length, 7)
  assert.match(textOf(block), /The ranges and the luck count all 7 that were compared/)
  assert.doesNotMatch(block, /data-tone="(up|down)"/)
  assert.doesNotMatch(textOf(block), /because|cause|drives?|moves? the|clear/i)
  assert.match(text, /Currencies and the price · Source: Qa Central Bank/)
  assert.equal(waiting(html).length, waiting((await draw('commodity', 'qa-corn', { tab: 'economy' })).html).length - 1)
  assert.match(textOf((await draw('commodity', 'qa-oil', { tab: 'economy', currencies: LIMIT })).html), /in about 4 minutes/)
  // However many there are, a wide screen opens on eight and a phone on five.
  const many = (await draw('commodity', 'qa-many', { tab: 'economy' })).html
  assert.match(textOf(many), /The ranges and the luck count all 27 that were compared/)
  assert.deepEqual([many.match(/data-late="phone"/g)?.length, many.match(/data-late="always"/g)?.length], [3, 19])
  // Where every range holds 0, each is there all the same, and nothing says that there is no link.
  const none = (await draw('commodity', 'qa-coal', { tab: 'economy' })).html, said = none.slice(none.indexOf('data-research-chapter="currencies"'), none.indexOf('data-research-chapter="inflation"'))
  assert.equal(said.match(/href="\/currencies/g).length, 7)
  assert.doesNotMatch(textOf(said), /clear|no link|no currency/i)
})

test('the companies that sell a commodity lead their tab, those that buy it wait, and nothing else of the tab changes', async () => {
  const REST = ['Qa oil sensitivity', 'Margins and price', 'Share price reaction'], asked = []
  const { html } = await draw('commodity', 'qa-oil', { tab: 'companies', companies: (id) => { asked.push(id); return companies(id) } })
  assert.deepEqual(asked, ['commodity:qa-oil'])
  assert.deepEqual(headings(html), ['Qa oil sellers', 'Qa oil buyers', ...REST])
  assert.equal(waiting(html).length, 4)
  assert.match(textOf(html), /Companies that buy the commodity, by the share of their costs that goes to it\./)
  assert.match(html, /<table[^>]*aria-label="Qa oil sellers"/)
  const few = (await draw('commodity', 'qa-corn', { tab: 'companies' })).html
  assert.deepEqual([headings(few).slice(0, 2), waiting(few).length, /\d/.test(textOf(few)), few.includes('data-mixed')], [['Qa corn sellers', 'Qa corn buyers'], 5, false, false])
  assert.match(textOf((await draw('commodity', 'qa-oil', { tab: 'companies', companies: async () => ({ state: 'failed' }) })).html), /Qa oil sellers didn’t load/)
  // One on its way holds the whole body, and nothing else.
  const late = (await draw('commodity', 'qa-oil', { tab: 'companies', companies: () => new Promise(() => {}) })).html
  assert.match(late, /^<div class="BeingBuiltPage\.awaited">/)
  assert.match(late, /role="status" aria-label="Loading /)
  assert.deepEqual([headings(late), waiting(late)], [[], []])
  await draw('commodity', 'qa-oil', { companies: () => assert.fail('only its own tab asks') })
})

test('the companies of the industry are around the price, nobody is called a producer, and one that has none waits', async () => {
  const chapter = async (slug, more) => { const { html } = await draw('commodity', slug, more); return html.slice(html.indexOf('data-research-chapter="related"')) }
  const html = await chapter('qa-metal'), text = textOf(html)
  assert.match(text, /The 20 closest of the 30 largest companies we follow today under “Metal & Ore E&P”\. Qa metal may not be most of what each sells\./i)
  assert.match(html, /href="\/stocks\/QM01"/)
  assert.match(text, /Related companies · Source: Yahoo Finance|Related companies/)
  assert.doesNotMatch(text, /producer|miner|because|cause|industry average|Being built/i)
  for (const slug of ['qa-metal-few', 'qa-oil']) assert.match(textOf(await chapter(slug)), /Being built Companies whose shares move with the price/, slug)
  assert.match(textOf(await chapter('qa-metal', { around: FAILED })), /Related companies didn.t load/)
})

test('the reaction of shares keeps rises and falls apart, names the months left out, and ends its tab', async () => {
  const { html: whole } = await draw('commodity', 'qa-metal', { tab: 'companies' }), html = whole.slice(whole.indexOf('data-research-chapter="shares-moved"')), text = textOf(html)
  assert.equal(headings(whole).at(-1), 'Share price reaction')
  assert.match(text, /Points above or below Qa World Shares ETF in the typical \(median\) month, in US dollars, Dec 2011 to Nov 2026/)
  assert.match(text, /Qa metal fell 4\.6% or more, 41 months/)
  assert.match(text, /Qa metal rose 4\.6% or more, 45 months/)
  assert.match(text, /The 30 largest companies we follow today under “Metal & Ore E&P”: those that failed are missing\. Qa metal may not be most of what each sells\./)
  assert.match(text, /Not counted: Apr 2013 and Jul 2025 \(perhaps a change of contract\), Apr 2020 \(price of zero or less\)\./)
  assert.match(html, /aria-label="Qa Northern Metals: [^"]*41 months \u22126\.1 pts, [^"]*45 months \+7\.4 pts"/)
  assert.match(text, /Qa Late Arrival since Apr 2019/)
  // One that came later has fewer months than the legend says, wherever its figures are read.
  assert.match(html, /aria-label="Qa Late Arrival: Qa metal fell 4\.6% or more, 10 months \u2212[\d.]+ pts, Qa metal rose 4\.6% or more, 24 months \+[\d.]+ pts"/)
  assert.match(text, /← Below world shares Above →/)
  for (const why of ['Prices stopped', 'Few months', 'Being checked', 'No exchange rate']) assert.ok(text.includes(why), why)
  assert.match(text, /Source: Yahoo Finance · our calculation/)
  assert.doesNotMatch(text, /producer|miner|because|cause|average|\breturns?\b/i)
  // A phone opens on five and a wide screen on twelve.
  assert.deepEqual([html.match(/data-late="phone"/g).length, html.match(/data-late="always"/g).length], [7, 18])
  // A limit is said once, by the first block of the tab, and by this one where it alone reached it.
  const limits = async (more) => textOf((await draw('commodity', 'qa-metal', { tab: 'companies', moved: LIMIT, ...more })).html).split('in about 4 minutes').length - 1
  assert.deepEqual([await limits({ companies: () => ({ settled: LIMIT.settled }) }), await limits({})], [1, 1])
  const few = (await draw('commodity', 'qa-metal-few', { tab: 'companies' })).html
  assert.match(textOf(few.slice(few.indexOf('data-research-chapter="shares-moved"'))), /Being built How share prices moved/)
  assert.doesNotMatch(textOf(few), /Source:/)
  // Known only once the page is laid out, the place is the same.
  const late = { then: () => new Promise(() => {}), settled: { state: 'ready', data: null }, late: true }, after = (await draw('commodity', 'qa-metal', { tab: 'companies', moved: () => late })).html
  assert.match(textOf(after.slice(after.indexOf('data-research-chapter="shares-moved"'))), /Being built How share prices moved/)
  assert.match(textOf((await draw('commodity', 'qa-metal', { tab: 'companies', moved: FAILED })).html), /Share price reaction didn.t load/)
})

test('contracts not read yet wait in their place, and a commodity without futures has no such blocks and no other money', async () => {
  const gold = await draw('commodity', 'qa-gold'), never = () => assert.fail('a commodity without contracts is not asked for their months'), coal = await draw('commodity', 'qa-coal', { deliveries: never })
  assert.ok(waiting(gold.html).includes('-') && headings(gold.html).includes('Price by delivery month'))
  // Its months of delivery and its quarters.
  assert.equal(waiting(gold.html).length, waiting((await draw('commodity', 'qa-oil')).html).length + 2)
  for (const title of ['Price by delivery month', 'Futures positions']) assert.ok(!textOf(coal.html).includes(title), title)
  // Its futures can be reported on while its price is only an average.
  assert.match(textOf((await draw('commodity', 'qa-cacao', { deliveries: never })).html), /Futures positions .*Qa cacao \(QAX\) futures/)
  assert.match(textOf(coal.html), /average of the month, in US dollars a metric ton/)
  assert.equal(coal.content.choices, undefined)
  assert.equal(coal.content.identity.value.date, '2026-11')
})

test('the grade and the money a reader chooses are of every block of a commodity', async () => {
  const text = textOf((await draw('commodity', 'qa-oil', { at: 'currency=EUR&grade=front_brent' })).html)
  assert.match(text, /since Jul 30, 2007, front contract, in euros a barrel/)
  const months = between(text, 'Price by delivery month', 'Futures positions')
  assert.match(months, /Paid on one day, in euros a barrel/)
  // This grade has fewer months than the first.
  assert.match(months, /Apr '27/)
  assert.doesNotMatch(months, /Dec '27/)
  // A money the site has no rate for is not said to be chosen.
  assert.deepEqual([...(await draw('commodity', 'qa-oil')).content.choices.overview[0].codes], ['USD', 'EUR', 'KRW'])
  const late = await draw('commodity', 'qa-oil', { late: true, at: 'grade=monthly_brent' })
  assert.match(textOf(late.html), /average of the month, in US dollars a barrel/)
  assert.deepEqual([...late.content.later.settled.overview].map(({ param }) => param), ['currency', 'grade'])
  assert.deepEqual([...late.content.later.settled.overview[0].codes], ['USD', 'EUR', 'KRW'])
  assert.match(textOf((await draw('commodity', 'qa-corn', { at: 'currency=KRW' })).html), /No rate in South Korean won/)
})

test('positions say who, on which days, what long means, and colour no side', async () => {
  const chapter = async (kind, slug, more) => { const { html } = await draw(kind, slug, more); return html.slice(html.indexOf('data-research-chapter="positions"')).split('data-research-chapter="', 2)[0] || html.slice(html.indexOf('data-research-chapter="positions"'), html.indexOf('data-research-chapter="', html.indexOf('data-research-chapter="positions"') + 40)) }
  const oil = await chapter('commodity', 'qa-oil'), text = textOf(oil)
  assert.match(text, /Long gains when the price rises, short when it falls\./)
  assert.match(text, /Net position by holder Qa light oil \(QAX\) futures: long less short, share of open contracts/)
  assert.match(textOf(await chapter('commodity', 'qa-oil', { at: 'grade=front_brent' })), /holder Qa light oil \(QAX\) futures:/)
  assert.match(text, /1,800,000 contracts open\. Counted Dec 21, 2026, public Dec 23, 2026/)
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
  assert.match(text, /since Aug 23, 2000, front contract/)
  assert.equal(textOf((await draw('commodity', 'qa-oil', { study: LIMIT, positions: LIMIT, deliveries: LIMIT })).html).split('in about 4 minutes').length, 2)
})

/* ---------- What is due ---------- */

const DUE = 'Events, next four weeks'
const dueOf = (html) => { const from = html.indexOf(`>${DUE}<`); return from < 0 ? null : textOf(html.slice(from, html.indexOf('<h2', from))) }
test('an index says which reports are due in four weeks, with their hour, and asks for nothing else', async () => {
  const asked = [], { html } = await draw('index', 'qa-prices', { events: (...one) => { asked.push(one); return events(...one) } })
  assert.match(dueOf(html), /Jan 3, 2027 08:30, New York time Qa Land unemployment Dec 2026 .*Jan 8, 2027 .*Qa Land inflation Dec 2026 .*Jan 15, 2027 .*Qa Land inflation Dec 2026, full figures/)
  assert.doesNotMatch(dueOf(html), /Release dates start|Not published|rate change/)
  assert.ok(asked.length && asked.every(([id, on, which]) => id === 'index:qa-prices' && on === null && which === 'due'), JSON.stringify(asked))
  assert.equal(dueOf((await draw('index', 'qa-small')).html).trim().replace(/^.*weeks /, ''), 'No report is due in the next four weeks.')
})

test('an index that no report is tied to has no place for them, once that is known', async () => {
  assert.equal(dueOf((await draw('index', 'qa-paid')).html), null)
  // On its way as the page was laid out, its place stays and says so.
  const late = await draw('index', 'qa-paid', { events: (...one) => Object.assign(events(...one), { late: true }) })
  assert.match(dueOf(late.html), /No scheduled reports for Qa Paid\./)
})

test('a report whose day has passed is not among those that are due, and the members ask for none', async () => {
  const passed = (...one) => { const { settled: came } = events(...one), [first, ...rest] = came.data.rows; return ready({ ...came.data, rows: [{ ...first, name: 'Qa passed', coming: false }, ...rest] }) }
  const { html } = await draw('index', 'qa-prices', { events: passed })
  assert.ok(!dueOf(html).includes('Qa passed') && /Jan 8, 2027/.test(dueOf(html)))
  const asked = []
  await draw('index', 'qa-prices', { tab: 'members', events: (...one) => { asked.push(one); return events(...one) } })
  assert.deepEqual(asked, [])
})

test('a control that only a late answer brings has its place in the band, on the tab that draws it', async () => {
  const names = (choices) => [...choices.overview].map(({ param }) => param)
  assert.deepEqual(names((await draw('index', 'qa-prices', { late: true })).content.awaited), ['figure'])
  assert.deepEqual(names((await draw('commodity', 'qa-oil', { late: true })).content.awaited), ['grade'])
  assert.equal((await draw('index', 'qa-prices')).content.awaited, undefined)
  const { default: Offered, BandChoices } = load('components/instruments/OfferedChoices.tsx')
  const band = async (given, base = '/indices/qa') => renderToStaticMarkup(React.createElement(Offered, { ...given, tabs: [{ key: 'overview', path: '' }, { key: 'members', path: 'members' }], basePath: base }, React.createElement(BandChoices)))
  const { content } = await draw('index', 'qa-prices', { late: true })
  assert.match(await band({ choices: {}, awaited: content.awaited }), /data-view-place="figure" aria-hidden="true"/)
  assert.equal(await band({ choices: {}, awaited: { members: content.awaited.overview } }), '')
})

test('the padding of a panel is said in one file, so that the order the files load in decides nothing', () => {
  const own = readFileSync('components/instruments/InstrumentPanel.module.css', 'utf8'), shared = readFileSync('components/stocks/fundamentals/Fundamentals.module.css', 'utf8')
  const alone = (css, name) => [...css.matchAll(new RegExp(`(?:^|\\n) *\\.${name} \\{([^}]*)\\}`, 'g'))].map((match) => match[1]).join('')
  assert.match(alone(shared, 'chartPanel'), /padding:[^]*|gap:/)
  assert.ok(alone(own, 'panel').includes('container:'))
  assert.doesNotMatch(alone(own, 'panel'), /\b(?:gap|padding)[\w-]*:/)
})

test('events that fail, or that the backend does not know, are of their block alone', async () => {
  const failed = await draw('index', 'qa-prices', { events: FAILED }), before = await draw('index', 'qa-prices', { events: ready(null) })
  assert.match(dueOf(failed.html), /didn’t load/)
  assert.deepEqual(waiting(failed.html), ['-'])
  assert.deepEqual([waiting(before.html).length, dueOf(before.html) !== null, /didn’t load/.test(before.html)], [2, true, false])
  assert.deepEqual(headings(failed.html), headings(before.html))
})

test('an index says where a year of its return came from, and one that cannot has no such chapter', async () => {
  const text = between(textOf((await draw('index', 'qa-prices')).html), 'Return breakdown', 'Fund holdings by size')
  assert.match(text, /Return a year, with dividends .*Jan 2, 1990 to Dec 24, 2026 .*Price .*Dividends .*The parts multiply, so they do not add up to the total\./)
  assert.doesNotMatch(text, /Exchange rate|fund/)
  // It opens on the longest there is, and the return has the colour of its sign.
  const short = () => { const body = sent('index:qa-prices/study'); body.parts = body.parts.filter(({ range }) => range !== '10Y'); return onward({ state: 'ready', data: read.readMarketStudy(body, 'index:qa-prices', { kind: 'index', money: 'USD' }) }) }
  const longest = (await draw('index', 'qa-prices', { study: short })).html
  assert.match(between(textOf(longest), 'Return breakdown', 'Fund holdings by size'), /Jan 2, 1990 to Dec 24, 2026/)
  assert.match(longest, /<strong data-tone="up">\+[\d.]+%<\/strong> <span>Jan 2, 1990 to/)
  for (const slug of ['qa-small', 'qa-reward']) assert.ok(!headings((await draw('index', slug)).html).includes('Return breakdown'), slug)
  // A backend that does not say them leaves the place as it is.
  assert.match(textOf((await draw('index', 'qa-partial', { related: () => FAILED })).html), /Return breakdown .*How much of the return came from the price and how much from dividends\./)
})

test('the two funds of company credit say which companies they lend to, and wait where the backend has no years for them', async () => {
  const { html } = await draw('credit', 'qa-loans', { tab: 'companies' }), text = textOf(html), { html: before } = await draw('credit', 'qa-bonds', { tab: 'companies' })
  assert.match(text, /Bond funds .*Qa Safer Company Bond ETF Safer companies .*Average years 12\.8 .*Qa Riskier Company Bond ETF Riskier companies .*Average years 4\.3 /)
  assert.match(html, /<a href="\/funds\/QLSAF"/)
  assert.doesNotMatch(html, /href="\/stocks\/QLRSK"/)
  assert.doesNotMatch(text, /inflation|these bonds/)
  assert.equal(waiting(before).length, waiting(html).length + 1)
  const missing = textOf((await draw('credit', 'qa-loans-new', { tab: 'companies' })).html)
  assert.match(missing, /Qa Riskier Company Bond ETF Riskier companies No public list Average years/)
})

const door = (html) => html.slice(html.indexOf('data-research-chapter="door"'))

test('what banks said of loans to companies: two lines with zero named, which side is harder, the bands of one of them and the newest beside its usual range', async () => {
  const { html } = await draw('credit', 'qa-lending', { tab: 'refinancing' }), text = textOf(door(html)), { standards } = sent('credit:qa-lending/study', 'line=lending_standards')
  assert.deepEqual(waiting(html), ['Debt maturities', 'Old and new rates', 'Added interest by company', 'New bonds'])
  // Across the page, over the block that waits.
  assert.match(door(html), /data-place="column"/)
  assert.ok(door(html).indexOf('Loans harder to get') < door(html).indexOf('New bonds'))
  assert.match(text, /Bank lending standards Share of banks that tightened, less the share that eased/)
  assert.match(text, /More banks tightened: large and mid-size firms Large and mid-size firms Small firms As many banks tightened as eased ↑ Loans harder to get .*↓ Loans easier to get/)
  assert.match(door(html), /aria-valuetext="Q4 2026: Large and mid-size firms 1\.7%, Small firms 5\.1%"/)
  assert.match(text, /Newest quarter Usual range, 20 years Large and mid-size firms Q4 2026: More banks tightened .*\+1\.7% Small firms Q4 2026: More banks tightened, every quarter since Q4 2025 .*\+5\.1%/)
  assert.equal([...door(html).matchAll(/class="SeriesChart\.span"/g)].length, standards[0].tightened.length)
  // Each size has its own usual range: both are on one scale, so as wide as each other as their figures are.
  const spans = [...door(html).matchAll(/class="DotRows\.span" style="left:([\d.]+)%;width:([\d.]+)%"/g)].map(([, left, width]) => [Number(left), Number(width)]), usual = standards.map(({ place }) => place.usual)
  assert.equal(spans.length, 2)
  assert.notDeepEqual(usual[0], usual[1])
  const scale = spans[0][1] / (usual[0].high - usual[0].low)
  assert.ok(Math.abs(spans[1][1] - scale * (usual[1].high - usual[1].low)) < 0.05, `${spans}`)
  assert.ok(Math.abs(spans[1][0] - spans[0][0] - scale * (usual[1].low - usual[0].low)) < 0.05, `${spans}`)
  assert.equal(text.split('Source: Board of Qa, survey of lending officers.').length - 1, 1)
  assert.doesNotMatch(text, /no change|months|1\.7% of banks/i)
})

test('one size of borrower alone, at zero, with a quarter missing and no usual range', async () => {
  const text = textOf(door((await draw('credit', 'qa-lending-one', { tab: 'refinancing' })).html))
  assert.match(text, /Q1 2026: not published/)
  assert.match(text, /Small firms Q4 2026: As many banks tightened as eased .*0\.0%/)
  assert.doesNotMatch(text, /Large|Usual range|NaN/)
  assert.match(textOf(door((await draw('credit', 'qa-lending-behind', { tab: 'refinancing' })).html)), /Small firms Q3 2026: More banks tightened/)
})

test('lending waits in its place without figures, and says a limit in it', async () => {
  const names = ['Debt maturities', 'Old and new rates', 'Added interest by company', 'New bonds', 'Bank lending standards']
  for (const slug of ['qa-bonds', 'qa-lending-none', 'qa-lending-old', 'qa-lending-down']) assert.deepEqual(waiting((await draw('credit', slug, { tab: 'refinancing' })).html), names, slug)
  lending = LIMIT
  try { assert.match(textOf(door((await draw('credit', 'qa-lending', { tab: 'refinancing' })).html)), /in about 4 minutes/) } finally { lending = null }
})

test('what companies have to repay: the columns are the years sent, with how much of the known debt they are and who is left out', async () => {
  const { html } = await draw('credit', 'qa-debt', { tab: 'refinancing' }), text = textOf(html)
  assert.deepEqual(waiting(html), ['Old and new rates', 'Added interest by company', 'New bonds', 'Bank lending standards'])
  assert.match(text, /Debt maturities Companies on this site based in the US 86\.9% of \$1\.39T of known debt is owed by the 98 companies counted, of 140/)
  assert.match(html, /aria-valuetext="Due after 2030, \d+ companies, every later year together: To repay \$[\d.]+B"/)
  assert.match(text, /2026 is pale: some may be repaid by now\. Accounts from Jan 31, 2025 to Jun 30, 2026\. Left out: 21 with no repayment table, .*These are not the companies whose bonds are in this page’s yield\./)
  assert.match(text, /\$45\.02B due after 2029 with no year given/)
  assert.match(text, /Source: company filings/)
  assert.match(text, /Known debt has commercial paper, due in weeks and in no column, but not debt that only Yahoo gives\./)
  assert.doesNotMatch(text, /Yahoo Finance|NaN|undefined/)
})

test('debt beside profit: companies by times covered with their debt, and the list with a reason for every number that is not there', async () => {
  const { html } = await draw('credit', 'qa-debt', { tab: 'companies' }), text = textOf(html), { steps, of } = sent('credit:qa-debt/debt').cover
  assert.deepEqual(waiting(html).slice(0, 2), ['Shares and bonds', '-'])
  assert.match(text, new RegExp(`No profit \\$[\\d.]+B of debt, [\\d.]+% ${steps[0].companies} Less than once .* 8 times or more .*${of} of 140 companies on this site based in the US are counted\\. Left out: `))
  assert.match(text, /Debt from Yahoo includes leases: it is in no sum, and by debt it is listed after that of the filings\./)
  assert.match(html, /href="\/stocks\/QD001"/)
  assert.doesNotMatch(text, /NaN|undefined|null/)
})

test('debt keeps its places without an answer, says too few and unread, and a limit once', async () => {
  for (const slug of ['qa-bonds', 'qa-debt-none', 'qa-debt-old']) {
    assert.ok(waiting((await draw('credit', slug, { tab: 'refinancing' })).html).includes('Debt maturities'), slug)
    assert.match(textOf((await draw('credit', slug, { tab: 'companies' })).html), /US companies by how many times profit covers the interest/, slug)
  }
  for (const [slug, why] of [['qa-debt-few', 'Fewer than 5 companies'], ['qa-debt-unread', 'Could not be read']]) {
    assert.match(textOf((await draw('credit', slug, { tab: 'refinancing' })).html), new RegExp(`Debt maturities: ${why}`))
    const text = textOf((await draw('credit', slug, { tab: 'companies' })).html)
    assert.match(text, new RegExp(`Interest cover: ${why}`))
    assert.match(text, /Companies \d+ companies, in US dollars/)
  }
  debt = FAILED
  try { const { html } = await draw('credit', 'qa-debt', { tab: 'refinancing' }); assert.match(html, /data-instrument-panel="notice"/); assert.ok(!waiting(html).includes('Debt maturities')) } finally { debt = null }
  debt = lending = LIMIT
  try { assert.equal(textOf((await draw('credit', 'qa-debt', { tab: 'refinancing' })).html).split('in about 4 minutes').length - 1, 1) } finally { debt = lending = null }
})

test('the supply of a crop fills three blocks of its tab, with one crop year on each, and the last waits', async () => {
  const { html } = await draw('commodity', 'qa-maize', { tab: 'supply-demand' }), text = textOf(html)
  assert.deepEqual(headings(html), ['Stocks at year end', 'Producing countries', 'Supply and use', 'Demand forecasts'])
  assert.match(html, /<h3>Change in stocks<\/h3>/)
  const said = sent('commodity:qa-maize/supply'), { readSupply } = load('lib/instruments/commodity-supply-reader.ts')
  for (const source of said.sources) source.updatedOn = '2026-12-09'
  assert.match(textOf((await draw('commodity', 'qa-maize', { tab: 'supply-demand', supply: () => readSupply(said, 'commodity:qa-maize') })).html), /our calculation\. Updated on Dec 9, 2026\./)
  assert.equal(waiting(html).length, 1)
  assert.equal(text.match(/rop year 2026\/27, projection/g).length, 3)
  assert.match(text, /World without China/)
  assert.match(text, /China is projected to hold 59\.6% of the world’s stocks at the end of 2026\/27\./)
  assert.match(text, /The dashed ends of the lines and hollow columns are estimates and projections\. The change is stocks at the end less stocks at the start\./)
  assert.match(text, /Change in stocks In 2026\/27 ?\u2212[\d.]+ ?million tonnes/)
  assert.match(text, /Rest of the world/)
  assert.match(html, /<a [^>]*href="\/countries\/china"/)
  assert.doesNotMatch(html, /href="\/countries\/(united-states|vietnam)"/)
  assert.doesNotMatch(text, /surplus|shortage|deficit|grown|\bwe\b|\?/i)
  assert.equal(text.match(/Source: Qa Farm Office/g).length, 1)
  assert.match(text, /World total: our calculation\. ?Shares, the rest of the world and stocks as % of use: our calculation\. Last change in these figures read on Dec 27, 2026\./)
  assert.match(html, /<a href="https:\/\/example\.test\/licence"[^>]*>Licence<\/a>/)
})

test('the supply of a metal fills the block of its countries alone, and what its source does not have waits as before', async () => {
  for (const slug of ['qa-nuggets', 'qa-flakes', 'qa-ingots']) {
    const { html } = await draw('commodity', slug, { tab: 'supply-demand' }), text = textOf(html), name = `Qa ${slug.slice(3)}`
    assert.deepEqual(headings(html), [`${name} in storage`, 'Producing countries', 'Supply and use', 'Demand forecasts'], slug)
    assert.equal(waiting(html).length, 3, slug)
    assert.doesNotMatch(text, /Not known|stocks as|\d\.0 (million )?(tonnes|kilograms)|years left|\bwe\b|\?/i, slug)
    assert.match(text, /Source: Qa Mine Office, Metals of the World\. ?Shares(?: and the rest of the world)?: our calculation\. Last change/, slug)
    assert.equal(text.match(/rounded by the source/g).length, 1, slug)
    // One measure is no choice.
    assert.equal(/role="radiogroup" aria-label="Measure"/.test(html), slug !== 'qa-ingots', slug)
    const { html: economy } = await draw('commodity', slug, { tab: 'economy' })
    assert.match(textOf(economy), /Which countries sell more than they buy, and what part of world trade that is\./, slug)
    assert.doesNotMatch(economy, /Mine Office|No figures by country/, slug)
  }
})

test('one that has both companies and a supply shows each in its own tab, and waits for neither', async () => {
  const both = { supply: () => supply('commodity:qa-maize') }, tab = async (tab) => (await draw('commodity', 'qa-metal', { tab, ...both })).html
  assert.match(textOf(await tab('supply-demand')), /World without China.*Rest of the world.*Change in stocks/)
  assert.match(textOf(await tab('companies')), /Share price reaction.*Qa Northern Metals/)
  assert.match(textOf(await tab('economy')), /Imports more.*Currencies and the price/)
  const overview = await tab('overview')
  for (const name of ['Falls of 20% or more', 'Related companies']) assert.ok(headings(overview).includes(name), name)
  assert.match(textOf(overview), /Qa Northern Metals/)
})

test('without supply, for whatever reason, the four blocks say what they will show', async () => {
  const PLACES = ['Producing countries', 'Supply and use', 'Demand forecasts']
  for (const slug of ['qa-weeds', 'qa-seeds', 'qa-roots', 'qa-stalks']) {
    const { html } = await draw('commodity', slug, { tab: 'supply-demand' }), name = `Qa ${slug.slice(3)}`
    assert.deepEqual(headings(html), [`${name} in storage`, ...PLACES], slug)
    assert.deepEqual([waiting(html).length, /\d/.test(textOf(html)), html.includes('data-mixed')], [4, false, false], slug)
    const { html: economy } = await draw('commodity', slug, { tab: 'economy' })
    assert.match(textOf(economy), /Which countries sell more than they buy, and what part of world trade that is\./, slug)
    assert.doesNotMatch(economy, /Farm Office/, slug)
  }
})

test('the weeks of the US fill the storage and the supply and use of an energy, each with its country, and the world keeps its places', async () => {
  const { html } = await draw('commodity', 'qa-crude', { tab: 'supply-demand' }), text = textOf(html)
  assert.deepEqual(headings(html), ['Qa crude in storage', 'Producing countries', 'Supply and use', 'Demand forecasts'])
  assert.deepEqual(waiting(html).length, 2)
  assert.match(text, /US, million barrels, end of each week/)
  assert.match(text, /US, million barrels a day, average of each week/)
  assert.match(text, /Commercial.*Strategic reserve/)
  assert.match(text, /Qa crude in stock in the United States without the strategic reserve, end of the week\. Usual range: lowest and highest of the same week in the 5 years before\. For some weeks only 3 of those years are known\./)
  for (const name of ['Produced', 'Imported', 'Exported', 'Products supplied', 'Refineries', 'They stand in for demand, which is not measured.', 'Imports include those for the strategic reserve.']) assert.ok(text.includes(name), name)
  assert.match(html, /<h3>Weekly change<\/h3>/)
  // The newest figures come with the page, and the long lines after it, in their place.
  assert.match(text, /410\.2 Dec 25, 2026/)
  assert.equal(html.match(/aria-label="Loading the weeks and months"/g).length, 2)
  assert.match(text, /Source: Qa Energy Office · our calculation: usual range and weekly change ?Last change in these figures read on Dec 28, 2026\./)
  assert.match(html, /<a href="https:\/\/example\.test\/energy"/)
  assert.doesNotMatch(text, /\bworld\b.*each week|\bwe\b|\?|surplus|shortage/i)
})

test('months are a chart of their own, and one kind of stocks is no choice', async () => {
  const { html } = await draw('commodity', 'qa-methane', { tab: 'supply-demand' }), text = textOf(html)
  assert.match(text, /US, billion cubic feet, total of each month/)
  assert.doesNotMatch(html, /role="radiogroup" aria-label="Stocks"/)
  assert.match(text, /Produced.*Used/)
  assert.match(text, /Usual range In storage/)
  assert.doesNotMatch(text, /Commercial/)
})

test('a commodity with the years of the world and the weeks of one country shows both, and loses neither', async () => {
  const { html } = await draw('commodity', 'qa-maize', { tab: 'supply-demand', national: () => national('commodity:qa-crude') }), text = textOf(html)
  assert.deepEqual(headings(html), ['Qa maize in storage', 'Stocks at year end', 'Producing countries', 'Supply and use', 'Demand forecasts'])
  assert.match(text, /Qa Energy Office.*Qa Farm Office/)
})

test('who sells and who buys stand on the tab of the economy, in the unit of the crop and as a part of world trade', async () => {
  const { html } = await draw('commodity', 'qa-berries', { tab: 'economy' }), text = textOf(html), block = textOf(html.slice(html.indexOf('data-research-chapter="net-exports"'), html.indexOf('data-research-chapter="currencies"')))
  assert.match(block, /Million bags, crop year 2026\/27, projection/)
  assert.match(block, /Imports more.*Exports more.*Brazil.*of world trade.*\+41\.0.*European Union.*\u221244\.0.*Rest of the world/)
  assert.match(block, /Exports less imports\. World trade is all that the world exports\. Each is a bag of 60 kg\./)
  assert.match(text, /Net exports by country · Source: Qa Farm Office.*Net exports, shares and the rest of the world: our calculation\./)
  // One without a price by month has the block too, and nobody asks for its currencies.
  const { html: bare } = await draw('commodity', 'qa-partial', { tab: 'economy', supply: () => supply('commodity:qa-berries'), currencies: () => assert.fail('nothing to compare by month') })
  assert.match(textOf(bare), /Imports more/)
})

test('net exports on their way keep the room of a full list, and nothing in it is read', async () => {
  const { html } = await draw('commodity', 'qa-maize', { tab: 'economy', supply: () => new Promise(() => {}) }), block = html.slice(html.indexOf('data-research-chapter="net-exports"'), html.indexOf('data-research-chapter="currencies"'))
  assert.match(block, /<div class="InPlaceOf\.place" aria-hidden="true">/)
  assert.match(block, /role="status" aria-label="Loading /)
  const late = (await draw('commodity', 'qa-maize', { tab: 'supply-demand', supply: () => new Promise(() => {}) })).html
  assert.match(late, /^<div class="BeingBuiltPage\.awaited">/)
})

test('a world without countries says so, and has no net exports to show, and what adds up to more than the world says that its shares are not worked out', async () => {
  const husks = textOf((await draw('commodity', 'qa-husks', { tab: 'supply-demand' })).html)
  assert.match(husks, /Producing countries: No figures by country/)
  assert.match(textOf((await draw('commodity', 'qa-husks', { tab: 'economy' })).html), /Which countries sell more than they buy, and what part of world trade that is\./)
  assert.match(textOf((await draw('commodity', 'qa-chaff', { tab: 'supply-demand' })).html), /410\.0 million tonnes ?Not calculated/)
})

/* ---------- Consumer prices and inflation ---------- */

const placeOf = (html, id) => { const at = html.indexOf(`data-research-chapter="${id}"`), next = html.indexOf('data-research-chapter="', at + 30); return html.slice(at, next < 0 ? undefined : next) }
const economyOf = async (slug, more = {}) => { const { html } = await draw('commodity', 'qa-maize', { tab: 'economy', shops: () => shopsOf(slug), part: () => partOf(slug), ...more }); return { html, lead: html.slice(0, html.indexOf('data-research-chapter=')), part: placeOf(html, 'inflation') } }

test('what shops charge stands beside the market on one chart, each line named with its newest change', async () => {
  const { lead, html } = await economyOf('qa-vapour'), text = textOf(lead)
  assert.match(text, /Qa maize and consumer prices Change over 12 months, euro area/)
  assert.match(text, /Shops: Vapour through pipes/)
  assert.match(text, /Market: Vapour, Qa hub, front contract/)
  assert.match(text, /in euros at each month’s average rate/)
  assert.equal([...lead.matchAll(/data-series-chart/g)].length, 1)
  assert.doesNotMatch(text, /follow|cause|\?/)
  assert.match(textOf(html), /Prices in shops, Weight in the index, Contribution to inflation and Inflation · Source: Qa Statistics, prices\./)
  assert.match(textOf(html), /Market price · Source: Qa Exchange · our calculation/)
})

test('without a market price the shops stand alone, and the block says why', async () => {
  assert.match(textOf((await economyOf('qa-husk')).lead), /No market price is known for these months\./)
  const { lead } = await economyOf('qa-gravel')
  assert.match(textOf(lead), /Gravel, Qa exchange is not drawn: it has no exchange rate\./)
  assert.match(textOf(lead), /Shops: Rings and watches/)
  assert.doesNotMatch(textOf(lead), /Market: /)
})

test('the points and inflation are two charts on the same months, each on its own scale', async () => {
  const { part } = await economyOf('qa-pods'), text = textOf(part)
  assert.match(text, /Pods, husks of pods and what is used in their place: 4\.31 of every 1,000 euros that the index counts, 2026/)
  assert.match(text, /Contribution about 0 pts Nov 2026/)
  assert.doesNotMatch(text, /0\.00 pts/)
  assert.equal([...part.matchAll(/data-series-chart/g)].length, 2)
  assert.equal([...part.matchAll(/aria-label="Range"/g)].length, 1, 'one range moves both')
  assert.match(text, /Euro area inflation/)
  assert.match(text, /is an early estimate\./)
  // The two lines begin and end at the same places: their first and last dates are the same.
  const ends = [...part.matchAll(/data-series-chart[^]*?aria-valuemax="(\d+)"/g)].map((match) => match[1])
  assert.deepEqual(ends, [ends[0], ends[0]])
})

test('a month without inflation is said, and one with none has one chart', async () => {
  assert.match(textOf((await economyOf('qa-husk')).part), /No inflation figure for Nov 2026\./)
  const { part } = await economyOf('qa-gravel')
  assert.equal([...part.matchAll(/data-series-chart/g)].length, 1)
  assert.doesNotMatch(textOf(part), /own scale|Euro area inflation|No inflation/)
})

test('without the two lines, or before they come, the tab keeps its blocks', async () => {
  const { html } = await draw('commodity', 'qa-maize', { tab: 'economy' }), text = textOf(html)
  assert.match(text, /What shops in the euro area charge for it, beside its price on the market\./)
  assert.match(text, /How many points this group of goods added to the inflation of the euro area, month by month\./)
  assert.doesNotMatch(text, /Qa Statistics/)
  const one = await economyOf('qa-vapour', { part: () => NOTHING })
  assert.match(textOf(one.part), /How many points this group/)
  assert.match(textOf(one.lead), /Shops: Vapour/)
  const late = await economyOf('qa-vapour', { shops: () => new Promise(() => {}), part: () => new Promise(() => {}) })
  for (const block of [late.lead, late.part]) { assert.match(block, /InPlaceOf\.place" aria-hidden="true"/); assert.match(block, /aria-busy="true"/) }
})

const HELD_TITLES = ['Fund holdings over time', 'Fund concentration', 'All fund holdings', 'Fund holding changes', 'Index without changes']
/** The words as they are read: a tag before a comma is no space. */
const tidy = (html) => textOf(html).replace(/ (?=[,.;)])/g, '')
/** What a reader of a block sees and hears: its text and its labels. */
const said = (html) => `${tidy(html)} ${[...html.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map(([, words]) => words).join(' ')}`

test('what an index is made of is the list of the fund that follows it: every block says whose it is and of which day', async () => {
  const map = await draw('index', 'qa-followed'), tab = await draw('index', 'qa-followed', { tab: 'members' }), text = tidy(tab.html)
  assert.deepEqual(headings(tab.html), HELD_TITLES)
  assert.equal(waiting(tab.html).length, 1)
  // Only its events and what it moved with, which the stub has none of.
  assert.deepEqual(waiting(map.html), ['-', '-'])
  assert.match(between(textOf(map.html), 'Events, next four weeks', 'Related indexes'), /Being built/)
  const own = between(tidy(map.html), 'Fund holdings by size', 'World markets')
  assert.match(own, /Held by QAFLC on Sep 30, 2026/)
  assert.match(own, /QAFLC is the Qa Large Companies ETF, a fund that follows this index\. This is not the official list of the index\. From the fund’s filing, public since Nov 24, 2026\. Not shown: 2 holdings the filing does not call shares \(0\.3% of the fund\) and 2 contracts \(size unknown\)\./)
  for (const [index, title] of HELD_TITLES.slice(0, 4).entries()) assert.match(between(text, title, HELD_TITLES[index + 1]), index === 3 ? /Lists of QAFLC on Jun 30, 2026 and Sep 30, 2026/ : index === 2 ? /Held by QAFLC on Sep 30, 2026/ : /Held by QAFLC, latest list Sep 30, 2026/, title)
  // Once on the tab, and never as the index's own.
  assert.equal(text.match(/This is not the official list of the index/g).length, 1)
  assert.match(text, /1,230 shares in all/)
  assert.match(text, /of QAFLC in its 10 largest shares/)
  assert.match(own, /Tiles show weight, not return\./)
  // The one that waits is of the index itself.
  for (const html of [own, said(tab.html).replaceAll('The index against a copy of it that kept its old members.', '')]) assert.doesNotMatch(html, /\bmembers?\b|\bcompanies (of|in) the index\b|\b(joined|left the index)\b/i)
  assert.match(tab.html, /<a href="\/funds\/QAFLC"[^>]*>QAFLC<\/a>/)
  // What is new and what is gone, each with its weight in the list that has it.
  const changes = between(text, 'Fund holding changes', 'Index without changes')
  assert.match(changes, /New in the list .*Weight, Sep 30, 2026.*Qa Company 9 .*Gone from the list .*Weight, Jun 30, 2026.*Qa Left Company .*0\.31%/)
})

test('an index without a list waits as before, and so does one whose figures do not say whose they are', async () => {
  for (const slug of ['qa-prices', 'qa-followed-none', 'qa-followed-ended', 'qa-followed-unsaid']) {
    const map = await draw('index', slug), tab = await draw('index', slug, { tab: 'members' })
    assert.deepEqual([waiting(map.html).length, waiting(tab.html).length], [slug === 'qa-prices' ? 1 : 3, 5], slug)
    assert.ok(!/\d|QAFLC/.test(tidy(tab.html)), slug)
  }
})

test('a list that is old, the only one, or whose filing does not say what is a share says so', async () => {
  const old = tidy((await draw('index', 'qa-followed-old', { tab: 'members' })).html)
  assert.match(old, /Held by QAOLD, latest list Sep 30, 2024, more than 12 months ago.*All fund holdings Held by QAOLD on Sep 30, 2024, more than 12 months ago/)
  assert.match(old, /QAOLD is a fund that follows this index\./)
  assert.match(tidy((await draw('index', 'qa-followed-once', { tab: 'members' })).html), /Only one list so far/)
  for (const tab of ['overview', 'members']) {
    const { html } = await draw('index', 'qa-followed-bare', { tab }), text = tidy(html)
    assert.equal(text.match(/The filing of Sep 30, 2026 does not say which lines are shares\./g).length, tab === 'overview' ? 1 : 4)
    assert.doesNotMatch(tab === 'overview' ? between(text, 'Fund holdings by size', 'World markets') : text, /\b0 shares|\b0%|New in the list/)
  }
  // Two lists that can be compared, both of long ago.
  assert.match(old, /Lists of QAOLD on Jun 30, 2024 and Sep 30, 2024, more than 12 months ago/)
  const gap = tidy((await draw('index', 'qa-followed-gap', { tab: 'members' })).html)
  assert.match(gap, /Left out, as the filing does not say which lines are shares: Jun 30, 2026\./)
  assert.match(gap, /The filing of Jun 30, 2026 does not say which lines are shares\./)
})

test('lists that do not come say so in each block, and never that there are none', async () => {
  for (const [state, words] of [[FAILED, /did(n’t| not) load|could(n’t| not) load/i], [LIMIT, /4 minutes/]]) {
    const { html } = await draw('index', 'qa-followed', { tab: 'members', members: () => state, through: () => state, changes: () => state })
    assert.match(tidy(html), words)
    assert.equal(waiting(html).length, 1)
  }
})

test('when only the newest filing does not say what is a share, the older lists stay, under their own days', async () => {
  const text = tidy((await draw('index', 'qa-followed-turn', { tab: 'members' })).html), past = between(text, 'Fund holdings over time', 'Fund concentration'), weight = between(text, 'Fund concentration', 'All fund holdings')
  for (const block of [past, weight]) {
    assert.match(block, /Held by QAFLC, lists to Jun 30, 2026/)
    assert.match(block, /Left out, as the filing does not say which lines are shares: Sep 30, 2026\./)
    assert.doesNotMatch(block, /latest list|does not say which lines are shares\. /)
  }
  assert.match(past, /Qa Company 1 /)
  assert.match(weight, /% of QAFLC in its 10 largest shares/)
  // What stands on the newest list has nothing to draw.
  for (const [title, next] of [['All fund holdings', 'Fund holding changes'], ['Fund holding changes', 'Index without changes']]) assert.match(between(text, title, next), /The filing of Sep 30, 2026 does not say which lines are shares\./)
})

test('the table says that the list is not the official one when the block that says it for the tab did not come', async () => {
  for (const through of [() => FAILED, () => ready(null)]) {
    const text = tidy((await draw('index', 'qa-followed', { tab: 'members', through })).html)
    assert.equal(text.match(/This is not the official list of the index/g).length, 1)
    assert.match(between(text, 'All fund holdings', 'Fund holding changes'), /QAFLC is the Qa Large Companies ETF, a fund that follows this index\. This is not the official list of the index\./)
  }
})

test('the weight of the contracts is said when it is known and not tiny', async () => {
  for (const [amountShare, count, words] of [[0.034, 2, 'and 2 contracts (3.4% of the fund).'], [0.0004, 1, 'and 1 contract.'], [null, 1, 'and 1 contract (size unknown).']]) {
    const members = (id) => { const body = sent(`${id}/members`); Object.assign(body.derivatives, { amountShare, count }); return ready(fund.readMembers(body, id, DAY)) }
    assert.ok(tidy((await draw('index', 'qa-followed', { tab: 'members', members })).html).includes(`calls shares (0.3% of the fund) ${words}`.replace('calls', 'call')), words)
  }
})

/* ---------- The other views of a commodity ---------- */

/** What is chosen where a commodity has more than one view: its own deepest falls, and the changes of its price as traded or after inflation. */
const other = (prices = 'traded') => ({ falls: 'own', changes: prices, prices })
const second = async (prices, run) => { chosen = other(prices); try { return await run() } finally { chosen = {} } }

test('a commodity opens on the falls of shares and its yearly changes, with its own one press away', async () => {
  const falls = (html) => html.slice(html.indexOf('data-research-chapter="falls"'), html.indexOf('data-research-chapter="returns"')), first = falls((await draw('commodity', 'qa-oil')).html)
  assert.match(textOf(first), /Falls of shares Falls of the price .*World shares/)
  // Before and after inflation is asked of its own falls alone.
  assert.doesNotMatch(first, /aria-label="Prices"/)
  await second(undefined, async () => { const own = falls((await draw('commodity', 'qa-oil')).html); assert.match(own, /aria-label="Prices"/); assert.doesNotMatch(textOf(own), /World shares/) })
})

test('the changes as traded have the week and the month, and say once why one has none', () => second(undefined, async () => {
  const periods = async (slug, more) => between(textOf((await draw('commodity', slug, more)).html), 'Change by period', 'Price by delivery month')
  const oil = studyOf('commodity:qa-oil', 'commodity'), { view } = oil.chapter, ranges = view.ranges.map((range) => (range.key === '1W' ? { ...range, late: 'since Dec 9, 2026' } : range))
  const since = await periods('qa-oil', { study: () => onward({ state: 'ready', data: { ...oil, chapter: { ...oil.chapter, view: { ...view, ranges } } } }) })
  assert.match(since, /1 week since Dec 9, 2026 .*1 month/)
  const sea = studyOf('commodity:qa-oil', 'commodity', 'line=front_brent'), both = sea.chapter.view.ranges.map((range) => (range.key === '1W' ? { ...range, late: 'since Dec 9, 2026' } : range))
  assert.match(await periods('qa-oil', { study: () => onward({ state: 'ready', data: { ...sea, chapter: { ...sea.chapter, view: { ...sea.chapter.view, ranges: both } } } }) }), /1 week since Dec 9, 2026, between two contracts/)
  // The note under them says it of every change over more than a month: one row that said it too would seem to be the only one.
  // A week and a month of one contract, or why there is none: each reason is said once, with all that it is of.
  assert.match(await periods('qa-gold'), /1 week Contract not known 1 month Contract not known 6 months \+.* Changes over more than a month include the step between two contracts, which nobody earns\. No change since the day before, over 1 week or over 1 month: the front contract is unknown\. $/)
  assert.match(await periods('qa-partial', { deliveries: FAILED, positions: FAILED }), /1 week No price that day 1 month No price that day .*No change since the day before, over 1 week or over 1 month: this contract had no price then\./)
  assert.doesNotMatch(await periods('qa-corn'), /No change since|, between two contracts/)
  assert.match(await periods('qa-gas'), /1 week \+3\.6% 1 month \+0\.6% 6 months (?:(?!, between).)*, which nobody earns\. $/)
  assert.doesNotMatch(await periods('qa-gas'), /These changes|No change/)
  const withRanges = (id, change) => { const body = sent(`${id}/study`, 'currency=USD'); change(body); return { study: ({ line }) => onward({ state: 'ready', data: line === 'monthly' ? studyOf(id, 'commodity', 'line=monthly') : read.readMarketStudy(body, id, { kind: 'commodity', money: 'USD' }) }) } }
  // With no change over more than a month there is no step to speak of, and a reason of its own is said on its own.
  assert.doesNotMatch(await periods('qa-gas', withRanges('commodity:qa-gas', (a) => { a.ranges = a.ranges.slice(0, 2) })), /nobody earns|No change/)
  assert.doesNotMatch(await periods('qa-gas', withRanges('commodity:qa-gas', (a) => { for (const range of a.ranges.slice(2)) range.changes = [] })), /nobody earns|No change/)
  assert.match(await periods('qa-gas', withRanges('commodity:qa-gas', (a) => { a.ranges[1] = { ...a.ranges[1], changes: [], noChange: 'no_price_before' } })), /1 month No price that day .*nobody earns\. No change over 1 month: this contract had no price then\. $/)
  assert.match(await periods('qa-gas', withRanges('commodity:qa-gas', (a) => { a.ranges[1].changes = [] })), /1 month Price below zero .*nobody earns\. $/)
}))

test('the change by period and the falls are before and after inflation, each line with its own beginning', () => second(undefined, async () => {
  const { html } = await draw('commodity', 'qa-oil'), text = textOf(html), changes = between(text, 'Change by period', 'Price by delivery month'), falls = between(text, 'Falls of 20% or more', 'Change by period')
  for (const block of [changes, falls]) assert.match(block, /As traded After inflation/)
  assert.match(falls, /Qa light oil, average of the month, Jan 1982 to Nov 2026, falls of any size/)
  assert.match(falls, /Low in [A-Z][a-z]{2} \d{4} [A-Z][a-z]{2} \d{4} to /)
  assert.match(falls, /months down, \d+ back/)
  assert.doesNotMatch(falls, /record|since ever|all-time/i)
  assert.ok(!waiting(html).includes('Falls of 20% or more', 'Change by period'))
  assert.match(text, /Qa Statistics, consumer prices/)
  // The page's own grade, in whatever money its price is read.
  const sea = textOf((await draw('commodity', 'qa-oil', { at: 'currency=EUR&grade=front_brent' })).html)
  assert.match(between(sea, 'Falls of 20% or more', 'Change by period'), /Qa sea oil, average of the month, Jan 1979 to Nov 2026/)
}))

test('the change by period is as traded at once, whatever becomes of the price by month', async () => {
  chosen = other()
  const ask = (slug, id, monthly) => draw('commodity', slug, { study: ({ money, line }) => (line === 'monthly' ? onward(monthly.settled) : onward({ state: 'ready', data: studyOf(id, 'commodity', `currency=${money}`, money) })) })
  const { html } = await ask('qa-gold', 'commodity:qa-gold', ready(studyOf('commodity:qa-gold', 'commodity', 'line=monthly')))
  assert.match(between(textOf(html), 'Falls of 20% or more', 'Change by period'), /Falls of the price As traded After inflation Being built The largest drops from a peak/)
  const failed = textOf((await ask('qa-oil', 'commodity:qa-oil', FAILED)).html)
  assert.match(failed, /Deepest falls didn.t load/)
  assert.match(between(failed, 'Change by period', 'Price by delivery month'), /1 week/)
  assert.match(failed, /As traded After inflation/)
  // What the other half says when it is chosen: it did not load, it is being built, it is on its way, or there it is.
  chosen = other('real')
  try {
    const real = async (...one) => { const { html } = await ask(...one); return between(textOf(html), 'Change by period', 'Price by delivery month') }
    const TWO = /As traded follows daily contracts and this follows monthly averages: the gap between them is not only inflation\./
    const said = await real('qa-oil', 'commodity:qa-oil', FAILED)
    assert.match(said, /Change after inflation didn.t load/)
    // It speaks of figures: without them it is not said.
    assert.doesNotMatch(said, TWO)
    assert.match(await real('qa-gold', 'commodity:qa-gold', ready(studyOf('commodity:qa-gold', 'commodity', 'line=monthly'))), /Being built How far the price moved over each period once inflation is taken out\./)
    const came = textOf((await draw('commodity', 'qa-oil')).html), after = between(came, 'Change by period', 'Price by delivery month')
    assert.match(after, /Qa light oil, average of the month, in US dollars, after Qa inflation, to Oct 2026\. 1 month without an index left out/)
    assert.match(after, TWO)
    assert.match(after, /1 year since Sep 2025 /)
    assert.doesNotMatch(after, /1 week|nobody earns/)
    // One that goes on ends with the line: after inflation, a month before the price.
    assert.match(between(came, 'Falls of 20% or more', 'Change by period'), / to Oct 2026 /)
    assert.doesNotMatch(came, /to today/)
    // On its way, the figures as traded keep its height, unseen.
    const waits = await lateMonths(), block = waits.slice(waits.indexOf('data-research-chapter="returns"'), waits.indexOf('data-research-chapter="deliveries"'))
    assert.match(block, /class="InPlaceOf\.place" aria-hidden="true">.*1 week.*aria-busy="true"/)
  } finally { chosen = {} }
})

test('a price by month says in every block what it is of, and is set beside nothing where it is of the front contract', async () => {
  const blocks = async (slug, prices, more) => { chosen = other(prices); try { const { html } = await draw('commodity', slug, more), text = textOf(html); return { html, text, changes: between(text, 'Change by period', 'Price by delivery month'), falls: between(text, 'Falls of 20% or more', 'Change by period') } } finally { chosen = {} } }
  const STEP = /can include the step between two contracts, which nobody earns\./, FUTURES = /As traded follows daily contracts and this follows monthly averages/, OTHER = /As traded follows futures, and this another price by month: the gap between them is not only inflation\./
  for (const slug of ['gasoline', 'palladium', 'lumber']) {
    const day = await blocks(slug), real = await blocks(slug, 'real'), month = await blocks(slug, undefined, { at: 'grade=monthly' })
    assert.match(day.falls, STEP, slug); assert.match(real.falls, STEP, slug); assert.match(month.changes, STEP, slug); assert.match(month.falls, STEP, slug)
    assert.match(real.changes, FUTURES, slug); assert.match(real.changes, STEP, slug); assert.doesNotMatch(real.changes, OTHER, slug)
    // Why it is beside nothing, where the figures would be, and not that they are being built.
    const assets = `${day.text.match(/^\s*(\S+)/)[1]}`, beside = between(day.text, 'and other assets')
    assert.ok(assets)
    assert.match(beside, /^and other assets .{0,60}The monthly price is of the front contract, and one contract gives way to the next\. Its changes include the step between the two, so they are not compared with shares or bonds\./, slug)
    assert.ok(!waiting(day.html).some((title) => /other assets/.test(title)), slug)
    const economy = await draw('commodity', slug, { tab: 'economy' })
    assert.match(between(textOf(economy.html), 'Currencies and the price'), /so they are not compared with currencies\./, slug)
  }
  const hogs = await blocks('lean-hogs'), real = await blocks('lean-hogs', 'real'), month = await blocks('lean-hogs', undefined, { at: 'grade=monthly' })
  for (const text of [hogs.falls, real.falls, month.changes, month.falls]) assert.doesNotMatch(text, /two contracts/)
  assert.match(real.changes, OTHER)
  assert.doesNotMatch(real.changes, FUTURES)
  for (const text of [real.changes, hogs.falls, month.text]) assert.match(text, /Hogs in live weight, sold by US producers, cash price, average of the month/)
  // The figure over the chart says of what goods it is, on the line by month and after inflation: it is not the price of the contract.
  for (const text of [month.text, real.text]) assert.match(between(text, 'Price', 'Change by period'), /a hundredweight Hogs in live weight, sold by US producers, cash price/)
  // One of 52 months has no change over five years, and does not make one.
  const lumber = await blocks('lumber', undefined, { at: 'grade=monthly' })
  assert.match(lumber.changes, /6 months.*1 year/); assert.doesNotMatch(lumber.changes, /5 years|10 years/)
  assert.match(lumber.falls, /Aug 2022 to Nov 2026/)
})

test('an early estimate of a month is said once in each block that shows it, whichever line the page is on', async () => {
  const SAID = /The price in Nov 2026 is an early estimate\./g, times = (text) => (text.match(SAID) ?? []).length
  /** The hogs with `early` on their newest month, and the line after inflation brought to that month where `whole`. */
  const marked = (whole) => ({ study: ({ money, line }) => {
    const body = sent('commodity:lean-hogs/study', line ? `line=${line}` : `currency=${money}`), after = body.afterInflation
    if (line === 'monthly') body.value.early = true
    if (line === 'monthly' && whole === false) { after.series[0].points = after.series[0].points.filter(({ date }) => date < '2026-11-01'); after.moneyOf = after.series[0].points.at(-1).date; for (const { changes } of after.ranges) for (const change of changes) change.to = after.moneyOf; after.falls = after.falls.filter(({ low }) => low <= after.moneyOf); for (const fall of after.falls) delete fall.until }
    return onward({ state: 'ready', data: read.readMarketStudy(body, 'commodity:lean-hogs', { kind: 'commodity', money }) })
  } })
  const blocks = async (prices, more) => { chosen = other(prices); try { const { html, content } = await draw('commodity', 'lean-hogs', more), text = textOf(html); return { all: times(text), said: ['Price', 'Change by period', 'Falls of 20% or more'].map((from, at) => times(between(text, from, ['Falls of 20% or more', 'Price by delivery month', 'Change by period'][at]))), text, content } } finally { chosen = {} } }
  const month = { at: 'grade=monthly' }
  assert.deepEqual((await blocks(undefined, { ...month, ...marked() })).said, [1, 1, 1])
  // The page of the contract has a price by day: only what is by month says it.
  assert.deepEqual((await blocks(undefined, marked())).said, [0, 0, 1])
  // After inflation it is said where that line has the month too.
  for (const more of [month, {}]) {
    assert.deepEqual((await blocks('real', { ...more, ...marked(true) })).said, [1, 1, 1])
    assert.deepEqual((await blocks('real', { ...more, ...marked(false) })).said, [0, 0, 0])
  }
  // Without the mark nothing is said, and never that a figure is final.
  for (const prices of [undefined, 'real']) for (const more of [month, {}]) assert.doesNotMatch((await blocks(prices, more)).text, /\bearly|estimate|\bfinal\b/i)
})

test('one month so far is its value, and each view of its price that needs two says so', () => second(undefined, async () => {
  const { html } = await draw('commodity', 'qa-month', { at: 'grade=monthly' }), text = textOf(html)
  for (const [from, to] of [['Price', 'Change by period'], ['Change by period', 'Price by delivery month']]) assert.match(between(text, from, to), /Only one month/)
  assert.match(between(text, 'Falls of 20% or more', 'Change by period'), /No falls yet/)
  assert.doesNotMatch(text, /NaN|undefined|null|No rate|Not published/)
}))

test('without the line the page is as it was: nothing more is offered, and the falls are listed', async () => {
  const page = async (more) => (await draw('commodity', 'qa-oil', more)).html, old = byMonth(without), html = await page(old)
  assert.doesNotMatch(await priceOf('qa-oil', '', old), /After inflation/)
  assert.equal((await page()).match(/>After inflation</g).length - html.match(/>After inflation</g).length, 1)
  for (const slug of ['qa-cacao', 'qa-corn', 'qa-partial']) assert.doesNotMatch(await priceOf(slug, '', { deliveries: FAILED, positions: FAILED, quarters: FAILED }), />After inflation</, slug)
  chosen = other('real')
  try {
    const own = (html) => html.split('data-research-chapter="falls"')[1].split('data-research-chapter=')[0], listed = own(await page(old)), drawn = own(await page())
    assert.deepEqual([/role="slider"/.test(listed), /role="slider"/.test(drawn)], [false, true])
    assert.match(textOf(drawn), /after Qa inflation, Jan 1990 to Oct 2026/)
  } finally { chosen = {} }
})

test('an index that is counted in another way parts the line, and says since when in every block', async () => {
  chosen = other('real')
  try {
    const { html } = await draw('commodity', 'qa-recounted'), text = textOf(html), price = html.slice(html.indexOf('data-research-chapter="study"'), html.indexOf('data-research-chapter="returns"'))
    assert.match(textOf(price), /After inflation \$[\d.]+ Oct 2026, average of the month, in Oct 2026 US\$ a barrel After inflation As traded /)
    // A line that is cut keeps its mark in the legend, as one that is whole.
    assert.deepEqual(marksOf(price), ['measure', 'ink'])
    assert.match(textOf(price), /After inflation: counted in another way since Jan 2008\./)
    assert.equal(price.match(/<line[^>]*data-apart=""/g).length, 1)
    assert.match(between(text, 'Falls of 20% or more', 'Change by period'), /No falls across a change of the index\. Qa inflation: counted in another way since Jan 2008\./)
  } finally { chosen = {} }
})

test('a price by month that is late holds back its own blocks only', () => second(undefined, async () => {
  const html = await lateMonths(), text = textOf(html)
  assert.match(between(text, 'Change by period', 'Price by delivery month'), /As traded After inflation 1 week/)
  const falls = html.slice(html.indexOf('data-research-chapter="falls"'), html.indexOf('data-research-chapter="related"'))
  assert.match(falls, /class="InPlaceOf\.place" aria-hidden="true">.*Low in Jan 1967.*Low in Jan 2007.*aria-busy="true"/, 'as tall as five falls')
}))

test('a price that did not load is no sign that there is none by month, and one that has none says so', () => second(undefined, async () => {
  const { html } = await draw('commodity', 'qa-oil', { late: true, study: () => onward({ state: 'failed' }) }), text = textOf(html)
  for (const title of ['Change by period', 'Deepest falls']) assert.match(text, new RegExp(`${title} didn.t load`))
  // The limit of the reader is said once, where the price is, and both blocks leave the page.
  chosen = {}
  const limited = await draw('commodity', 'qa-oil', { late: true, study: () => LIMIT, times: () => LIMIT })
  for (const id of ['returns', 'falls']) assert.match(limited.html.split(`data-research-chapter="${id}"`)[1].split('data-research-chapter=')[0], /data-stopped=""/, id)
  assert.equal(textOf(limited.html).split('in about 4 minutes').length, 2)
  chosen = other()
  const none = await draw('commodity', 'qa-partial', { late: true, deliveries: FAILED, positions: FAILED, quarters: FAILED }), falls = between(textOf(none.html), 'Falls of 20% or more', 'Change by period')
  assert.match(falls, /Being built The largest drops from a peak/)
  assert.doesNotMatch(falls, /load/)
  // Nobody knew the lines when its choices were drawn: it has no line by month, and nobody is building one.
  chosen = other('real')
  assert.match(between(textOf((await draw('commodity', 'qa-partial', { late: true, deliveries: FAILED, positions: FAILED, quarters: FAILED })).html), 'Change by period', 'Price by delivery month'), /This price has no monthly figures\./)
  chosen = { ...other('real'), falls: 'own' }
  assert.match(between(textOf((await draw('commodity', 'qa-partial', { late: true, deliveries: FAILED, positions: FAILED, quarters: FAILED })).html), 'Falls of 20% or more', 'Change by period'), /This price has no monthly figures\./)
}))

test('a price that is late keeps the room of every view that is made of it, each in a place of its own height', () => second(undefined, async () => {
  const never = Object.assign(new Promise(() => {}), { then: () => never }), { html } = await draw('commodity', 'qa-oil', { late: true, study: () => never }), text = textOf(html)
  assert.match(between(text, 'Futures positions'), /Long gains when the price rises/)
  assert.match(text, /Paid on one day, in US dollars a barrel/)
  const place = html.slice(html.indexOf('data-research-chapter="returns"'), html.indexOf('data-research-chapter="deliveries"'))
  assert.match(place, /class="InPlaceOf\.place" aria-hidden="true">.*1 week.*10 years.*aria-busy="true"/)
  assert.match(place, /data-room="Changes over more than a month include the step between two contracts, which nobody earns\."/)
  const falls = html.slice(html.indexOf('data-research-chapter="falls"'), html.indexOf('data-research-chapter="returns"'))
  assert.match(falls, /aria-hidden="true">.*Low in Jan 2007.*aria-busy="true"/)
  assert.match(falls, /data-room="Falls can include the step between two contracts, which nobody earns\."/)
  const monthly = (await draw('commodity', 'qa-oil', { late: true, at: 'grade=monthly', study: () => never })).html
  // Whether its months are of the front contract is not known yet: there is room to say it.
  assert.doesNotMatch(between(textOf(monthly), 'Change by period', 'Price by delivery month'), /1 week/)
  assert.match(monthly.slice(monthly.indexOf('data-research-chapter="returns"')), /data-room="These changes can include the step between two contracts, which nobody earns\."/)
}))

test('the drawing and the list of falls say one end, and a fall that goes on says the last month of the line', () => second(undefined, async () => {
  const text = between(textOf((await draw('commodity', 'qa-oil')).html), 'Falls of 20% or more', 'Change by period'), open = studyOf('commodity:qa-oil', 'commodity', 'line=monthly').byMonth.data.falls.falls.filter(({ recovered }) => !recovered)
  assert.ok(open.length > 0)
  assert.match(text, / to Nov 2026 /)
  assert.doesNotMatch(text, /today/)
}))

test('a drawing of falls is broken where the line has a hole, and leaves no empty place before its switch', () => second(undefined, async () => {
  const { default: FallsChart } = load('components/charts/FallsChart.tsx'), { data } = studyOf('commodity:qa-oil', 'commodity', 'line=monthly').byMonth
  const paths = (gaps) => renderToStaticMarkup(React.createElement(FallsChart, { ariaLabel: 'Falls', data: { ...data.falls, gaps } })).match(/<path d="([^"]*)" class="FallsChart\.line"/)[1].match(/M/g).length
  assert.deepEqual([paths([]), paths([{ from: '1990-03', to: '1990-05', reason: 'Not published' }])], [1, 2])
  // Its last months: what is read without a pointer, by who hears it.
  const Falls = (own) => renderToStaticMarkup(React.createElement(FallsChart, { ariaLabel: 'Falls', data: { ...data.falls, ...own } })), points = data.falls.points.filter(({ date }) => date <= '1990-02')
  const gap = { from: '1990-03', to: '1992-12', reason: 'Not in the five deepest falls' }, hole = { from: '1989-05', to: '1989-05', reason: 'No price index' }, blank = Falls({ points, span: ['1980-01', '1992-12'], gaps: [hole, gap] })
  assert.match(blank, /aria-valuetext="Mar 1990 to Dec 1992: Not in the five deepest falls"/)
  assert.match(Falls({ points: points.filter(({ date }) => date < '1989-05'), gaps: [hole] }), /aria-valuetext="May 1989: No price index"/)
  // Each reason once, under the drawing, and nothing of blanks where there is none.
  assert.match(textOf(Falls({ points, gaps: [hole, gap, { ...gap, from: '1985-01', to: '1985-04' }] })), /Blank: no price index or not in the five deepest falls Months down/)
  assert.doesNotMatch(Falls({ gaps: [] }), /Blank/)
  const { html } = await draw('commodity', 'qa-oil')
  assert.doesNotMatch(html, /<span><\/span>/)
  assert.match(html, /<div class="FallsChart\.root"><div role="radiogroup" aria-label="View"/)
}))

test('a line of months asks for no second answer, and one that was free in a month has no falls in percent', () => second(undefined, async () => {
  const asked = []
  const { html } = await draw('commodity', 'qa-coal', { study: ({ money, line }) => { asked.push(line); return onward({ state: 'ready', data: studyOf('commodity:qa-coal', 'commodity', `currency=${money}`, money) }) } })
  assert.deepEqual([...new Set(asked)], [undefined])
  assert.match(between(textOf(html), 'Falls of 20% or more', 'Change by period'), /The price was zero or less in one month, so its falls have no percentage\./)
}))

test('a period that starts from a price below zero says so and has no percent', () => second(undefined, async () => {
  const answer = studyOf('commodity:qa-oil', 'commodity', ''), ranges = answer.chapter.view.ranges.map((range) => (range.key === '5Y' ? { ...range, changes: [] } : range))
  const { html } = await draw('commodity', 'qa-oil', { study: () => onward({ state: 'ready', data: { ...answer, chapter: { ...answer.chapter, view: { ...answer.chapter.view, ranges } } } }) })
  assert.match(between(textOf(html), 'Change by period', 'Price by delivery month'), /5 years ?[^%]*Price below zero/)
}))

test('after inflation, a figure that only the price index takes away is not said to be a price below zero', async () => {
  // As the backend answers when the index began to be counted in another way: no change, no falls, and the price itself has both.
  const study = (change) => { const body = sent('commodity:qa-oil/study', 'line=monthly'); change(body); return read.readMarketStudy(body, 'commodity:qa-oil', { kind: 'commodity', money: 'USD' }) }
  const cut = (body) => { Object.assign(body.afterInflation, { falls: null, since: null }); for (const range of body.afterInflation.ranges) if (range.key !== '6M') range.changes = [] }
  const drawn = async (change) => textOf((await draw('commodity', 'qa-oil', { study: () => onward({ state: 'ready', data: study(change) }) })).html)
  chosen = other('real')
  try {
    const text = await drawn(cut)
    assert.match(between(text, 'Change by period', 'Price by delivery month'), /1 year ?[^%]*Not calculated/)
    assert.match(between(text, 'Falls of 20% or more', 'Change by period'), /The falls after inflation are not calculated\./)
    assert.doesNotMatch(text, /Price below zero|zero or less/)
    // A price that was itself below zero then still says so in both.
    const below = await drawn((body) => { cut(body); Object.assign(body, { falls: null }); for (const range of body.ranges) if (range.key === '5Y') range.changes = [] })
    assert.match(between(below, 'Change by period', 'Price by delivery month'), /1 year ?[^%]*Not calculated 5 years ?[^%]*Price below zero/)
    assert.match(between(below, 'Falls of 20% or more', 'Change by period'), /The price was zero or less in one month/)
  } finally { chosen = {} }
})
