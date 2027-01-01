import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentFundFixture } from '../e2e/fixtures/instrument-funds.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The tabs of a fund, drawn as the page draws them, from the answers of a backend and in each way one can fail. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** An answer that has come, for a server drawing in one pass. */
const settled = (value) => ({ settled: value })
const chart = ({ children }) => children({ width: 900, height: 320 })
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/read-client': { browserRead: () => new Promise(() => {}) },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  '@/components/instruments/Related': { default: ({ label, connections }) => React.createElement('section', null, `${label} ${connections.length}`) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/funds/QAFLC', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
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
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout }, { filename: file })
  return exports
}

const [{ Exposure }, { Holdings }, { Income }, { Overview }, { Returns }] = ['exposure', 'holdings', 'income', 'overview', 'returns'].map((tab) => load(`components/instruments/pages/fund-${tab}.tsx`))
const read = load('lib/instruments/fund-reader.ts')
const FilterChip = load('components/ui/FilterChip.tsx').default
const answer = (id, end) => instrumentFundFixture(`/v1/instruments/${id}/${end}`).body
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), REFUSED = settled({ state: 'refused' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
const draw = (Tab, props) => renderToStaticMarkup(React.createElement(Tab, props))
/** Apostrophes and marks as a reader sees them, without the markup. */
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())

const today = '2026-12-19'
const timesOf = (id) => { const { status, body } = instrumentTimesFixture(`/v1/instruments/${id}/times`); return ready(status === 200 ? load('lib/instruments/times-reader.ts').readTimes(body, id, 'fund') : null) }
const figure = (key, label, value) => ({ key, label, value, reason: null })
/** What the source of a fund says of it. */
const ABOUT = { description: 'It holds the largest companies.', source: 'Source: Yahoo Finance · retrieved Oct 30, 2026', facts: [{ label: 'Type', value: 'ETF' }, { label: 'Website', value: 'funds.example.test' }], portfolio: [figure('total_assets', 'Total Assets', '$41.00B')], exposure: [figure('largest', 'Largest Sector', 'Technology (41.20%)')], distributions: [figure('dividend_yield', 'Dividend Yield', '1.30%')], risk: [figure('beta', 'Beta 3y', null)], holdings: [{ key: 'QAS', name: 'QAS · Qa Short Inc.', weight: 7.25 }], sectors: [{ name: 'Technology', weight: 41.2 }] }
const NOTHING = { description: null, source: null, facts: [], portfolio: [], exposure: [], distributions: [], risk: [], holdings: [], sectors: [] }
const about = ready(ABOUT)
const overviewOf = (id, other = {}) => ({ code: id, currency: 'USD', about, page: `/funds/${id}`, times: timesOf(id), timesHere: timesOf(id).settled, study: ready(read.readStudy(answer(id, 'study'), id, false)), inside: ready({ map: read.readMembers(answer(id, 'members'), id, today).map, next: null }), related: ready(read.readRelated(answer(id, 'related'), id, false, today)), ...other })
const holdingsOf = (id, other = {}) => ({ code: id, page: `/funds/${id}`, holdings: ready(read.readMembers(answer(id, 'members'), id, today).holdings), through: ready(read.readThrough(answer(id, 'members/history'), id)), overlap: ready({ overlap: read.readOverlap(answer(id, 'overlap'), id) }), ...other })

const ON_OVERVIEW = ['Growth', 'About the fund', 'Falls of 20% or more', 'Returns by period', 'Technicals', 'Holdings', 'Cost and size', 'Yearly cost of QAFLC', 'Related companies']

test('a real fund draws the blocks it has figures for, and no empty one', () => {
  const overview = draw(Overview, overviewOf('QAFLC'))
  assert.deepEqual(headings(overview), ON_OVERVIEW)
  assert.match(textOf(overview), /Related funds/)
  assert.doesNotMatch(textOf(overview), /Return breakdown|soon/i)
  // Our score and the figures of a company are of companies.
  assert.doesNotMatch(overview, /data-company-figures|\bscored?\b/i)
  const holdings = draw(Holdings, holdingsOf('QAFLC'))
  assert.deepEqual(headings(holdings), ['Largest holdings', 'Concentration', 'All holdings', 'Fund overlap'])
  assert.doesNotMatch(textOf(holdings), /Valuation|Yield/)
  // The day, the filing it comes from, and what the list leaves out.
  assert.match(textOf(holdings), /As of Sep 30, 2026 , from the fund’s filing \. Not shown: 2 contracts, total size unknown\./)
  assert.match(holdings, /href="https:\/\/example\.com\/QAFLC\/2026-09-30"/)
  assert.match(textOf(holdings), /1,230 in all/)
})

test('a fund of bonds starts with the years they fall due, and says when no fund is near it', () => {
  const text = textOf(draw(Holdings, holdingsOf('QAFLB')))
  assert.match(text, /Bond maturities/)
  assert.match(text, /None of the 60 other funds compared shares 5% or more with QAFLB\./)
  assert.doesNotMatch(text, /Not shown/)
})

test('a block that did not come says so in its own place, and the others are drawn', () => {
  const page = draw(Overview, overviewOf('QAFLC', { inside: FAILED }))
  assert.deepEqual(headings(page), ON_OVERVIEW)
  assert.match(textOf(page), /Related funds 1\d/)
  assert.equal(textOf(page).match(/Try again/g).length, 1)
})

test('prices that may not be shown leave the holdings on the page', () => {
  const page = draw(Overview, overviewOf('QAFLC', { study: REFUSED, related: ready(null) }))
  assert.match(textOf(page), /Qa Company 1 /)
  assert.doesNotMatch(textOf(page), /Related funds/)
  assert.equal(textOf(page).match(/Try again/g).length, 1)
})

test('a reader over the limit is told once, with when it frees up', () => {
  for (const page of [draw(Overview, overviewOf('QAFLC', { study: LIMIT, inside: LIMIT, related: LIMIT })), draw(Holdings, holdingsOf('QAFLC', { holdings: LIMIT, through: LIMIT, overlap: LIMIT }))]) assert.equal(textOf(page).match(/in about 4 minutes/g).length, 1)
})

test('what stands under a list says what the list does not', () => {
  const ListNote = load('components/instruments/fund/ListNote.tsx').default, list = { date: '2026-09-30', source: 'the fund’s filing', url: null, old: false, contracts: null }
  const note = (props) => textOf(draw(ListNote, { list, ...props })).replace(/ (?=[.,])/g, '').trim(), start = 'As of Sep 30, 2026, from the fund’s filing.'
  const contracts = (given) => note({ contracts: true, list: { ...list, contracts: { share: null, ...given } } }).slice(start.length + 1)
  assert.equal(note({}), start)
  assert.equal(note({ list: { ...list, old: true } }), 'No newer list than Sep 30, 2026, from the fund’s filing.')
  assert.equal(note({ countries: true }), `${start} Countries are those in the filing, not always where a company does business.`)
  assert.equal(note({ owed: 75 }), `${start} Not drawn: what the fund owes, 75.0% of its size.`)
  assert.equal(note({ smaller: 1331 }), `${start} 1,331 smaller issuers are drawn with the others.`)
  assert.equal(note({ smaller: 1 }), `${start} 1 smaller issuer is drawn with the others.`)
  assert.equal(contracts({ count: 28, share: 5.3 }), 'Not shown: 28 contracts, 5.3% of the fund.')
  assert.equal(contracts({ count: 28 }), 'Not shown: 28 contracts, total size unknown.')
  assert.equal(contracts({ count: 1 }), 'Not shown: 1 contract, size unknown.')
})

test('a fund without prices says so where its growth stands, and one fund compared is one', () => {
  const text = textOf(draw(Overview, overviewOf('QAFMI')))
  assert.match(text, /Growth .*No prices for QAFMI/)
  assert.doesNotMatch(text, /Try again/)
  const one = draw(Holdings, holdingsOf('QAFLB', { overlap: ready({ overlap: { data: null, compared: 1, floor: 5 } }) }))
  assert.match(textOf(one), /The one other fund compared shares less than 5% with QAFLB\./)
})

const chapterOf = (id, other) => { const html = draw(Overview, overviewOf(id, other)), from = html.indexOf('<section id="cost"'); return from < 0 ? null : html.slice(from, html.indexOf('Related funds', from)) }
test('the note speaks of a waiver only when a cost shown is after one', () => {
  const sent = structuredClone(answer('QAFLC', 'related')), textFor = (waived) => {
    sent.cost.afterWaivers = waived.includes('QAFLC')
    for (const one of sent.compared) if (one.cost) one.cost.afterWaivers = waived.includes(one.instrument.id)
    return textOf(chapterOf('QAFLC', { related: ready(read.readRelated(sent, 'QAFLC', false, today)) }))
  }
  // QAFZZ can be put in and is not here.
  assert.doesNotMatch(textFor(['QAFZZ']), /waiver/)
  assert.match(textFor(['QAFXA']), /The cost of QAFXA is after a fee waiver that can end\./)
})

test('a size that is Yahoo’s is not said to be of a filing, nor of every share class', () => {
  const textFor = (yahoo) => {
    const sent = structuredClone(answer('QAFLC', 'related'))
    for (const one of [{ ...sent, instrument: { id: 'QAFLC' } }, ...sent.compared]) if (one.netAssets && yahoo(one.instrument.id)) Object.assign(one.netAssets, { source: 'yahoo', date: '2026-12-23' })
    return textOf(chapterOf('QAFLC', { related: ready(read.readRelated(sent, 'QAFLC', false, today)) }))
  }
  assert.match(textFor((id) => id === 'QAFLC'), /Size is the net assets of every share class, .*?2026\. The size of QAFLC is Yahoo’s figure, as of Dec 23, 2026\./)
  const all = textFor(() => true)
  assert.match(all, /Size is Yahoo’s figure, as of Dec 23, 2026\./)
  assert.doesNotMatch(all, /net assets|every share class/)
})

test('while sizes cannot be read, a missing one says so and a missing cost is still not known', () => {
  const textFor = (change) => { const sent = structuredClone(answer('QAFLC', 'related')); change(sent); return chapterOf('QAFLC', { related: ready(read.readRelated(sent, 'QAFLC', false, today)) }) }
  const others = textFor((sent) => { sent.pending = ['net_assets']; for (const one of sent.compared) if (one.instrument.id === 'QAFXA') delete one.netAssets })
  assert.match(others, /aria-label="Qa Neighbour 1 ETF: Not available now"/)
  assert.match(others, /aria-label="Qa Neighbour 3 ETF: Not known"/)
  // Its own: the place stays, and what the others have stays.
  const own = textFor((sent) => { sent.pending = ['net_assets']; delete sent.netAssets })
  assert.match(own, /aria-label="Qa Large Companies ETF: Not available now"/)
  assert.match(textOf(own), /Yearly cost Size/)
  assert.doesNotMatch(textFor((sent) => { delete sent.netAssets }), /Not available now/)
})

test('a filter says on and off, and a link says neither', () => {
  const chip = (props) => draw(FilterChip, { label: 'Loans', onClick: () => undefined, ...props })
  assert.match(chip({ active: true }), /aria-pressed="true"/)
  for (const props of [{ active: false }, {}]) assert.match(chip(props), /aria-pressed="false"/)
  assert.doesNotMatch(chip({ active: true, href: '/x' }), /aria-pressed/)
})

const namesIn = (html) => [...html.matchAll(/<th scope="row">(.*?)<\/th>/g)].map((match) => textOf(match[1]).trim())

test('cost and size stand beside the funds like it, and say what the figures count', () => {
  const html = chapterOf('QAFLC'), text = textOf(html).replace(/ (?=[.,])/g, '')
  // The most alike first, as the backend sends them.
  assert.deepEqual(namesIn(html), ['Qa Large Companies ETF QAFLC', 'Qa Neighbour 2 ETF QAFXB', 'Qa Neighbour 1 ETF QAFXA', 'Qa Neighbour 3 ETF QAFXC'])
  assert.match(text, /Yearly cost Size Qa Large Companies ETF QAFLC 0\.09% \$41B/)
  assert.match(html, /aria-label="Qa Neighbour 3 ETF: Not known"/)
  assert.match(text, /Size is the net assets of every share class, on each fund’s date: Aug 31, 2026 to Sep 30, 2026\. The costs of QAFLC and QAFXB are after fee waivers that can end\./)
  // The size line ends at the largest drawn, $80B: not at QAFIS, which is larger and is not here.
  assert.deepEqual([...html.matchAll(/<tr.*?<\/tr>/g)].slice(1).map(([row]) => Number([...row.matchAll(/([\d.]+)%(?=[";])/g)].at(-1)[1]).toFixed(2)), ['51.25', '50.00', '100.00', '33.33'])
  // The highest of all of them, not of the four drawn: 0.04% + 11 × 0.08%.
  assert.match(text, /The cost line ends at 0\.92%, the highest you can compare\./)
})

test('a fund that is like no other has its own figures and claims nothing', () => {
  const html = chapterOf('QAFLB'), text = textOf(html)
  assert.deepEqual(namesIn(html), ['Qa Long Bonds ETF QAFLB'])
  assert.match(html, /aria-label="Compare with a fund"/)
  assert.match(text, /0\.15% \$9B/)
  // One figure ever: it has no years to draw.
  assert.doesNotMatch(text, /Yearly cost of|waiver|alike|similar|QAFX/i)
})

test('a measure the fund has no figure for is not there, and without any there is no block', () => {
  const size = textOf(chapterOf('QAFIS'))
  assert.match(size, /^ ?Size .*Size Qa Whole Bond Market ETF QAFIS \$90B/)
  assert.doesNotMatch(size, /cost|%|waiver|net assets.*net assets/i)
  for (const id of ['QAFIP', 'QAFOW', 'QAFMI']) assert.equal(chapterOf(id), null, id)
  // The answer that did not come is said once, where the related funds stand.
  for (const other of [{ related: FAILED }, { related: ready(null) }, { related: settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false }) }]) assert.equal(chapterOf('QAFLC', other), null)
  assert.equal(textOf(draw(Overview, overviewOf('QAFLC', { related: FAILED }))).match(/Try again/g).length, 1)
  assert.equal(textOf(draw(Overview, overviewOf('QAFLC', { related: LIMIT }))).match(/in about 4 minutes/g).length, 1)
})

const exposureOf = (id, other = {}) => ({ code: id, about: ready(NOTHING), hasList: settled(true), page: `/funds/${id}`, river: ready(read.readMembers(answer(id, 'members'), id, today).river), moves: ready(read.readMoves(answer(id, 'exposure'), id)), ...other })
const incomeOf = (id) => ({ code: id, about, page: `/funds/${id}`, income: ready(read.readIncome(answer(id, 'income'), id)) })

test('exposure says how much of the fund has a sector, and draws only what is known', () => {
  const shares = draw(Exposure, exposureOf('QAFLC')), text = textOf(shares)
  assert.deepEqual(headings(shares), ['Exposure per $100', 'Correlation', 'Currency effect'])
  assert.match(text, /Sectors are known for \d\d\.\d% of the fund\. As of Sep 30, 2026 , from the fund’s filing \. Countries are those in the filing/)
  assert.match(text, /Weekly moves, with payouts, in US dollars/)
  assert.match(text, /2026 goes to Dec 18, 2026 \. Only the currency the fund trades in is counted/)
  // One country and no sector: the first block is what it moved with.
  assert.deepEqual(headings(draw(Exposure, exposureOf('QAFLB'))), ['Correlation', 'Currency effect'])
  assert.deepEqual(headings(draw(Exposure, exposureOf('QAFMI'))), ['Exposure per $100'])
  const few = exposureOf('QAFLC'), known = few.river.settled.data
  known.sectors = { share: 12, drawn: false }
  assert.match(textOf(draw(Exposure, few)), /Sectors are known for only 12\.0% of the fund, so they are left out\./)
  known.sectors = { share: 0.01, drawn: false }
  assert.doesNotMatch(textOf(draw(Exposure, few)), /Sectors are/)
})

test('what a fund is known not to have is given no place while the rest comes', () => {
  assert.deepEqual(headings(draw(Exposure, exposureOf('QAFLB', { river: null }))), ['Correlation', 'Currency effect'])
  const waiting = new Promise(() => undefined)
  const places = (props) => (draw(Exposure, exposureOf('QAFLB', props)).match(/min-height/g) ?? []).length
  assert.deepEqual([places({ river: waiting, moves: waiting }), places({ river: null, moves: waiting }), places({ river: waiting, moves: null })], [2, 1, 1])
})

test('the page of a fund asks for nothing of Exposure that the fund is known not to have', async () => {
  const asked = [], source = 'lib/instruments/fund-source', tabs = 'components/instruments/tabs/fund', nothing = () => null
  const wait = (name) => async () => { asked.push(name); return { state: 'ready', data: null } }
  STANDINS[`@/${source}`] = { findFund: async () => ({ fund: { symbol: 'QAFLB', name: 'Qa Bonds ETF', currency: 'USD', line: null }, band: Promise.resolve({ value: null, change: null }), has: { exposure: true, income: Promise.resolve(false) } }), fundAbout: wait('about'), fundMembers: wait('members'), fundMoves: wait('exposure'), moneyAsked: async () => null }
  STANDINS[`@/${tabs}`] = { Exposure: nothing, Holdings: nothing, Income: nothing, Overview: nothing }
  STANDINS['@/lib/stock-ticker-chrome'] = { savedBy: async () => null }
  const content = await load('components/instruments/pages/fund.tsx').default.find('QAFLB'), { sawPart } = load('lib/instruments/listed-funds.ts')
  // One tab is known; the other comes with its answer.
  assert.deepEqual([Object.keys(content.tabs), Object.keys(content.unsure)], [['overview', 'holdings', 'exposure', 'returns', 'income'], ['income']])
  const drawn = async () => { asked.length = 0; const { type, props } = content.tabs.exposure({}), { river, moves } = type(props).props; await new Promise((resolve) => { setTimeout(resolve) }); return [river !== null, moves !== null, [...new Set(asked)].filter((name) => name !== 'about').sort().join()] }
  assert.deepEqual(await drawn(), [true, true, 'exposure,members'])
  sawPart('QAFLB', 'list', true)
  sawPart('QAFLB', 'spread', false)
  assert.deepEqual(await drawn(), [false, true, 'exposure'])
  sawPart('QAFLB', 'spread', true)
  sawPart('QAFLB', 'moves', false)
  assert.deepEqual(await drawn(), [true, false, 'members'])
})

test('income leads with the last whole year, and says how far the open one goes', () => {
  const page = draw(Income, incomeOf('QAFLC')), text = textOf(page)
  assert.deepEqual(headings(page), ['Payouts by year', 'Value and payouts', 'Distributions'])
  assert.match(text, /\$2\.62 a share in 2025/)
  assert.match(text, /2026 goes to Dec 18, 2026 \. A payout counts on the first day the share trades without it\./)
  assert.match(text, /With payouts as cash \+/)
  // A yield is only the one its source gives, under its own title.
  assert.doesNotMatch(text.slice(0, text.indexOf('Distributions')), /Next payout|[Yy]ield|came from dividends/)
  // The newest payout has not come: the page says once where its figures end, and not that the year goes on.
  const late = textOf(draw(Income, incomeOf('QAFIS')))
  assert.equal(late.match(/These figures end on Dec 16, 2026 , before a payout that is not confirmed yet\./g).length, 1)
  assert.doesNotMatch(late, /2026 goes to/)
  const alone = incomeOf('QAFIS'); alone.income.settled.data.yearly = null
  assert.equal(textOf(draw(Income, alone)).match(/These figures end on/g).length, 1)
  assert.match(textOf(draw(Income, incomeOf('QAFLB'))), /Payouts of 2022 are not confirmed\./)
  assert.match(textOf(draw(Income, incomeOf('QAFOW'))), /No payouts of QAFOW are known\./)
})

test('both tabs say each way an answer can fail once, and keep what came', () => {
  for (const page of [draw(Exposure, exposureOf('QAFLC', { river: LIMIT, moves: LIMIT })), draw(Income, { ...incomeOf('QAFLC'), income: LIMIT })]) assert.equal(textOf(page).match(/in about 4 minutes/g).length, 1)
  for (const state of [FAILED, REFUSED]) {
    const exposure = draw(Exposure, exposureOf('QAFLC', { moves: state })), income = textOf(draw(Income, { ...incomeOf('QAFLC'), income: state }))
    assert.deepEqual(headings(exposure), ['Exposure per $100', 'Correlation'])
    for (const text of [textOf(exposure), income]) assert.equal(text.match(/Try again/g).length, 1)
    // Prices are the fund's, whatever the block is called.
    if (state === REFUSED) for (const text of [textOf(exposure), income]) assert.match(text, / QAFLC prices didn’t load/)
  }
})

test('what the source of a fund says of it has its place on each tab', () => {
  const overview = draw(Overview, overviewOf('QAFLC')), income = draw(Income, incomeOf('QAFLC')), returns = draw(Returns, { code: 'QAFLC', page: '/funds/QAFLC', about })
  for (const words of ['It holds the largest companies.', 'Source: Yahoo Finance · retrieved Oct 30, 2026', 'Fund facts', 'Total Assets', '$41.00B']) assert.ok(textOf(overview).includes(words), words)
  assert.match(overview, /<a href="https:\/\/funds\.example\.test\/" target="_blank" rel="noreferrer">/)
  assert.match(textOf(income), /Distributions .*Dividend Yield 1\.30%/)
  // A figure that is missing keeps its name.
  assert.match(textOf(returns), /Risk .*Beta 3y/)
  // Its holdings and sectors stand only where the whole list is not held: they would be said twice.
  const held = draw(Exposure, exposureOf('QAFLC', { about })), without = draw(Exposure, exposureOf('QAFLC', { about, hasList: settled(false), river: ready(null) }))
  assert.ok(headings(held).includes('Exposure figures') && !headings(held).includes('Sectors'))
  assert.match(textOf(without), /Largest holdings .*QAS · Qa Short Inc\. 7\.3%.*Sectors .*Technology 41\.2%/)
})

test('a fund without a list keeps every block and says that it is being built; one that did not load says so', () => {
  const none = draw(Holdings, holdingsOf('QAFLC', { holdings: ready(null), through: ready(null), overlap: ready(null) }))
  for (const name of ['Concentration', 'All holdings', 'Fund overlap']) assert.ok(headings(none).includes(name), name)
  assert.equal(none.match(/Being built/g).length, 4)
  assert.doesNotMatch(textOf(none), /didn.t load/)
  const failed = draw(Holdings, holdingsOf('QAFLC', { holdings: FAILED, through: FAILED, overlap: FAILED }))
  assert.doesNotMatch(failed, /Being built/)
  assert.match(textOf(failed), /didn.t load/)
  assert.match(draw(Overview, overviewOf('QAFLC', { inside: ready(null) })), /each as large as its part of the fund/)
  // Nothing said of it: the places say what will be there.
  assert.match(textOf(draw(Overview, overviewOf('QAFLC', { about: ready(NOTHING) }))), /What the fund invests in, and why, is being added\./)
})
