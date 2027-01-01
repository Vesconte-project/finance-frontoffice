import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentTimesFixture } from '../e2e/fixtures/instrument-times.mjs'

/* The falls of 20% or more and the returns by period, drawn as the site draws them from the answers of the stub. */

const packages = createRequire(import.meta.url), loaded = new Map(), settled = (value) => ({ settled: value })
const STANDINS = {
  'server-only': {},
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  '@/components/charts/ChartContainer': { default: ({ children }) => children({ width: 900, height: 320 }) },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, children }) => React.createElement('a', { href }, children) },
  'next/navigation': { usePathname: () => '/x', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams() },
}
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null, standin = STANDINS[name] ?? (base && STANDINS[`@/${base}`])
    if (standin) return { __esModule: true, ...standin }
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : `${path.basename(base, '.module.css')}.${String(key)}`) })
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } }, console, Intl, URL, URLSearchParams, structuredClone, setTimeout, clearTimeout }, { filename: file })
  return exports
}

const { FallsBlock, ReturnsBlock } = load('components/instruments/times/TimesBlocks.tsx'), { readTimes } = load('lib/instruments/times-reader.ts')
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
const answer = (id, change = () => {}) => { const { body } = structuredClone(instrumentTimesFixture(`/v1/instruments/${id}/times`)); change(body); return { state: 'ready', data: readTimes(body, id, body.instrument.kind) } }
const draw = (Block, came, more = {}) => renderToStaticMarkup(React.createElement(Block, { name: 'Qa', page: '/x', times: settled(came), here: came, waiting: 'It will be here', ...more }))
const rowsOf = (html) => [...html.matchAll(/<div[^>]*role="row"[^>]*>([^]*?)(?=<div[^>]*role="row"|$)/g)].map(([, row]) => textOf(row))

test('an index of shares has every fall of its own, the newest first, under its line below the last high', () => {
  const html = draw(FallsBlock, answer('index:qa-prices')), text = textOf(html)
  assert.match(text, /Below the last high, price only, in US dollars 12 falls since 1928/)
  assert.match(html, /role="slider"/)
  assert.match(text, /2022 Jan 2022 to Oct 2022 −25% 9 months down, 14 back Old high again Dec 2023/)
  assert.ok(text.indexOf('Jan 2022 to Oct 2022') < text.indexOf('Sep 1929 to Jun 1932'), 'the oldest is last')
  // On a phone five are shown at first, and the button says how many there are.
  assert.match(text, /Show all 12/)
  assert.match(textOf(draw(FallsBlock, answer('index:qa-paid'))), /9 months down Not yet back/)
})

test('beside the falls of shares stands what the instrument did, and one row for what it did not live through', () => {
  const html = draw(FallsBlock, answer('crypto:qa-bit')), text = textOf(html)
  assert.match(text, /Prices in 2 of 7 falls since 1970/)
  assert.match(text, /−25%.*−57%/); assert.match(text, /−31%.*−44%/)
  assert.match(text.replaceAll(' ,', ','), /5 earlier falls 1973 to 2009 No price before Sep 2014: not through 1973–74, 1987, 1990, 2000–02 or 2007–09/)
  assert.doesNotMatch(text, /Show all/)
  // Both bars of a row are on one scale: the deepest of all takes the most room.
  const longs = [...html.matchAll(/--long:([\d.]+)/g)].map(([, long]) => Number(long))
  assert.ok(longs.length >= 4 && Math.abs(longs[1] / longs[0] - 57.3 / 24.6) < 0.05, String(longs))
  // One that rose while shares fell has the colour of a gain, and nothing to come back from.
  const oil = draw(FallsBlock, answer('commodity:qa-oil'))
  assert.match(textOf(oil), /\+22%/); assert.match(textOf(oil), /Was not below it/)
  // Points have no colour.
  assert.doesNotMatch(draw(FallsBlock, answer('yields:qa-land')), /data-bar="(up|down)"/)
  assert.match(draw(FallsBlock, answer('commodity:qa-oil')), /data-bar="up"/)
})

test('1, 3 and 10 years stand with the whole history, then the years of high inflation, on one scale', () => {
  const html = draw(ReturnsBlock, answer('index:qa-prices')), rows = rowsOf(html)
  assert.match(textOf(html), /With dividends, in US dollars/)
  const at = (start) => rows.findIndex((row) => row.startsWith(start))
  assert.ok(at('1 year') > 0 && at('1 year') < at('3 years') && at('3 years') < at('10 years') && at('10 years') < at('Since 1928') && at('Since 1928') < at('2022') && at('1973–82') > 0, rows.join('\n'))
  assert.match(textOf(html), /To Nov 2026/); assert.match(textOf(html), /Years of US inflation above 5%/)
  const longs = [...html.matchAll(/--from:[\d.]+;--long:([\d.]+)"/g)].map(([, long]) => Number(long))
  // The best and the worst of all rows, both groups of them, fill the width between them.
  assert.ok(Math.abs(longs[1] - 12.6 / (12.6 + 23.8)) < 0.001 && Math.abs(longs[0] - 9.4 / (12.6 + 23.8)) < 0.001, String(longs))
  const young = textOf(draw(ReturnsBlock, answer('crypto:qa-young')))
  assert.match(young, /10 years Inflation 3\.2% [^%]*History too short/)
  assert.match(young, /5 earlier times 1941 to 1990 No price before Mar 2021/)
})

test('what is no return is not called one, and a price that joins contracts says so', () => {
  assert.match(textOf(draw(ReturnsBlock, answer('currency:qa-mark'), { title: 'Change by period' })), /without interest, before inflation/)
  const points = draw(ReturnsBlock, answer('yields:qa-land'), { title: 'Change by period' })
  assert.match(textOf(points), /Change in points.*At the end.*Highest/)
  assert.doesNotMatch(textOf(points), /returns?\b|Deepest fall/i)
  assert.doesNotMatch(points, /data-bar="(up|down)"/)
  for (const Block of [FallsBlock, ReturnsBlock]) assert.match(textOf(draw(Block, answer('commodity:qa-oil'))), /The line joins one contract to the next\./)
  // A row that dividends do not reach says so, and the others do not.
  const mixed = textOf(draw(ReturnsBlock, answer('index:qa-prices', ({ periods }) => { periods.runs.at(-1).basis = 'without_dividends' })))
  assert.equal(mixed.match(/price only/g).length, 1)
  assert.match(mixed, /1941–43 price only/)
})

test('a fund that stands in for an index is named, with its money and what the currency does to it', () => {
  const fund = () => answer('country:qa-north', (body) => { body.falls.list.index = { id: 'QAFLC', kind: 'fund', name: 'Qa Land ETF' }; body.falls.list.currency = body.currency = 'USD' })
  const own = textOf(draw(FallsBlock, fund()))
  assert.match(own, /^Qa Land ETF, below the last high, price only, in US dollars/)
  assert.match(own, /A fund priced in US dollars: its falls include the change of the currency\.$/)
  const back = textOf(draw(ReturnsBlock, fund()))
  assert.match(back, /^Qa Land ETF, price only, in US dollars/); assert.match(back, /its returns include the change of the currency\.$/)
  // An index in the money of its country needs no such word.
  for (const Block of [FallsBlock, ReturnsBlock]) assert.doesNotMatch(textOf(draw(Block, answer('country:qa-north'))), /change of the currency/)
  const beside = textOf(draw(FallsBlock, answer('yields:qa-land', ({ falls }) => { falls.list.key = 'country:qa'; falls.list.index = { id: 'QAFLC', kind: 'fund', name: 'Qa Land ETF' } })))
  assert.match(beside, /^Qa Land ETF, in US dollars, high to low/)
})

test('what is missing says why in its place, and a backend that does not know the question leaves the place waiting', () => {
  const none = answer('country:qa-north', ({ falls, periods }) => { Object.assign(falls, { missing: 'no_index', list: null, rows: [], below: null }); Object.assign(periods, { missing: 'no_value', measure: null, today: [], runs: [], inflation: null }) })
  for (const Block of [FallsBlock, ReturnsBlock]) {
    assert.match(textOf(draw(Block, none)), /No main share index/)
    assert.match(draw(Block, { state: 'ready', data: null }), /It will be here/)
    assert.match(textOf(draw(Block, { state: 'failed' })), /didn.t load/)
  }
  const unpriced = textOf(draw(ReturnsBlock, answer('QAFLC', ({ periods }) => { Object.assign(periods, { inflation: null, moneyInflation: null, noInflation: 'no_inflation', runs: [], before: null }); for (const row of periods.today) Object.assign(row, { change: null, inflation: null, why: 'no_inflation' }) })))
  assert.match(unpriced, /No inflation figure .*No inflation figures to compare\./)
  assert.doesNotMatch(unpriced, /Years of|Inflation a year/)
})

test('the inflation of the money is named beside the years of another place, and stands alone where the place has none', () => {
  const other = (change) => textOf(draw(ReturnsBlock, answer('crypto:qa-bit', ({ periods }) => { Object.assign(periods.inflation, { key: 'DE', name: 'Germany' }); for (const row of periods.runs) row.inflationBetween = 1.7; change?.(periods) })))
  assert.match(other(), /US inflation a year/); assert.match(other(), /Years of inflation above 5%, Germany/); assert.match(other(), /US inflation 1\.7%/)
  const alone = other((periods) => Object.assign(periods, { inflation: null, noInflation: 'no_inflation', runs: [], before: null }))
  assert.match(alone, /US inflation a year.*No inflation figures for its own country\./); assert.doesNotMatch(alone, /Years of/)
})

test('one that comes late is drawn in the room that was kept for it', () => {
  const came = answer('crypto:qa-bit')
  assert.match(draw(FallsBlock, came, { here: null }), /class="InPlaceOf\.place"[^>]*><div class="Times\.fallsRoom Times\.six">/)
  assert.doesNotMatch(draw(FallsBlock, came), /InPlaceOf/)
})

test('a level has where it ended and the highest it was, each under its own name and of its own row', () => {
  const html = draw(ReturnsBlock, answer('yields:qa-land'), { title: 'Change by period' }), rows = rowsOf(html), of = (name) => rows.find((row) => row.startsWith(name)) ?? assert.fail(name)
  assert.match(textOf(html), /At the end Highest/)
  assert.match(of('1 year'), /At the end 4\.12% Highest 4\.61%/)
  assert.match(of('10 years'), /At the end 4\.12% Highest 5\.02%/)
  assert.match(of('2022'), /At the end 3\.88% Highest 4\.25%/)
  assert.match(of('1973–82'), /At the end 10\.36% Highest 15\.32%/)
})

test('a rise and a fall go to the two sides of one line of zero, each as long as its figure says', () => {
  const barsOf = (html) => [...html.matchAll(/<span role="cell"([^>]*)><i><\/i><b>([^<]+)</g)].map(([, at, figure]) => ({ column: at.includes('data-bar="shares"') ? 'shares' : 'own', figure: Number(figure.replace('−', '-').replace(/[^\d.-]/g, '')), from: Number(at.match(/--from:([\d.]+)/)[1]), long: Number(at.match(/--long:([\d.]+)/)[1]), side: at.match(/data-side="(\w+)"/)?.[1] ?? 'right', sided: at.includes('data-two-sided') }))
  for (const [id, oneScale] of [['central-bank:qa-reserve', false], ['yields:qa-land', false], ['commodity:qa-oil', true]]) {
    const html = draw(FallsBlock, answer(id)), zero = Number(html.match(/--zero:([\d.]+)/)[1]), bars = barsOf(html), own = bars.filter(({ column }) => column === 'own'), shares = bars.filter(({ column }) => column === 'shares')
    assert.ok(own.some(({ figure }) => figure > 0) && own.some(({ figure }) => figure < 0), id)
    assert.ok(zero > 0 && zero < 1, `${id} ${zero}`)
    for (const { figure, from, long, side, sided } of own) {
      assert.ok(sided, id)
      assert.equal(side, figure < 0 ? 'left' : 'right', `${id} ${figure}`)
      assert.ok(Math.abs((figure < 0 ? from + long : from) - zero) < 1e-6 && from >= -1e-6 && from + long <= 1 + 1e-6, `${id} ${figure} ${from} ${long}`)
    }
    // One point, or one percent, has one length in its column, and in percent the same in the column of shares.
    const each = (of) => of.filter(({ figure }) => Math.abs(figure) >= (oneScale ? 3 : 0.5)).map(({ figure, long }) => long / Math.abs(figure)), near = (all) => Math.max(...all) / Math.min(...all)
    assert.ok(near(each(own)) < 1.2, `${id} ${each(own)}`)
    for (const { sided, from } of shares) assert.ok(!sided && from === 0, id)
    assert.equal(html.includes('data-one-scale'), oneScale, id)
    if (oneScale) assert.ok(near(each(bars)) < 1.2, `${id} ${each(bars)}`)
  }
  // Nothing but falls needs no other side.
  assert.doesNotMatch(draw(FallsBlock, answer('crypto:qa-bit')), /data-two-sided|data-one-scale/)
})

test('a fall before inflation says so beside a return after it, in the heading and on a phone', () => {
  const html = draw(ReturnsBlock, answer('crypto:qa-bit'))
  assert.equal(textOf(html).match(/Deepest fall, before inflation/g).length, 1)
  assert.match(html, /role="columnheader">Deepest fall, before inflation</)
  assert.match(textOf(draw(ReturnsBlock, answer('currency:qa-mark'), { title: 'Change by period' })), /Deepest fall To Dec 2026, inflation to Nov 2026/)
})

test('only a month is what it was back in', () => {
  const html = draw(FallsBlock, answer('commodity:qa-oil', ({ falls }) => { Object.assign(falls.rows[1].own, { back: null, monthsBack: null, why: 'not_back' }); Object.assign(falls.rows[2].own, { back: null, monthsBack: null, why: 'counted_in_two_ways' }) })), rows = rowsOf(html)
  assert.ok(!rows.some((row) => /Back (Was|Not|Counted)/.test(row)), rows.join('\n'))
  assert.ok(rows.some((row) => /Was not below it$/.test(row)) && rows.some((row) => /Not yet back$/.test(row)) && rows.some((row) => /Counted in another way$/.test(row)) && rows.some((row) => /Back [A-Z][a-z]{2} \d{4} /.test(row)), rows.join('\n'))
})

test('a change that is written as zero has no colour', () => {
  const bars = (change) => [...draw(FallsBlock, answer('commodity:qa-oil', ({ falls }) => { for (const { own } of falls.rows) if (own) own.change = change })).matchAll(/data-bar="(up|down|neutral)"/g)].map(([, side]) => side)
  assert.ok(bars(-0.4).includes('down') && bars(0.4).includes('up'))
  assert.ok(!bars(0.04).includes('up') && !bars(-0.04).includes('down') && bars(-0.04).includes('neutral'))
})

test('a page whose prices may not be shown says so once, and both blocks leave it', () => {
  const refused = { state: 'refused' }
  for (const Block of [FallsBlock, ReturnsBlock]) {
    assert.equal(draw(Block, refused, { first: settled(refused), chapter: 'falls' }), '')
    assert.notEqual(draw(Block, refused, { first: settled({ state: 'ready', data: {} }) }), '')
  }
})

test('the country of its money is the one whose inflation it is read beside', () => {
  for (const id of ['country:qa-north', 'index:qa-paid']) {
    const text = textOf(draw(ReturnsBlock, answer(id)))
    assert.match(text, /Years of inflation above 5%, Qa North/); assert.doesNotMatch(text, /US inflation/)
  }
})

test('a share stands beside the falls of the home of its company, in its own money, and says since when it has prices', () => {
  const listing = (id, change = () => {}) => { const { body } = structuredClone(instrumentTimesFixture(`/v1/instruments/${id}/times`)); change(body); return { state: 'ready', data: readTimes(body, id, 'listing') } }
  const own = textOf(draw(FallsBlock, listing('QAS'), { name: 'QAS' }))
  assert.match(own, /^Qa Prices, high to low, and QAS, with dividends, over the same dates, in US dollars Prices in 5 of 7 falls since 1970/)
  assert.match(own, /2 earlier falls 1973 to 1987 No price before Jun 1988: not through 1973–74 or 1987/)
  const abroad = textOf(draw(FallsBlock, listing('QAK'), { name: 'QAK' }))
  assert.match(abroad, /^Qa Paid, in euros, high to low, and QAK, with dividends, in South Korean won,/)
  assert.match(abroad, /6 earlier falls 1973 to 2020 No price before Mar 2021/)
  const back = textOf(draw(ReturnsBlock, listing('QAS')))
  assert.match(back, /^With dividends, in US dollars/); assert.match(back, /Return a year, after inflation/); assert.match(back, /Since 1988/)
  // Nobody has said what it is: its page is a company's all the same. What is no listing is another answer.
  for (const kind of ['unclassified', 'fund']) assert.equal(listing('QAS', ({ instrument }) => { instrument.kind = kind }).data.kind, 'company')
  assert.throws(() => listing('QAS', ({ instrument }) => { instrument.kind = 'index' }))
  // A page that is a fund's own does not take it.
  assert.throws(() => readTimes({ ...instrumentTimesFixture('/v1/instruments/QAS/times').body, instrument: { id: 'QAS', kind: 'unclassified', name: 'Qa' } }, 'QAS', 'fund'))
})

test('on a page of chapters each block has its own, with the background that the page alternates, and what stops both is said once', () => {
  const came = answer('QAS')
  assert.match(draw(ReturnsBlock, came, { chapter: 'returns', band: true }), /id="returns"[^>]*data-band="true"/)
  assert.doesNotMatch(draw(FallsBlock, came, { chapter: 'falls' }), /data-band/)
  for (const state of [{ state: 'refused' }, { state: 'limit', wait: 'in about 5 minutes', signedIn: true }]) {
    assert.match(draw(FallsBlock, state, { chapter: 'falls' }), /id="falls"/)
    assert.equal(draw(ReturnsBlock, state, { chapter: 'returns', first: settled(state) }), '')
  }
})
