import { coinFunds, NO_COIN_FUNDS } from './instrument-coin-funds.mjs'
import { coinCompanies, NO_COIN_COMPANIES } from './instrument-coin-companies.mjs'
import { levelsOf, measure, monthsBack, on, PERCENT, plus, POINTS, RANGES, round, six, weekday } from './instrument-currencies.mjs'
import { GOVERNMENT_BONDS, linkAll, linkOf, throughTime, withMoves } from './links.mjs'

/**
 * Invented indexes, coins and company credit, as the backend sends them (`/v1/instruments/<id>/study`, `/related`, `/exposure` and
 * `/v1/instruments/values`): no name and no figure here is a real one.
 *
 * - `index:qa-prices`   an index of prices, with a second line that counts dividends
 * - `index:qa-paid`     quoted with dividends in, with a second line that does not count them
 * - `index:qa-small`    of prices, one line, and its source is three days behind the others
 * - `index:qa-reward`   with dividends, one line
 * - `index:qa-swings`   in points: no index of shares, so no return, no dividends and nothing around it
 * - Where a return came from: price and dividends where there are two lines, and nothing to tell apart where there is one; `qa-paid` has no five years, and both its lines only since 2012; `qa-partial` is of a backend that does not know it
 * - `crypto:qa-bit`     every reading; in won the backend has no rate, and in another money it says no
 * - `crypto:qa-ether`, `crypto:qa-young` (since 2024), `crypto:qa-fresh` (since this year: no year has ended)
 * - What each of them moved with, and a fund with a part of it: `qa-bit` has both, `qa-young` and `qa-fresh` are too young for the fund, prices of
 *   `qa-ether` are missing, and `qa-no-fund` and `qa-no-rates` are `qa-bit` without what the fund needs, and `qa-unheard` for a reason without words here. `qa-late-ties` sends them late, with one more, as a coin has them, `qa-no-ties` never; `index:qa-late-ties` sends the four of an index late
 * - Funds that hold it (instrument-coin-funds.mjs): seven of `qa-funds`, also `qa-funds-late` (and `-late-none` and `-late-down`, without them), one of `qa-funds-one`; those of `qa-funds-unread` have only the filed sizes; `qa-funds-limit`, `qa-funds-down` and `qa-funds-broken` fail there alone.
 *   `qa-ether` is of a backend from before them, and the others have none
 * - Companies that hold it (instrument-coin-companies.mjs), under the seven funds: seven of `qa-held`, one for each thing a row can say, and `qa-held-late` sends them late; one of `qa-held-one`, seventy of `qa-held-many`, none yet of
 *   `qa-held-none`; those of `qa-held-unread` can never be read, and `qa-held-broken` fails there alone. `qa-held-alone` has companies and no fund. The coins of the funds are of a backend from before them
 * - `credit:qa-bonds`   the one market of company bonds, by month, and `credit:qa-loans` with those that begin like it for the funds that hold them (instrument-bond-funds.mjs)
 * - `index:qa-crowd`    23 others around it, most of them close and with long names
 * - `index:qa-early`    the first one, and what the others did in a year starts a month before it: they come after the page
 * - `qa-partial`        its first chapter comes, and nothing else
 * - `qa-limit`, `qa-down`, `qa-refused`, `qa-broken`, `qa-slow`, `qa-slow-swings`, `qa-soon-swings`, `qa-lost-swings`, `qa-late-swings`, `qa-late-paid`, `qa-stuck`, `qa-new`: each way a page can fail or wait
 */
const LAST = '2026-12-24', INDEX = { kind: 'index', currency: null }, DAY = 86_400_000
const PAID = 'with_dividends', PRICES = 'without_dividends'
const MARKETS = {
  'index:qa-prices': { name: 'Qa Prices', first: '1990-01-02', level: 340, seed: 1, grows: 0.09, lines: { level: PRICES, total_return: PAID } },
  'index:qa-paid': { name: 'Qa Paid', first: '1992-01-02', level: 1500, seed: 2, grows: 0.07, lines: { level: PAID, price_only: PRICES } },
  'index:qa-small': { name: 'Qa Small', first: '2001-01-02', level: 100, seed: 3, grows: 0.05, last: '2026-12-21', lines: { level: PRICES } },
  'index:qa-reward': { name: 'Qa Reward', first: '1998-01-02', level: 900, seed: 4, grows: 0.08, lines: { level: PAID } },
  'index:qa-swings': { name: 'Qa Swings', first: '1995-01-03', level: 19, seed: 5, grows: 0, points: true, lines: { level: null } },
  'index:qa-partial': { name: 'Qa Partial', first: '2005-01-03', level: 60, seed: 6, grows: 0.04, lines: { level: PRICES } },
  'crypto:qa-bit': { name: 'Qa Bit', first: '2014-09-17', last: '2026-12-23', level: 420, seed: 7, grows: 0.42 },
  'crypto:qa-ether': { name: 'Qa Ether', first: '2017-11-09', last: '2026-12-23', level: 310, seed: 8, grows: 0.24 },
  'crypto:qa-young': { name: 'Qa Young', first: '2024-05-03', last: '2026-12-23', level: 0.00041, seed: 9, grows: -0.3 },
  'crypto:qa-fresh': { name: 'Qa Fresh', first: '2026-02-10', last: '2026-12-23', level: 12, seed: 10, grows: -0.5 },
  'credit:qa-bonds': { name: 'Qa company bonds', first: '1973-01-01', last: '2026-11-01', level: 1.6, seed: 11, grows: 0, points: true, months: true, lines: { spread: null, excess_premium: null } },
}
for (const way of ['', ' New', ' Soon', ' Stuck', ' Long']) MARKETS[`credit:qa-loans${way.toLowerCase().replace(' ', '-')}`] = { ...MARKETS['credit:qa-bonds'], name: `Qa${way} company loans` }
const HOLDERS = { 'crypto:qa-funds': 'Qa Funds', 'crypto:qa-funds-late': 'Qa Funds Late', 'crypto:qa-funds-late-none': 'Qa Funds Late None', 'crypto:qa-funds-late-down': 'Qa Funds Late Down', 'crypto:qa-funds-one': 'Qa Funds One', 'crypto:qa-funds-unread': 'Qa Funds Unread', 'crypto:qa-funds-limit': 'Qa Funds Limit', 'crypto:qa-funds-down': 'Qa Funds Down', 'crypto:qa-funds-broken': 'Qa Funds Broken',
  'crypto:qa-held': 'Qa Held', 'crypto:qa-held-late': 'Qa Held Late', 'crypto:qa-held-one': 'Qa Held One', 'crypto:qa-held-alone': 'Qa Held Alone', 'crypto:qa-held-many': 'Qa Held Many', 'crypto:qa-held-none': 'Qa Held None', 'crypto:qa-held-unread': 'Qa Held Unread', 'crypto:qa-held-broken': 'Qa Held Broken' }
const FAILING = { ...HOLDERS, 'crypto:qa-late-ties': 'Qa Late Ties', 'crypto:qa-no-ties': 'Qa No Ties', 'crypto:qa-no-fund': 'Qa No Fund', 'crypto:qa-no-rates': 'Qa No Rates', 'crypto:qa-unheard': 'Qa Unheard', 'index:qa-crowd': 'Qa Crowd', 'index:qa-late-ties': 'Qa Late Ties Index', 'index:qa-early': 'Qa Early', 'index:qa-limit': 'Qa Limit', 'index:qa-down': 'Qa Down', 'index:qa-refused': 'Qa Refused', 'index:qa-broken': 'Qa Broken', 'index:qa-slow': 'Qa Slow', 'index:qa-slow-swings': 'Qa Slow Swings', 'index:qa-soon-swings': 'Qa Soon Swings', 'index:qa-lost-swings': 'Qa Lost Swings', 'index:qa-late-swings': 'Qa Late Swings', 'index:qa-late-paid': 'Qa Late Paid', 'index:qa-stuck': 'Qa Stuck', 'index:qa-new': 'Qa New', 'crypto:qa-limit-coin': 'Qa Limit Coin', 'credit:qa-stuck-bonds': 'Qa Stuck Bonds',
  'credit:qa-bonds-thinned': 'Qa Bonds Thinned', 'credit:qa-bonds-thinned-late': 'Qa Bonds Thinned Late', 'credit:qa-bonds-late': 'Qa Bonds Late', 'credit:qa-bonds-whole': 'Qa Bonds Whole', 'credit:qa-bonds-down': 'Qa Bonds Down', 'credit:qa-bonds-behind': 'Qa Bonds Behind' }
const kindOf = (id) => id.split(':')[0], isCoin = (id) => kindOf(id) === 'crypto', ends = (id) => MARKETS[id].last ?? LAST
/** An answer whose lines of months were thinned as lines of days are. */
const withMonthsLeftOut = (sent) => { const some = (one) => ({ ...one, points: thinned(one.points) }); return sent.series ? { ...sent, series: sent.series.map(some), measures: sent.measures.map(some) } : sent }
/** A line whose newest month is still to come. */
const withoutNewest = (sent) => { const [one] = sent.series, points = one.points.slice(0, -1), end = points.at(-1); return { ...sent, value: { ...sent.value, value: end.value, date: end.date }, change: { ...sent.change, from: points.at(-2).date, to: end.date }, series: [{ ...one, points }], ranges: sent.ranges.map((range) => ({ ...range, changes: range.changes.map((change) => ({ ...change, to: end.date })) })), levels: undefined } }
/** One euro in dollars, on any day. */
export const euro = (date) => six(1.1 + 0.08 * Math.sin(Date.parse(date) / DAY / 400))
const RATES = { USD: () => 1, EUR: euro }

/** The falls of shares that the first coin went through (instrument-times.mjs): from the high to the low, how far, and when it was back. */
const DIPS = { 'crypto:qa-bit': [['2020-02-20', '2020-03-20', -43.8, '2020-09-02'], ['2022-01-05', '2022-10-11', -57.3, '2023-12-14']] }
/** What takes a smooth line down to each of them and back, as a logarithm. */
function dipOn(id, line, date) {
  for (const [high, low, change, back] of DIPS[id] ?? []) {
    const end = plus(back, 240), of = (day) => Math.log(smoothOn(id, line, day)), turns = [[high, 0], [low, Math.log(1 + change / 100) + of(high) - of(low)], [back, of(high) - of(back) - 0.008], [end, 0]]
    if (date <= high || date >= end) continue
    const next = turns.findIndex(([day]) => day >= date), [[from, start], [to, stop]] = [turns[next - 1], turns[next]]
    return start + ((stop - start) * (Date.parse(date) - Date.parse(from))) / (Date.parse(to) - Date.parse(from))
  }
  return 0
}

/** One figure of a line on a day, or null on a day without one. */
export function levelOn(id, line, date, money = 'USD') {
  const { first, months } = MARKETS[id]
  if (date < first || date > ends(id) || (months ? !date.endsWith('-01') : !isCoin(id) && !weekday(date))) return null
  return line === 'excess_premium' ? smoothOn(id, line, date) : six(smoothOn(id, line, date) * Math.exp(dipOn(id, line, date)) / RATES[money](date))
}
function smoothOn(id, line, date) {
  const { first, level, seed, grows, points, lines } = MARKETS[id]
  const days = (Date.parse(date) - Date.parse(first)) / DAY, years = days / 365.25, wave = 0.2 * Math.sin(days / (410 + 30 * seed) + seed) + 0.05 * Math.sin(days / 61 + seed) + 0.011 * Math.sin(days * 1.3 + seed)
  if (line === 'excess_premium') return round(0.5 * Math.sin(days / 900) - 0.05, 4)
  // Dividends are about two in a hundred a year, in the line that counts them.
  const counted = (lines?.level === PAID ? -1 : 1) * (line === 'total_return' || line === 'price_only' ? 0.02 * years : 0)
  return level * Math.exp((points ? 2 : 1) * wave + grows * years + counted)
}
const held = new Map()
/** Every day a line has, each worked out once. */
export function lineOf(id, line, money = 'USD') {
  const key = `${id} ${line} ${money}`
  if (!held.has(key)) {
    const found = []
    for (let date = MARKETS[id].first; date <= ends(id); date = plus(date, 1)) { const value = levelOn(id, line, date, money); if (value !== null) found.push({ date, value }) }
    held.set(key, found)
  }
  return held.get(key)
}
export const thinned = (points) => points.filter(({ date }, index) => date >= '2026-11-15' || index === 0 || index === points.length - 1 || new Date(date).getUTCDay() === 3)
export const PUBLISHED = { yfinance: 'Source: Yahoo Finance.', qa_exchange: 'Source: Qa Exchange, Qa Swings, retrieved from Yahoo Finance.', qa_note: 'Source: Board of Qa, notes on company bonds.' }
const credit = (provider, attribution, figures, ours = []) => ({ provider, attribution, figures, ...(ours.length ? { ours } : {}) })
const sourcesOf = (id, figures, ours) => (MARKETS[id]?.months ? [credit('federal_reserve_note', PUBLISHED.qa_note, figures)] : [credit('yfinance', MARKETS[id]?.points ? PUBLISHED.qa_exchange : PUBLISHED.yfinance, figures, ours)])
const basisOf = (id, line) => MARKETS[id].lines?.[line] ?? null
function change(id, line, from, to) {
  const inPoints = Boolean(MARKETS[id].points)
  return { value: round(inPoints ? to.value - from.value : (to.value / from.value - 1) * 100), unit: inPoints ? 'points' : 'percent', from: from.date, to: to.date, basis: basisOf(id, line) === PAID ? 'payouts' : null }
}
/**
 * Where the return of a line came from, on days that both lines have; `turned` is what one of its own money is worth on a day in the money it is
 * read in, and `money` why there is no such part. `other` is the line of the other basis, or null when nobody publishes it.
 */
export function returnParts(own, other, { basis, money, without, turned = () => 1 }) {
  const held = other && new Set(other.map(({ date }) => date)), all = held ? own.filter(({ date }) => held.has(date)) : own, last = all.at(-1)
  const parts = [['1Y', 12], ['5Y', 60], ['10Y', 120], ['All', null]].flatMap(([range, months]) => {
    const first = months ? on(all, monthsBack(last.date, months)) : all[0]
    if (!first || range === without || (!months && first.date > monthsBack(last.date, 12))) return []
    const yearly = range !== '1Y', years = yearly ? (Date.parse(last.date) - Date.parse(first.date)) / DAY / 365.25 : 1, a = (times) => round((times ** (1 / years) - 1) * 100, 4) + 0
    const at = (points, { date }) => points.find((point) => point.date === date).value, grew = last.value / first.value, beside = other && at(other, last) / at(other, first), rate = turned(last.date) / turned(first.date)
    const [price, whole] = basis === PAID ? [beside ?? grew, grew] : [grew, beside ?? grew]
    return [{ range, from: first.date, to: last.date, yearly, basis: basis === PAID || beside ? PAID : PRICES, total: a(whole * (money ? 1 : rate)), price: a(price), dividends: beside ? a(whole / price) : null, currency: money ? null : a(rate),
      without: { ...(beside ? {} : { dividends: basis === PAID ? 'in_the_price' : 'not_held' }), ...(money ? { currency: money } : {}) } }]
  })
  return parts.some(({ dividends, currency }) => dividends !== null || currency !== null) ? { parts } : { noParts: other ? 'short' : 'one_part' }
}
/** The other line of an index: the one that counts dividends beside the one that does not. */
export const besideLine = (id, line) => { const [key] = Object.entries(MARKETS[id].lines).find(([key, basis]) => key !== line && basis !== MARKETS[id].lines[line]) ?? []; return key ? lineOf(id, key) : null }
/** A backend that does not know where a return came from. */
const WITHOUT_PARTS = ['index:qa-partial']
const partsOf = (id, line) => (WITHOUT_PARTS.includes(id) || isCoin(id) || MARKETS[id].months ? {} : MARKETS[id].points ? { noParts: 'no_return' } : returnParts(lineOf(id, line), id === 'index:qa-paid' ? besideLine(id, line).filter(({ date }) => date >= '2012-03-01') : besideLine(id, line), { basis: basisOf(id, line), money: 'in_no_money', without: id === 'index:qa-paid' ? '5Y' : undefined }))
const yearOf = (points) => points.flatMap((point) => { const before = on(points, monthsBack(point.date, 12)); return before ? [{ date: point.date, value: round((point.value / before.value - 1) * 100, 3) }] : [] })
export function belowHigh(points) { let high = 0; return points.map(({ date, value }) => { high = Math.max(high, value); return { date, value: round((value / high - 1) * 100, 3) } }) }
const lower = (levels, points) => levels.map((one, index) => { const months = [12, 60, 120, 0][index], kept = months ? points.filter(({ date }) => date >= monthsBack(points.at(-1).date, months)) : points; return { ...one, below: round(kept.filter(({ value }) => value < points.at(-1).value).length / kept.length * 100, 1) } })

function study(id, { line = MARKETS[id].months ? 'spread' : 'level', currency = 'USD' } = {}) {
  const { name, points: inPoints, months, lines } = MARKETS[id], coin = isCoin(id), all = lineOf(id, coin ? 'price' : line, currency), end = all.at(-1), weekly = thinned(all)
  const unit = coin ? { kind: 'money', currency } : inPoints && months ? POINTS : INDEX, ago = (months_) => on(all, months_ ? monthsBack(end.date, months_) : plus(end.date, -7))
  const ranges = [...RANGES.filter(([key]) => !months || !['1W', '1M'].includes(key)).flatMap(([key, back]) => (ago(back) ? [[key, ago(back)]] : [])), ['All', all[0]]]
  const usual = weekly.slice(12).map(({ date }, index) => ({ date, value: round(0.7 + 0.2 * Math.sin(index / 23 + MARKETS[id].seed), 3) })), year = yearOf(weekly)
  const measures = months ? (line === 'spread' ? [measure('excess_premium', POINTS, lineOf(id, 'excess_premium'), { every: 'month', holes: [] })] : [])
    : inPoints ? [] : [measure('below_high', PERCENT, belowHigh(weekly)), measure('usual_day', PERCENT, usual), ...(year.length ? [measure('year_return', PERCENT, year)] : [])]
  const parted = partsOf(id, line)
  return {
    instrument: { id, kind: kindOf(id), name }, ...parted, value: { value: end.value, unit, date: end.date, says: coin ? 'price' : line }, missing: null, change: change(id, line, all.at(-2), end), unit,
    series: [{ key: id, name, points: months ? all : weekly, holes: [] }], ranges: ranges.map(([key, from]) => ({ key, from: from.date, changes: [{ ...change(id, line, from, end), series: id }] })),
    measures, pending: [], ...(months ? { every: 'month' } : {}),
    ...(lines ? { line, lines: Object.entries(lines).map(([key, basis]) => ({ key, ...(basis ? { basis } : {}) })), ...(basisOf(id, line) ? { basis: basisOf(id, line) } : {}) } : {}),
    ...(inPoints ? { levels: lower(levelsOf(all), all) } : {}),
    sources: sourcesOf(id, [coin ? 'price' : line, ...measures.map(({ key }) => key), ...(parted.parts ? ['parts'] : [])], [...(parted.parts ? ['parts'] : []), ...(coin && currency !== 'USD' ? ['price'] : []), ...measures.map(({ key }) => key)]),
  }
}

export const CHANGES = { change_1d: null, change_1w: 0, change_1m: 1, change_1y: 12, change_5y: 60 }
/** The changes of every index of shares, one row for each line; one in points has none. */
function markets(query) {
  const figures = query.get('figures').split(','), dates = query.get('dates').split(','), ids = Object.keys(MARKETS).filter((id) => kindOf(id) === 'index')
  const rows = figures.flatMap((figure) => ids.filter((id) => !MARKETS[id].points).flatMap((id) => Object.entries(MARKETS[id].lines).map(([line, basis]) => {
    const all = lineOf(id, line), end = all.at(-1), back = CHANGES[figure], from = back === null ? all.at(-2) : on(all, back ? monthsBack(end.date, back) : plus(end.date, -7)), { value } = change(id, line, from, end)
    return { instrument: id, line, basis, figure, unit: PERCENT, values: dates.map(() => value), days: dates.map(() => end.date), newest: { date: end.date, value, from: from.date } }
  })))
  return { instruments: ids.map((id) => ({ id, kind: 'index', name: MARKETS[id].name })), every: null, dates, knownOn: null, rows, sources: [credit('yfinance', PUBLISHED.yfinance, figures, figures)] }
}
/** The last price of each year. */
function yearEnds(id, currency) {
  const all = lineOf(MARKETS[id] ? id : 'crypto:qa-bit', 'price', currency), years = [...new Set(all.map(({ date }) => date.slice(0, 4)))], last = years.map((year) => all.findLast(({ date }) => date.startsWith(year)))
  return {
    instruments: [{ id, kind: 'crypto', name: MARKETS[id]?.name ?? FAILING[id] }], every: 'year', dates: years.map((year) => `${year}-01-01`), knownOn: null,
    rows: [{ instrument: id, line: null, figure: 'price', unit: { kind: 'money', currency }, values: last.map(({ value }) => value), days: last.map(({ date }) => date), newest: last.at(-1) }], sources: [credit('yfinance', PUBLISHED.yfinance, ['price'], currency === 'USD' ? [] : ['price'])],
  }
}

/** The usual day of each asset asked for, on each day asked for: of an index, one row for each line. */
function usualDays(ids, dates) {
  const of = (id) => (MARKETS[id] ? id : 'crypto:qa-bit'), nameOf = (id) => MARKETS[id]?.name ?? FAILING[id]
  if (ids.length > 8 || ids.some((id) => !nameOf(id))) return { status: 404, body: { detail: 'not_found' } }
  const rows = ids.filter((id) => !MARKETS[of(id)].points).flatMap((id) => Object.entries(MARKETS[of(id)].lines ?? { [null]: null }).map(([line, basis], place) => {
    const values = dates.map((date) => (monthsBack(date, 3) < MARKETS[of(id)].first ? null : round((isCoin(id) ? 1.4 : 0.5) + MARKETS[of(id)].seed / 20 + place / 100 + Number(date.slice(2, 4)) / 1000, 3)))
    return { instrument: id, line: basis ? line : null, ...(basis ? { basis } : {}), figure: 'usual_day', unit: PERCENT, values, days: dates.map((date, at) => (values[at] === null ? null : date < ends(of(id)) ? date : ends(of(id)))), newest: { date: ends(of(id)), value: values[0] } }
  }))
  return ok({ instruments: ids.map((id) => ({ id, kind: kindOf(id), name: nameOf(id) })), every: null, dates, knownOn: null, rows, sources: [credit('yfinance', PUBLISHED.yfinance, ['usual_day'], ['usual_day'])] })
}

const SHARES = [0, 1, 2, 5, 10], LAST_WEEK = '2026-12-18'
/** What a coin moved with by week, and a fund with a part of it. `noPortfolio`: why there is no such fund. */
function exposure(id, currency, noPortfolio = { 'crypto:qa-young': 'few_years', 'crypto:qa-fresh': 'few_years', 'crypto:qa-ether': 'price_gap' }[id] ?? null, more = []) {
  const { name, first } = MARKETS[id], turn = currency === 'EUR' ? 0.05 : 0, weeks = Math.floor((Date.parse(LAST_WEEK) - Date.parse(first)) / DAY / 7), fund = (code, called) => ({ id: code, kind: 'fund', name: called })
  const others = weeks < 52 ? [] : [[fund('SPY', 'Qa Tracker of 500'), 0.42], ...more.map(([code, called, link]) => [fund(code, called), link]), [fund('AGG', 'Qa Tracker of Bonds'), 0.31], [fund('GLD', 'Qa Tracker of Gold'), 0.12], [{ id: 'currency:qa-dollar', kind: 'currency', name: 'Qa Dollar' }, -0.35]].map(([instrument, link], place, all) => {
    return {
      instrument, windows: [['1Y', 52], ['3Y', 156], ['10Y', 520]].filter(([, long]) => long <= weeks).map(([key, long], index) => { return { key, link: linkOf(round(link + turn - index * 0.04, 3), long, all.length) } }),
      ...throughTime(round(link + turn, 3), Math.min(weeks, 520), place),
    }
  })
  const starts = Array.from({ length: 2023 - Number(first.slice(0, 4)) }, (_, index) => Number(first.slice(0, 4)) + 1 + index).map((year) => ({
    year, from: `${year - 1}-12-30`, mixes: SHARES.map((share) => ({
      share, yearly: round(7 + turn * 10 + (2026 - year) * 0.2 + share * 0.31, 2), worst: { value: round(-24 - share * (2024 - year) * 0.11, 2), from: '2022-01-07', to: '2022-10-14' },
      // The larger the part, the longer it waited: the largest still does.
      longest: { from: '2022-01-07', to: share === 10 ? LAST_WEEK : plus('2022-01-07', 7 * (100 + share)), over: share !== 10 }, swings: round(share * 1.6 + share * share * 0.05, 1),
    })),
  }))
  const parts = [...(others.length ? ['others'] : []), ...(noPortfolio ? [] : ['portfolio'])]
  return {
    instrument: { id, kind: 'crypto', name }, traded: 'USD', currency, missing: null, ...withMoves(others, { swing: 5 }), effects: [],
    ...(noPortfolio ? { noPortfolio } : { portfolio: { fund: fund('VT', 'Qa World Shares ETF'), currency, shares: SHARES, reset: 'quarter', without: ['costs', 'taxes'], to: LAST_WEEK, starts } }),
    sources: parts.length ? [credit('yfinance', PUBLISHED.yfinance, parts, parts)] : [],
  }
}

/** What an index moved with by week: bonds that something stood in for, goods with one earlier stretch, gold with none, a currency, and a fund that is not there for three years. */
function besideIndex(id, _currency, young = [[{ id: 'QANEW', kind: 'fund', name: 'Qa New Fund' }, [0.55]]]) {
  const fund = (code, called) => ({ id: code, kind: 'fund', name: called })
  const rows = [[fund('AGG', 'Qa Tracker of Bonds'), [0.42, 0.13, -0.07]], [fund('DBC', 'Qa Tracker of Goods'), [0.21, 0.28, 0.34]], [fund('GLD', 'Qa Tracker of Gold'), [-0.03, 0.06, 0.04]], [{ id: 'currency:qa-dollar', kind: 'currency', name: 'Qa Dollar' }, [-0.51, -0.45, -0.26]], ...young]
  // The new one has weeks, and no date yet with a year before it.
  const others = rows.map(([instrument, links], place) => ({
    instrument, windows: links.map((link, at) => ({ key: ['1Y', '3Y', '10Y'][at], link: linkOf(link, [52, 156, 520][at], rows.filter(([, all]) => all.length > at).length) })),
    ...throughTime(links[0], links.length > 1 ? 520 : 70, place), ...(links.length > 1 ? {} : { through: [] }),
  }))
  return {
    instrument: { id, kind: 'index', name: MARKETS[id].name }, traded: 'USD', currency: null, missing: null, effects: [],
    ...withMoves(others, {
      earlier: { AGG: [[2007, -0.36], [1997, -0.19, true], [1987, 0.38, true], [1977, 0.31, true], [1967, 0.32, true]], DBC: [[2007, 0.71]], 'currency:qa-dollar': [[2007, -0.31], [1997, -0.03]] },
      standIn: { AGG: GOVERNMENT_BONDS },
    }),
    sources: [credit('yfinance', PUBLISHED.yfinance, ['others'], ['others'])],
  }
}

const TIES = [0.94, 0.71, -0.22, 0.48]
function related(id, currency) {
  const { name, points: inPoints } = MARKETS[id], kind = kindOf(id), instrument = { id, kind, name }
  if (inPoints) return { instrument, own: kind === 'credit' ? null : { currency: null, missing: 'no_return', change: null, line: null }, peers: [], pending: [] }
  const money = isCoin(id) ? currency : 'USD', basis = basisOf(id, 'level')
  const year = (one, line) => {
    const all = lineOf(one, line, isCoin(one) ? money : undefined), end = all.at(-1), from = on(all, monthsBack(end.date, 12)) ?? all[0], kept = all.filter(({ date }) => date >= from.date)
    return { currency: money, missing: null, change: change(one, line, from, end), line: { from: from.date, to: end.date, values: Array.from({ length: 40 }, (_, index) => round(kept[Math.round(index * (kept.length - 1) / 39)].value / from.value * 100)) } }
  }
  // Compared on the same basis where the other has it.
  const lineIn = (one) => (isCoin(one) ? 'price' : Object.keys(MARKETS[one].lines).find((line) => MARKETS[one].lines[line] === basis) ?? 'level')
  const peers = Object.keys(MARKETS).filter((one) => one !== id && kindOf(one) === kind && !MARKETS[one].points).map((one, index) => (one === 'crypto:qa-fresh' || id === 'crypto:qa-fresh'
    ? { ...year(one, lineIn(one)), instrument: { id: one, kind, name: MARKETS[one].name }, link: null, basis: null, noTie: 'few_weeks' }
    : { ...year(one, lineIn(one)), instrument: { id: one, kind, name: MARKETS[one].name }, link: TIES[index % TIES.length], basis: null }))
  return { instrument, own: year(id, isCoin(id) ? 'price' : 'level'), peers: linkAll(peers, 53), ...(isCoin(id) && id !== 'crypto:qa-ether' ? NO_COIN_FUNDS : {}), pending: [], sources: [credit('yfinance', PUBLISHED.yfinance, ['change_1y'], ['change_1y'])] }
}

const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const LIMIT = () => ({ status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } })
export const UNSUPPORTED = { status: 422, body: { detail: { error: 'unsupported_currency', availableCurrencies: ['USD', 'EUR', 'KRW'] } } }
const as = (id, body) => ({ ...body, instrument: { id, kind: kindOf(id), name: FAILING[id] } })
const answer = (id, end, asked = {}) => (end === 'study' ? study(id, asked) : (end === 'exposure' ? (isCoin(id) ? exposure : besideIndex) : related)(id, asked.currency ?? 'USD'))
/** The first coin under another name, with its own answer of what it moved with. */
const bitWith = (id, besides) => (end, asked) => (end === 'exposure' ? besides(asked) : ok(as(id, answer('crypto:qa-bit', end, asked))))
/** The first coin under another name, with funds that hold it: `change` says what comes in place of the answer that has them. */
const heldBy = (id, count, change = (answer) => answer) => (end, { currency = 'USD', line }) => {
  const query = new URLSearchParams({ currency, ...(line ? { line } : {}) }), sent = instrumentMarketsFixture(`/v1/instruments/crypto:qa-bit/${end}`, query)
  if (sent.status !== 200) return sent
  return end === 'related' ? change(ok({ ...as(id, sent.body), noFunds: undefined, ...coinFunds(count, currency, RATES[currency]?.('2026-12-23') ?? null) })) : ok(as(id, sent.body))
}
/** With companies that hold it too. */
const alsoBy = (more) => (sent) => ({ ...sent, body: { ...sent.body, ...more } })
const CROWD = ['Qa World', 'Qa Europe Six Hundred', 'Qa Industrial Average', 'Qa Composite', 'Qa North 30', 'Qa Harbour Exchange Benchmark', 'Qa All Shares', 'Qa Mid 250', 'Qa Straits', 'Qa Top 40', 'Qa Coast 25', 'Qa Growth 100']
/** The same index with many around it: the weaker ones are sent first. */
function crowd() {
  const { peers, ...sent } = related('index:qa-prices', 'USD')
  return { ...sent, peers: Array.from({ length: 23 }, (_, place) => ({ ...peers[0], instrument: { id: `index:qa-crowd-${place}`, kind: 'index', name: `${CROWD[place % CROWD.length]}${place < CROWD.length ? '' : ' Two'}` }, link: linkOf(round(0.4 + place * 0.025, 3), 53, 23) })) }
}
/** The same index beside others whose year starts a month too early. */
function early() {
  const { peers, ...sent } = related('index:qa-prices', 'USD')
  return { ...sent, peers: peers.map((peer) => ({ ...peer, change: { ...peer.change, from: monthsBack(peer.change.from, 1) } })) }
}
const FAILS = {
  'crypto:qa-late-ties': bitWith('crypto:qa-late-ties', ({ currency }) => ok(as('crypto:qa-late-ties', exposure('crypto:qa-bit', currency, undefined, [['QQQ', 'Qa Tracker of Nasdaq', 0.47]])), 5000)),
  'crypto:qa-no-ties': bitWith('crypto:qa-no-ties', () => ({ status: 500, body: { detail: 'fixture failure' } })),
  'crypto:qa-no-fund': bitWith('crypto:qa-no-fund', ({ currency }) => ok(as('crypto:qa-no-fund', exposure('crypto:qa-bit', currency, 'fund_stopped')))),
  // A reason the site has no words for.
  'crypto:qa-unheard': bitWith('crypto:qa-unheard', ({ currency }) => ok(as('crypto:qa-unheard', exposure('crypto:qa-bit', currency, 'unheard_of')))),
  'crypto:qa-no-rates': bitWith('crypto:qa-no-rates', ({ currency }) => ok(as('crypto:qa-no-rates', exposure('crypto:qa-bit', currency, 'no_rate')))),
  'crypto:qa-funds': heldBy('crypto:qa-funds', 7), 'crypto:qa-funds-one': heldBy('crypto:qa-funds-one', 1),
  'crypto:qa-funds-late': heldBy('crypto:qa-funds-late', 7, (sent) => ({ ...sent, delayMs: 2500 })),
  'crypto:qa-funds-late-none': heldBy('crypto:qa-funds-late-none', 7, (sent) => ({ ...sent, body: { ...sent.body, ...NO_COIN_FUNDS }, delayMs: 2500 })),
  'crypto:qa-funds-late-down': heldBy('crypto:qa-funds-late-down', 7, () => ({ status: 500, body: { detail: 'fixture failure' }, delayMs: 2500 })),
  // The stored sizes cannot be read, however often they are asked for.
  'crypto:qa-funds-unread': heldBy('crypto:qa-funds-unread', 7, ({ body, ...sent }) => ({ ...sent, body: { ...body, pending: ['net_assets'], funds: body.funds.map(({ netAssets, ...fund }) => (netAssets?.source === 'filings' ? { ...fund, netAssets } : fund)) } })),
  'crypto:qa-funds-limit': heldBy('crypto:qa-funds-limit', 7, () => LIMIT()),
  'crypto:qa-funds-down': heldBy('crypto:qa-funds-down', 7, () => ({ status: 500, body: { detail: 'fixture failure' } })),
  'crypto:qa-funds-broken': heldBy('crypto:qa-funds-broken', 7, ({ body, ...sent }) => ({ ...sent, body: { ...body, funds: body.funds.map((fund) => ({ ...fund, instrument: { id: fund.instrument.id } })) } })),
  'crypto:qa-held': heldBy('crypto:qa-held', 7, alsoBy(coinCompanies(7))), 'crypto:qa-held-one': heldBy('crypto:qa-held-one', 7, alsoBy(coinCompanies(1, { notChecked: 0, coinNotNamed: 1 }))),
  'crypto:qa-held-late': heldBy('crypto:qa-held-late', 7, (sent) => ({ ...alsoBy(coinCompanies(7))(sent), delayMs: 2500 })),
  'crypto:qa-held-alone': heldBy('crypto:qa-held-alone', 7, (sent) => alsoBy({ ...coinCompanies(7), ...NO_COIN_FUNDS })(sent)),
  'crypto:qa-held-many': heldBy('crypto:qa-held-many', 7, alsoBy(coinCompanies(70))), 'crypto:qa-held-none': heldBy('crypto:qa-held-none', 7, alsoBy(NO_COIN_COMPANIES('none_reviewed'))),
  'crypto:qa-held-unread': heldBy('crypto:qa-held-unread', 7, alsoBy({ ...NO_COIN_COMPANIES('unavailable'), pending: ['holders'] })),
  'crypto:qa-held-broken': heldBy('crypto:qa-held-broken', 7, alsoBy({ holders: { ...coinCompanies(7).holders, count: null } })),
  'index:qa-crowd': (end) => ok(as('index:qa-crowd', end === 'related' ? crowd() : answer('index:qa-prices', end))),
  'index:qa-late-ties': (end, asked) => (end === 'exposure' ? ok(as('index:qa-late-ties', besideIndex('index:qa-prices', null, [])), 5000) : ok(as('index:qa-late-ties', answer('index:qa-prices', end, asked)))),
  'index:qa-early': (end, asked) => (end !== 'related' ? ok(as('index:qa-early', answer('index:qa-prices', end, asked))) : ok(as('index:qa-early', early()), 2000)),
  'index:qa-limit': LIMIT, 'crypto:qa-limit-coin': LIMIT,
  'index:qa-down': () => ({ status: 500, body: { detail: 'fixture failure' } }),
  'index:qa-refused': () => ({ status: 409, body: { detail: 'fixture refusal' } }),
  'index:qa-broken': () => ok(as('index:qa-broken', { ...study('index:qa-prices'), ranges: 'none' })),
  'index:qa-slow': (end, asked) => ok(as('index:qa-slow', answer('index:qa-prices', end, asked)), end === 'study' ? 4000 : 800),
  'index:qa-slow-swings': (end) => ok(as('index:qa-slow-swings', answer('index:qa-swings', end)), end === 'study' ? 6000 : 0),
  'index:qa-soon-swings': (end) => ok(as('index:qa-soon-swings', answer('index:qa-swings', end)), end === 'study' ? 6000 : 0),
  'index:qa-lost-swings': (end) => (end === 'study' ? { status: 500, body: { detail: 'fixture failure' } } : ok(as('index:qa-lost-swings', answer('index:qa-swings', end)))),
  'index:qa-late-swings': (end) => ok(as('index:qa-late-swings', answer('index:qa-swings', end)), end === 'study' ? 6000 : 0),
  'index:qa-late-paid': (end, asked) => ok(as('index:qa-late-paid', answer('index:qa-paid', end, asked))),
  // Longer than the site waits for any answer.
  'index:qa-stuck': () => ok(as('index:qa-stuck', study('index:qa-prices')), 12_000), 'credit:qa-stuck-bonds': () => ok(as('credit:qa-stuck-bonds', study('credit:qa-bonds')), 12_000),
  // Without the word of it, some months are not in either line; the other one comes after the page.
  'credit:qa-bonds-thinned': (end) => ok(as('credit:qa-bonds-thinned', withMonthsLeftOut(answer('credit:qa-bonds', end)))),
  'credit:qa-bonds-thinned-late': (end) => ok(as('credit:qa-bonds-thinned-late', withMonthsLeftOut(answer('credit:qa-bonds', end))), 4500),
  'credit:qa-bonds-late': (end) => ok(as('credit:qa-bonds-late', answer('credit:qa-bonds', end)), 4500),
  'credit:qa-bonds-down': () => ({ status: 500, body: { detail: 'fixture failure' } }),
  // The part that defaults do not explain has not its newest month: it is no reading of the first answer, only a line of its own.
  'credit:qa-bonds-behind': (end, { line }) => { const sent = line ? withoutNewest(study('credit:qa-bonds', { line })) : answer('credit:qa-bonds', end); return ok(as('credit:qa-bonds-behind', line ? sent : { ...sent, measures: [] })) },
  // Without the part that defaults do not explain.
  'credit:qa-bonds-whole': (end) => { const sent = answer('credit:qa-bonds', end); return ok(as('credit:qa-bonds-whole', { ...sent, lines: [{ key: 'spread' }], measures: [] })) },
  'index:qa-new': () => ({ status: 404, body: { detail: 'No figures' } }),
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentMarketsFixture(path, query = new URLSearchParams()) {
  const currency = query.get('currency') ?? 'USD', line = query.get('line') ?? undefined
  if (path === '/v1/instruments/values') {
    const id = query.get('instrument')
    if (query.get('kind') === 'index') return ok(markets(query))
    if (id && query.get('figures') === 'usual_day') return usualDays(id.split(','), query.get('dates').split(','))
    if (FAILS[id] === LIMIT) return LIMIT()
    if (!id || !(MARKETS[id] ?? FAILING[id]) || !isCoin(id)) return null
    return currency === 'KRW' ? ok({ instruments: [], every: 'year', dates: [], knownOn: null, missing: 'no_rate', rows: [], sources: [] }) : RATES[currency] ? ok(yearEnds(id, currency)) : UNSUPPORTED
  }
  const [, name = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(study|related|exposure)$/) ?? [], id = decodeURIComponent(name)
  if (FAILS[id]) return FAILS[id](end, { line, currency })
  if (!MARKETS[id] || (end === 'exposure' && !['crypto', 'index'].includes(kindOf(id)))) return null
  if (id === 'index:qa-partial' && end === 'related') return { status: 500, body: { detail: 'fixture failure' } }
  const none = { value: null, change: null, unit: null, series: [], ranges: [], measures: [], levels: undefined }
  if (line && !Object.hasOwn(MARKETS[id].lines ?? {}, line)) return ok({ ...study(id), ...none, missing: 'no_source', line, basis: undefined, sources: undefined })
  if (isCoin(id) && currency === 'KRW') return ok(end === 'study' ? { ...study(id), ...none, missing: 'no_rate', sources: undefined } : end === 'exposure' ? { ...exposure(id, 'USD'), currency, missing: 'no_rate', others: [], portfolio: undefined, noPortfolio: undefined, sources: [] } : { ...related(id, 'USD'), own: { currency, missing: 'no_rate', change: null, line: null }, peers: [], sources: undefined })
  if (isCoin(id) && !RATES[currency]) return UNSUPPORTED
  return ok(answer(id, end, { line, ...(isCoin(id) ? { currency } : {}) }))
}

/** Their rows in the search list. */
export const instrumentMarketsRows = () => [...Object.entries(MARKETS).map(([id, { name }]) => [id, name]), ...Object.entries(FAILING)].map(([id, name]) => ({ id, kind: kindOf(id), slug: id.split(':')[1], name, aliases: [`${name} market`] }))
