import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

/*
 * The technical readings are values, never a verdict. This draws them as the page does and allows
 * only what is listed here: a new word or a new colour fails until someone adds it on purpose.
 */

/** Every word the section may use. Nothing that sums the readings up belongs here. */
const WORDS = new Set(`
  a adx against all almost an and are average averages before built busiest calculated cci change channel choose close
  closes count counts current d day days detail did differences directional earlier either enough every exponential far
  from gains halfway high higher highest history how hull in index its key last latest levels loaded losses low lower
  lowest m macd marks middle minus month months more most moves needs no not of older on one or other over past price
  prices range reading readings recent research rsi same scale see sided simple since sits snapshot some stochastic
  technical technicals than the timeframe to trading usual volume vs w way week weekly weeks weighted where whole year
  years
`.trim().split(/\s+/))
/** Every custom property its stylesheets may read. The accent and the ink have no good or bad side. */
const TOKENS = [
  '--accent', '--after', '--at', '--before', '--bg', '--chapter-dock', '--close', '--digits', '--font-body', '--font-display', '--font-mono', '--from', '--ground', '--headings', '--height', '--line', '--line-strong',
  '--motion-ease-standard', '--motion-fast', '--motion-normal', '--motion-slow', '--row', '--stem', '--stop-under', '--surface', '--text', '--text-body', '--text-small', '--thread', '--to', '--x',
]
const SHEETS = ['TechnicalReadings', 'TechnicalHistoryPanel']

const packages = createRequire(import.meta.url)
const loaded = new Map()
/** What needs a window: a chart is drawn at a fixed size, and the page does not scroll. */
const STANDINS = {
  '@/components/charts/ChartContainer': { default: ({ children }) => children({ width: 900, height: 320 }) },
  '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ runtime: {}, reducedMotion: true }) },
  '@/lib/read-client': { browserRead: () => new Promise(() => {}) },
  'next/link': { default: ({ href, className, children }) => React.createElement('a', { href, className }, children) },
  'next/dynamic': { default: () => () => null },
  'next/navigation': { usePathname: () => '/', useRouter: () => ({}), useSearchParams: () => new URLSearchParams() },
}
const PAGE = 'components/stocks/StockOverviewClient.tsx', PAGE_HOOKS = new Set([PAGE, 'components/stocks/ListingTechnicals.tsx', 'components/charts/price/usePriceHistory.ts'])
/** The hooks of the company page while `companyPage` runs it, and React's own for the parts it draws. */
let running = null
const PAGE_STANDINS = {
  react: { ...React, ...Object.fromEntries(['useEffect', 'useMemo', 'useRef', 'useState'].map((hook) => [hook, (...args) => (running ?? React)[hook](...args)])) },
  // The price chart at the top of the page, which is not part of the readings.
  '@/components/charts/price/PriceChart': { default: () => null },
}

/** Runs a source file with its real imports; a class is written as `Stylesheet.name`. */
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const require = (name) => {
    const standin = (PAGE_HOOKS.has(file) && PAGE_STANDINS[name]) || STANDINS[name]
    if (standin) return { __esModule: true, ...standin }
    if (!/^(@|\.+)\//.test(name)) return packages(name)
    const base = name.startsWith('@/') ? name.slice(2) : path.join(path.dirname(file), name)
    if (base.endsWith('.module.css')) return new Proxy({}, { get: (_, key) => (key === '__esModule' ? undefined : `${path.basename(base, '.module.css')}.${String(key)}`) })
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: { NODE_ENV: 'production' } } }, { filename: file })
  return exports
}

const { differenceRows, otherLevels, priceUnit, RsiLine, scaledRows } = load('components/stocks/TechnicalReadings.tsx')
const { default: TechnicalsChapter } = load('components/stocks/TechnicalsChapter.tsx'), { default: ListingTechnicals } = load('components/stocks/ListingTechnicals.tsx')
const { default: TechnicalHistoryPanel, drawnFor } = load('components/stocks/TechnicalHistoryPanel.tsx')
const { latestReadings, technicalHistory } = load('lib/technical-readings.ts')
const { formatDay } = load('lib/format-date.ts')

const bars = (count, close) => Array.from({ length: count }, (_, index) => ({
  date: new Date(Date.UTC(2010, 0, 1) + index * 86_400_000).toISOString().slice(0, 10),
  open: close(index), high: close(index) * 1.01, low: close(index) * 0.99, close: close(index), volume: 1_000 + index, price_basis: 'adjusted',
}))

/** The section as the page draws it, from these prices, with nothing pressed. */
function chapter(rows, timeframe, { failed = false, currency = 'USD', olderWeekly = true } = {}) {
  const history = technicalHistory(rows, timeframe), readings = latestReadings(history)
  const props = { history, readings, timeframe, currency, through: rows.at(-1)?.date ?? null, weekly: false, olderWeekly, failed }
  return [TechnicalsChapter, RsiLine].map((part) => renderToStaticMarkup(React.createElement(part, props))).join('')
}

/** What each press opens. `midway`: the prices start in the middle of the company's history. */
function panels(rows, timeframe, currency = 'USD', midway = false) {
  const history = technicalHistory(rows, timeframe, midway), money = priceUnit(latestReadings(history), currency)
  const reading = [...scaledRows(history, timeframe), ...differenceRows(history, timeframe, money)]
  const keys = [...history.averages.map(({ period }) => `average${period}`), ...otherLevels('day').map(({ key }) => key), ...reading.map(({ key }) => key)]
  return keys.flatMap((key) => {
    const drawn = drawnFor(key, history, timeframe, reading)
    return drawn ? [[key, renderToStaticMarkup(React.createElement(TechnicalHistoryPanel, { history, timeframe, drawn, money, onClose() {} }))]] : []
  })
}

const draw = (rows, timeframe, options) => chapter(rows, timeframe, options) + panels(rows, timeframe, options?.currency).map(([, html]) => html).join('')

const TIMEFRAMES = ['1D', '1W', '1M']
const rising = bars(6_000, (index) => 100 + index * 0.05 + Math.sin(index / 9) * 3)
const falling = bars(6_000, (index) => 420 - index * 0.05 - Math.sin(index / 9) * 3)
const drawings = [
  ...TIMEFRAMES.flatMap((timeframe) => [rising, falling, rising.slice(-365), rising.slice(0, 90), rising.slice(0, 5)].map((rows) => draw(rows, timeframe))),
  draw([], '1D', { failed: true }),
  // A price that never moves, on days without volume.
  draw(bars(300, () => 10).map((bar) => ({ ...bar, high: 10, low: 10, volume: 0 })), '1D'),
]

test('the technical section uses its own words and no other', () => {
  const MONTH = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g
  const used = new Set()
  for (const html of drawings) {
    // What a reader sees and what a screen reader says.
    const said = [...html.matchAll(/ (?:aria-label|aria-valuetext|title|alt)="([^"]*)"/g)].map(([, text]) => text).join(' ')
    const text = `${html.replace(/<[^>]*>/g, ' ')} ${said}`.replace(MONTH, ' ').toLowerCase()
    for (const word of text.match(/\p{L}+/gu)) used.add(word)
  }
  assert.deepEqual([...used].filter((word) => !WORDS.has(word)), [], 'show the value, its period and its scale; a verdict or a count of votes has no place here')
  assert.deepEqual([...WORDS].filter((word) => !used.has(word)), [], 'the section no longer uses this word')
})

test('prices that rise and prices that fall change the numbers and the places, nothing else', () => {
  // The drawn lines have a shape of their own; their classes are read in the next test.
  const still = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/ data-side="(higher|lower)"/g, '').replace(/[+\u2212]?\$?\d[\d,.]*%?/g, '#')
  for (const timeframe of TIMEFRAMES) assert.equal(still(draw(rising, timeframe)), still(draw(falling, timeframe)), timeframe)
})

test('the marks take their colour from a closed list', () => {
  const marks = (html) => new Set([...html.matchAll(/ (class|data-line|data-mark|data-look)="([^"]*)"/g)].flatMap(([, , value]) => value.split(' ')))
  for (const html of drawings) {
    // No class from outside the shared parts, and no style but a place on a scale.
    const classes = [...html.matchAll(/ class="([^"]*)"/g)].flatMap(([, value]) => value.split(' '))
    assert.deepEqual([...new Set(classes)].filter((name) => !/^(sr-only|lucide|lucide-x|(TechnicalReadings|TechnicalHistoryPanel|chartKit|InstrumentHero|ResearchChapter|SegmentedControl|MissingValue)\.\w+)$/.test(name)), [])
    for (const [, style] of html.matchAll(/ style="([^"]*)"/g)) assert.match(style, /^(--(at|from|to|close|before|after|digits):[\d.]+(%|rem)?;?)+$/)
  }
  for (const timeframe of TIMEFRAMES) assert.deepEqual([...marks(draw(rising, timeframe))].sort(), [...marks(draw(falling, timeframe))].sort(), timeframe)
  for (const sheet of SHEETS) {
    const css = readFileSync(`components/stocks/${sheet}.module.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    assert.deepEqual([...new Set(css.match(/--[\w-]+/g))].filter((token) => !TOKENS.includes(token)), [], sheet)
    for (const [, property, value] of css.matchAll(/([\w-]+):\s*([^;{}]+);/g)) {
      if (!/color|background|border|outline|shadow|fill|stroke|filter|--ground|--thread/.test(property)) continue
      // What is left of a colour once the tokens, the lengths and these words are gone is a colour of its own.
      const own = value.replace(/var\([^)]*\)|[\d.]+(px|rem|%)?|\b(solid|dashed|none|transparent|collapse|color-mix|in srgb|inset|ease|inherit|CanvasText)\b/g, '').replace(/[\s(),/-]/g, '')
      assert.equal(own, '', `${property}: ${value}`)
    }
  }
  // A name or a line on one side of the close looks like one on the other: a side has a place, never a colour.
  const css = readFileSync('components/stocks/TechnicalReadings.module.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const sides = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => (
    [...body.matchAll(/([\w-]+):\s*([^;]+);/g)]
      .filter(([, property]) => /color|background|filter|font|--ground|--thread|^border$/.test(property))
      .map(([, property, value]) => ({ lower: /lower/.test(selector), higher: /higher/.test(selector), property, value }))
  ))
  assert.deepEqual(sides.filter(({ lower, higher }) => lower !== higher), [], 'one side of the close is painted unlike the other')
  // The history borrows the instrument chart, whose own colours are the accent and the ink.
  assert.doesNotMatch(readFileSync('components/instruments/InstrumentHero.module.css', 'utf8'), /--(up|down|positive|negative|success|danger|warning)/)
})

const price = (text) => Number(text.replace(/[$,]/g, ''))
const rowsOfTable = (html) => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) => row).filter((row) => row.includes('scope="row"'))

test('every line of the drawing stops at the price written beside it, and its name stands there', () => {
  for (const timeframe of TIMEFRAMES) for (const prices of [rising, falling]) {
    const html = chapter(prices, timeframe), last = price(html.match(/<strong>(\$[\d,.]+)<\/strong>/)[1])
    const rows = rowsOfTable(html).map((row) => ({
      written: [...row.matchAll(/<td>(\$[\d,.]+)<\/td>/g)].map(([, text]) => price(text)),
      dots: [...row.matchAll(/data-mark="(?:simple|exponential|other)" style="--at:([\d.]+)"/g)].map(([, at]) => Number(at)),
      side: row.match(/data-side="(\w+)" style="--at:([\d.]+)"/),
    }))
    const all = [last, ...rows.flatMap((row) => row.written)], low = Math.min(...all), high = Math.max(...all)
    const place = (value) => (value - low) / (high - low)
    assert.ok(rows.length >= 8)
    for (const { written, dots, side } of rows) {
      assert.equal(dots.length, written.length)
      written.forEach((value, index) => assert.ok(Math.abs(dots[index] - place(value)) < 0.002, `${timeframe} ${value}`))
      assert.equal(side[1], written[0] >= last ? 'higher' : 'lower')
      assert.ok(Math.abs(Number(side[2]) - place((side[1] === 'higher' ? Math.max : Math.min)(last, ...written))) < 0.002)
    }
    assert.ok(Math.abs(Number(html.match(/--close:([\d.]+)/)[1]) - place(last)) < 0.002)
  }
})

test('a reading stands on a track of 0 to 100 and its usual range stays inside it, or is left out', () => {
  let bands = 0, whole = 0
  for (const timeframe of TIMEFRAMES) for (const prices of [rising, falling]) {
    const html = chapter(prices, timeframe), list = html.match(/<ul[^>]*aria-label="Key readings"[\s\S]*?<\/ul>/)[0]
    assert.match(list, /<span>0<\/span><span>100<\/span>/)
    for (const [, row] of list.matchAll(/<button([\s\S]*?)<\/button>/g)) {
      const at = Number(row.match(/<b style="--at:([\d.]+)%"/)[1]), now = Number(row.match(/class="TechnicalReadings.value">([\d.]+)</)[1])
      assert.ok(Math.abs(at - now) < 0.06, `${at} is drawn for ${now}`)
      const band = row.match(/--from:([\d.]+)%;--to:([\d.]+)%/)
      if (band) { bands += 1; assert.ok(Number(band[1]) >= 0 && Number(band[2]) <= 100 && Number(band[2]) - Number(band[1]) < 95) } else whole += 1
      // Read aloud, the value comes first; a range is said only where it is drawn.
      const said = row.replace(/^[^>]*>/, '').replace(/<[^>]*>/g, '')
      if (band) assert.match(said, /^[A-Za-z ]+[\d.]+, usual range [\d.]+ to [\d.]+/)
      else assert.doesNotMatch(said, /usual range/)
    }
    // Written once, for both cards.
    assert.equal(html.match(/Usual range: 8 (day|week|month)s in 10, past/g).length, 1)
  }
  assert.ok(bands > 0 && whole > 0, `${bands} drawn, ${whole} left out`)
})

test('a month made of weekly prices says so, and prices that did not load are not a short history', () => {
  const said = (timeframe, olderWeekly) => /Months older than a year are built from weekly prices/.test(chapter(rising, timeframe, { olderWeekly }))
  assert.deepEqual([said('1M', true), said('1M', false), said('1W', true), said('1D', true)], [true, false, false, false])
  const reasons = (failed) => new Set([...chapter(rising.slice(0, 252), '1W', { failed }).matchAll(/data-reason="([^"]+)"/g)].map(([, reason]) => reason))
  assert.deepEqual([reasons(true), reasons(false)], [new Set(['Not loaded']), new Set(['Not calculated'])])
})

test('a missing reading gives the reason that is true, or none', () => {
  /** "RSI: Not calculated. Not enough price history" */
  const missing = (rows, timeframe = '1D') => Object.fromEntries([...chapter(rows, timeframe).matchAll(/aria-label="([^":]+): Not calculated(?:\. ([^"]+))?"/g)].map(([, subject, why]) => [subject, why ?? null]))
  const still = missing(bars(300, () => 10).map((bar) => ({ ...bar, high: 10, low: 10 })))
  for (const name of ['RSI', 'Stochastic', 'Stochastic RSI', 'Directional index', 'Channel index']) assert.equal(still[name], 'The close did not change in 14 days', name)
  const quiet = missing(rising.slice(-300).map((bar, index) => ({ ...bar, volume: index === 290 ? null : bar.volume })))
  assert.equal(quiet['Volume-weighted'], 'No volume on some or all of the 20 days')
  assert.equal(quiet.RSI, undefined)
  const short = missing(rising.slice(0, 13))
  for (const name of ['RSI', 'Stochastic', 'Directional index']) assert.equal(short[name], 'Not enough price history', name)
  // An RSI of 100 every day has no range of its own: nothing here says why, so nothing is said.
  assert.equal(missing(bars(300, (index) => 100 + index))['Stochastic RSI'], null)
})

test('nothing is chosen for the reader, and what cannot be calculated carries the missing mark', () => {
  const html = chapter(rising.slice(-365), '1D')
  assert.doesNotMatch(html, /aria-pressed="true"|data-technical-history/)
  const cells = (row) => [...row.matchAll(/<td>([\s\S]*?)<\/td>/g)].map(([, cell]) => (/data-missing-value/.test(cell) ? 'missing' : 'value'))
  const averages = rowsOfTable(html).filter((row) => /average\d+/.test(row)).map(cells)
  assert.deepEqual(averages, [...Array(5).fill(['value', 'value', 'value']), ...Array(2).fill(['value', 'missing', 'value'])])
  // A row with no history is not a button.
  const short = rowsOfTable(chapter(rising.slice(0, 90), '1D')).filter((row) => !row.includes('data-technical-key'))
  assert.equal(short.length, 3)
})

test('a pressed average inks the closes it counts, and a reading is drawn under the price', () => {
  const drawn = Object.fromEntries(panels(rising, '1D'))
  for (const [key, html] of Object.entries(drawn)) {
    const counts = /^average|volumeWeighted20|hull9|middle26/.test(key)
    assert.equal((html.match(/<svg[^>]*InstrumentHero\.svg/g) ?? []).length, counts ? 1 : 2, key)
    assert.equal(/data-faded="true"/.test(html), /^average|volumeWeighted20/.test(key), key)
  }
  // An exponential average counts every close: the ink is named for the closes, not for what counts them.
  assert.match(drawn.average50, /Last 50 closes[\s\S]*Earlier closes[\s\S]*Simple[\s\S]*Exponential/)
  assert.match(drawn.rsi14, /Usual range, [\d.]+ to [\d.]+/)
  // A year of an older company: its first readings are left out, and the name says from when.
  assert.match(Object.fromEntries(panels(rising.slice(-365), '1D', 'USD', true)).adx14, /Directional index, from [A-Z][a-z]{2} 20\d\d/)
})

test('the ink of a pressed average starts at the first close it counts', () => {
  for (const timeframe of TIMEFRAMES) for (const [key, html] of panels(rising, timeframe)) {
    const period = Number(key.match(/^average(\d+)$/)?.[1] ?? (key === 'volumeWeighted20' ? 20 : 0))
    if (!period) continue
    const lines = [...html.matchAll(/<path d="([^"]+)" class="InstrumentHero.line" data-line="(\w+)"( data-faded="true")?/g)]
    const faded = lines.find((line) => line[3]), ink = lines.find((line) => line[2] === faded[2] && !line[3]), points = (line) => line[1].match(/[ML][^ML]+/g)
    assert.deepEqual([points(ink).length, points(ink).at(-1)], [Math.min(period, points(faded).length), points(faded).at(-1)], `${timeframe} ${key}`)
    assert.match(html, new RegExp(`Last ${period} closes`))
  }
})

test('a reading of 0 to 100 has its whole scale under the price, and a difference its own', () => {
  const written = (html) => [...html.slice(html.indexOf('TechnicalHistoryPanel.lower')).matchAll(/<text[^>]*class="InstrumentHero\.tick"[^>]*>([^<]*)</g)].map(([, text]) => text).filter((text) => !/[A-Z]|^20\d\d$/.test(text))
  for (const timeframe of TIMEFRAMES) {
    const drawn = Object.fromEntries(panels(rising, timeframe))
    for (const key of ['rsi14', 'stochastic14', 'stochasticRsi14', 'adx14']) assert.deepEqual(written(drawn[key]), ['0', '100'], `${timeframe} ${key}`)
    assert.notDeepEqual(written(drawn.change10), ['0', '100'])
  }
})

test('a low price keeps its detail and the numbers of a long one know their length', () => {
  const at = (scale, currency) => chapter(rising.slice(0, 252).map((bar) => ({ ...bar, high: bar.high * scale, low: bar.low * scale, close: bar.close * scale })), '1D', { currency })
  const pence = at(0.5, 'GBp')
  assert.match(pence, /<strong>£0\.\d{4}<\/strong>/)
  assert.doesNotMatch(pence, /£0\.0+</)
  // Under a cent it takes the decimals that write three digits of it.
  const least = at(0.00025, 'GBp')
  assert.match(least, /<strong>£0\.000[1-9]\d\d<\/strong>/)
  assert.doesNotMatch(least, /£0\.0+[<\s]/)
  const digits = (html) => Number(html.match(/--digits:(\d+)/)[1])
  assert.deepEqual([at(1, 'USD'), at(10, 'USD'), at(10, 'HKD'), at(6_000, 'USD')].map(digits), [7, 9, 11, 11])
  // On a phone the size of the numbers follows that length.
  assert.match(readFileSync('components/stocks/TechnicalReadings.module.css', 'utf8'), /font-size: min\(0\.8125rem, \(100cqi - [\d.]+rem\) \/ \(1\.2 \* var\(--digits\)\)\)/)
})

/** The one tag of the page that starts like this, whole. */
const part = (html, open, close) => { const from = html.indexOf(open); assert.ok(from >= 0, open); return html.slice(from, html.indexOf(close, from) + close.length) }

/**
 * The company page itself, drawn again as its prices arrive, its props change or a timeframe is
 * pressed. Its state, memos and effects run here by hand; everything it draws is drawn by React.
 */
async function companyPage(first) {
  const { default: Page } = load(PAGE), cells = []
  let props = { ticker: 'QA', currency: 'USD', isFund: true, historicalChartState: 'loaded', displayOhlc: null, marketCap: null, holdings: [], sectorWeights: [], nextEarnings: null, relatedAssets: new Promise(() => {}), scorecard: { axes: [], overall: {} }, revenue: new Promise(() => {}), operatingMargin: null, netCash: null, ...first }
  let next = 0, effects = [], tree
  const cell = (make) => { if (next === cells.length) cells.push(make()); return cells[next++] }
  const changed = (own, needs) => { const same = own.needs?.every((need, index) => Object.is(need, needs[index])); own.needs = needs; return !same }
  const hooks = {
    useRef: (current) => cell(() => ({ current })),
    useState: (value) => { const own = cell(() => ({ value })); return [own.value, (to) => { own.value = typeof to === 'function' ? to(own.value) : to }] },
    useMemo: (make, needs) => { const own = cell(() => ({})); if (changed(own, needs)) own.value = make(); return own.value },
    useEffect: (run, needs) => { const own = cell(() => ({})); if (changed(own, needs)) effects.push(() => { own.stop?.(); own.stop = run() }) },
  }
  const draw = async () => {
    // Twice: the first drawing starts what the page waits for, the second has it.
    for (let round = 0; round < 2; round += 1) {
      running = hooks; next = 0
      try { tree = Page(props) } finally { running = null }
      effects.splice(0).forEach((run) => run())
      await new Promise((done) => setImmediate(done))
    }
    const html = renderToStaticMarkup(tree)
    return { chapter: part(html, '<section id="signals"', '</section>'), line: part(html, '<dl class="TechnicalReadings.line"', '</dl>'), related: part(html, '<section id="relationships"', '</section>') }
  }
  const chapterOf = (node) => (Array.isArray(node) ? node.map(chapterOf).find(Boolean) : node?.type === ListingTechnicals ? node : node?.props ? chapterOf(node.props.children) : undefined)
  return {
    draw: (more = {}) => { props = { ...props, ...more }; return draw() },
    press: (timeframe) => { chapterOf(tree).props.technicals.setTimeframe(timeframe); return draw() },
  }
}

const everyWeek = (rows) => rows.filter((_, index) => index % 7 === 0)
const history = (rows, resolution = 'weekly') => Promise.resolve({ rows, status: 'loaded', resolution })
const older = rising.slice(-2_500), yearOf = (rows) => rows.slice(-365)
const reasonsIn = (html) => [...new Set([...html.matchAll(/data-reason="([^"]+)"/g)].map(([, reason]) => reason))]

test('the last move of a related company says its day, never "Today"', async () => {
  const asset = (symbol, move) => ({ symbol, name: symbol, strength: 0.5, move })
  // As React keeps a promise that it has already read.
  const relatedAssets = Object.assign(Promise.resolve(), { status: 'fulfilled', value: [asset('QA1', { percent: 1.25, day: '2026-12-23' }), asset('QA2', { percent: -0.4, day: '2026-12-24' }), asset('QA3', null)] })
  const { related } = await (await companyPage({ relatedAssets, fullOhlc: history(older, 'daily'), dailyOhlcData: yearOf(older), dailyResolution: 'daily' })).draw()
  const rows = related.split('<li').slice(1).map((row) => row.replace(/<[^>]*>/g, ' '))
  assert.match(rows[0], /Dec 23\s+\+1\.25%/)
  assert.match(rows[1], /Dec 24\s+[−-]0\.4/)
  assert.doesNotMatch(rows[2], /%|Dec/)
  assert.doesNotMatch(related, /Today/)
})

test('the company page says when the prices did not load, on every timeframe that reads them', async () => {
  const nothing = await companyPage({ fullOhlc: Promise.reject(new Error('down')), dailyOhlcData: [], dailyResolution: null, historicalChartState: 'error' })
  const none = await nothing.draw()
  assert.deepEqual([reasonsIn(none.line), reasonsIn(none.chapter)], [['Not loaded'], ['Not loaded']])
  assert.match(none.chapter, /Retry|Try again/)
  // The complete history alone is missing: days read the last year, weeks do not have theirs.
  const half = await companyPage({ fullOhlc: Promise.reject(new Error('down')), dailyOhlcData: yearOf(older), dailyResolution: 'daily' })
  assert.deepEqual(reasonsIn((await half.draw()).chapter), ['Not calculated'])
  assert.deepEqual(reasonsIn((await half.press('1W')).chapter), ['Not loaded'])
})

test('the company page says which prices are weekly', async () => {
  const both = await companyPage({ fullOhlc: history(everyWeek(older)), dailyOhlcData: yearOf(older), dailyResolution: 'daily' })
  const day = older.at(-1).date
  const days = await both.draw()
  assert.match(days.line, new RegExp(`<dt>RSI \\(14 days\\)<small>${formatDay(day)}</small></dt>`))
  assert.doesNotMatch(days.chapter + days.line, /week of|weekly prices/i)
  assert.match((await both.press('1M')).chapter, /Months older than a year are built from weekly prices/)
  // Daily bars all the way: no month is made of weeks.
  const daily = await companyPage({ fullOhlc: history(older, 'daily'), dailyOhlcData: yearOf(older), dailyResolution: 'daily' })
  await daily.draw()
  assert.doesNotMatch((await daily.press('1M')).chapter, /weekly prices/)
  // Even the last year came by the week: its last date is a week, not a day.
  const weeks = await companyPage({ fullOhlc: history(everyWeek(older)), dailyOhlcData: everyWeek(yearOf(older)), dailyResolution: 'weekly' })
  await weeks.draw()
  const { chapter: board, line } = await weeks.press('1W')
  assert.match(line, /<small>Week of /)
  assert.match(board, /Last close, week of /)
})

test('the readings follow the reported prices, whatever currency the page is shown in', async () => {
  const prices = { fullOhlc: history(everyWeek(older)), dailyOhlcData: yearOf(older), dailyResolution: 'daily' }
  // A rate that moves every day gives a line of another shape, which has readings of its own.
  const inYen = (rows) => rows.map((bar, index) => { const rate = 150 + Math.sin(index / 3) * 12; return { ...bar, open: bar.open * rate, high: bar.high * rate, low: bar.low * rate, close: bar.close * rate } })
  const listed = await companyPage(prices)
  const shown = await companyPage({ ...prices, displayCurrency: 'JPY', displayOhlc: Promise.resolve({ full: inYen(prices.dailyOhlcData), daily: inYen(prices.dailyOhlcData) }) })
  assert.deepEqual(await shown.draw(), await listed.draw())
  for (const timeframe of ['1W', '1M']) assert.deepEqual(await shown.press(timeframe), await listed.press(timeframe), timeframe)
})

test('the readings change with the prices: a refreshed year, and the complete history when it arrives', async () => {
  const year = yearOf(older), refreshed = yearOf(older.slice(0, -40)), full = everyWeek(older)
  const fresh = async (rows, timeframe) => { const page = await companyPage({ fullOhlc: history(full), dailyOhlcData: rows, dailyResolution: 'daily' }); const drawn = await page.draw(); return timeframe ? page.press(timeframe) : drawn }
  const page = await companyPage({ fullOhlc: history(full), dailyOhlcData: year, dailyResolution: 'daily' })
  const before = await page.draw(), after = await page.draw({ dailyOhlcData: refreshed })
  assert.notEqual(after.line, before.line)
  assert.deepEqual(after, await fresh(refreshed))
  // Weeks start from the last year alone, whose first readings are left out, and end as if the history had been there.
  const waiting = await companyPage({ fullOhlc: new Promise(() => {}), dailyOhlcData: year, dailyResolution: 'daily' })
  await waiting.draw()
  const weeks = await waiting.press('1W')
  assert.match(weeks.chapter, /Based on the last year until the full price history loads/)
  assert.match(weeks.chapter, /Directional index[^<]*<[\s\S]*?Not calculated/)
  assert.deepEqual(await waiting.draw({ fullOhlc: history(full) }), await fresh(year, '1W'))
})

test('the page hands the readings over and never reads one', () => {
  const codeOf = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, '').replace(/^import .*/gm, '').replace(/'[^'\n]*'|"[^"\n]*"/g, '')
  // Made once, passed on as a prop, and nothing else: no helper may take them all and answer with a word.
  const block = codeOf('components/stocks/ListingTechnicals.tsx'), page = codeOf(PAGE)
  const made = ['const history = useMemo(() => technicalHistory(prices.rows, timeframe, prices.midway), [prices, timeframe])', 'const readings = useMemo(() => latestReadings(history), [history])', 'history, readings, timeframe, setTimeframe, currency,']
  for (const line of made) assert.ok(block.includes(line), line)
  assert.doesNotMatch(made.reduce((left, line) => left.replace(line, ''), block), /\b(readings|history)\b/)
  const given = ['const technicals = useTechnicals(history)', '<RsiLine readings={technicals.readings} history={technicals.history} timeframe={technicals.timeframe} through={technicals.through} weekly={technicals.weekly} failed={technicals.failed} />', 'technicals={technicals}']
  for (const line of given) assert.ok(page.includes(line), line)
  assert.doesNotMatch(given.reduce((left, line) => left.replace(line, ''), page), /\b(readings|technicals)\b/)
})
