import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import type { Fall } from '../lib/instruments/charts-time'
import type { HistogramBin } from '../lib/instruments/charts-rows'
import { formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '../lib/instruments/format'
import { headlineOf } from '../lib/instruments/headline'
import { identityView } from '../lib/instruments/identity-view'
import { asKnownOn, released } from '../lib/instruments/known'
import { INSTRUMENT_KINDS } from '../lib/instruments/kinds'
import { logTicks } from '../lib/instruments/series'
import type { InstrumentIdentity, SeriesPoint } from '../lib/instruments/view'
import { heldIn, viewDefault, type TabChoices, type ViewChoice, type ViewParam } from '../lib/view-params'
import { FED_IDENTITY } from '../lib/instruments/examples/central-bank'
import * as commodity from '../lib/instruments/examples/commodity'
import * as country from '../lib/instruments/examples/country'
import * as credit from '../lib/instruments/examples/credit'
import * as crypto from '../lib/instruments/examples/crypto'
import { EURO_CHOICES, EURO_IDENTITY } from '../lib/instruments/examples/currency'
import { binsOf, fallsOf } from '../lib/instruments/examples/derive'
import { SP500, SP500_CHOICES } from '../lib/instruments/examples/index-fund'
import { FUND_PRICE, marketIn } from '../lib/instruments/examples/markets'
import { OIL_PRICE } from '../lib/instruments/examples/prices'
import { LAST_DAY } from '../lib/instruments/examples/seed'
import { IDENTITY as YIELDS, YIELDS_CHOICES } from '../lib/instruments/examples/yields'
import { examplePages } from './fixtures/example-pages'

/** What a figure says, for every page at once: its name, its currency, its date, its falls. */

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const last = <T,>(items: readonly T[]) => items[items.length - 1]
const IDENTITIES: Record<string, InstrumentIdentity> = {
  'index/sp-500': SP500.identity, 'country/portugal': country.countryIdentity('portugal'), 'country/japan': country.countryIdentity('japan'),
  'currency/euro': EURO_IDENTITY, 'commodity/crude-oil': commodity.OIL_IDENTITY, 'commodity/gold': commodity.GOLD_IDENTITY, 'commodity/wheat': commodity.WHEAT_IDENTITY, 'crypto/bitcoin': crypto.BITCOIN_IDENTITY,
  'central-bank/federal-reserve': FED_IDENTITY, 'yields/united-states': YIELDS, 'credit/united-states': credit.IDENTITY,
}

/** The page-wide choices of the pages that have some. */
const CHOICES: Record<string, TabChoices> = {
  'index/sp-500': SP500_CHOICES, 'country/portugal': country.countryTabChoices('portugal'), 'country/japan': country.countryTabChoices('japan'),
  'currency/euro': EURO_CHOICES, 'commodity/crude-oil': commodity.OIL_CHOICES, 'crypto/bitcoin': crypto.BITCOIN_CHOICES, 'yields/united-states': YIELDS_CHOICES, 'credit/united-states': credit.CREDIT_CHOICES,
}

test('a large figure is a level with its date, or a return with its basis', () => {
  const points = [{ date: '2025-12-18', value: 3 }, { date: '2026-12-18', value: 3.4 }], series = [{ key: 'rate', label: 'Yield', points }]
  const range = { key: '1Y', from: '2025-12-18', changes: [{ series: 'rate', value: 0.4, unit: 'points' as const, tone: 'neutral' as const, period: 'in 1 year' }] }
  const level = headlineOf({ headline: 'level', series, range, unit: { kind: 'percent', decimals: 2 } })!
  assert.equal(level.date, '2026-12-18')
  assert.equal(level.rows[0].level, '3.40%')
  assert.equal(level.rows[0].change!.value, 0.4)
  // Today's level is never a forecast.
  assert.equal(headlineOf({ headline: 'level', series, range, unit: { kind: 'percent' }, expectedFrom: '2025-12-18' })!.date, '2025-12-18')
  const huge = headlineOf({ headline: 'return', series, range: { ...range, changes: [{ ...range.changes[0], value: 449_000, unit: 'percent', tone: 'price' }] }, unit: { kind: 'money', currency: 'USD' } })!
  assert.equal(huge.rows[0].level, '$3.00 to $3.40')
  // Values that count payouts were never prices.
  assert.equal(headlineOf({ headline: 'return', series, range: { ...range, changes: [{ ...range.changes[0], value: 1_200, unit: 'percent', tone: 'price', basis: 'with payouts' }] }, unit: { kind: 'money', currency: 'USD' } })!.rows[0].level, null)
  // Lines that end on different days each say their own.
  const older = headlineOf({ headline: 'level', series: [...series, { key: 'core', label: 'Core', points: points.slice(0, 1) }], range: { ...range, changes: [] }, unit: { kind: 'percent' } })!
  assert.equal(older.date, null)
  assert.deepEqual(older.rows.map((row) => row.otherDate), ['2026-12-18', '2025-12-18'])
  assert.equal(headlineOf({ headline: 'none', series, range, unit: { kind: 'percent' } }), null)
  for (const change of SP500.study.USD.ranges.flatMap((item) => item.changes)) assert.equal(change.basis, 'with dividends')
})

test('a published index keeps its level in every currency, and its return names the money', () => {
  for (const [name, identity] of Object.entries(IDENTITIES)) for (const view of identity.views ?? []) {
    if (!view.for.currency || !identity.value) continue
    const rest = Object.entries(view.for).filter(([param]) => param !== 'currency'), plain = identityView(identity, new URLSearchParams(rest))
    if (identity.value.unit.kind === 'index') {
      assert.deepEqual(view.value, plain.value, name)
      assert.match(view.change!.period, /, in (euros|dollars|yen|pounds|francs)$/, name)
      assert.notEqual(view.change!.value, plain.change!.value, name)
    } else assert.ok(view.value!.unit.kind !== 'money' || view.value!.unit.currency === view.for.currency, name)
  }
  for (const slug of ['portugal', 'japan'] as const) for (const currency of country.COUNTRY_CHOICES[slug].codes) {
    const choice = { currency, beside: null, known: null }, level = country.countryIdentity(slug).value!.value
    assert.equal(last(country.countryOverview(slug, choice).recent.points).value, level)
    assert.equal(last(country.biggestDays(slug, choice, 10).points).value, level)
  }
})

/** What a band prints for its value and its changes, and the small words round them. */
const bandWords = ({ value, change, through }: ReturnType<typeof identityView>) => [
  through?.name, value?.lead, value && value.value !== null ? formatInstrumentValue(value.value, value.unit) : null, value?.dateLabel, value ? formatInstrumentDate(value.date) : null,
  ...[change, ...(through?.changes ?? [])].map((item) => (item ? `${formatInstrumentChange(item)} ${item.period}, ${item.basis ?? ''}` : null)),
].filter(Boolean).join(' ')
/** How a band names what the reader chose. */
const NAMED: Record<string, (value: string) => RegExp> = {
  currency: (code) => ({ EUR: /€|in euros|Trade basket/, USD: /\$|USD|in dollars/, GBP: /£|GBP|in pounds/, JPY: /¥|JPY|in yen/, CHF: /CHF|in francs/ } as Record<string, RegExp>)[code] ?? new RegExp(code),
  grade: (grade) => ({ investment: /Safer companies/, 'high-yield': /Riskier companies/ } as Record<string, RegExp>)[grade] ?? new RegExp(grade),
  maturity: (term) => new RegExp(`${parseInt(term, 10)}-${term.endsWith('m') ? 'month' : 'year'}`),
  // The band's own date is the last one known on that day: in January, a month of the year before.
  known: (day) => new RegExp(`${day.slice(0, 4)}|${Number(day.slice(0, 4)) - 1}`),
}

test('a choice held in the address is followed and named by the band on every tab of the page', () => {
  let walked = 0
  for (const [kind, { pages }] of Object.entries(examplePages())) for (const slug of Object.keys(pages)) {
    const page = `${kind}/${slug}`, choices = CHOICES[page] ?? {}, identity = IDENTITIES[page], plain = identityView(identity, null)
    const tabs = INSTRUMENT_KINDS[kind as keyof typeof INSTRUMENT_KINDS].tabs.map((tab) => tab.key)
    for (const [tab, views] of Object.entries(choices)) {
      assert.ok(tabs.includes(tab), `${page} has no tab ${tab}`)
      assert.ok(views.length <= 3 && new Set(views.map((view) => view.param)).size === views.length)
    }
    const drawn = new Map(Object.values(choices).flat().map((view) => [view.param, view]))
    for (const param of new Set((identity.views ?? []).flatMap((view) => Object.keys(view.for)))) assert.ok(drawn.has(param as ViewParam), `${page} never offers ${param}`)
    // A comparison is no part of the band; a control on each other choice is.
    for (const [param, view] of drawn) if (param !== 'beside') {
      const main = view.param === 'currency' ? view.own : viewDefault(view), options = view.param === 'currency' ? view.codes! : view.options.map((option) => option.value)
      for (const option of options) for (const tab of tabs) {
        // The tab only decides where the control stands: the address is read the same on each.
        const words = bandWords(identityView(identity, heldIn(choices, new URLSearchParams({ [param]: option })))), where = `${page}/${tab}?${param}=${option}`
        if (option === main) assert.equal(words, bandWords(plain), where)
        else {
          assert.notEqual(words, bandWords(plain), where)
          assert.match(words, NAMED[param](option), where)
        }
        walked += 1
      }
    }
    // The page's own state is named too, so that a reader sees which one it is.
    for (const [param, view] of drawn) if (param === 'grade' || param === 'maturity') assert.match(bandWords(plain), NAMED[param](viewDefault(view as ViewChoice)), page)
  }
  assert.ok(walked > 60)
  // What a page never offers says nothing on it.
  assert.equal(heldIn(CHOICES['currency/euro'], new URLSearchParams({ grade: 'Brent' })).get('grade'), null)
})

test('band and blocks read the address in one place', () => {
  const root = process.cwd(), read = (path: string) => readFileSync(join(root, path), 'utf8')
  assert.match(read('hooks/useViewValue.ts'), /heldIn\(choices, searchParams\)/)
  assert.match(read('components/instruments/BandReading.tsx'), /identityView\(identity, useViewParams\(\)\)/)
  assert.match(read('components/instruments/InstrumentRoute.tsx'), /heldIn\(content\.choices/)
  // A tab's own list reaches the band's controls and nothing else.
  assert.doesNotMatch(read('hooks/useViewValue.ts') + read('components/instruments/BandReading.tsx'), /DrawnViews|usePathname/)
})

test('as known on a day, a series holds neither later periods nor later corrections', () => {
  const points = released([{ date: '2025-05', value: 2.4 }, { date: '2025-06', value: 2.7 }], (month) => (month === '2025-05' ? '2025-06-11' : '2025-07-11'))
  const printings = () => [{ on: '2025-06-11', value: 2.3 }, { on: '2025-07-11', value: 2.4 }]
  assert.deepEqual(asKnownOn(points, '2025-07-10', printings).map((point) => point.value), [2.3])
  assert.equal(asKnownOn(points, '2025-07-11').length, 2)
  // A month nobody published apart is known when it is over.
  assert.equal(asKnownOn([{ date: '2025-06', value: 1 }], '2025-06-29').length, 0)
})

/** The keys under which a page writes a day that is still to come, or was when it was read. */
const AHEAD = new Set(['next', 'events', 'to', 'estimate'])
/** Everything dated or released after a day in the data of a page. */
function later(data: unknown, day: string): string[] {
  const found: string[] = [], seen = new Set<unknown>()
  const isLate = (value: string) => /^\d{4}(-\d{2}(-\d{2})?)?$/.test(value) && value > day.slice(0, value.length)
  const walk = (node: unknown, path: string) => {
    if (typeof node === 'string') { if (isLate(node)) found.push(`${path}: ${node}`); return }
    if (!node || typeof node !== 'object' || seen.has(node)) return
    seen.add(node)
    for (const [key, value] of Object.entries(node)) if (!AHEAD.has(key)) walk(value, `${path}.${key}`)
  }
  walk(data, '')
  return found
}

test('countries: a past date holds nothing learned later, on every tab', () => {
  for (const slug of ['portugal', 'japan'] as const) for (const known of [null, ...country.COUNTRY_CHOICES[slug].known]) {
    const day = known ?? LAST_DAY, choice = { currency: country.COUNTRY_CHOICES[slug].own, beside: null, known }
    const blocks = { overview: country.countryOverview(slug, choice), study: country.countryStudy(slug, choice), map: country.countryMap(slug, choice), companies: country.countryCompanies(slug, choice), history: country.countryCalendar(slug, choice).history, days: country.biggestDays(slug, choice, 26), window: country.returnWindow(slug, choice, country.windowStart('10Y', known), day) }
    for (const [name, block] of Object.entries(blocks)) assert.deepEqual(later(block, day).slice(0, 3), [], `${slug} ${name} on ${day}`)
  }
  const past = { currency: 'EUR', beside: null, known: '2024-12-31' }, frame = country.marketFrame('portugal', 'EUR', '2024-12-31', '1Y')
  const largest = country.companyList('portugal', past, 'based', 'All', 'value').rows[0]
  const member = frame.groups.flatMap((group) => group.members).filter((item) => !item.kind).sort((a, b) => b.weight - a.weight)[0]
  assert.equal(largest.key, member.key, 'the list and the map name the same largest company of that day')
})

test('a weekly figure appears once it has been published', () => {
  for (const view of Object.values(commodity.OIL_SUPPLY.stocks)) for (const point of view.series[0].points) assert.ok(point.releasedOn && point.releasedOn <= LAST_DAY, point.date)
  assert.equal(last(commodity.US_CRUDE).date, '2026-12-11')
  assert.ok(commodity.oilStudy('WTI').next!.date > LAST_DAY)
})

test('a fall ends the day its own high is seen again, on every page', () => {
  const euro = marketIn('portugal', 'EUR'), yen = marketIn('japan', 'JPY')
  const daily: Record<string, readonly SeriesPoint[]> = { oil: OIL_PRICE, fund: FUND_PRICE, portugal: euro, japan: yen }
  const check = (name: string, points: readonly SeriesPoint[], falls: readonly Omit<Fall, 'path'>[]) => {
    assert.ok(falls.length > 0, name)
    for (const fall of falls) {
      const at = (date: string) => points.findIndex((point) => point.date === date), top = points[at(fall.from)].value
      const end = fall.recovered === null ? points.length : at(fall.recovered)
      for (let index = at(fall.from) + 1; index < end; index += 1) assert.ok(points[index].value < top, `${name}: ${fall.from} was back by ${points[index].date}`)
      if (fall.recovered) assert.ok(points[end].value >= top && fall.now === null, `${name}: ${fall.recovered}`)
      else assert.ok(Math.abs(fall.now! - (last(points).value / top - 1) * 100) < 0.06 && fall.monthsBack === null, `${name}: today's distance`)
      assert.ok(Math.abs(fall.depth - (points[at(fall.low)].value / top - 1) * 100) < 0.06, `${name}: ${fall.low}`)
    }
  }
  for (const [name, points] of Object.entries(daily)) check(name, points, fallsOf(points, { most: Infinity, beyond: -5 }).falls)
  // Bitcoin's page draws fewer days, and never leaves out the start or the end of a deep fall.
  for (const [code, { study }] of Object.entries(crypto.BITCOIN_OVERVIEW.currencies)) check(`bitcoin in ${code}`, study.series[0].points, fallsOf(study.series[0].points).falls)
})

test('oil: each crash is a fall of its own, over once half of it was regained', () => {
  const { asTraded, afterInflation } = commodity.oilOverview('WTI').falls, on = new Map(OIL_PRICE.map((point) => [point.date, point.value]))
  for (const { falls, back } of [asTraded, afterInflation]) {
    assert.equal(back, 'half')
    // No two share a day, and none begins under the end of the one before.
    const inOrder = [...falls].sort((a, b) => a.from.localeCompare(b.from))
    inOrder.slice(1).forEach((fall, index) => assert.ok(inOrder[index].recovered !== null && fall.from >= inOrder[index].recovered!, fall.from))
  }
  for (const fall of asTraded.falls) {
    const high = on.get(fall.from)!, low = on.get(fall.low)!
    assert.ok(Math.abs(fall.depth - (low / high - 1) * 100) < 0.06, fall.low)
    if (fall.recovered) assert.ok(on.get(fall.recovered)! >= (high + low) / 2, `${fall.recovered}: half of the loss`)
    // Deeper than 100% only where the price itself went below zero, and the page says so.
    assert.equal(fall.belowZero === true, low < 0)
    assert.equal(fall.depth < -100, low < 0)
  }
  const years = asTraded.falls.map((fall) => fall.low.slice(0, 4))
  for (const year of ['2016', '2020']) assert.ok(years.includes(year), `${year} in ${years}`)
  assert.ok(years.includes('2008') || years.includes('2009'), `the banking crisis in ${years}`)
})

test('the coloured bars add up to the count said beside them', () => {
  const coloured = (bins: readonly HistogramBin[], marker: number, side: 'above' | 'below') => sum(bins.map((bin) => bin.past ?? ((side === 'above' ? bin.from >= marker : bin.to <= marker) ? bin.count : 0)))
  const values = [0.1, 0.4, 0.45, 0.6, 1.2, 1.9]
  assert.equal(coloured(binsOf(values, 0.5, 0.42, 'above'), 0.42, 'above'), 4)
  assert.equal(coloured(binsOf(values, 0.5, 0.42, 'below'), 0.42, 'below'), 2)
  for (const [grade, starts] of Object.entries(credit.OVERVIEW.history)) for (const [first, view] of Object.entries(starts)) {
    const points = credit.OVERVIEW.studies[grade].series[0].points, share = (coloured(view.bins, last(points).value, 'below') / view.months) * 100
    assert.equal(sum(view.bins.map((bin) => bin.count)), view.months)
    assert.ok(Math.abs(share - view.lower) <= 0.5, `${grade} since ${first}: ${share} and ${view.lower}`)
  }
})

test('a log axis has three labels or more, one in its lower half', () => {
  for (const [floor, ceiling] of [[13, 125_000], [18, 145], [3600, 14_200], [7000, 58_000], [95, 108], [0.8, 1.6], [60, 700]]) {
    const ticks = logTicks(floor, ceiling)
    assert.ok(ticks.length >= 3 && ticks.length <= 4, `${floor} to ${ceiling}: ${ticks}`)
    assert.ok(ticks.every((tick, index) => tick > floor && tick < ceiling && (index === 0 || tick > ticks[index - 1])))
    assert.ok(ticks[0] < Math.sqrt(floor * ceiling), `${floor} to ${ceiling}: ${ticks}`)
  }
})

test('the names over a chart find the colour of every line, on the first chart as in a panel', () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8'), names = read('components/charts/SeriesChart.module.css')
  const used = new Set([...names.matchAll(/\.swatch[^{]*\{[^}]*var\((--line-(?:measure|ink|quiet))/g)].map((found) => found[1]))
  assert.equal(used.size, 3)
  for (const colour of used) for (const file of ['components/charts/SeriesChart.module.css', 'components/instruments/InstrumentHero.module.css']) {
    assert.ok(read(file).includes(`${colour}:`), `${file} gives no ${colour}`)
  }
})

test('the quiet bars of every chart, and their key, stand apart from a panel and from the page in both themes, whatever the colour of the page', () => {
  const file = (path: string) => readFileSync(join(process.cwd(), path), 'utf8'), css = file('app/globals.css')
  for (const [name, rule] of [['Histogram', ".bar\\[data-quiet='true'\\]"], ['Columns', ".column rect\\[data-part='1'\\]"], ['CostCurve', ".block\\[data-above='true'\\]"], ['CostCurve', ".bar\\[data-above='true'\\]"], ['chartKit', "(?<!,\\s)\\.swatch\\[data-look='quietBox'\\]"]])
    assert.match(file(`components/charts/${name}.module.css`), new RegExp(`${rule} \\{\\s*(?:fill|background): var\\(--quiet-bar\\);`), `${name} ${rule}`)
  const inks = [...css.matchAll(/^\s*--quiet-bar: color-mix\(in srgb, var\(--text\) (\d+)%, var\(--surface\)\);/gm)].map(([, share]) => Number(share) / 100)
  const themes = (token: string) => [...css.matchAll(new RegExp(`^\\s*--${token}: #([0-9A-F]{6});`, 'gm'))].map(([, hex]) => [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255))
  const light = (rgb: number[]) => rgb.map((one) => (one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at], 0)
  const texts = themes('text'), panels = themes('surface'), pages = themes('bg'), accents = themes('accent')
  const apart = (one: number[], other: number[]) => { const [dark, bright] = [light(one), light(other)].sort((a, b) => a - b); return (bright + 0.05) / (dark + 0.05) }
  assert.ok(texts.length >= 2 && [panels, pages, accents, inks].every((of) => of.length === texts.length))
  for (const [theme, text] of texts.entries()) {
    const bar = text.map((one, at) => one * inks[theme] + panels[theme][at] * (1 - inks[theme]))
    for (const ground of [panels[theme], pages[theme]]) assert.ok(apart(bar, ground) >= 3, `theme ${theme}: ${apart(bar, ground).toFixed(2)}`)
    assert.ok(apart(bar, accents[theme]) >= 1.7, `theme ${theme}, beside the accent: ${apart(bar, accents[theme]).toFixed(2)}`)
  }
})
