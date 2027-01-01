import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { instrumentBreaksFixture } from '../e2e/fixtures/instrument-breaks.mjs'
import { instrumentCountriesFixture } from '../e2e/fixtures/instrument-countries.mjs'

/* Figures counted in another way, as every kind of page draws them: a line that stops and starts again, one sentence, and no figure across it. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** The rows of the table that was drawn last, which a page builds once it is opened. */
let table = []
const STANDINS = {
  react: { ...React, use: (promise) => (promise && 'settled' in promise ? promise.settled : React.use(promise)) },
  'server-only': {},
  '@/components/charts/ChartContainer': { default: ({ children }) => children({ width: 900, height: 320 }) },
  '@/components/charts/ChartTable': { default: ({ rows }) => { table = rows(); return null } },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  // A block comes with the code of its tab: here it is in hand by the time a page is drawn.
  'next/dynamic': { default: (fetch) => { const box = {}; void fetch().then((Block) => { box.Block = Block }); return (props) => React.createElement(box.Block, props) } },
  'next/navigation': { usePathname: () => '/', useRouter: () => ({ refresh() {} }), useSearchParams: () => new URLSearchParams(address) },
}
let address = ''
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

const ready = (data) => ({ settled: { state: 'ready', data } }), html = (Part, props) => renderToStaticMarkup(React.createElement(Part, props))
const textOf = (markup) => markup.replace(/<[^>]*>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ')
const sent = (at, query = '') => structuredClone(instrumentBreaksFixture(`/v1/instruments/${at}`, new URLSearchParams(query)).body)
const marks = (markup) => markup.match(/data-apart=""/g)?.length ?? 0
/** The pieces of each line of a chart. */
const pieces = (markup, name) => [...markup.matchAll(new RegExp(`<path[^>]*class="${name}"[^>]*>`, 'g'))].map(([path]) => /d="([^"]*)"/.exec(path)[1].split('M').length - 1)
const SeriesChart = load('components/charts/SeriesChart.tsx').default, Hero = load('components/instruments/InstrumentHero.tsx').default
const PERCENT = { kind: 'percent', decimals: 1 }, year = (first, last, step = 1) => Array.from({ length: last - first + 1 }, (_, at) => ({ date: String(first + at), value: 10 + at * step }))
const series = (key, breaks, points = year(2000, 2025)) => ({ key, label: key, points, ...(breaks ? { breaks } : {}) })
const chart = (list, props = {}) => html(SeriesChart, { ariaLabel: 'Two lines', unit: PERCENT, series: list, ...props })
const hero = (view) => html(Hero, { id: 'study', label: 'Rate', view: { unit: PERCENT, measures: [], ranges: [{ key: 'All', from: '2000', changes: [] }], ...view }, level: true })

test('missing stretches of one line for one reason are said together, days apart from each other by more than the comma in a date', () => {
  const missing = (dates, gaps) => textOf(/<ul[^>]*aria-label="Missing dates".*?<\/ul>/.exec(chart([series('Rate', null, dates.map((date, at) => ({ date, value: 10 + at })))], { headline: 'none', gaps: gaps.map(([from, to]) => ({ from, to, reason: 'No trading' })) }))[0]).trim()
  assert.equal(missing(['2020-12-02', '2020-12-07', '2021-03-01', '2021-03-03'], [['2020-12-03', '2020-12-04'], ['2021-03-02', '2021-03-02']]), 'Dec 3, 2020 to Dec 4, 2020; Mar 2, 2021: no trading')
  assert.equal(missing(['2019', '2021', '2023'], [['2020', '2020'], ['2022', '2022']]), '2020, 2022: no trading')
})

test('the line over columns stops at a new way of its own, and the columns do not', () => {
  const Columns = load('components/charts/Columns.tsx').default, items = Array.from({ length: 10 }, (_, at) => ({ key: `${at}`, label: `${2010 + at}`, values: [30 + at], line: 10 + at }))
  const draw = (change = {}, at = 6) => html(Columns, { ariaLabel: 'Stocks', unit: PERCENT, series: ['World'], items: items.map((item, place) => (place === at ? { ...item, ...change } : item)), lineLabel: 'World without one' })
  const paths = (markup) => markup.match(/<path[^>]*class="Columns\.over"/g).length, bars = (markup) => [...markup.matchAll(/<rect x="([^"]*)"/g)].map(([, x]) => x).join()
  const plain = draw(), own = draw({ lineApart: 'counted in another way' }), both = draw({ apart: 'counted in another way' })
  assert.deepEqual([plain, own, both].map((one) => [paths(one), marks(one)]), [[1, 0], [2, 1], [2, 1]])
  assert.deepEqual([bars(own) === bars(plain), bars(both) === bars(plain)], [true, false])
  // The mark stands between the year before and its own, and the table says the same word as the reading.
  const line = (markup) => Number(/<line x1="([^"]*)"[^>]*data-apart=""/.exec(markup)[1]), centre = (markup, at) => { const [, x, wide] = [...markup.matchAll(/<rect x="([^"]*)" width="([^"]*)"/g)][at]; return Number(x) + Number(wide) / 2 }
  assert.ok(Math.abs(line(own) - (centre(own, 5) + centre(own, 6)) / 2) < 0.01)
  draw({ lineApart: 'counted in another way' })
  assert.deepEqual(table.slice(5, 7).map(({ cells }) => cells.at(-1)), ['15.0%', '16.0%, counted in another way'])
  // The last year alone on its side is a dot, and no year without a figure joins the two sides.
  assert.match(draw({ lineApart: 'counted in another way' }, 9), /aria-valuetext="2019: World 39\.0%, World without one, counted in another way 19\.0%"/)
  assert.equal(draw({ lineApart: 'counted in another way' }, 9).match(/<circle[^>]*class="Columns\.alone"/g).length, 1)
  assert.equal(paths(draw({ line: null, lineMissing: 'Not known', lineApart: 'counted in another way' })), 2)
})

test('two lines on one chart each stop at their own period, and neither is a gap', () => {
  const two = chart([series('Shops', ['2010']), series('Market', ['2018'])])
  // Each piece is a path of its own.
  assert.deepEqual([pieces(two, 'SeriesChart.line'), marks(two)], [[1, 1, 1, 1], 2])
  assert.match(textOf(two), /Shops: counted in another way since 2010\. Market: counted in another way since 2018\./)
  assert.doesNotMatch(two, /data-series-gap|Missing dates|Not published/)
  // Alone it needs no name, and the same period of two lines is one mark.
  assert.match(textOf(chart([series('Shops', ['2010'])])), /Counted in another way since 2010\./)
  assert.equal(marks(chart([series('Shops', ['2010']), series('Market', ['2010'])])), 1)
})

test('a chart without another way of counting has no word and no mark of it', () => {
  for (const drawn of [chart([series('Shops')]), chart([series('Shops', [])]), chart([series('Shops', ['2000'])]), hero({ series: [series('Shops')] })]) {
    assert.equal(marks(drawn), 0)
    assert.doesNotMatch(drawn, /another way/i)
  }
})

test('only a period that the range shows is said', () => {
  const ranges = [{ key: '5Y', from: '2020', changes: [] }, { key: 'All', from: '2000', changes: [] }], over = (defaultRange) => chart([series('Shops', ['2010'])], { ranges, defaultRange })
  assert.deepEqual([marks(over('5Y')), marks(over('All'))], [0, 1])
  assert.doesNotMatch(over('5Y'), /another way/i)
})

test('a line that ended with its way of counting is drawn up to it, and rests on its last figure', () => {
  const ended = chart([series('Shops', ['2026'])])
  assert.deepEqual([pieces(ended, 'SeriesChart.line'), marks(ended)], [[1], 1])
  assert.match(ended, /aria-valuetext="[^"]*2025: 35/)
})

test('the first chapter stops its line and that of the reading under it, and says each', () => {
  const drawn = hero({ series: [series('Rate', ['2012'])], measures: [{ key: 'left', label: 'After inflation', name: 'Rate after inflation', unit: PERCENT, points: year(2000, 2025), breaks: ['2019'] }] }), text = textOf(drawn)
  assert.equal(marks(drawn), 2)
  const cuts = [...drawn.matchAll(/<path d="([^"]*)" class="InstrumentHero\.line"( data-line="under")?/g)].map(([, d, under]) => [under ? 'under' : 'over', d.split('M').length - 1])
  assert.deepEqual(Object.entries(Object.groupBy(cuts, ([where]) => where)).map(([where, all]) => [where, all.reduce((sum, [, count]) => sum + count, 0)]).sort(), [['over', 2], ['under', 2]])
  assert.match(text, /Counted in another way since 2012\. After inflation: counted in another way since 2019\./)
  // Without a place it has no usual range and no dot among the others.
  assert.doesNotMatch(drawn, /InstrumentHero\.usual"|--now/)
})

const { MainPane, LowerPane } = load('components/instruments/StudyPanes.tsx'), { timed, timeOf } = load('lib/instruments/series.ts')
const pane = (from, to, reading = null) => ({ width: 900, height: 200, from: timeOf(from), to: timeOf(to), reading, onRead() {}, onLeave() {} })
const DAY = 86_400_000, dayOf = (time) => new Date(time).toISOString().slice(0, 10)

test('the shade under a line stops and starts again with it', () => {
  const shaded = (breaks) => { const one = series('Rate', breaks); return html(MainPane, { ...pane('2000', '2025'), view: { series: [one], unit: PERCENT }, lines: [timed(one.points, -Infinity)], marks: [], mark: null, log: false }).match(/<path d="([^"]*)" fill="url/)[1].match(/Z/g).length }
  assert.deepEqual([shaded(), shaded(['2012'])], [1, 2])
})

test('a reading under the chart is drawn up to the eve of the new way, however close its days are', () => {
  // One a week, and each day of the last week before it: evened as one line, those days would go.
  const since = timeOf('2025-07-07'), points = [...Array.from({ length: 26 }, (_, at) => since - (26 - at) * 7 * DAY), ...Array.from({ length: 6 }, (_, at) => since - (6 - at) * DAY), ...Array.from({ length: 26 }, (_, at) => since + at * 7 * DAY)].map((time, at) => ({ date: dayOf(time), value: 10 + at % 5 }))
  const drawn = html(LowerPane, { ...pane(points[0].date, points.at(-1).date), measure: { key: 'left', label: 'Left', name: 'Left', unit: PERCENT, points, breaks: ['2025-07-07'] } })
  const [before, after] = /<path d="([^"]*)" class="InstrumentHero\.line"/.exec(drawn)[1].split('M').slice(1).map((run) => run.match(/-?[\d.]+(?= )/g).map(Number)), mark = Number(/<line x1="([\d.]+)"[^>]*data-apart/.exec(drawn)[1])
  assert.ok(Math.abs(after[0] - mark) < 0.2 && mark - before.at(-1) < 5, `${before.at(-1)}, ${mark}, ${after[0]}`)
})

test('a reading in force says nothing between the new way and its first figure', () => {
  const measure = { key: 'left', label: 'Left', name: 'Left', unit: PERCENT, draw: 'steps', points: [{ date: '2020-01-02', value: 1 }, { date: '2023-01-02', value: 2 }], breaks: ['2021-06-01'] }
  const dots = (date) => html(LowerPane, { ...pane('2020-01-02', '2024-01-02', { date, time: timeOf(date), gap: null }), measure }).match(/<circle/g)?.length ?? 0
  assert.deepEqual(['2021-05-03', '2022-03-01', '2023-05-01'].map(dots), [1, 0, 1])
})

test('a range over a new way of counting has no change, and says the value as it stands', () => {
  const { readCurrencyStudy } = load('lib/instruments/currency-reader.ts'), { chapter } = readCurrencyStudy(sent('currency:qa-anew/study', 'currency=USD'), 'currency:qa-anew', { code: 'QAA', money: 'USD' })
  // It opens on the last of its ranges.
  const drawn = (range) => { const { ranges } = chapter.view; return html(Hero, { id: 'study', label: 'Qa anew', view: { ...chapter.view, ranges: ranges.slice(0, ranges.findIndex(({ key }) => key === range) + 1) }, context: chapter.context }) }, said = (text) => textOf(text).split('Key readings')[0]
  const long = drawn('5Y'), short = drawn('1Y')
  assert.match(said(short), /[+−]\d+\.\d+%/)
  assert.doesNotMatch(said(long), /[+−]\d|0\.0+%/)
  assert.match(said(long), /0\.95/)
})

test('an indicator and the prices in shops with no figure for it say so in the place of the chart', () => {
  const { readIndicatorStudy } = load('lib/instruments/indicator-reader.ts'), { Overview } = load('components/instruments/blocks/indicator-tabs.tsx')
  const nothing = ready({ rows: [], next: null, unit: PERCENT, sources: [] }), study = ready(readIndicatorStudy(sent('macro:qa-anew-only/study'), 'macro:qa-anew-only'))
  const page = textOf(html(Overview, { name: 'Qa Anew', label: 'Inflation rate', page: '/', here: '/', option: 'today', study, releases: nothing, countries: ready(null), links: ready({ links: [] }), tab: false }))
  assert.match(page, /Inflation rate.*Counted in another way since Mar 2026/)
  const { ConsumerPricesBlock } = load('components/instruments/blocks/consumer-prices.tsx'), { readConsumerPrices } = load('lib/instruments/consumer-prices-reader.ts'), id = 'commodity:qa-anew-only'
  const shops = textOf(html(ConsumerPricesBlock, { title: 'Shops and the market', name: 'Qa anew only', came: { state: 'ready', data: readConsumerPrices(sent(`${id}/study`, 'line=consumer_prices_euro_area'), id) }, waiting: 'WAITS' }))
  assert.match(shops, /Shops and the market.*Counted in another way since Mar 2026/)
  for (const text of [page, shops]) assert.doesNotMatch(text, /Being built|WAITS|Not reported|No figure for/)
})

test('a country without a figure is the last of its list, with its reason, and the others stay', () => {
  const { readIndicatorCountries } = load('lib/instruments/indicator-reader.ts'), CountriesOf = load('components/instruments/economy/CountriesOf.tsx').default
  const id = 'macro:qa-anew-lands', drawn = html(CountriesOf, readIndicatorCountries(instrumentBreaksFixture('/v1/instruments/values', new URLSearchParams(`instrument=${id}&every=month&from=2000-01-01`)).body, id))
  const rows = [...drawn.matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, row]) => textOf(row)).slice(1), at = rows.findIndex((row) => /Counted in another way/.test(row))
  assert.equal(rows.length, 6)
  assert.ok(at >= 4, `${at} of ${rows.length}`)
  assert.equal(rows.filter((row) => /Ended/.test(row)).length, 1)
  assert.ok(rows.slice(0, 4).every((row) => /\d\.\d%/.test(row)))
})

test('the table of countries stops a small line at the year, and says it of the figure', () => {
  const { readCountriesTable } = load('lib/instruments/country-reader.ts'), Table = load('components/instruments/country/CountryTable.tsx').default
  const draw = (change) => { const body = structuredClone(instrumentCountriesFixture('/v1/instruments/values', new URLSearchParams('kind=country&figures=growth,inflation&every=year&from=2000-01-01')).body); change(body.rows.find((row) => row.instrument === 'country:qa-north' && row.figure === 'growth')); return html(Table, { view: readCountriesTable(body, 'Economy'), set: 'Economy', onSet() {} }) }
  const row = (drawn) => /<tr[^>]*>(?:(?!<\/tr>).)*Qa North.*?<\/tr>/.exec(drawn)[0], small = (drawn) => pieces(drawn, 'MiniLine.line')[0]
  const plain = row(draw(() => {})), anew = row(draw((one) => { one.breaks = ['2021-01-01'] }))
  assert.equal(small(anew), small(plain) + 1)
  assert.match(textOf(anew), /, counted in another way since 2021/)
  assert.doesNotMatch(textOf(plain), /another way/)
})
