/**
 * Instruments whose source began to count them in another way: another one's answers under its own name, with that period said
 * in `breaks` and nothing measured across it, as the backend does.
 *
 * - `yields:qa-anew`           since a day of 2021; one reading of it since 2024, so that its value stands nowhere
 * - `central-bank:qa-anew`     its rate since 2019; its rate less inflation since 2023, with a year without a figure after it
 * - `macro:qa-anew`            since Mar 2026: a rate over 12 months has no figure after it
 * - `macro:qa-anew-only`       every figure would be of two ways of counting
 * - `macro:qa-anew-lands`      a rate over 12 months of five countries: one with no figure for it, one that has them again
 * - `country:qa-anew`          its output since 2016
 * - `currency:qa-anew`         its rate since 2024
 * - `commodity:qa-anew`        its crop years since 2022/23, those of the world without its largest holder since 2018/19 too, shops since 2024, the market since 2020, and its part of inflation since Dec 2025
 * - `commodity:qa-anew-only`   every price in shops would be of two ways of counting
 *
 * Each answer has the keys of a real one: those of the backend's own tests of a new way of counting.
 */
import { instrumentCommoditiesFixture } from './instrument-commodities.mjs'
import { instrumentCommoditySupplyFixture } from './instrument-commodity-supply.mjs'
import { instrumentCountriesFixture } from './instrument-countries.mjs'
import { instrumentCurrenciesFixture } from './instrument-currencies.mjs'
import { instrumentIndicatorFixture } from './instrument-indicators.mjs'
import { instrumentRatesFixture } from './instrument-rates.mjs'
import { instrumentStudyLinesFixture } from './instrument-study-lines.mjs'

/** The same day so many months later. */
const later = (date, months) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + months, Number(date.slice(8, 10)))).toISOString().slice(0, 10)
const crosses = (breaks, { from, to }) => breaks.some((date) => date > from && date <= to)

/**
 * A line, or a reading, counted in another way since each of `breaks`, each a period of its points. `over`: how many months each
 * figure looks back, which is how long it has none. `was`: what a figure of today's way was in the one before the last.
 */
export function anew(one, breaks, { over = 0, was = (value) => value } = {}) {
  const held = one.points.map((point) => ({ ...point, value: point.value })), first = held[0].date
  // The backend keeps the first day of a way among those that it draws.
  for (const since of over ? [] : breaks) if (since > first && since <= held.at(-1).date && !held.some(({ date }) => date === since)) held.push({ date: since, value: held.filter(({ date }) => date < since).at(-1).value })
  const points = held.sort((a, b) => (a.date < b.date ? -1 : 1)).filter(({ date }) => !breaks.some((since) => date >= since && date < later(since, over)))
  return { ...one, breaks, points: points.map(({ date, value }) => ({ date, value: date < breaks.at(-1) ? was(value) : value })) }
}
/** A study whose line `place` is: without the changes that go from one way to another, and its value on the last day that has one. */
export function studyAnew(body, breaks, { place = 0, ...how } = {}) {
  const series = body.series.map((line, index) => (index === place ? anew(line, breaks, how) : line)), { key, points } = series[place], last = points.at(-1)
  return {
    ...body, series, value: place ? body.value : { ...body.value, ...last }, change: !body.change || (!place && (crosses(breaks, body.change) || last.date !== body.change.to)) ? null : body.change,
    ranges: body.ranges.map((range) => ({ ...range, changes: range.changes.filter((change) => change.series !== key || (last.date === change.to && !crosses(breaks, change))) })),
  }
}
/** One of its readings. It stands nowhere when its years go over a break. */
export const readingAnew = (body, key, breaks, how) => ({ ...body, measures: body.measures.map((one) => (one.key === key ? { ...anew(one, breaks, how), place: breaks.some((date) => date > one.place.since) ? null : one.place } : one)) })
/** A study with no figure left says no unit, no source and no day it is known from. Prices in shops still name their line and their group. */
export const nothingLeft = ({ instrument, every, title, line, goods }, breaks) => ({
  instrument, value: null, missing: null, change: null, unit: null, series: [], breaks, ranges: [], measures: [], pending: [], ...(goods ? { every, title, line, goods } : {}),
})

const without = (row, key) => Object.fromEntries(Object.entries(row).filter(([one]) => one !== key))
/** The rows of countries by the month, of a rate over 12 months: the second has no figure for it, and the third has them again. */
export function landsAnew({ rows, sources, ...body }) {
  const { dates, newestOfAll } = body, since = later(newestOfAll, -4), old = later(newestOfAll, -40)
  // A rate that the agency publishes itself never loses a figure, and names itself in `rate`. This one is worked out, and does neither.
  const [whole, none, again, ...others] = rows.map((row) => ({ ...without(row, 'rate'), figure: 'change_12m' }))
  const cleared = again.values.map((value, at) => (dates[at] >= old && dates[at] < later(old, 12) ? null : value))
  return {
    ...body, rows: [whole, { ...without(none, 'atNewestOfAll'), newest: null, values: none.values.map(() => null), stopped: true, breaks: [since] }, { ...again, values: cleared, breaks: [old] }, ...others],
    sources: sources.map((source) => ({ ...source, figures: ['change_12m'], ours: ['change_12m'] })),
  }
}

const less = (by, digits = 3) => (value) => Number((value - by).toFixed(digits))
const from = (fixture, base) => ({ fixture, base })
const crops = (path, query) => instrumentStudyLinesFixture(path, query) ?? instrumentCommoditySupplyFixture(path, query)
/** The countries of one indicator under the page of another, whose figure is a rate over 12 months. */
const lands = (path, query) => {
  if (path === '/v1/instruments/values') return instrumentIndicatorFixture(path, query)
  const came = instrumentIndicatorFixture(path.replace('qa-union', 'qa-prices'), query)
  return came && { ...came, body: JSON.parse(JSON.stringify(came.body).replaceAll('macro:qa-prices', 'macro:qa-union')) }
}
/** A currency that no other one here is counted in: the mark's answers in its code, and those in euros from one more. */
const OWN = 'GBP', IN = { [OWN]: 'EUR', EUR: 'CHF' }
const money = (path, query) => {
  if (query.get('line')?.startsWith('positions')) return instrumentCommoditiesFixture(path, query)
  const asked = query.get('currency'), as = IN[asked]
  if (!as) return instrumentCurrenciesFixture(path, query)
  const other = new URLSearchParams(query)
  other.set('currency', as)
  const came = instrumentCurrenciesFixture(path, other)
  return came && { ...came, body: JSON.parse(JSON.stringify(came.body).replaceAll(`"${as}"`, `"${asked}"`)) }
}
const ASKED = {
  'yields:qa-anew': { ...from(instrumentRatesFixture, 'yields:qa-land'), name: 'Qa Anew government bond yields', study: (body) => readingAnew(studyAnew(body, ['2021-06-02'], { was: less(0.8) }), 'real_yield', ['2024-03-04']) },
  'central-bank:qa-anew': { ...from(instrumentRatesFixture, 'central-bank:qa-reserve'), name: 'Qa Bank of Anew', study: (body) => readingAnew(studyAnew(body, ['2019-03-01'], { was: less(0.5) }), 'less_inflation', ['2023-02-01'], { over: 12 }) },
  'macro:qa-anew': { ...from(instrumentIndicatorFixture, 'macro:qa-prices'), name: 'Qa Anew prices', study: (body) => studyAnew({ ...body, measures: [] }, ['2026-03-01'], { over: 12 }) },
  'macro:qa-anew-only': { ...from(instrumentIndicatorFixture, 'macro:qa-prices'), name: 'Qa Anew short prices', study: (body) => nothingLeft(body, ['2026-03-01']) },
  'macro:qa-anew-lands': { ...from(lands, 'macro:qa-union'), name: 'Qa Anew costs', study: (body) => body, values: landsAnew },
  'country:qa-anew': { ...from(instrumentCountriesFixture, 'country:qa-north'), name: 'Qa Anew', study: (body) => (body.line === 'output' ? studyAnew(body, ['2019-01-01'], { was: (value) => Math.round(value * 0.8) }) : body) },
  'currency:qa-anew': { ...from(money, 'currency:qa-mark'), name: 'Qa anew', code: OWN, study: (body) => (body.line === 'rate' ? studyAnew(body, ['2024-05-02'], { was: less(0.1, 6) }) : body) },
  'commodity:qa-anew': {
    ...from(crops, 'commodity:qa-pods'), name: 'Qa anew',
    study: (body) => (body.line === 'consumer_prices_euro_area' ? studyAnew(studyAnew(body, ['2024-01-01'], { over: 12 }), ['2020-05-01'], { place: 1, over: 12 }) : body.line === 'inflation_part_euro_area' ? studyAnew(body, ['2025-12-01']) : body),
    supply: (body) => ({ ...body, breaks: [body.world.at(-5).period], usual: null, withoutLargest: body.withoutLargest && { ...body.withoutLargest, usual: null, breaks: [body.world.at(-9).period, body.world.at(-5).period] } }),
  },
  'commodity:qa-anew-only': { ...from(crops, 'commodity:qa-pods'), name: 'Qa anew only', study: (body) => (body.line === 'consumer_prices_euro_area' ? nothingLeft(body, ['2026-03-01']) : body) },
  // The first of them, long after the page, and with a new way in every line.
  'commodity:qa-anew-late': {
    ...from(crops, 'commodity:qa-pods'), name: 'Qa anew late', delayMs: 3000,
    study: (body) => (/^(consumer|inflation)_/.test(body.line ?? '') ? body.series.reduce((all, _, place) => studyAnew(all, ['2018-01-01', '2020-05-01', '2024-01-01'], { place }), body) : body),
    supply: (body) => ({ ...body, breaks: [body.world.at(-9).period, body.world.at(-7).period, body.world.at(-5).period], usual: null, withoutLargest: body.withoutLargest && { ...body.withoutLargest, usual: null } }),
  },
}
const NAMES = { 'yields:qa-land': 'Qa Land government bond yields', 'central-bank:qa-reserve': 'Qa Reserve', 'macro:qa-prices': null, 'macro:qa-union': null, 'country:qa-north': 'Qa North', 'currency:qa-mark': 'Qa mark', 'commodity:qa-pods': 'Qa pods' }

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentBreaksFixture(path, query = new URLSearchParams()) {
  const [, sent = '', read] = path.match(/^\/v1\/instruments\/([^/]+)\/([\w-]+)$/) ?? [], values = path === '/v1/instruments/values', id = values ? query.get('instrument') : decodeURIComponent(sent), known = ASKED[id]
  // What each other currency did against this one.
  if (values && query.get('kind') === 'currency' && query.get('currency') === OWN) return money(path, query)
  if (!known) return null
  const asked = new URLSearchParams(query)
  if (values) asked.set('instrument', known.base)
  const came = known.fixture(values ? path : `/v1/instruments/${known.base}/${read}`, asked)
  if (!came || came.status !== 200) return came
  const text = JSON.stringify(came.body).replaceAll(`"${known.base}"`, `"${id}"`), was = NAMES[known.base] ?? (came.body.instrument ?? came.body.instruments?.[0])?.name, body = JSON.parse(was ? text.replaceAll(JSON.stringify(was), JSON.stringify(known.name)).replaceAll(`"${was} (`, `"${known.name} (`) : text)
  const own = known[values ? 'values' : read]
  return { ...came, body: own?.(body) ?? body, ...(known.delayMs && own && (read !== 'study' || query.get('line')) ? { delayMs: known.delayMs } : {}) }
}

/** Their rows in the search list. */
export const instrumentBreaksRows = () => Object.entries(ASKED).map(([id, { name, code }]) => ({ id, kind: id.split(':')[0], slug: id.split(':')[1], name, aliases: code ? [`${name}s`, code, `USD/${code}`] : [] }))
