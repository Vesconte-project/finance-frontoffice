import { readFileSync } from 'node:fs'
import { drawnAs, instrumentCurrenciesRows, measure, monthsBack, on, PERCENT, plus, RANGES, round, six, weekday } from './instrument-currencies.mjs'
import { instrumentMarketsRows } from './instrument-markets.mjs'
import { instrumentRatesRows } from './instrument-rates.mjs'
import { linkOf } from './links.mjs'

/**
 * Invented commodities, and invented positions in the futures of anything, as the backend sends them
 * (`/v1/instruments/<id>/study`, the same with `line=positions`, `/v1/instruments/<id>/exposure`, and `/v1/instruments/values`): no name and no figure in this file is a real one.
 * Four are not invented: `commodity-month-answers.json` has what the backend answers in dollars of one of each kind of price by month, with fewer of the older days, and the price index as
 * it was held then, since 2021. Gasoline is our average of the front contract, palladium the publisher's, hogs a price of other goods than the contract's, and lumber is younger than five years.
 * What an answer is made of is the backend's: `commodity-answers.json` has a few real ones, a line of each grade, and
 * tests/commodity-page.test.ts holds these to them, field by field and code by code.
 *
 * - `commodity:qa-oil`   two grades, each by its front contract and by month; a price below zero on one day of 2020; two months of delivery without a price, one contract that ended and prices of a year ago
 * - `commodity:qa-corn`  quoted in cents; its contracts are too new to have a year ago, and which was in front is known from inside its last month
 * - `commodity:qa-gold`  its contracts are followed, and not read yet: a week and a month have no change, as the day before
 * - `commodity:qa-gas`   a week and a month are of the contract in front, and the days are named on which the line went to another one. Its second grade, as the oil and the corn, is on a backend that measures both on the line. It is quoted in euros: without a money asked for, it comes in its own
 * - `commodity:qa-cacao` only the average of each month too, and yet it has futures somebody reports on
 * - `commodity:qa-coal`  only the average of each month: no futures and no positions
 * By month, the falls and what is left after inflation: the oil and the gas have both, and the line of it. The corn is on a backend that does not send the line. The gold is on a backend that does not know them, the cacao
 * and the coarse grade of the gas have no price index, and the coal cost nothing in one month.
 * - `qa-partial`         its first chapter comes, and nothing else
 * - `qa-limit`, `qa-down`, `qa-refused`, `qa-broken`, `qa-slow`, `qa-stuck`, `qa-new`: each way a page can fail or wait
 * - `qa-many`            the oil, with its price by month and what it moved beside sent late: quarters since 1980, and 22 of 27 currencies that stand out
 * - `qa-many-early`      the same, and its newest month is an early estimate of its source
 * - `qa-many-two`, `-none` the oil, with its price by month 1.5 seconds late, and two falls in it, or none in percent
 * - `qa-recounted`       the oil, with the prices that its inflation is measured by counted in another way since Jan 2008
 * - `qa-tardy`           the oil, with its price 4 seconds late and everything else at once; `qa-tardy-gas` the gas, the same; `qa-tardy-ore` one without a line by month, held back until its one test lets it go (`/__qa/held` of the stub) or 8.5 seconds have passed
 * - `qa-tardy-month`     the palladium, with its price by month and what it moved beside sent late; `qa-late-month` with its price late too; `qa-last-month` with the price of its contract later still, once the reader has had the time to choose; `qa-halved-month` with neither of the first two
 * - `qa-late-hogs`       the hogs, with its prices late; `qa-late-metal` the same, with a price by month whose title is its own name; `qa-late-goods` the hogs, with its price by month alone late
 * - `qa-month`           one month so far of a price that took the place of another, `qa-word` an exposure that says why it has nothing in a word nobody knows
 * - `qa-halved`          the oil, with its price by month failing
 * - In won the backend has no rate, and in another money but euros it says no.
 */
const ANSWERS = JSON.parse(readFileSync('e2e/fixtures/commodity-month-answers.json', 'utf8'))
const LAST = '2026-12-24', DAY = 86_400_000, NEGATIVE = '2020-04-20'
const FRONT = 'front_contract', MONTHLY = 'month_average', per = (unit, cents, currency = 'USD') => ({ kind: 'money', currency, per: unit, ...(cents ? { cents: true } : {}) })
const line = (title, unit, level, first, seed) => ({ title, unit, level, first, seed })
const METALS = ['', '-few', '-soon', '-stuck', '-down', '-long', '-long-few', '-long-old', '-long-down'].map((way) => `commodity:qa-metal${way}`)
const COMMODITIES = {
  'commodity:qa-oil': { name: 'Qa oil', lines: {
    front: line('Qa light oil (QAX), front futures contract, daily close', per('barrel'), 31, '2000-08-23', 1), front_brent: line('Qa sea oil (QAX), front futures contract, daily close', per('barrel'), 34, '2007-07-30', 2),
    monthly: line('Qa light oil, average of the month', per('barrel'), 30, '1982-01-01', 1), monthly_brent: line('Qa sea oil, average of the month', per('barrel'), 33, '1979-01-01', 2),
  } },
  'commodity:qa-corn': { name: 'Qa corn', lines: { front: line('Qa corn (QAX), front futures contract, daily close', per('bushel', true), 210, '2000-07-17', 3), monthly: line('Qa corn, average of the month', per('metric ton'), 90, '1960-01-01', 3) } },
  'commodity:qa-gold': { name: 'Qa gold', lines: { front: line('Qa gold (QAX), front futures contract, daily close', per('troy ounce'), 280, '2000-08-30', 4), monthly: line('Qa gold, average of the month', per('troy ounce'), 280, '1960-01-01', 4) } },
  'commodity:qa-gas': { name: 'Qa gas', lines: {
    front: line('Qa gas (QAX), front futures contract, daily close', per('million Btu'), 3, '2000-08-30', 7), front_europe: line('Qa land gas (QAX), front futures contract, daily close', per('MWh', false, 'EUR'), 24, '2017-10-23', 8),
    monthly: line('Qa gas, average of the month', per('million Btu'), 3, '1960-01-01', 7), monthly_europe: line('Qa land gas, average of the month', per('million Btu'), 9, '1960-01-01', 8),
  } },
  'commodity:qa-cacao': { name: 'Qa cacao', lines: { monthly: line('Qa cacao, average of the month', per('kilogram'), 2, '1960-01-01', 9) } },
  'commodity:qa-coal': { name: 'Qa coal', lines: { monthly: line('Qa coal, average of the month', per('metric ton'), 40, '1970-01-01', 5) } },
  'commodity:qa-partial': { name: 'Qa partial ore', lines: { front: line('Qa ore (QAX), front futures contract, daily close', per('pound'), 1.2, '2001-01-02', 6) } },
  // What the companies around them say is in `instrument-commodity-companies.mjs`.
  ...Object.fromEntries(METALS.map((id) => [id, { name: id.slice(10).replace('qa', 'Qa').replaceAll('-', ' '), lines: {
    front: line('Qa metal (QAX), front futures contract, daily close', per('troy ounce'), 280, '2000-08-30', 4), monthly: line('Qa metal, average of the month', per('troy ounce'), 280, '1960-01-01', 4),
  } }])),
}
/** An answer without figures. */
const NOTHING = { value: null, change: null, unit: null, series: [], ranges: [], measures: [], sources: undefined }
/** Those that the backend answered itself. */
const REAL = [...new Set(Object.keys(ANSWERS).map((path) => path.match(/commodity:[a-z-]+/)[0]))]
const FAILING = { 'commodity:qa-late-corn': 'Qa late corn', 'commodity:qa-limit': 'Qa limit ore', 'commodity:qa-down': 'Qa down ore', 'commodity:qa-refused': 'Qa refused ore', 'commodity:qa-broken': 'Qa broken ore', 'commodity:qa-slow': 'Qa slow ore', 'commodity:qa-stuck': 'Qa stuck ore', 'commodity:qa-new': 'Qa new ore', 'commodity:qa-many': 'Qa many ore', 'commodity:qa-many-early': 'Qa many ore', 'commodity:qa-many-two': 'Qa ore', 'commodity:qa-many-none': 'Qa many ore', 'commodity:qa-halved': 'Qa halved ore', 'commodity:qa-tardy': 'Qa tardy ore', 'commodity:qa-tardy-gas': 'Qa tardy gas', 'commodity:qa-tardy-ore': 'Qa tardy ore', 'commodity:qa-recounted': 'Qa recounted ore', 'commodity:qa-tardy-month': 'Qa tardy month ore', 'commodity:qa-late-month': 'Qa late month ore', 'commodity:qa-last-month': 'Qa last month ore', 'commodity:qa-bare': 'Qa bare ore', 'commodity:qa-halved-month': 'Qa halved month ore', 'commodity:qa-month': 'Qa month ore', 'commodity:qa-word': 'Qa word ore', 'commodity:qa-late-hogs': 'Qa late hogs', 'commodity:qa-late-metal': 'Qa late metal', 'commodity:qa-late-goods': 'Qa late goods' }
/** What a line is, whatever its grade: this and not the line is what the backend says of its value and of its sources. */
const roleOf = (key) => key.split('_')[0]
const monthlyLine = (key) => roleOf(key) === 'monthly', basisOf = (key) => (monthlyLine(key) ? MONTHLY : FRONT)
/** One euro in dollars, on any day. */
const euro = (date) => six(1.1 + 0.08 * Math.sin(Date.parse(date) / DAY / 400)), RATES = { USD: () => 1, EUR: euro }

/** The price of a line on a day, in its own money when none is named, or null on a day without one. The average of a month is never converted. */
export function priceOn(id, key, date, money = COMMODITIES[id].lines[key].unit.currency) {
  const { level, first, seed, unit } = COMMODITIES[id].lines[key], monthly = monthlyLine(key)
  if (date < first || date > (monthly ? '2026-11-01' : LAST) || (monthly ? !date.endsWith('-01') : !weekday(date))) return null
  const days = (Date.parse(date) - Date.parse('2000-01-03')) / DAY, wave = 0.4 * Math.sin(days / (520 + 30 * seed) + seed) + 0.09 * Math.sin(days / 53 + seed) + 0.013 * Math.sin(days * 1.3 + seed)
  const own = id === 'commodity:qa-oil' && key === 'front' && date === NEGATIVE ? -20.5 : id === 'commodity:qa-coal' && date === '1998-12-01' ? 0 : level * Math.exp(wave + days / 365.25 * 0.035)
  return monthly || money === unit.currency ? six(own) : six(own / (unit.cents ? 100 : 1) * RATES[unit.currency](date) / RATES[money](date))
}
const held = new Map()
function pointsOf(id, key, money) {
  const at = `${id} ${key} ${money}`
  if (!held.has(at)) {
    const found = []
    for (let date = COMMODITIES[id].lines[key].first; date <= LAST; date = plus(date, 1)) { const value = priceOn(id, key, date, money); if (value !== null) found.push({ date, value }) }
    held.set(at, found)
  }
  return held.get(at)
}
/* ---------- Falls, and what is left after inflation ---------- */

/** The first month of the price index, after that of any price; the one it was not published; and its last: one before the last price. */
const INDEX_FIRST = '1990-01-01', INDEX_WITHOUT = '2025-10-01', INDEX_LAST = '2026-10-01', NO_LINE = 'commodity:qa-corn', NO_INDEX = ['commodity:qa-cacao monthly', 'commodity:qa-gas monthly_europe']
const indexOn = (date) => 20 * Math.exp((Date.parse(date) - Date.parse('1960-01-01')) / DAY / 365.25 * 0.036)
const deepest = (points) => {
  if (points.some(({ value }) => value <= 0)) return null
  const falls = []
  let high = points[0], low = null
  const end = (recovered) => { if (low) falls.push({ from: high.date, low: low.date, change: round((low.value / high.value - 1) * 100, 4), recovered, ...(recovered ? {} : { until: points.at(-1).date }) }); low = null }
  for (const point of points) {
    if (point.value >= high.value) { end(point.date); high = point } else if (!low || point.value < low.value) low = point
  }
  end(null)
  return falls.sort((a, b) => a.change - b.change).slice(0, 5)
}
/** A line of months, the newest whole. Fewer of the older ones than the backend draws, as these lines are shorter than its own: each of two lines is thinned by itself, so that one lacks months the other has. */
const drawnMonths = (points, named) => drawnAs(points, [...named, ...points.slice(-12).map(({ date }) => date)], 300)
function inflated(id, key, points) {
  const falls = deepest(points), none = NO_INDEX.includes(`${id} ${key}`)
  const real = none ? [] : points.filter(({ date }) => date >= INDEX_FIRST && date <= INDEX_LAST && date !== INDEX_WITHOUT).map(({ date, value }) => ({ date, value: value / indexOn(date) })), end = real.at(-1)
  const ranges = none ? [] : [...RANGES.flatMap(([range, back]) => { const from = back > 1 ? on(real, monthsBack(end.date, back)) : null; return from ? [[range, from]] : [] }), ['All', real[0]]]
  const left = falls && deepest(real), last = end && indexOn(end.date), named = [...ranges.map(([, from]) => from.date), ...(left ?? []).flatMap(({ from, low, recovered }) => [from, low, recovered])]
  // In the money of the last month, where it is the price as traded.
  const drawn = none ? [] : drawnMonths(real.map(({ date, value }) => ({ date, value: six(value * last) })), named), at = real.findIndex(({ date }) => date > INDEX_WITHOUT)
  return {
    ...(falls ? { falls, fallsSince: points[0].date } : {}),
    afterInflation: {
      missing: none ? 'no_price_index' : null, index: none ? null : { id: 'macro:qa-inflation', kind: 'macro', name: 'Qa inflation' }, without: none ? [] : [INDEX_WITHOUT],
      ranges: ranges.map(([range, from]) => ({ key: range, from: from.date, changes: from.value > 0 && end.value > 0 ? [{ value: round((end.value / from.value - 1) * 100, 4), unit: 'percent', from: from.date, to: end.date, basis: MONTHLY, series: id }] : [] })),
      since: falls && real.length ? real[0].date : null, falls: left,
      ...(none || id === NO_LINE ? {} : { moneyOf: end.date, series: [{ key: id, name: COMMODITIES[id].name, points: drawn, holes: [{ from: real[at - 1].date, to: real[at].date }] }] }),
    },
  }
}
/** As the backend sends it where the index began to be counted in another way: nothing is measured across it. */
const recounted = (after, breaks) => ({
  ...after, since: null, falls: null, breaks, series: after.series.map((one) => ({ ...one, breaks })),
  ranges: after.ranges.map((range) => ({ ...range, changes: range.changes.filter(({ from }) => !breaks.some((date) => date > from)) })),
})
const thinned = (points, named) => points.filter(({ date }, index) => named.includes(date) || date >= '2026-11-15' || date === NEGATIVE || index === 0 || index === points.length - 1 || new Date(date).getUTCDay() === 3)
const YAHOO = 'Source: Yahoo Finance.', PINK = 'Source: The World Bank: Commodity Price Data (The Pink Sheet).'
const credit = (key, figures, ours) => ({ provider: monthlyLine(key) ? 'world_bank_prices' : 'yfinance', attribution: monthlyLine(key) ? PINK : YAHOO, figures, ...(ours.length ? { ours } : {}) })
/** No percent from or to a price of zero or less. */
const change = (key, from, to) => (from.value > 0 && to.value > 0 ? { value: round((to.value / from.value - 1) * 100, 4), unit: 'percent', from: from.date, to: to.date, basis: basisOf(key) } : null)
function belowHigh(points) { let high = 0; return points.map(({ date, value }) => { high = Math.max(high, value); return { date, value: round((value / high - 1) * 100, 3) } }) }
const unitIn = (key, unit, money) => (monthlyLine(key) || money === unit.currency ? unit : { kind: 'money', currency: money, per: unit.per })

/**
 * By grade: the month of the contract in front, whose own change since the day before is sent, or why there is none; whether the price of
 * a week ago was of another contract, where that is known; and of how many of the 64 daily moves the contract is not known.
 * `short`: the backend measures a week and a month on that contract, so many points from the change of the line, or says why it cannot.
 */
const IN_FRONT = {
  'commodity:qa-oil': { front: { delivery: '2027-02', unknown: 61 }, front_brent: { delivery: '2027-03', across: true, unknown: 46 } },
  'commodity:qa-gas': { front: { delivery: '2027-02', short: 4.5, unknown: 44 }, front_europe: { delivery: '2027-01', across: false, unknown: 45 } },
  'commodity:qa-corn': { front: { delivery: '2027-03', short: -3.7, unknown: 0 } },
  'commodity:qa-gold': { front: { noChange: 'contract_unknown', short: 'contract_unknown', unknown: 64 } },
  'commodity:qa-partial': { front: { noChange: 'no_price_before', short: 'no_price_before', unknown: 64 } },
}
/** Any other. */
const ONE_IN_FRONT = { delivery: '2027-03', across: false, unknown: 0 }
/** The days on which the line of the gas went to another contract, one a month since the first that is known: the last day of one, the first of the next. In August the days between are not known. Those of the corn are known from inside its last month, with no change since. */
const TURNS = [['2026-01-28', '2026-01-29'], ['2026-02-25', '2026-02-26'], ['2026-03-27', '2026-03-30'], ['2026-04-28', '2026-04-29'], ['2026-05-27', '2026-05-28'], ['2026-06-26', '2026-06-29'], ['2026-07-29', '2026-07-30'], ['2026-08-24', '2026-08-28'], ['2026-09-28', '2026-09-29'], ['2026-10-28', '2026-10-29'], ['2026-11-25', '2026-11-27'], ['2026-12-23', '2026-12-24']]
const monthOn = (date, months) => monthsBack(`${date.slice(0, 7)}-01`, -months).slice(0, 7)
const FRONT_CONTRACTS = { 'commodity:qa-gas front': { since: '2026-01-15', changes: TURNS.map(([from, to]) => ({ from, to, before: monthOn(to, 1), after: monthOn(to, 2) })) }, 'commodity:qa-corn front': { since: '2026-12-15', changes: [] } }

function study(id, { key = Object.keys(COMMODITIES[id].lines)[0], money = COMMODITIES[id].lines[key].unit.currency } = {}) {
  const { name, lines } = COMMODITIES[id], { title, unit: own, seed } = lines[key], monthly = monthlyLine(key), all = pointsOf(id, key, monthly ? own.currency : money), end = all.at(-1), unit = unitIn(key, own, money)
  const fronts = FRONT_CONTRACTS[`${id} ${key}`], { delivery, noChange, across, short, unknown } = (monthly ? null : IN_FRONT[id]?.[key] ?? ONE_IN_FRONT) ?? {}, sinceBefore = noChange ? null : change(key, all.at(-2), end)
  const ago = (months) => on(all, months ? monthsBack(end.date, months) : plus(end.date, -7))
  /** The change over a period: up to a month of the contract in front, where the backend measures it on that. */
  const over = (range, from) => {
    const made = change(key, from, end), brief = short !== undefined && ['1W', '1M'].includes(range)
    if (brief && typeof short === 'string') return { changes: [], noChange: short }
    return { changes: made ? [{ ...made, series: id, ...(brief ? { value: round(made.value + short, 4), delivery, acrossContracts: false } : range === '1W' && across !== undefined ? { acrossContracts: across } : fronts && from.date >= fronts.since ? { acrossContracts: true } : {}) }] : [] }
  }
  const ranges = [...RANGES.filter(([range]) => !monthly || !['1W', '1M'].includes(range)).flatMap(([range, back]) => (ago(back) ? [[range, ago(back)]] : [])), ['All', all[0]]]
  const more = monthly && id !== 'commodity:qa-gold' ? inflated(id, key, all) : {}, weekly = monthly ? drawnMonths(all, [...ranges.map(([, from]) => from.date), ...(more.falls ?? []).flatMap(({ from, low, recovered }) => [from, low, recovered])]) : thinned(all, fronts ? [fronts.since, ...fronts.changes.flatMap(({ from, to }) => [from, to])] : []), kept = new Set(weekly.map(({ date }) => date))
  const every = monthly ? { every: 'month' } : {}, usual = weekly.slice(12).map(({ date }, index) => ({ date, value: round(1.4 + 0.5 * Math.sin(index / 23 + seed), 3) }))
  const measures = [measure('below_high', PERCENT, monthly ? belowHigh(all).filter(({ date }) => kept.has(date)) : belowHigh(weekly), every), ...(monthly ? [] : [measure('usual_day', PERCENT, usual, { moves: { counted: 64, unknown } })])], ours = [...(monthly || money === own.currency ? [] : [roleOf(key)]), ...measures.map((one) => one.key)]
  const inMore = [...(more.falls ? ['falls'] : []), ...(more.afterInflation?.index ? ['after_inflation'] : [])]
  return {
    instrument: { id, kind: 'commodity', name }, value: { value: end.value, unit, date: end.date, says: roleOf(key) }, missing: null, change: sinceBefore && { ...sinceBefore, ...(delivery ? { delivery } : {}) }, ...(noChange ? { noChange } : {}), unit, series: [{ key: id, name, points: weekly, holes: [] }],
    ranges: ranges.map(([range, from]) => ({ key: range, from: from.date, ...over(range, from) })), ...(fronts ? { frontContracts: fronts } : {}),
    measures, pending: [], ...every, ...more, title, line: key, lines: Object.keys(lines).map((one) => ({ key: one, basis: basisOf(one), title: lines[one].title })), basis: basisOf(key), sources: [
      credit(key, [roleOf(key), ...measures.map((one) => one.key), ...inMore], [...ours, ...inMore]), ...(more.afterInflation?.index ? [{ provider: 'bls', attribution: 'Source: Qa Statistics, consumer prices.', figures: ['after_inflation'], ours: ['after_inflation'] }] : []),
    ],
  }
}

/* ---------- Price by delivery month ---------- */

/** Each contract: its month, its price in its own money on the last day and a year before. */
export const CURVE = {
  'commodity:qa-oil': {
    curve: [['2026-03', null, 61.5], ['2026-12', null, 60.2], ['2027-01', 71.2, 60], ['2027-02', 70.45, 59.7], ['2027-03', null, 59.4], ['2027-04', 68.9, 59.1], ['2027-05', 68.2, null], ['2027-06', null, 58.7], ['2027-09', 66.05, 58.2], ['2027-12', 64.8, 57.9], ['2028-06', 63.35, null]],
    curve_brent: [['2027-02', 74.9, 63.4], ['2027-03', 74.1, 63], ['2027-04', 73.2, 62.7]],
  },
  'commodity:qa-gas': { curve: [['2027-01', 3.444, null], ['2027-02', 3.126, null], ['2027-03', 2.336, null]], curve_europe: [['2027-01', 63.84, null], ['2027-02', 63.1, null]] },
  'commodity:qa-corn': { curve: [['2027-03', 441.25, null], ['2027-05', 449, null], ['2027-07', 455.5, null], ['2027-09', 452.75, null], ['2027-12', 461, null]] },
}
function curve(id, dates, money) {
  const { name, lines } = COMMODITIES[id], yearAgo = '2025-12-24', instruments = [{ id, kind: 'commodity', name }], empty = { instruments, every: null, dates, knownOn: null, rows: [], sources: [] }
  if (!CURVE[id]) return { ...empty, missing: lines.front ? 'not_yet' : 'no_source' }
  if (money === 'KRW') return { ...empty, missing: 'no_rate' }
  const rows = Object.entries(CURVE[id]).flatMap(([key, contracts]) => {
    const own = lines[key.replace('curve', 'front')].unit, counted = money ?? own.currency, unit = unitIn('front', own, counted)
    const written = (value, date) => (value === null ? null : counted === own.currency ? value : six(value / (own.cents ? 100 : 1) * RATES[own.currency](date) / RATES[counted](date)))
    return contracts.map(([delivery, now, before]) => ({
    instrument: id, line: key, delivery, figure: 'curve', unit, values: [written(now, LAST), written(before, yearAgo)], days: [now === null ? null : LAST, before === null ? null : yearAgo], newest: now === null ? null : { date: LAST, value: written(now, LAST) },
    }))
  })
  return { ...empty, rows, sources: [credit('front', ['curve'], (money ?? 'USD') === 'USD' ? [] : ['curve'])] }
}

/* ---------- Positions ---------- */

const THINGS = ['producer', 'swap_dealer', 'managed_money', 'other_reportable', 'small'], MONEY = ['dealer', 'asset_manager', 'leveraged_fund', 'other_reportable', 'small']
const COUNTED = '2026-12-21', PUBLIC = '2026-12-23'
const HELD = {
  'commodity:qa-oil': { title: 'Qa light oil (QAX) futures: open contracts', kinds: THINGS, first: '2006-06-13', open: 1_800_000, lines: ['positions'] },
  'commodity:qa-corn': { title: 'Qa corn (QAX) futures: open contracts', kinds: THINGS, first: '2006-06-13', open: 1_500_000, lines: ['positions'], calendar: false },
  'commodity:qa-cacao': { title: 'Qa cacao (QAX) futures: open contracts', kinds: THINGS, first: '2006-06-13', open: 175_000, lines: ['positions'] },
  'commodity:qa-gas': { title: 'Qa gas (QAX) futures: open contracts', kinds: THINGS, first: '2006-06-13', open: 1_490_000, lines: ['positions'] },
  ...Object.fromEntries(METALS.map((id) => [id, { title: 'Qa metal (QAX) futures: open contracts', kinds: THINGS, first: '2006-06-13', open: 440_000, lines: ['positions'] }])),
  'currency:qa-mark': { title: 'Qa mark (QAX) futures: open contracts', kinds: MONEY, first: '2006-06-13', open: 700_000, lines: ['positions'] },
  'index:qa-prices': { title: 'Qa Prices (E-mini, QAX) futures: open contracts', kinds: MONEY, first: '2006-06-13', open: 2_000_000, lines: ['positions'] },
  // Younger than the three years a usual range needs.
  'crypto:qa-bit': { title: 'Qa Bit (QAX) futures: open contracts', kinds: MONEY, first: '2025-03-18', open: 21_000, lines: ['positions'] },
  'yields:qa-land': { title: 'Qa Land 10-year note (QAX) futures: open contracts', kinds: MONEY, first: '2006-06-13', open: 4_600_000, lines: ['positions_2y', 'positions_10y', 'positions_30y'] },
}
const NAMES = () => new Map([...instrumentCommoditiesRows(), ...instrumentCurrenciesRows(), ...instrumentMarketsRows(), ...instrumentRatesRows()].map(({ id, kind, name }) => [id, { id, kind, name }]))
function positions(id, asked) {
  const instrument = NAMES().get(id), one = HELD[id]
  if (!one) return { instrument, value: null, missing: 'no_source', change: null, unit: null, series: [], ranges: [], measures: [], pending: [], line: asked, lines: [] }
  const key = asked === 'positions' && !one.lines.includes(asked) ? 'positions_10y' : asked, place = one.lines.indexOf(key), dates = []
  if (place < 0) return null
  for (let date = COUNTED; date >= one.first; date = plus(date, -7)) dates.unshift(date)
  // The last kind takes the other side of all the others. The first one ends on the highest it has ever been.
  const shareOf = (order, date, index) => (order === 0 ? (index === dates.length - 1 ? 24.5 : round(4 + 16 * Math.sin(index / 47), 2)) : round((order === 1 ? -9 : 3) + (12 - 2 * order) * Math.sin(index / (31 + 7 * order) + order + place), 2))
  const series = one.kinds.map((kind, order) => ({ key: kind, name: null, holes: [], points: dates.map((date, index) => ({ date, value: order < one.kinds.length - 1 ? shareOf(order, date, index) : round(-one.kinds.slice(0, -1).reduce((sum, _, other) => sum + shareOf(other, date, index), 0), 2) })) }))
  const contracts = (share) => Math.round(share / 100 * one.open), end = dates.at(-1), before = dates.at(-2)
  const holders = series.map(({ key: kind, points }, order) => {
    const [now, last] = [points.at(-1).value, points.at(-2).value], { place: usual } = measure(kind, PERCENT, points), short = contracts(20 + 3 * order), net = contracts(now), young = usual.years < 3
    return { key: kind, long: short + net, short, spread: order === 0 ? null : contracts(4), net, netShare: now, weekChange: order === 3 ? null : { from: before, net: net - contracts(last) }, place: { ...usual, usual: young ? null : usual.usual }, below: young ? null : round(points.filter(({ value }) => value < now).length / points.length * 100, 1) }
  })
  const ranges = [...RANGES.flatMap(([range, back]) => { const from = back ? monthsBack(end, back) : before; return from >= dates[0] ? [[range, dates.filter((date) => date <= from).at(-1)]] : [] }), ['All', dates[0]]]
  return {
    instrument, value: { value: one.open, unit: { kind: 'count', currency: null }, date: end, says: 'open_interest' }, missing: null, change: null, unit: PERCENT, series,
    ranges: ranges.map(([range, from]) => ({ key: range, from, changes: series.map(({ key: kind, points }) => ({ value: round(points.at(-1).value - points.find(({ date }) => date === from).value), unit: 'points', from, to: end, basis: null, series: kind })) })),
    measures: [], pending: [], title: one.title, line: key, lines: one.lines.map((name) => ({ key: name })), positions: { date: end, released: one.calendar === false ? null : PUBLIC, holders },
    sources: [{ provider: 'cftc', attribution: 'Source: Qa Futures Commission, positions of traders, futures only.', figures: ['open_interest', 'net_share'], ours: ['net_share'] }],
  }
}

/** What a commodity moved beside. The oil has it all, with currencies whose range is without 0 over ten years and none over five; the gold no quarters, the coal no inflation and only ranges that hold 0, and the corn no price by month to measure from. */
function exposure(id) {
  const source = COMMODITIES[id] ?? COMMODITIES['commodity:qa-oil'], head = { instrument: { id, kind: 'commodity', name: source.name }, traded: 'USD', currency: null, missing: null, others: [], effects: [] }
  if (id === 'commodity:qa-corn') return { ...head, traded: null, missing: 'no_source' }
  const many = id === 'commodity:qa-many', ends = [], swing = (place, seed, size) => round(size * Math.sin(place * 1.7 + seed) + size / 3 * Math.sin(place * 0.6 + seed), 2)
  for (let year = many ? 1980 : 2015; year <= 2026; year += 1) for (const last of ['03', '06', '09', '12']) if (`${year}-${last}` <= '2026-09') ends.push(`${year}-${last}-01`)
  const fund = (code, name) => ({ id: code, kind: 'fund', name }), rates = ends.map((end) => (end === '2025-12-01' ? null : round(3 + 2.5 * Math.sin(Number(end.slice(0, 4)) + Number(end.slice(5, 7)) / 12), 2)))
  const beside = [{ key: 'shares', instrument: fund('QAWLD', 'Qa World Shares ETF'), changes: ends.map((_, place) => swing(place, 2, 7)) }, { key: 'bonds', instrument: fund('QABND', 'Qa Broad Bond ETF'), changes: ends.map((_, place) => (place < 8 ? null : swing(place, 4, 3))) }]
  const named = instrumentCurrenciesRows().filter(({ id: one }) => /:qa-/.test(one)).slice(0, 7), all = many ? [...named, ...Array.from({ length: 20 }, (_, place) => ({ id: `currency:qa-other-${place + 1}`, kind: 'currency', name: `Qa other money ${place + 1}` }))] : named, linked = (months, seed, size) => all.map(({ id: one, kind, name }, place) => {
    const value = round(many ? (place % 3 ? 1 : -1) * size * (1.03 - place * 0.029) : size * Math.sin(place * 2 + seed), 3)
    return { instrument: { id: one, kind, name }, link: linkOf(value, months, all.length) }
  }).sort((a, b) => Math.abs(b.link.value) - Math.abs(a.link.value))
  const whole = id !== 'commodity:qa-gold', priced = many || id === 'commodity:qa-oil' || METALS.includes(id), parts = [...(whole ? ['quarters'] : []), 'currencies']
  return {
    ...head, title: source.lines.monthly.title,
    ...(whole ? { quarters: { ends, own: ends.map((_, place) => swing(place, 1, 18)), beside, inflation: priced ? { instrument: { id: 'macro:qa-inflation', kind: 'macro', name: 'Qa inflation' }, level: 4, rates, above: rates.map((rate) => (rate === null ? null : rate > 4)) } : null } } : {}),
    currencies: [{ key: '5Y', to: '2026-11-01', currencies: linked(60, 1, 0.3) }, { key: '10Y', to: '2026-11-01', currencies: linked(120, 2, id === 'commodity:qa-coal' ? 0.15 : 0.6) }],
    sources: [{ provider: 'world_bank_prices', attribution: PINK, figures: parts, ours: parts }, { provider: 'ecb', attribution: 'Source: Qa Central Bank, reference rates.', figures: ['currencies'], ours: ['currencies'] }],
  }
}

const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const positionsOrNone = (id, asked) => { const body = positions(id, asked); return body ? ok(body) : { status: 422, body: { detail: 'No such line here.' } } }
const UNSUPPORTED = { status: 422, body: { detail: { error: 'unsupported_currency', availableCurrencies: ['USD', 'EUR', 'KRW'] } } }
const fewFalls = (id, end, key, some) => {
  if (end === 'exposure') return ok(as(id, exposure('commodity:qa-oil')))
  const own = study('commodity:qa-oil', key === 'monthly' ? { key } : {})
  return key === 'monthly' ? ok(as(id, { ...own, falls: some(own.falls) }), 1500) : ok(as(id, own))
}
const as = (id, body) => ({ ...body, instrument: { id, kind: 'commodity', name: FAILING[id] } })
const FAILS = {
  'commodity:qa-limit': () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }),
  'commodity:qa-down': () => ({ status: 500, body: { detail: 'fixture failure' } }),
  'commodity:qa-refused': () => ({ status: 409, body: { detail: 'fixture refusal' } }),
  'commodity:qa-broken': () => ok(as('commodity:qa-broken', { ...study('commodity:qa-oil'), ranges: 'none' })),
  'commodity:qa-slow': (end) => ok(as('commodity:qa-slow', (end === 'exposure' ? exposure : study)('commodity:qa-oil')), 4000),
  // Longer than the site waits for any answer.
  'commodity:qa-stuck': (end) => ok(as('commodity:qa-stuck', (end === 'exposure' ? exposure : study)('commodity:qa-oil')), 12_000),
  'commodity:qa-many': (end, key) => (end === 'exposure' ? ok(as('commodity:qa-many', exposure('commodity:qa-many')), 5000) : ok(as('commodity:qa-many', study('commodity:qa-oil', key === 'monthly' ? { key } : {})), key === 'monthly' ? 3000 : 0)),
  'commodity:qa-many-early': (end, key) => { const came = FAILS['commodity:qa-many'](end, key), body = as('commodity:qa-many-early', structuredClone(came.body)); return { ...came, body: end === 'exposure' ? { ...body, quarters: { ...body.quarters, early: true }, currencies: body.currencies.map((one) => ({ ...one, early: true })) } : body } },
  'commodity:qa-many-two': (end, key) => fewFalls('commodity:qa-many-two', end, key, (falls) => falls.slice(0, 2)),
  'commodity:qa-many-none': (end, key) => fewFalls('commodity:qa-many-none', end, key, () => null),
  'commodity:qa-recounted': (end, key) => {
    const { status, body } = ok(as('commodity:qa-recounted', end === 'exposure' ? exposure('commodity:qa-oil') : key?.startsWith('positions') ? positions('commodity:qa-oil', key) : study('commodity:qa-oil', key ? { key } : {})))
    return { status, body: end === 'study' && key === 'monthly' ? { ...body, afterInflation: recounted(body.afterInflation, ['2008-01-01']) } : body }
  },
  ...Object.fromEntries([['commodity:qa-tardy', 'commodity:qa-oil'], ['commodity:qa-tardy-gas', 'commodity:qa-gas']].map(([id, own]) => [id, (end, key) => ok(as(id, end === 'exposure' ? exposure(own) : key?.startsWith('positions') ? positions(own, key) : study(own, key ? { key } : {})), end === 'study' && !key ? 4000 : 0)])),
  'commodity:qa-tardy-ore': (end, key) => (end === 'study' && !key ? { ...ok(as('commodity:qa-tardy-ore', study('commodity:qa-partial'))), held: { ms: 8500, then: 0 } } : { status: 500, body: { detail: 'fixture failure' } }),
  'commodity:qa-halved': (end, key) => (key === 'monthly' ? { status: 500, body: { detail: 'fixture failure' } } : ok(as('commodity:qa-halved', end === 'exposure' ? exposure('commodity:qa-oil') : study('commodity:qa-oil')))),
  'commodity:qa-new': () => ({ status: 404, body: { detail: 'No figures' } }),
}
/** What the backend answered, or that it has no such line. */
const answered = (own, end, key) => structuredClone(end === 'study' && key && key !== 'monthly' ? { ...ANSWERS[`${own}/study?currency=USD`], ...NOTHING, missing: 'no_source', line: key, basis: undefined } : end === 'related' ? { instrument: ANSWERS[`${own}/exposure`].instrument, own: null, peers: [], pending: [] }
  : ANSWERS[end ? `${own}/${end}${end === 'study' ? `?currency=USD${key ? `&line=${key}` : ''}` : ''}` : `values?instrument=${own}&figures=curve&dates=2026-12-24,2025-12-24&currency=USD`])
/** What a real one answers, under another name. */
const alike = (id, own, end, key) => {
  if (end) return as(id, key?.startsWith('positions') ? positions('commodity:qa-gas', key) : answered(own, end, key))
  const curves = answered(own)
  return { ...curves, instruments: curves.instruments.map((one) => ({ ...one, id, name: FAILING[id] })), rows: curves.rows.map((row) => ({ ...row, instrument: id })) }
}
/** One month of a price that took the place of another. */
function oneMonth(id, end, key) {
  const own = alike(id, 'commodity:lean-hogs', end, key)
  return key !== 'monthly' ? own : { ...own, value: { ...own.value, date: '2026-11-01' }, change: null, series: [], ranges: [], measures: [], falls: [], fallsSince: '2026-11-01', afterInflation: { ...own.afterInflation, missing: 'no_price_index', index: null, without: [], ranges: [], since: null, falls: null, moneyOf: null, series: [] } }
}
/** Its prices late, that by month of a reference price: of the goods that `title` names, or of those of the hogs. */
function lateReference(id, end, key, title) {
  const own = alike(id, 'commodity:lean-hogs', end, key)
  if (end !== 'study' || key?.startsWith('positions')) return ok(own)
  const titled = title ? { ...(key === 'monthly' ? { title } : {}), lines: own.lines.map((line) => (line.key === 'monthly' ? { ...line, title } : line)) } : {}
  return ok({ ...own, ...titled, ...(title ? { unit: { ...own.unit, per: 'tonne' } } : {}) }, 3000)
}
Object.assign(FAILS, {
  'commodity:qa-tardy-month': (end, key) => ok(alike('commodity:qa-tardy-month', 'commodity:palladium', end, key), end === 'exposure' ? 4000 : key === 'monthly' ? 2500 : 0),
  // The page is drawn without its price 2.5 seconds after it was asked for: the price comes long enough after that for a test to see it wait.
  // Its price has no reading.
  'commodity:qa-bare': (end, key) => { const body = alike('commodity:qa-bare', 'commodity:palladium', end, key); return ok(end === 'study' && !key?.startsWith('positions') ? { ...body, measures: [] } : body) },
  'commodity:qa-last-month': (end, key) => ok(alike('commodity:qa-last-month', 'commodity:palladium', end, key), !key || key === 'front' ? 7000 : 0),
  'commodity:qa-late-month': (end, key) => ok(alike('commodity:qa-late-month', 'commodity:palladium', end, key), end === 'exposure' ? 4000 : key === 'monthly' ? 2500 : 4500),
  'commodity:qa-late-hogs': (end, key) => lateReference('commodity:qa-late-hogs', end, key),
  'commodity:qa-late-metal': (end, key) => lateReference('commodity:qa-late-metal', end, key, 'Qa late metal, average of the month'),
  'commodity:qa-late-goods': (end, key) => ok(alike('commodity:qa-late-goods', 'commodity:lean-hogs', end, key), key === 'monthly' ? 3000 : 0),
  'commodity:qa-halved-month': (end, key) => (end === 'exposure' || key === 'monthly' ? { status: 500, body: { detail: 'fixture failure' } } : ok(alike('commodity:qa-halved-month', 'commodity:palladium', end, key))),
  'commodity:qa-month': (end, key) => ok(oneMonth('commodity:qa-month', end, key)),
  'commodity:qa-late-corn': (end, key) => ok(alike('commodity:qa-late-corn', 'commodity:palladium', end, key)),
  'commodity:qa-word': (end, key) => ok({ ...alike('commodity:qa-word', 'commodity:palladium', end, key), ...(end === 'exposure' ? { missing: 'a_word_nobody_knows' } : {}) }),
})
/** One of another kind that fails: its own invented answers say how. */
const FAILS_ELSEWHERE = /:qa-(limit|down|refused|broken|slow|stuck|new|late|limit-coin|stuck-bonds|slow-swings|soon-swings|lost-swings|late-swings|late-paid|many|halved|tardy)$/

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentCommoditiesFixture(path, query = new URLSearchParams()) {
  const money = query.get('currency') ?? undefined, asked = query.get('line'), values = path === '/v1/instruments/values'
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|related|exposure)$/) ?? [], id = values ? query.get('instrument') ?? '' : decodeURIComponent(name)
  if (values && ['commodity:qa-tardy', 'commodity:qa-tardy-gas', 'commodity:qa-recounted'].includes(id)) { const own = curve(id === 'commodity:qa-tardy-gas' ? 'commodity:qa-gas' : 'commodity:qa-oil', query.get('dates').split(','), money); return ok({ ...own, instruments: [{ id, kind: 'commodity', name: FAILING[id] }], rows: own.rows.map((row) => ({ ...row, instrument: id })) }) }
  if (FAILS[id]) return values && ['commodity:qa-slow', 'commodity:qa-stuck'].includes(id) ? ok(as(id, { ...curve('commodity:qa-oil', query.get('dates').split(','), money), instruments: [{ id, kind: 'commodity', name: FAILING[id] }], rows: [], missing: 'not_yet' })) : FAILS[id](end, asked)
  if (end === 'study' && asked?.startsWith('positions') && !FAILS_ELSEWHERE.test(id) && NAMES().has(id)) return id === 'commodity:qa-partial' ? { status: 500, body: { detail: 'fixture failure' } } : positionsOrNone(id, asked)
  if (REAL.includes(id)) return ok({ ...answered(id, end, asked ?? undefined), ...(money && money !== 'USD' && end === 'study' && !asked ? { ...NOTHING, missing: 'no_rate' } : {}) })
  if (!COMMODITIES[id]) return null
  if (values) return id === 'commodity:qa-partial' ? { status: 500, body: { detail: 'fixture failure' } } : money && !RATES[money] && money !== 'KRW' ? UNSUPPORTED : ok(curve(id, query.get('dates').split(','), money))
  const instrument = { id, kind: 'commodity', name: COMMODITIES[id].name }
  if (end === 'exposure') return id === 'commodity:qa-partial' ? { status: 500, body: { detail: 'fixture failure' } } : ok(exposure(id))
  if (end === 'related') return ok({ instrument, own: null, peers: [], pending: [] })
  const key = asked ?? undefined, none = NOTHING
  if (key && !COMMODITIES[id].lines[key]) return ok({ ...study(id), ...none, missing: 'no_source', line: key, basis: undefined })
  const converted = !monthlyLine(key ?? Object.keys(COMMODITIES[id].lines)[0])
  if (converted && money === 'KRW') return ok({ ...study(id, { key }), ...none, missing: 'no_rate' })
  return money && !RATES[money] && money !== 'KRW' ? UNSUPPORTED : ok(study(id, { key, money: converted ? money : undefined }))
}

/** Their rows in the search list. */
export const instrumentCommoditiesRows = () => [...Object.entries(COMMODITIES).map(([id, { name }]) => [id, name]), ...Object.entries(FAILING), ...REAL.map((id) => [id, answered(id, 'exposure').instrument.name])].map(([id, name]) => ({ id, kind: 'commodity', slug: id.split(':')[1], name, aliases: [`${name} price`] }))
