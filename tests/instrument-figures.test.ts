import assert from 'node:assert/strict'
import test from 'node:test'
import type { Fall } from '../lib/instruments/charts-time'
import type { HistogramBin } from '../lib/instruments/charts-rows'
import { headlineOf } from '../lib/instruments/headline'
import { identityView } from '../lib/instruments/identity-view'
import { asKnownOn, released } from '../lib/instruments/known'
import { INSTRUMENT_KINDS, instrumentTabs } from '../lib/instruments/kinds'
import { logTicks } from '../lib/instruments/series'
import type { InstrumentIdentity, SeriesPoint } from '../lib/instruments/view'
import { offeredIn } from '../lib/view-params'
import { OPEN_BOARDS } from '../lib/qa/instruments/board'
import { FED_IDENTITY } from '../lib/qa/instruments/central-bank'
import { choicesOf } from '../lib/qa/instruments/choices'
import * as commodity from '../lib/qa/instruments/commodity'
import * as country from '../lib/qa/instruments/country'
import * as credit from '../lib/qa/instruments/credit'
import * as crypto from '../lib/qa/instruments/crypto'
import { EURO_IDENTITY } from '../lib/qa/instruments/currency'
import { binsOf, fallsOf } from '../lib/qa/instruments/derive'
import { QAWLD } from '../lib/qa/instruments/fund'
import { QABND } from '../lib/qa/instruments/fund-bond'
import { SP500 } from '../lib/qa/instruments/index-fund'
import * as macro from '../lib/qa/instruments/macro'
import { FUND_PRICE, OIL_PRICE } from '../lib/qa/instruments/prices'
import { LAST_DAY } from '../lib/qa/instruments/seed'
import { IDENTITY as YIELDS } from '../lib/qa/instruments/yields'

/** What a figure says, for every page at once: its name, its currency, its date, its falls. */

const sum = (values: readonly number[]) => values.reduce((all, value) => all + value, 0)
const last = <T,>(items: readonly T[]) => items[items.length - 1]
const IDENTITIES: Record<string, InstrumentIdentity> = {
  'fund/qawld': QAWLD.identity, 'fund/qabnd': QABND.identity, 'index/sp-500': SP500.identity, 'country/portugal': country.countryIdentity('portugal'), 'country/japan': country.countryIdentity('japan'),
  'currency/euro': EURO_IDENTITY, 'commodity/crude-oil': commodity.OIL_IDENTITY, 'commodity/gold': commodity.GOLD_IDENTITY, 'commodity/wheat': commodity.WHEAT_IDENTITY, 'crypto/bitcoin': crypto.BITCOIN_IDENTITY,
  'macro/us-inflation': macro.INFLATION_IDENTITY, 'central-bank/federal-reserve': FED_IDENTITY, 'yields/united-states': YIELDS, 'credit/united-states': credit.IDENTITY,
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
  // Lines that end on different days each say their own.
  const older = headlineOf({ headline: 'level', series: [...series, { key: 'core', label: 'Core', points: points.slice(0, 1) }], range: { ...range, changes: [] }, unit: { kind: 'percent' } })!
  assert.equal(older.date, null)
  assert.deepEqual(older.rows.map((row) => row.otherDate), ['2026-12-18', '2025-12-18'])
  assert.equal(headlineOf({ headline: 'none', series, range, unit: { kind: 'percent' } }), null)
  for (const change of QAWLD.growth.USD.nominal.ranges.flatMap((item) => item.changes)) assert.equal(change.basis, change.series === 'price' ? 'price' : 'with payouts')
  for (const change of SP500.history.USD.before.ranges.flatMap((item) => item.changes)) assert.equal(change.basis, change.series === 'price' ? 'price' : 'with dividends')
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

test('a tab offers the choices its main chart follows, and the band follows no other', () => {
  for (const [kind, slugs] of Object.entries(OPEN_BOARDS)) for (const slug of slugs) {
    const choices = choicesOf(kind, slug), identity = IDENTITIES[`${kind}/${slug}`]
    const tabs = instrumentTabs(kind as keyof typeof INSTRUMENT_KINDS, identity.without).map((tab) => tab.key)
    for (const [tab, views] of Object.entries(choices)) {
      assert.ok(tabs.includes(tab), `${kind}/${slug} has no tab ${tab}`)
      assert.ok(views.length <= 3 && new Set(views.map((view) => view.param)).size === views.length)
    }
    // Every choice made at once: what a tab does not offer leaves its band as it was.
    for (const view of identity.views ?? []) for (const tab of tabs) {
      const offered = choices[tab] ?? [], asked = new URLSearchParams(view.for as Record<string, string>)
      if (offered.some((choice) => choice.param in view.for)) continue
      const { value, change } = identityView(identity, offeredIn(offered, asked)), plain = identityView(identity, null)
      assert.deepEqual({ value, change }, { value: plain.value, change: plain.change }, `${kind}/${slug}/${tab}`)
    }
    for (const param of new Set((identity.views ?? []).flatMap((view) => Object.keys(view.for)))) assert.ok(Object.values(choices).some((views) => views.some((view) => view.param === param)), `${kind}/${slug} never offers ${param}`)
  }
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

test('US inflation: every block of every tab holds only what was out on the page’s day', () => {
  for (const [key, day] of [['today', LAST_DAY], ...macro.KNOWN_DATES.map((date) => [date, date])]) {
    const view = macro.INFLATION_KNOWN[key], overview = macro.INFLATION_OVERVIEWS[key]
    const blocks = {
      facts: view.facts, known: { ...view }, overview, connections: macro.INFLATION_CONNECTIONS[key], releases: macro.INFLATION_RELEASES[key], markets: macro.INFLATION_MARKETS[key], shares: macro.INFLATION_SHARES[key],
      mentions: macro.INFLATION_MENTIONS[key], climates: macro.INFLATION_CLIMATES[key], calendar: macro.INFLATION_CALENDARS[key],
    }
    for (const [name, block] of Object.entries(blocks)) assert.deepEqual(later(block, day).slice(0, 3), [], `${name} on ${day}`)
    // One figure for the last month, wherever it stands.
    const now = last(view.recent)
    assert.equal(last(overview.lines.change.headline.points).value, now.value)
    assert.equal(last(overview.countries.find((item) => item.key === 'us')!.points).value, now.value)
    if (overview.pace.length) assert.equal(last(overview.pace).pace.find((item) => item.months === 12)!.value, now.value)
    assert.equal(macro.INFLATION_CALENDARS[key].today, day)
    assert.ok(macro.INFLATION_CALENDARS[key].events.some((event) => event.lane === 'fed'), `no decisions after ${day}`)
    for (const asset of Object.values(macro.INFLATION_MARKETS[key].assets)) for (const { period } of asset.after) {
      const out = macro.RELEASES.find((release) => release.period === period)!.releasedOn
      assert.ok(Date.parse(out) + 28 * 86_400_000 <= Date.parse(day), `${period} had not had 20 trading days`)
    }
  }
})

test('countries: a past date holds nothing learned later, on every tab', () => {
  for (const slug of ['portugal', 'japan'] as const) for (const known of [null, ...country.COUNTRY_CHOICES[slug].known]) {
    const day = known ?? LAST_DAY, choice = { currency: country.COUNTRY_CHOICES[slug].own, beside: null, known }
    const { facts, ...overview } = country.countryOverview(slug, choice)
    const blocks = { facts: facts.filter((fact) => fact.key !== 'next'), overview, companies: country.countryCompanies(slug, choice), history: country.countryCalendar(slug, choice).history, days: country.biggestDays(slug, choice, 26), window: country.returnWindow(slug, choice, country.windowStart('10Y', known), day), abroad: country.outsideEarners(slug, choice, 'All') }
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
  const next = commodity.oilOverview('WTI').facts.find((fact) => fact.key === 'next')!.value as { date: string }
  assert.ok(next.date > LAST_DAY)
})

test('a fall ends the day its own high is seen again, on every page', () => {
  const euro = country.marketIn('portugal', 'EUR'), yen = country.marketIn('japan', 'JPY')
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
  // The pages print the same function's answer. Oil closed below zero in April 2020.
  const { falls } = commodity.oilOverview('WTI').falls.asTraded
  check('oil page', OIL_PRICE, falls)
  assert.deepEqual(falls, fallsOf(OIL_PRICE).falls)
  assert.ok(falls.some((fall) => fall.low === '2020-04-20' && fall.depth < -100))
  for (const [code, { price }] of Object.entries(crypto.BITCOIN_OVERVIEW.currencies)) check(`bitcoin in ${code}`, price.price, price.falls)
})

test('the coloured bars add up to the count said beside them', () => {
  const coloured = (bins: readonly HistogramBin[], marker: number, side: 'above' | 'below') => sum(bins.map((bin) => bin.past ?? ((side === 'above' ? bin.from >= marker : bin.to <= marker) ? bin.count : 0)))
  const values = [0.1, 0.4, 0.45, 0.6, 1.2, 1.9]
  assert.equal(coloured(binsOf(values, 0.5, 0.42, 'above'), 0.42, 'above'), 4)
  assert.equal(coloured(binsOf(values, 0.5, 0.42, 'below'), 0.42, 'below'), 2)
  for (const [grade, starts] of Object.entries(credit.OVERVIEW.history)) for (const [first, view] of Object.entries(starts)) {
    const points = credit.OVERVIEW.spreads[grade].series.points, share = (coloured(view.bins, last(points).value, 'below') / view.months) * 100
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
