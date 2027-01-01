import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentIndicatorFixture } from '../e2e/fixtures/instrument-indicators.mjs'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The tabs of an indicator, drawn as the page draws them, from the answers of a backend and in each way one can fail. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** An answer that has come, for a server drawing in one pass. */
const settled = (value) => ({ settled: value })
/** One that has not. */
const COMING = new Promise(() => {})
const chart = ({ children }) => children({ width: 900, height: 320 })
/** The address the reader is at, and what the backend has at it. */
let address = '', found = null, listed = null
/** Whether the backend knows the falls and the periods: what the stub has of one indicator stands for every other. */
let known = true
const timesOf = (id) => {
  const { body } = instrumentTimesFixture(`/v1/instruments/${instrumentTimesFixture(`/v1/instruments/${id}/times`).status === 200 ? id : 'macro:qa-jobs'}/times`)
  return ready(known ? load('lib/instruments/times-reader.ts').readTimes({ ...body, instrument: { ...body.instrument, id } }, id, 'macro') : null)
}
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/lib/instruments/indicator-source': { findIndicator: async () => found, indicatorStudy: (id, on) => ({ read: 'study', on }), indicatorReleases: (id, on) => ({ read: 'releases', on }), indicatorLinks: (id) => ({ read: 'links', id }), indicatorCountries: (id, on) => ({ read: 'countries', id, on }) },
  // Its forecasts have a test of their own (forecasts-render.test.mjs).
  '@/lib/instruments/forecasts-source': { hasForecasts: async () => false },
  '@/lib/instruments/events-source': { inHand: (answer) => answer },
  '@/lib/instruments/times-source': { timesOf: (kind, id) => ({ ...timesOf(id), asked: [kind, id] }) },
  '@/lib/instruments/listed-page': { listedPage: async () => listed },
  '@/components/stocks/TickerMobileControls': { default: () => null },
  '@/components/charts/ChartContainer': { default: chart },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/economy/qa-prices', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams(address) },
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

const { Overview } = load('components/instruments/blocks/indicator-tabs.tsx'), { Releases } = load('components/instruments/blocks/indicator-releases.tsx')
const read = load('lib/instruments/indicator-reader.ts')
const { readCountryLinks } = load('lib/instruments/country-reader.ts')
const answer = (slug, end, on) => structuredClone(instrumentIndicatorFixture(`/v1/instruments/macro:${slug}/${end}`, new URLSearchParams(on ? { known_on: on } : {})).body)
const ready = (data) => settled({ state: 'ready', data }), FAILED = settled({ state: 'failed' }), LIMIT = settled({ state: 'limit', wait: 'in about 4 minutes', signedIn: false })
const draw = (Tab, props) => renderToStaticMarkup(React.createElement(Tab, props))
const textOf = (html) => html.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const headings = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map((match) => textOf(match[1]).trim())
const rowsOf = (html) => [...html.matchAll(/<tr>(.*?)<\/tr>/g)].slice(1).map((match) => textOf(match[1]).trim())
const from = (slug, { on = null, ...other } = {}) => ({
  times: null, name: 'Qa', page: `/economy/${slug}`, here: `/economy/${slug}${on ? `?known=${on}` : ''}`, option: on ?? 'today', tab: false, label: 'Inflation rate',
  study: ready(read.readIndicatorStudy(answer(slug, 'study', on), `macro:${slug}`)), releases: ready(read.readIndicatorReleases(answer(slug, 'releases', on), `macro:${slug}`)), countries: ready(read.readIndicatorCountries(instrumentIndicatorFixture('/v1/instruments/values', new URLSearchParams(`instrument=macro:${slug}&every=month${on ? `&known_on=${on}` : ''}`)).body, `macro:${slug}`)), links: ready(readCountryLinks(answer(slug, 'links'), `macro:${slug}`)), ...other,
})
/** The pieces of the first line: each starts with its own move. */
const pieces = (html) => [...html.matchAll(/<path d="([^"]*)" class="InstrumentHero\.line"/g)].map((match) => match[1].split('M').length - 1)

test('one release is read whole on the overview, beside the next one', () => {
  const html = draw(Overview, from('qa-prices')), text = textOf(html)
  assert.deepEqual(headings(html), ['Inflation rate', 'Next release', 'Releases'])
  assert.match(text, /Jan 8, 2027 09:30, Lisbon time/)
  assert.match(text, /Month Dec 2026 Last figure \S+% Nov 2026/)
  assert.equal(rowsOf(html).length, 1)
  assert.match(rowsOf(html)[0], /^Nov 2026 Not recorded.* Dec 1, 2026 \S+% Dec 17, 2026$/)
  assert.ok(!text.includes('All releases'))
  assert.equal(text.split('Qa Statistics Office').length, 2, 'the source is said once')
})

test('the first chapter stands without readings: its own dates, and no empty card', () => {
  const html = draw(Overview, from('qa-prices'))
  assert.ok(!html.includes('Key readings'))
  assert.match(html, />2020<\/text>/)
  assert.match(textOf(draw(Overview, from('qa-gap'))), /Key readings Last 3 months/)
})

test('a month without a figure breaks the line, its shade and its reading', () => {
  const html = draw(Overview, from('qa-gap'))
  assert.deepEqual(pieces(html), [3, 3])
  // The last piece is one month alone, which still has a mark.
  assert.match(html, /class="InstrumentHero\.line"/)
  assert.match(html, /M[\d. ]+h0" class="InstrumentHero\.line"/)
  assert.deepEqual(pieces(draw(Overview, from('qa-prices'))), [1])
})

test('a gap after the last figure keeps its place, and the last figure is the one spoken', () => {
  const html = draw(Overview, from('qa-gap', { on: '2026-12-08' }))
  assert.match(html, /aria-valuetext="Sep 2026: /)
  const [, now, max] = /aria-valuemax="(\d+)" aria-valuenow="(\d+)"/.exec(html)
  assert.equal(Number(now) - Number(max), 1)
})

test('with a tab of their own, the overview keeps the last three and leads to it', () => {
  const html = draw(Overview, from('qa-year', { tab: true }))
  assert.deepEqual(headings(html), ['Inflation rate', 'Next release', 'Latest releases'])
  assert.equal(rowsOf(html).length, 3)
  assert.match(html, /href="\/economy\/qa-year\/releases"/)
  assert.match(draw(Overview, from('qa-year', { tab: true, on: '2026-12-01' })), /href="\/economy\/qa-year\/releases\?known=2026-12-01"/)
})

test('the tab has every release, newest first, with both figures of a month', () => {
  const html = draw(Releases, from('qa-year')), rows = rowsOf(html)
  assert.equal(rows.length, 13)
  assert.match(rows[0], /^Nov 2026 \S+% Dec 1, 2026 \S+% Dec 17, 2026$/)
  assert.match(rows[12], /^Nov 2025 /)
  assert.deepEqual(headings(html), ['Releases', 'Next release'])
})

test('on a past day the page says that day, and offers no date to save', () => {
  const html = draw(Releases, from('qa-year', { on: '2026-12-01' })), text = textOf(html)
  assert.match(text, /On Dec 1, 2026/)
  assert.match(rowsOf(html)[0], /^Nov 2026 \S+% Dec 1, 2026 \S+% Early estimate$/)
  assert.match(text, /Dec 17, 2026 09:30, Lisbon time 09:30 UTC · usual hour of the source Full figures for Nov 2026 Last figure \S+% Nov 2026, early estimate/)
  assert.ok(!text.includes('Save date'))
  assert.match(textOf(draw(Releases, from('qa-year', { on: '2025-11-20' }))), /None of these releases was out on Nov 20, 2025/)
})

test('without a planned date the panel says so; without a calendar it is not there', () => {
  const list = (next) => ready({ ...read.readIndicatorReleases(answer('qa-prices', 'releases'), 'macro:qa-prices'), next })
  assert.match(textOf(draw(Overview, from('qa-prices', { releases: list('none') }))), /Next release No date yet Last figure \S+% Nov 2026/)
  assert.deepEqual(headings(draw(Overview, from('qa-prices', { releases: list(null) }))), ['Inflation rate', 'Releases'])
})

test('two sources say which figure each is for, and one says nothing more', () => {
  assert.match(textOf(draw(Overview, from('qa-gap'))), /Inflation rate · Source: Qa Statistics Office, table QA-1 .* Last 3 months · Source: Qa Statistics Office, table QA-2/)
  assert.match(textOf(draw(Overview, from('qa-prices'))), / Source: Qa Statistics Office, table QA-1 \(free to use with its name\) · our calculation $/)
  assert.ok(!textOf(draw(Overview, from('qa-prices'))).includes('Inflation rate · Source'))
})

test('a saved date is the hour of the release, wherever the reader is', () => {
  const file = decodeURIComponent(/href="data:text\/calendar;charset=utf-8,([^"]*)"/.exec(draw(Overview, from('qa-prices')))[1])
  assert.match(file, /\r\nDTSTART:20270108T093000Z\r\nSUMMARY:Qa: Dec 2026\r\n/)
})

test('a release saved again after its day moved takes the place of the first, and the full figures are another entry', () => {
  const saved = (change) => {
    const list = read.readIndicatorReleases(answer('qa-prices', 'releases'), 'macro:qa-prices')
    const html = draw(Overview, from('qa-prices', { releases: ready({ ...list, next: change(list.next) }) }))
    const file = decodeURIComponent(/href="data:text\/calendar;charset=utf-8,([^"]*)"/.exec(html)[1])
    return { file, entry: /\r\nUID:(\S+)/.exec(file)[1], reading: Number(/\r\nSEQUENCE:(\d+)/.exec(file)[1]) }
  }
  const first = saved((next) => ({ ...next, when: { ...next.when, knownOn: '2026-12-20' } }))
  const moved = saved((next) => ({ ...next, when: { ...next.when, day: '2027-01-12', lastDay: '2027-01-12', at: '2027-01-12T09:30:00Z', knownOn: '2027-01-04' } }))
  assert.match(moved.file, /\r\nDTSTART:20270112T093000Z\r\n/)
  assert.equal(moved.entry, first.entry)
  assert.deepEqual([first.reading, moved.reading], [20261220, 20270104])
  const full = saved((next) => ({ ...next, again: true }))
  assert.notEqual(full.entry, first.entry)
  assert.match(full.file, /\r\nSUMMARY:Qa: Dec 2026\\, full figures\r\n/)
})

test('each failure is said once, in words that fit an indicator', () => {
  const limit = textOf(draw(Overview, from('qa-prices', { study: LIMIT, releases: LIMIT })))
  assert.equal(limit.split('in about 4 minutes').length, 2)
  assert.match(limit, /More pages like this open/)
  const later = textOf(draw(Overview, from('qa-prices', { releases: LIMIT })))
  assert.match(later, /More pages like this open in about 4 minutes/)
  for (const text of [limit, later]) assert.ok(!/compan/i.test(text))
  const failed = textOf(draw(Overview, from('qa-prices', { study: FAILED })))
  assert.match(failed, /Qa didn’t load/)
  assert.match(failed, /Next release/)
  assert.match(textOf(draw(Overview, from('qa-prices', { releases: FAILED }))), /Releases didn’t load/)
})

test('a rate that is a level leads to its country, and has no reading or word of prices', () => {
  const html = draw(Overview, from('qa-jobs', { tab: true })), text = textOf(html)
  assert.deepEqual(headings(html), ['Unemployment rate', 'Next release', 'Latest releases', 'Connected to'])
  assert.match(text, /Connected to Country Qa North The country of these figures/)
  assert.match(html, /href="\/countries\/qa-north"/)
  assert.match(text, /\d\.\d% Nov 2026 The rate (rose|fell) \d\.\d pts since Apr 2010/)
  assert.doesNotMatch(text, /inflation|prices|key readings|our calculation/i)
  // Of many countries, it is tied to none: no heading over nothing.
  assert.deepEqual(headings(draw(Overview, from('qa-waits', { tab: true }))), ['Unemployment rate', 'Next release', 'Latest releases'])
  // Nobody knows yet whether there is one, so nothing stands there to go away again.
  for (const slug of ['qa-jobs', 'qa-waits']) assert.ok(!headings(draw(Overview, from(slug, { links: COMING }))).includes('Connected to'), slug)
  assert.match(textOf(draw(Overview, from('qa-jobs', { links: FAILED }))), /Connected to Error Connected to didn’t load/)
  assert.ok(!headings(draw(Overview, from('qa-jobs', { study: LIMIT, releases: LIMIT, links: LIMIT }))).includes('Connected to'))
  // A limit is said once for the page, and here when only this block reached it.
  assert.match(textOf(draw(Overview, from('qa-jobs', { links: LIMIT }))), /Connected to .*More pages like this open in about 4 minutes/)
})

test('no code of an answer reaches the page', () => {
  for (const slug of ['qa-prices', 'qa-year', 'qa-gap', 'qa-jobs']) for (const Tab of [Overview, Releases]) assert.doesNotMatch(textOf(draw(Tab, from(slug))), /_|undefined|null|NaN|flash|macro:/, slug)
})

const { default: ReleaseTable } = load('components/instruments/economy/ReleaseTable.tsx')
const tableOf = (rows) => draw(ReleaseTable, { rows, unit: { kind: 'percent' }, now: 'Today' })
const headsOf = (html) => [...html.matchAll(/<th scope="col">(.*?)<\/th>/g)].map((match) => textOf(match[1]).trim())
const estimated = { period: '2026-10', date: '2026-11-01', first: { value: 2.1, early: true }, now: { value: 2.2, early: false }, full: '2026-11-17' }

test('what is true of a column is said in its head, and a row says only how it differs', () => {
  assert.deepEqual(headsOf(tableOf([estimated])), ['Month', 'First figure Early estimate', 'Today Full figures'])
  assert.deepEqual(rowsOf(tableOf([estimated])), ['Oct 2026 2.1% Nov 1, 2026 2.2% Nov 17, 2026'])
  const waiting = { ...estimated, period: '2026-11', date: '2026-12-01', now: { value: 2.1, early: true }, full: null }, moved = { ...estimated, period: '2026-09', date: '2026-10-18', first: { value: 2, early: false }, now: { value: 2, early: false }, full: null }
  const unseen = { ...estimated, period: '2026-08', first: { missing: 'Not recorded' } }, mixed = tableOf([waiting, estimated, moved, unseen])
  assert.deepEqual(headsOf(mixed), ['Month', 'First figure Early estimate', 'Today Full figures'])
  assert.deepEqual(rowsOf(mixed).slice(0, 3), ['Nov 2026 2.1% Dec 1, 2026 2.1% Early estimate', 'Oct 2026 2.1% Nov 1, 2026 2.2% Nov 17, 2026', 'Sep 2026 2.0% Full figures Oct 18, 2026 2.0%'])
  // An agency without early estimates has no such words at all.
  assert.deepEqual(headsOf(tableOf([moved])), ['Month', 'First figure', 'Today'])
})

test('the rate leads the first chapter, and its change says that it is the rate that changed', () => {
  const lead = (html) => textOf(/data-lead-stat[^>]*>([^]*?)<div class="InstrumentHero\.root/.exec(html)[1]).trim()
  assert.match(lead(draw(Overview, from('qa-prices'))), /^\d\.\d% Nov 2026 The rate (rose|fell) \d\.\d pts since Apr 2010$/)
  assert.match(lead(draw(Overview, from('qa-gap'))), /^\d\.\d% Nov 2026 The rate (rose|fell) \d\.\d pts since Dec 2021$/)
  const figures = read.readIndicatorStudy(answer('qa-prices', 'study'), 'macro:qa-prices')
  figures.view.ranges.find(({ key }) => key === 'All').changes[0].value = 0
  assert.match(lead(draw(Overview, from('qa-prices', { study: ready(figures) }))), /The rate is unchanged since Apr 2010$/)
})

test('a day that is not kept is said once, with the way to today', () => {
  const unkept = settled({ state: 'unkept', day: '2020-01-01' }), html = draw(Overview, from('qa-prices', { study: unkept, releases: unkept }))
  assert.equal(textOf(html).split('No figures kept from Jan 1, 2020').length, 2)
  assert.match(html, /href="\/economy\/qa-prices"/)
  assert.match(textOf(draw(Releases, from('qa-prices', { study: unkept, releases: unkept }))), /No figures kept from Jan 1, 2020/)
})

test('today and an account both lead back to the tab the reader is on, the account to its day too', async () => {
  const at = async (tab, answers) => {
    const { type, props } = await (await contentOf({ tab: true })).tabs[tab]({ known: '2026-12-01' })
    return draw(type, { ...props, tab: true, study: answers, releases: answers })
  }
  const unkept = settled({ state: 'unkept', day: '2026-12-01' })
  assert.match(await at('overview', unkept), /href="\/economy\/qa"/)
  assert.match(await at('releases', unkept), /href="\/economy\/qa\/releases"/)
  for (const [tab, address] of [['overview', '/economy/qa?known=2026-12-01'], ['releases', '/economy/qa/releases?known=2026-12-01']]) {
    const html = await at(tab, LIMIT)
    for (const way of ['sign-up', 'sign-in']) assert.ok(html.includes(`href="/${way}?redirect_url=${encodeURIComponent(address)}"`), `${tab}, ${way}`)
  }
})

/* ---------- The page around the tabs: which day it reads, and what its band says ---------- */

const { default: macro } = load('components/instruments/pages/macro.tsx')
const { default: InstrumentBand } = load('components/instruments/InstrumentBand.tsx')
const here = { id: 'macro:qa', name: 'Qa', study: read.readIndicatorStudy(answer('qa-prices', 'study'), 'macro:qa-prices'), days: ['2026-12-08'], tab: false }
const contentOf = async (more) => { found = { ...here, ...more }; return macro.find('qa') }
const bandOf = (identity, at) => { address = at; try { return textOf(draw(InstrumentBand, { identity, basePath: '/economy/qa' })) } finally { address = '' } }

test('a day in the address is the day that is asked for, whatever came of today’s list', async () => {
  for (const more of [{}, { days: [] }, { study: null, days: [] }]) {
    const { tabs, choices } = await contentOf({ ...more, tab: true })
    assert.ok(choices.overview.length && choices.releases.length, 'the page takes the day from the address')
    for (const tab of ['overview', 'releases']) {
      const { props } = await tabs[tab]({ known: '2026-12-01' })
      assert.deepEqual([props.option, props.study.on, props.releases.on], ['2026-12-01', '2026-12-01', '2026-12-01'])
      for (const not of [undefined, 'today', 'soon', '2026-13-40']) { const { props: now } = await tabs[tab]({ known: not }); assert.deepEqual([now.option, now.study.on], ['today', null], String(not)) }
    }
  }
})

test('the page asks for the ties of its own instrument', async () => {
  const { tabs } = await contentOf({})
  assert.deepEqual({ ...(await tabs.overview({})).props.links }, { read: 'links', id: 'macro:qa' })
  assert.deepEqual({ ...(await tabs.overview({ known: '2026-12-01' })).props.countries }, { read: 'countries', id: 'macro:qa', on: '2026-12-01' })
})

test('an indicator has the falls of shares of its place and how far it moved today, and neither on a past day', async () => {
  const drawn = async (slug, day) => { found = { ...here, id: `macro:${slug}` }; const { type, props } = await (await macro.find(slug)).tabs.overview(day ? { known: day } : {}); return { asked: props.times?.times.asked, text: textOf(draw(type, { ...props, study: ready(here.study), releases: FAILED, links: ready({ links: [] }), countries: ready(null) })) } }
  const jobs = await drawn('qa-jobs'), prices = await drawn('qa-prices'), past = await drawn('qa-jobs', '2026-12-01')
  assert.deepEqual(jobs.asked, ['macro', 'macro:qa-jobs'])
  for (const { text } of [jobs, prices]) assert.match(text, /Falls of 20% or more Qa Prices, in US dollars, high to low, .* Change by period .*Years of inflation above 5%, Qa Land/)
  // What is an inflation has none beside it, and any other figure has.
  assert.match(jobs.text, /Inflation a year/)
  assert.match(jobs.text, /To Oct 2026 /)
  assert.doesNotMatch(prices.text, /Inflation a year|inflation to/)
  assert.equal(past.asked, undefined)
  assert.doesNotMatch(past.text, /Falls of 20% or more|Change by period/)
  // A backend that does not know the question: both say what they will show.
  known = false
  try { assert.match((await drawn('qa-jobs')).text, /Falls of 20% or more Being built .*Change by period Being built/) } finally { known = true }
})

test('the days that come after the page are offered when they come', async () => {
  const offered = (choices) => Object.values(choices).map(([{ options }]) => [...options.map(({ value }) => value)])
  const { choices, later } = await contentOf({ days: Promise.resolve(['2026-12-08']) })
  assert.deepEqual(offered(choices), [['today'], ['today']])
  assert.deepEqual(offered(await later), [['today', '2026-12-08'], ['today', '2026-12-08']])
  const whole = await contentOf({})
  assert.deepEqual([whole.later, whole.awaited], [undefined, undefined])
  // Until then the band keeps their place, on each tab that has them.
  assert.deepEqual(offered((await contentOf({ days: Promise.resolve([]) })).awaited), [['today'], ['today']])
})

test('figures on their way have the room of a usual line, and one that came has its own', async () => {
  const drawn = (more) => draw(InstrumentBand, { identity: { kind: 'macro', name: 'Qa', code: null, line: 'Indicator', value: null, change: null, follows: { param: 'known', label: 'As of', options: [{ value: 'today', label: 'Today' }], days: true }, ...more }, basePath: '/economy/qa' }), rooms = (html) => (html.split('data-instrument-line')[1].match(/InstrumentBand\.room/g) ?? []).length
  // Ten words after the one that is known, and the day.
  assert.deepEqual([rooms(drawn({ late: true })), rooms(drawn({}))], [11, 0])
  assert.match(textOf(drawn({ late: true })), /Indicator/)
})

test('releases that are still coming leave their tab unsure', async () => {
  const coming = Promise.resolve(true), { unsure, tabs } = await contentOf({ tab: coming })
  assert.equal(unsure.releases, coming)
  assert.ok(tabs.releases)
  assert.deepEqual(Object.keys((await contentOf({ tab: false })).tabs), ['overview'])
})

test('a row of tabs that waits for its second one keeps its place, unread, and a page that can only have one has no row', () => {
  const Offered = load('components/instruments/OfferedChoices.tsx').default, Tabs = load('components/instruments/InstrumentTabs.tsx').default
  const TABS = [{ key: 'overview', label: 'Overview', path: '' }, { key: 'expected', label: 'Forecasts', path: '/expected' }, { key: 'releases', label: 'Releases', path: '/releases' }], coming = new Promise(() => {})
  const row = (tabs, unsure) => draw(Offered, { choices: {}, tabs, unsure, basePath: '/economy/qa', children: React.createElement(Tabs, { kind: 'macro', name: 'Qa', basePath: '/economy/qa' }) })
  assert.match(row(TABS, { expected: coming, releases: coming }), /^<div class="InstrumentBand\.tabsPlace" aria-hidden="true">.*Overview/)
  assert.doesNotMatch(row(TABS, { expected: coming, releases: coming }), /Forecasts|Releases/)
  assert.equal(row(TABS.slice(0, 1), {}), '')
  // With two that are sure, the row is there and the third joins it.
  assert.doesNotMatch(row(TABS, { releases: coming }), /tabsPlace|Releases/)
})

test('the band says no figure of today on a past day, and has room for the ones to come', async () => {
  const { identity } = await contentOf({})
  assert.match(bandOf(identity, ''), /Nov 2026/)
  for (const at of ['known=2026-12-08', 'known=2026-12-01']) assert.doesNotMatch(bandOf(identity, at), /%|Nov 2026/)
  // Its figures were too slow for the band: the tab tells it when they come.
  address = ''
  assert.match(draw(InstrumentBand, { identity: (await contentOf({ study: null, late: true })).identity, basePath: '/economy/qa' }), /InstrumentBand\.room/)
})

test('the lower pane has no figure in a month its reading lacks', () => {
  const { LowerPane, MainPane } = load('components/instruments/StudyPanes.tsx'), { view } = read.readIndicatorStudy(answer('qa-gap', 'study'), 'macro:qa-gap'), [measure] = view.measures
  const time = (month) => Date.parse(`${month}-01T00:00:00Z`), line = view.series[0].points.map((point) => ({ ...point, time: time(point.date) }))
  const at = (month) => ({ width: 900, height: 200, from: line[0].time, to: line.at(-1).time, reading: { date: month, time: time(month) }, measure, onRead() {}, onLeave() {} })
  assert.match(draw(LowerPane, at('2026-09')), /<circle/)
  assert.doesNotMatch(draw(LowerPane, at('2026-10')), /<circle/)
  const tip = (month) => textOf(draw(MainPane, { ...at(month), view: { ...view, gaps: [] }, lines: [line], marks: [], mark: null, log: false }))
  assert.match(tip('2026-09'), /Last 3 months/)
  assert.doesNotMatch(tip('2026-10'), /Last 3 months/)
})

test('an indicator the backend does not know has no page, and one it knows is not being built', async () => {
  found = null
  for (const slug of ['us-inflation', 'euro-area-inflation']) assert.equal(await macro.find(slug), null, slug)
  // One in the search list without a figure held of it has its page, with its name and no figure.
  listed = { name: 'Qa Land jobs', code: null, line: 'Indicator' }
  const waiting = await macro.find('qa-jobs')
  listed = null
  assert.deepEqual([waiting.identity.name, waiting.identity.value, Object.keys(waiting.tabs), waiting.description], ['Qa Land jobs', null, ['overview'], 'Qa Land jobs: this page is being built.'])
  const html = renderToStaticMarkup(await waiting.tabs.overview({}))
  assert.equal(html.split('data-being-built="true"').length - 1, 6)
  // The title of the falls says from what size they are counted.
  assert.doesNotMatch(textOf(html).replace('Falls of 20% or more', ''), /\d/)
  const { identity, mark } = await contentOf()
  assert.equal(identity.name, here.name)
  assert.equal(mark, undefined)
})

test('the page of the euro area says that its countries are being built, and no other does', async () => {
  const PLACE = /Unemployment rate by country Being built The unemployment rate of each country of the euro area/
  const pageOf = async (slug) => { found = { ...here, id: `macro:${slug}` }; const { type, props } = await (await macro.find(slug)).tabs.overview({}); return textOf(draw(type, { ...props, tab: false, study: ready(here.study), releases: FAILED, links: ready({ links: [] }), countries: ready(null) })) }
  assert.match(await pageOf('euro-area-unemployment'), PLACE)
  for (const slug of ['us-unemployment', 'euro-area-inflation']) assert.doesNotMatch(await pageOf(slug), /Being built/, slug)
  // Before it has figures too, after the blocks of every indicator.
  found = null; listed = { name: 'Euro area unemployment', code: null, line: 'Indicator' }
  const waiting = await macro.find('euro-area-unemployment'), html = renderToStaticMarkup(await waiting.tabs.overview({}))
  listed = null
  assert.match(textOf(html), PLACE)
  assert.equal(html.split('data-being-built="true"').length - 1, 7)
})

test('the countries stand side by side in one month, the whole among them, each with the way to its page', () => {
  const html = draw(Overview, from('qa-union', { tab: true, links: ready({ links: [] }) })), text = textOf(html), table = /<table[^>]*aria-label="Unemployment rate by country"[^]*?<\/table>/.exec(html)[0]
  assert.deepEqual(headings(html), ['Unemployment rate', 'Next release', 'Latest releases', 'Unemployment rate by country', 'Unemployment rate over time'])
  assert.match(text, /Rate, Sep 2026.*Change, Aug to Sep 2026.*Newest figure/)
  const { countries } = from('qa-union', {}), over = draw(Overview, from('qa-union', { tab: true, countries: ready({ ...countries.settled.data, month: '2026-01', before: '2025-12' }) }))
  assert.match(textOf(over), /Change, Dec 2025 to Jan 2026/)
  const names = [...table.matchAll(/<th scope="row"[^>]*>(.*?)<\/th>/g)].map((match) => textOf(match[1]).trim())
  assert.deepEqual([...names].sort(), ['Croatia', 'Estonia', 'Latvia', 'Qa North', 'Qa South', 'Qa union'])
  const values = [...table.matchAll(/data-lead="true"([^]*?)<\/td>/g)].flatMap((match) => [.../(\d+\.\d)%/.exec(textOf(match[1])) ?? []].slice(1).map(Number))
  assert.equal(values.length, 5)
  assert.deepEqual(values, [...values].sort((a, b) => b - a), 'the highest first')
  assert.equal(names.at(-1), 'Latvia', 'one that ended is last, with its own month')
  assert.match(textOf(table), /Latvia .*Ended .*\d% May 2024/)
  assert.equal(table.match(/data-bar/g).length, 5, 'no bar where there is no figure')
  assert.match(table, /<strong[^>]*>Qa union<\/strong>/)
  assert.deepEqual([...table.matchAll(/href="([^"]*)"/g)].map((match) => match[1]).sort(), ['/countries/qa-north', '/countries/qa-south'])
  assert.match(textOf(table), /% Nov 2026 Early estimate/)
  assert.doesNotMatch(text, /Being built/)
})

test('an early rate says so where it is ranked, and one that ended is never the country drawn first', () => {
  const { countries } = from('qa-union'), data = countries.settled.data, shown = (change, more = {}) => draw(Overview, from('qa-union', { countries: ready({ ...data, ...more, rows: data.rows.map((row) => ({ ...row, ...change(row) })) }) }))
  const early = shown((row) => (row.key === 'QN' ? { early: true } : {}))
  assert.equal(early.match(/data-lead="true"[^]*?<\/td>/g).filter((cell) => /Early estimate/.test(cell)).length, 1)
  // Its last figure is the highest of all.
  const drawn = shown((row) => (row.stopped ? { newest: { ...row.newest, value: 40 } } : {}))
  assert.match(drawn, /aria-label="Unemployment rate, Croatia and Qa union"/)
  // All of one month: its own newest is said only where one is early.
  const all = (one) => textOf(draw(Overview, from('qa-union', { countries: ready({ ...data, rows: data.rows.filter((row) => !row.stopped).map((row) => ({ ...row, newest: { value: row.value, of: data.month, early: one && row.key === 'QN' } })) }) })))
  assert.match(all(true), /Newest figure/)
  assert.doesNotMatch(all(false), /Newest figure/)
})

test('a line that has no figure in the last month is read with its own month', () => {
  const { countries } = from('qa-union')
  const html = draw(Overview, from('qa-union', { countries: ready({ ...countries.settled.data, rows: countries.settled.data.rows.filter((row) => row.whole || row.key === 'QN') }) }))
  assert.match(html, /aria-valuetext="Nov 2026: Qa North \d+\.\d%, Qa union \d+\.\d% \(Oct 2026\)"/)
})

test('an indicator without countries keeps no place for them, and one that will have them does', () => {
  const none = ready(null), drawn = (countries, waits) => draw(Overview, from('qa-prices', { countries, ...(waits ? { waits: { title: 'Qa by country', place: 'the place' } } : {}) }))
  for (const countries of [none, COMING, FAILED]) assert.doesNotMatch(textOf(drawn(countries)), /by country|Countries/)
  assert.match(drawn(none, true), /the place/)
  for (const countries of [COMING, FAILED]) assert.ok(headings(drawn(countries, true)).includes('Qa by country'))
  assert.match(textOf(drawn(FAILED, true)), /didn’t load/)
})
