import 'server-only'
import { formatMonthYearTick } from '../format-date'
import { withViewParam } from '../view-params'
import type { EntryExitCell, Fall } from './charts-time'
import { ready } from './answer'
import { apart, breaksOf, count, day, each, flag, headOf, holesOf, lateIn, maybe, month, monthly, number, object, oneOf, orNull, points, refuse, sourcesIn, words, type Raw } from './contract'
import { formatInstrumentDate } from './format'
import { EARLY } from './indicator'
import { INSTRUMENT_KINDS } from './kinds'
import { BETWEEN, DIVIDENDS, gradeOf, JOINED, monthSays, monthTitle, noChangeWords, SPAN, type ByMonth, type CoinYears, type DailyMove, DailyMoves, type Deliveries, type Dividends, type Falls, type MarketKind, type MarketLine, type MarketRelated, type MarketStudy, type MonthOf, type NoChange, type PriceOf, type WorldMarkets, type WorldRow } from './markets'
import { moneyWords } from './money-words'
import { RECOUNTED_ALONE } from './recounted'
import { returnPartsIn } from './return-parts-reader'
import type { StudyMeasure, StudyRange, StudyView } from './study'
import { binsOf, changesIn, chapterOf, dailyMove, dateIn, edgeOf, hrefOf, lineOf, outlinesOf, peersIn, PERIODS, publishers, rangesOf, withChange } from './moving-reader'
import { closestFirst } from './related'
import type { InstrumentDate, InstrumentUnit, SeriesGap, SeriesMark, SeriesPoint } from './view'

/**
 * The one file that knows how the backend speaks of indexes, coins, commodities and company credit: `/study` for one of them, `/values`
 * for the markets of the world, for a coin at the end of each year and for a commodity by month of delivery, `/related` for those that move with it. It sends codes and figures;
 * the words are written here. The only arithmetic is what the contract leaves to the page: one year's last price over another's.
 */

export const basisIn = (value: unknown, where: string): Dividends => DIVIDENDS[oneOf('with_dividends', 'without_dividends')(value, where)]
const PRICE_OF: Readonly<Record<string, PriceOf>> = { front_contract: 'front contract', month_average: 'average of the month' }
const priceOf = (value: unknown, where: string): PriceOf => PRICE_OF[oneOf('front_contract', 'month_average')(value, where)]
/** What a month is the average of. Said whole or not at all, and only of a line by month. */
export function monthIn(raw: Raw, where: string, byMonth: boolean): { month?: MonthOf } {
  if (raw.priceOf === undefined && raw.average === undefined) return {}
  const of = oneOf('front_contract', 'reference_price')(raw.priceOf, `${where}.priceOf`), by = oneOf('published_mean', 'our_mean')(raw.average, `${where}.average`)
  return byMonth ? { month: { front: of === 'front_contract', ours: by === 'our_mean' } } : refuse(`${where}.priceOf`)
}
/** The backend says `payouts` of a change that counts dividends, and nothing of one that does not. */
export const dividendsOf = (change: Raw, where: string): Dividends => (maybe(oneOf('payouts'))(change.basis, `${where}.basis`) ? 'with dividends' : 'without dividends')

/** Why there is no figure. Rates that cannot be read now are a block that did not load, not one without a figure. */
export function missingIn<T extends string = never>(raw: Raw, ...more: readonly T[]): 'no_rate' | 'no_source' | T | null {
  const missing = maybe(oneOf<string>('no_rate', 'no_source', 'fx_rates_unavailable', ...more))(raw.missing, 'missing')
  if (missing === 'fx_rates_unavailable') throw new Error('The exchange rates cannot be read')
  return missing as 'no_rate' | 'no_source' | T | null
}

const FIGURES = { level: 'Level', parts: 'Return breakdown', total_return: 'Level with dividends', price_only: 'Level without dividends', price: 'Price', spread: 'Extra yield', excess_premium: 'Not explained by defaults', below_high: 'Below high', usual_day: 'Daily move', year_return: 'Past year', front: 'Price', monthly: 'Price' }
/** A month of delivery. */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/
const PERCENT: InstrumentUnit = { kind: 'percent' }, POINTS: InstrumentUnit = { kind: 'points' }, LEVEL: InstrumentUnit = { kind: 'index', decimals: 2 }

/** Four digits that count for a coin worth a fraction of the money it is read in: $0.04974. */
function priceIn(currency: string, value: number): InstrumentUnit {
  const own = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  return { kind: 'money', currency, ...(value > 0 && value < (own ? 1 : 100) ? { decimals: 3 - Math.floor(Math.log10(value)) } : {}) }
}

/** An amount of money for a measure of something: 445.75 cents a bushel. A price under ten has as many decimals as its publisher sent, and three once it is converted. */
function pricedPer(value: unknown, where: string, prices: readonly number[]): { unit: InstrumentUnit; currency: string; counted: string } {
  const raw = object(value, where), currency = words(raw.currency, `${where}.currency`), per = words(raw.per, `${where}.per`), cents = maybe(flag)(raw.cents, `${where}.cents`) === true
  oneOf('money')(raw.kind, `${where}.kind`)
  const lasts = prices.slice(-10), low = Math.max(...lasts.map(Math.abs)) < 10, sent = Math.max(2, ...lasts.map((price) => String(price).split('.')[1]?.length ?? 0)), size = /^\d+/.exec(per)?.[0]
  return {
    unit: { kind: 'money', currency, ...(low && sent > 2 ? { decimals: sent > 4 ? 3 : sent } : {}), ...(cents ? { cents } : {}) }, currency,
    counted: `in ${cents ? moneyWords(currency).replace(/dollars$/, 'cents') : moneyWords(currency)} ${size ? `per ${Number(size).toLocaleString('en-US')}${per.slice(size.length)}` : `a ${per}`}`,
  }
}

/** When the contract is known of none of the moves of a day, any can be the step from one contract to the next, which is no move of any price. Where it is known of some, "across front contracts" says enough. */
function doubtOf(value: unknown, where: string): { doubt?: string } {
  const raw = maybe(object)(value, where)
  if (!raw) return {}
  const counted = count(raw.counted, `${where}.counted`), unknown = count(raw.unknown, `${where}.unknown`)
  if (unknown > counted) refuse(where)
  return counted && unknown === counted ? { doubt: 'which contract each day was of is not known, so some moves can be steps between two contracts' } : {}
}

/** The readings a page has words for. `counted` is what its prices count: "without dividends", "in euros", "across front contracts, in euros a barrel". */
export const wordsOf = (counted: string) => (key: string, one: Raw, where: string) => {
  switch (key) {
    case 'below_high': return { label: 'Below high', name: `Below the last high, ${counted}`, unit: PERCENT }
    case 'usual_day': return { ...dailyMove(/(^|, )in /.test(counted) ? counted : undefined), ...doubtOf(one.moves, `${where}.moves`) }
    case 'year_return': return { label: 'Past year', name: `${counted.startsWith('with ') ? 'Return' : 'Change'} over 12 months, ${counted}`, unit: PERCENT }
    case 'excess_premium': return { label: 'Not explained by defaults', name: 'Extra yield not explained by defaults', unit: POINTS }
    default: return null
  }
}

/* ---------- /study ---------- */

/** What a page asks for. Only the price of a coin and of the front contract of a commodity is counted in the reader's money. */
export type MarketIn = { kind: MarketKind; money: string }

/** Whether the source marks the value as an early estimate. It is said only where it is so: without it nothing is known. */
const earlyIn = (value: Raw): { early?: true } => (maybe(flag)(value.early, 'value.early') ? { early: true } : {})
/** What stands before the day of the value. */
const dayOf = (months: boolean, { early }: { early?: true }) => (early ? EARLY : months ? 'Month' : 'Close')

const partsIn = (kind: MarketKind, raw: Raw) => (kind === 'index' ? returnPartsIn(kind, raw) : ready(null))
export function readMarketStudy(payload: unknown, id: string, { kind, money }: MarketIn): MarketStudy | null {
  const { raw, name } = headOf(payload, id, kind), goods = kind === 'commodity', line = INSTRUMENT_KINDS[kind].label, missing = missingIn(raw)
  const lines = (maybe(each((item, where): MarketLine => {
    const one = object(item, where), basis = one.basis === undefined ? null : (goods ? priceOf : basisIn)(one.basis, `${where}.basis`), of = goods ? monthIn(one, where, basis === 'average of the month') : {}, title = maybe(words)(one.title, `${where}.title`)
    return { key: words(one.key, `${where}.key`), basis, title: title && monthTitle(title, of.month), ...of }
  }))(raw.lines, 'lines') ?? [])
  if (missing) return { name, line, missing, money: null, shares: false, basis: null, title: null, lines, value: null, change: null, noChange: null, across: [], noChanges: {}, ofOne: false, chapter: null, levels: null, byMonth: ready(null), parts: partsIn(kind, raw), sources: [] }
  if (goods) return readCommodity(raw, { name, lines, money })
  const basis = maybe(basisIn)(raw.basis, 'basis'), shares = basis !== null, coin = kind === 'crypto', months = maybe(oneOf('month'))(raw.every, 'every') === 'month', sent = object(raw.unit, 'unit')
  if (shares && kind !== 'index') refuse('basis')
  oneOf(coin ? 'money' : kind === 'credit' ? 'points' : 'index')(sent.kind, 'unit.kind')
  if (coin && sent.currency !== money) refuse('unit.currency')
  oneOf(...(coin ? ['price'] : lines.map(({ key }) => key)))(object(raw.value, 'value').says, 'value.says')
  const unit: InstrumentUnit = coin ? priceIn(money, number(object(raw.value, 'value').value, 'value.value')) : kind === 'credit' ? POINTS : LEVEL, counted = shares ? basis : `in ${moneyWords(money)}`
  const { now, value, line: drawn, view, change } = chapterOf(raw, {
    kind, naming: publishers(raw.sources), writes: unit, unit: shares || coin ? 'percent' : 'points', months, label: coin ? 'Price' : kind === 'credit' ? 'Extra yield' : 'Level', wordsOf: wordsOf(counted),
    basis: (one, where) => { const says = dividendsOf(one, where); return !shares ? (says === 'with dividends' ? refuse(`${where}.basis`) : undefined) : says === basis ? says : refuse(`${where}.basis`) },
  })
  const bins = maybe(binsOf(drawn[0].date))(raw.levels, 'levels'), early = earlyIn(object(raw.value, 'value'))
  return {
    name, line, missing, money: coin ? money : null, shares, basis, title: null, lines, change, noChange: null, across: [], noChanges: {}, ofOne: false,
    value: { value, unit, dateLabel: dayOf(months, early), date: now }, ...early,
    chapter: { view, ...(coin ? { counted: `In ${moneyWords(money)}` } : {}), ...(shares || coin ? { context: counted } : kind === 'credit' ? { over: 'over US government bonds' } : { over: 'expected swings in share prices' }) },
    levels: bins && { value, date: now, ...early, unit, rows: outlinesOf(bins, value), bins: bins.map((one) => ({ key: one.key, label: one.label, below: one.below, bins: one.days.map((held, place) => ({ from: edgeOf(one, place), to: edgeOf(one, place + 1), count: held })) })) },
    byMonth: ready(null), parts: partsIn(kind, raw), sources: sourcesIn(raw.sources, FIGURES),
  }
}

const noChangeIn = maybe(oneOf<NoChange>('contract_unknown', 'no_price_before'))
/** The month of the contract that a change is of. The average of a month is of none. */
function deliveryIn(change: Raw, where: string, months: boolean): string | null {
  const delivery = maybe(words)(change.delivery, `${where}.delivery`)
  return delivery && (months || !MONTH.test(delivery)) ? refuse(`${where}.delivery`) : delivery
}
/** What each period says of its contracts. Over up to a month the change is of the one now in front, which is named, or there is none and it says why; over more it is of the line. */
const contractsIn = (months: boolean) => each((item, where) => {
  const range = object(item, where), changes = each(object)(range.changes, `${where}.changes`), noChange = noChangeIn(range.noChange, `${where}.noChange`), at = `${where}.changes`
  const delivery = changes.length ? deliveryIn(changes[0], at, months) : null, across = changes.some((one) => maybe(flag)(one.acrossContracts, `${at}.acrossContracts`) === true)
  if (noChange && changes.length) refuse(`${where}.noChange`)
  if (delivery && across) refuse(`${at}.acrossContracts`)
  return { key: words(range.key, `${where}.key`), delivery, noChange, across }
})

const DAY = 86_400_000
/** Whether the exchanges could trade on a day between two. */
const daysBetween = (from: InstrumentDate, to: InstrumentDate) => { for (let at = Date.parse(from) + DAY; at < Date.parse(to); at += DAY) if (new Date(at).getUTCDay() % 6) return true; return false }
/** The days on which the line goes to another contract, and since when they are known: all days of the line, which one of months has none of. The first day that is known of the new one is marked. */
function turnsIn(value: unknown, line: readonly SeriesPoint[]): { since: InstrumentDate; marks: readonly SeriesMark[] } | null {
  const where = 'frontContracts', raw = maybe(object)(value, where), drawn = new Set(line.map(({ date }) => date))
  if (!raw) return null
  const known = (one: unknown, at: string) => { const date = day(one, at); return drawn.has(date) ? date : refuse(at) }, since = known(raw.since, `${where}.since`)
  let last = since
  const marks = each((item, at): SeriesMark => {
    const one = object(item, at), from = known(one.from, `${at}.from`), to = known(one.to, `${at}.to`), after = words(one.after, `${at}.after`)
    if (from < last || to <= from || !MONTH.test(after)) refuse(at)
    last = to
    return { key: to, date: to, label: `Contract changes${daysBetween(from, to) ? ` after ${formatInstrumentDate(from)}` : ''}: ${formatInstrumentDate(after)}` }
  })(raw.changes, `${where}.changes`)
  return { since, marks }
}
/** So far back the changes of contract can be told apart: there is one a month at most. Over five years they would be a row of dots. */
const MARKED_DAYS = 370

/**
 * The price of a commodity: of its front contract, or the average of each month, which stays in its own money. The line runs from one
 * contract to the next, so its last step can be between two. The change since the day before is only that of the contract in front,
 * and is left out where the backend does not name it.
 */
function readCommodity(raw: Raw, { name, lines, money }: Pick<MarketStudy, 'name' | 'lines'> & { money: string }): MarketStudy {
  const basis = priceOf(raw.basis, 'basis'), months = maybe(oneOf('month'))(raw.every, 'every') === 'month', said = object(raw.value, 'value'), early = earlyIn(said), line = oneOf(...lines.map(({ key }) => key))(raw.line, 'line')
  const sent = each(object)(raw.series, 'series').flatMap((one) => each((point, where) => number(object(point, where).value, `${where}.value`))(one.points, 'series.points')), { unit, currency, counted } = pricedPer(raw.unit, 'unit', sent)
  // `says` is what the line is, whatever its grade.
  oneOf(months ? 'monthly' : 'front')(said.says, 'value.says')
  const own = lines.find(({ key }) => key === line)
  if (months !== (basis === 'average of the month') || own?.basis !== basis) refuse('basis')
  if (!months && currency !== money) refuse('unit.currency')
  const month = own?.month, title = monthTitle(words(raw.title, 'title'), month), of: ReturnType<typeof monthSays> = months ? monthSays(name, title, month) : { says: basis ?? '' }, inOwn = `in ${moneyWords(currency)}`
  const head = {
    name, line: months ? `${counted.charAt(3).toUpperCase()}${counted.slice(4)}` : `Front contract, ${counted.slice(3)}`, missing: null, money: currency, shares: false, basis, title, lines, ...(month ? { month } : {}), levels: null, parts: ready(null), sources: sourcesIn(raw.sources, FIGURES),
  }
  // A series that takes the place of another can have one month so far: a value, with nothing yet to draw or to compare it with.
  if (months && raw.change === null && !sent.length) {
    const to = dateIn(true)(said.date, 'value.date'), alone = { ...raw, afterInflation: { missing: 'no_price_index' } }
    return {
      ...head, value: { value: number(said.value, 'value.value'), unit, dateLabel: dayOf(true, early), date: to }, ...early, change: null, noChange: null, across: [], noChanges: {}, ofOne: false, chapter: null,
      byMonth: apart('commodity', () => byMonthOf(alone, { title, ...(month ? { month } : {}), ofMonth: of, counted: inOwn, to, ...early, priced: counted, below: undefined, traded: new Set() })),
    }
  }
  const [traded, beside] = [months ? basis : 'across front contracts', 'as traded'].map((how) => wordsOf(`${how}, ${counted}`))
  const { now, value, line: drawn, view, change } = chapterOf(raw, {
    kind: 'commodity', naming: publishers(raw.sources), writes: unit, months, label: 'Price', wordsOf: (...one) => { const says = traded(...one); return says && { ...says, asTraded: beside(...one)?.name } },
    basis: (one, where) => (priceOf(one.basis, `${where}.basis`) === basis ? basis : refuse(`${where}.basis`)),
  })
  const delivery = raw.change === null ? null : deliveryIn(object(raw.change, 'change'), 'change', months), noChange = noChangeIn(raw.noChange, 'noChange')
  if (noChange && change) refuse('noChange')
  const periods = contractsIn(months)(raw.ranges, 'ranges'), across = periods.flatMap(({ key, across }) => (across ? [key] : [])), turns = turnsIn(raw.frontContracts, drawn), named = (month: string) => `${formatInstrumentDate(month)} contract` as const
  const ranges = view.ranges.map((range, index): StudyRange => {
    const { key, delivery: of, noChange: why, across: crosses } = periods[index], marks = turns && Date.parse(now) - Date.parse(range.from) <= MARKED_DAYS * DAY ? turns.marks.filter(({ date }) => date > range.from) : []
    const known = turns !== null && turns.since <= range.from, late = turns && !known && Date.parse(now) - Date.parse(range.from) <= MARKED_DAYS * DAY ? `known since ${formatInstrumentDate(turns.since)}` : null
    return {
      ...range, ...(crosses ? { changes: range.changes.map((one) => ({ ...one, period: `${one.period}, ${BETWEEN}` })) } : {}),
      ...(of ? { context: known && !marks.length ? `${named(of)}, ${counted}` : `${named(of)} alone, ${counted}. ${JOINED}` } : why ? { context: `${basis}, ${counted}. ${noChangeWords([range.late ?? `over ${SPAN[key]}`], why)}` } : {}),
      ...(marks.length ? { marks: { label: ['Contract changes', late].filter(Boolean).join(', '), marks } } : late ? { marks: { label: `Contract ${late}`, marks } } : {}),
    }
  })
  const below = view.measures.find(({ key }) => key === 'below_high')
  return {
    ...head,
    byMonth: months && raw.afterInflation !== undefined ? apart('commodity', () => byMonthOf(raw, { title, ...(month ? { month } : {}), ofMonth: of, counted: inOwn, to: now, ...early, own: view, priced: counted, below, traded: new Set(view.ranges.flatMap(({ key, changes }) => (changes.length ? [key] : []))) })) : ready(null),
    change: months ? change : change && delivery ? { ...change, basis: named(delivery) } : null,
    value: { value, unit, dateLabel: dayOf(months, early), date: now }, ...early, noChange, across,
    noChanges: Object.fromEntries(periods.flatMap(({ key, noChange: why }) => (why ? [[key, why]] : []))), ofOne: periods.some(({ delivery: of, noChange: why }) => of !== null || why !== null),
    chapter: { view: { ...view, ranges }, context: `${of.says}, ${counted}`, ...(of.about ? { about: of.about } : {}) },
  }
}

const monthsTo = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5))

/** So many falls are sent at most, the deepest. */
const MOST_FALLS = 5, NOT_DEEPEST = 'Not in the five deepest falls'
const monthAfter = (date: InstrumentDate, months: number) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1 + months, 1)).toISOString().slice(0, 7)
/**
 * How far under the peak of its fall a line stood, for each month of the falls that were sent: the points of the line are its values.
 * Every other month is a high, unless there are as many falls as are sent: then smaller ones are not among them, and it is not known, before, between and after them.
 */
function belowPeaks(line: readonly SeriesPoint[], falls: unknown, where: string, [since, to]: NonNullable<Falls['span']>): Pick<Falls, 'points'> & { gaps: SeriesGap[] } {
  const sent = each((item, at) => { const raw = object(item, at); return { from: month(raw.from, `${at}.from`), low: month(raw.low, `${at}.low`), depth: number(raw.change, `${at}.change`), end: orNull(month)(raw.recovered, `${at}.recovered`) ?? to, at } })(falls, where).sort((a, b) => (a.from < b.from ? -1 : 1))
  const values = new Map(line.map(({ date, value }) => [date, value])), below = new Map<InstrumentDate, number>()
  for (const { from, low, depth, end, at } of sent) {
    const peak = values.get(from)
    if (!peak || !values.has(low)) return refuse(at)
    // The month it is back in is a high of its own.
    for (const { date, value } of line) if (date >= from && date <= end) below.set(date, date === low ? depth : Math.min(0, Number(((value / peak - 1) * 100).toFixed(4))))
  }
  const all = sent.length < MOST_FALLS, known = all && sent.length ? line.map(({ date }) => ({ date, value: below.get(date) ?? 0 })) : [...below].map(([date, value]) => ({ date, value }))
  // The last month of one fall can be the first of the next.
  const blanks = all ? [] : [...sent, null].map((fall, place) => ({ from: place ? monthAfter(sent[place - 1].end, 1) : since, to: fall ? monthAfter(fall.from, -1) : to, reason: NOT_DEEPEST }))
  return { points: known, gaps: blanks.filter((blank) => blank.from <= blank.to) }
}

/** The price after inflation, and beside it the price as traded in the same months. Null from a backend from before the line. */
function lineAfter(raw: Raw, after: Raw, own: StudyView, { says, ...about }: ReturnType<typeof monthSays>, priced: string): NonNullable<ByMonth['real']>['line'] {
  if (after.series === undefined) return null
  const at = 'afterInflation.series', [one, ...others] = each(object)(after.series, at), moneyOf = month(after.moneyOf, 'afterInflation.moneyOf')
  if (!one || others.length) refuse(at)
  const line = monthly(points(one.points, `${at}[0].points`)), { breaks } = breaksOf(one, `${at}[0]`, 'month'), without = each(month)(after.without, 'afterInflation.without')
  if (line[line.length - 1].date !== moneyOf) refuse('afterInflation.moneyOf')
  const ranges = rangesOf({ naming: publishers(raw.sources), months: true }, moneyOf)(after.ranges, 'afterInflation.ranges')
  if (!ranges.length) refuse('afterInflation.ranges')
  return {
    // The figure it stands beside is of the last month. Before a break its money is that of no month, and the note under the chart says since when.
    context: `${says}, in ${formatInstrumentDate(moneyOf)} ${priced.slice(3).replace('US dollars', 'US$')}`, ...about,
    view: {
      unit: own.unit,
      series: [
        { key: 'real', label: 'After inflation', points: line, ...(breaks ? { breaks } : {}) },
        { ...own.series[0], key: 'traded', label: 'As traded', points: own.series[0].points.filter(({ date }) => date >= line[0].date && date <= moneyOf) },
      ],
      ranges: ranges.map((range) => ({ ...range, changes: range.changes.map((change) => ({ ...change, series: 'real' })) })),
      gaps: [
        ...holesOf(one.holes, `${at}[0].holes`, 'month', 'No prices').map((gap) => ({ ...gap, series: 'real', ...(without.some((date) => date >= gap.from && date <= gap.to) ? { reason: 'No price index' } : {}) })),
        ...(own.gaps ?? []).map((gap) => ({ ...gap, series: 'traded' })),
      ],
    },
  }
}

/** The falls as sent, the deepest first. `below`: how far under its high the line was each month, where that is known. `to`: the last month of the line, that a fall which goes on is counted to. */
const fallsOf = (value: unknown, where: string, { since, to, below, gaps, span }: { since: InstrumentDate; to: InstrumentDate; below: readonly SeriesPoint[]; gaps?: readonly SeriesGap[]; span?: Falls['span'] }): Falls => ({
  since, points: below, ...(gaps ? { gaps } : {}), ...(span ? { span } : {}),
  falls: each((item, at): Fall => {
    const raw = object(item, at), from = month(raw.from, `${at}.from`), low = month(raw.low, `${at}.low`), recovered = orNull(month)(raw.recovered, `${at}.recovered`), depth = number(raw.change, `${at}.change`), until = recovered === null ? maybe(month)(raw.until, `${at}.until`) ?? to : null
    if (depth >= 0 || from < since || low <= from || (recovered !== null && recovered <= low) || (until !== null && until < low)) refuse(at)
    const path = below.filter(({ date }) => date >= from && (recovered === null || date <= recovered)).map(({ date, value }, place, all) => ({
      step: monthsTo(from, date), value,
      ...(place > 0 && gaps?.some((gap) => gap.from > all[place - 1].date && gap.from <= date) ? { opens: true as const } : {}),
    }))
    return {
      key: from, label: `Low in ${formatInstrumentDate(low)}`, dates: `${formatInstrumentDate(from)} to ${formatInstrumentDate(recovered ?? until ?? to)}`, depth, from, low, recovered, monthsDown: monthsTo(from, low), monthsBack: recovered === null ? null : monthsTo(low, recovered),
      now: recovered === null ? below.at(-1)?.value ?? null : null, ...(path.length ? { path } : {}),
    }
  })(value, where),
})

/** The deepest falls, and the same price over the consumer prices of its money. */
function byMonthOf(raw: Raw, { below, traded, own, ofMonth, priced, ...head }: Pick<ByMonth, 'title' | 'counted' | 'to' | 'early' | 'month'> & { /** The price as traded, for a line of more than one month. */ own?: StudyView; ofMonth: ReturnType<typeof monthSays>; /** "in US dollars a barrel". */ priced: string; below: StudyMeasure | undefined; /** The periods that the price itself has a change over. */ traded: ReadonlySet<string> }): ByMonth {
  const after = object(raw.afterInflation, 'afterInflation'), missing = maybe(oneOf('no_price_index'))(after.missing, 'afterInflation.missing')
  const changes = missing ? [] : each((item, where) => { const range = object(item, where); return { key: words(range.key, `${where}.key`), made: each(object)(range.changes, `${where}.changes`)[0] } })(after.ranges, 'afterInflation.ranges')
  const ends = [...new Set(changes.flatMap(({ made }, index) => (made ? [month(made.to, `afterInflation.ranges[${index}].to`)] : [])))]
  if (ends.length > 1) refuse('afterInflation.ranges.to')
  const line = missing || !own ? null : lineAfter(raw, after, own, ofMonth, priced), { breaks } = breaksOf(after, 'afterInflation', 'month'), to = line?.view.series[0].points.at(-1)?.date ?? ends[0] ?? null
  const starts = missing ? [] : each((item, where) => month(object(item, where).from, `${where}.from`))(after.ranges, 'afterInflation.ranges')
  const afterFalls = () => {
    const since = month(after.since, 'afterInflation.since'), last = to ?? head.to
    if (!line) return fallsOf(after.falls, 'afterInflation.falls', { since, to: last, below: [] })
    const { points: below, gaps } = belowPeaks(line.view.series[0].points, after.falls, 'afterInflation.falls', [since, last])
    return fallsOf(after.falls, 'afterInflation.falls', { since, to: last, below, gaps: [...(line.view.gaps ?? []).filter(({ series }) => series === 'real'), ...gaps], span: [since, last] })
  }
  return {
    ...head, falls: raw.falls === undefined || raw.falls === null ? null : fallsOf(raw.falls, 'falls', { since: month(raw.fallsSince, 'fallsSince'), to: head.to, below: below?.points ?? [], gaps: below?.gaps }),
    real: missing ? null : {
      index: words(object(after.index, 'afterInflation.index').name, 'afterInflation.index.name'), to, without: each(month)(after.without, 'afterInflation.without').length, line, ...(breaks ? { breaks } : {}),
      changes: changes.map(({ key, made }, index) => {
        const from = made && maybe(month)(made.from, `afterInflation.ranges[${index}].from`)
        return { key, value: made ? number(made.value, `afterInflation.ranges[${index}].value`) : null, ...(from ? lateIn(key, from, ends[0]) : {}), ...(!made && traded.has(key) ? { missing: breaks?.some((date) => date > starts[index]) ? RECOUNTED_ALONE : 'Not calculated' } : {}) }
      }),
      falls: after.falls === null ? null : afterFalls(),
    },
    sources: sourcesIn(raw.sources, { falls: 'Deepest falls', after_inflation: 'Change after inflation' }),
  }
}

/* ---------- /values ---------- */

/** One grade of a commodity by month of delivery, on the last day and a year before. A month without a price that day is a hole, and is counted. */
export function readDeliveries(payload: unknown, id: string, { line, money }: { line: string; money: string }): Deliveries {
  const raw = object(payload, 'answer'), missing = missingIn(raw, 'not_yet'), grade = gradeOf(line), none = (why: Deliveries['missing']): Deliveries => ({ missing: why, terms: [], lines: [], without: 0, unit: { kind: 'money', currency: money }, counted: '', sources: [] })
  if (missing) return none(missing)
  const rows = each(object)(raw.rows, 'rows').flatMap((row, index) => {
    const where = `rows[${index}]`, delivery = words(row.delivery, `${where}.delivery`), values = each(orNull(number))(row.values, `${where}.values`), days = maybe(each(orNull(day)))(row.days, `${where}.days`)
    if (row.instrument !== id || row.figure !== 'curve' || !MONTH.test(delivery) || values.length !== 2 || (days && days.length !== 2)) refuse(where)
    return gradeOf(words(row.line, `${where}.line`)) === grade ? [{ delivery, values, days, unit: row.unit }] : []
  }).sort((a, b) => (a.delivery < b.delivery ? -1 : 1))
  if (rows.some(({ delivery }, index) => index > 0 && delivery === rows[index - 1].delivery)) refuse('rows.delivery')
  // The contract of a month ends before or in it: what comes before the first month with a price has ended, and is not one without a price.
  const asked = each(day)(raw.dates, 'dates'), ahead = rows.slice(Math.max(0, rows.findIndex(({ values: [now] }) => now !== null)))
  if (!ahead.length) return none('no_source')
  if (ahead[0].values[0] === null) return none('not_yet')
  const dayOf = (column: number) => ahead.flatMap(({ values, days }) => (values[column] === null ? [] : [days?.[column] ?? asked[column]])), first = ahead[0].delivery
  const { unit, currency, counted } = pricedPer(ahead[0].unit, 'rows[0].unit', ahead.flatMap(({ values: [now] }) => (now === null ? [] : [now])))
  if (currency !== money) refuse('rows.unit.currency')
  const drawn = (['Latest close', 'A year before'] as const).flatMap((label, column) => {
    const dates = [...new Set(dayOf(column))]
    // A curve is of one day.
    if (dates.length > 1) refuse('rows.days')
    return dates.length ? [{ key: label, label, date: dates[0], values: Object.fromEntries(ahead.map(({ delivery, values }) => [delivery, values[column]])) }] : []
  })
  return {
    missing: null, unit, counted, lines: drawn, without: ahead.filter(({ values: [now] }) => now === null).length, sources: sourcesIn(raw.sources, { curve: 'Price by delivery month' }),
    terms: ahead.map(({ delivery }) => ({ key: delivery, label: formatMonthYearTick(delivery) ?? delivery, name: formatInstrumentDate(delivery), at: monthsTo(first, delivery) })),
  }
}

/** Every index of shares. The one people quote is at its page's own address, its other line at the same with that line chosen. */
export function readWorldMarkets(payload: unknown): WorldMarkets {
  const raw = object(payload, 'answer'), { names, rows, date } = changesIn(raw, 'index'), called = new Map(names), found = new Map<string, { basis: Dividends; dates: string[]; row: WorldRow }>()
  for (const { id, figure, newest, raw: one, where } of rows) {
    const line = words(one.line, `${where}.line`), key = `${id} ${line}`, basis = basisIn(one.basis, `${where}.basis`), page = hrefOf('index', id)
    const { dates, row } = found.get(key) ?? { dates: [], row: { key, id, name: called.get(id) ?? refuse(`${where}.instrument`), href: line === 'level' ? page : withViewParam(page, 'figure', line), changes: Object.fromEntries(Object.values(PERIODS).map((period) => [period, null])) } }
    found.set(key, { basis, dates: newest ? [...dates, newest.date] : dates, row: withChange(row, PERIODS[figure], newest) })
  }
  return {
    date, periods: Object.values(PERIODS), sources: sourcesIn(raw.sources, Object.fromEntries(Object.keys(PERIODS).map((key) => [key, 'World markets']))),
    groups: (['without dividends', 'with dividends'] as const).map((basis) => ({
      basis, rows: [...found.values()].filter((one) => one.basis === basis).sort((a, b) => a.row.name.localeCompare(b.row.name)).map(({ dates, row }) => { const last = dates.sort().at(-1); return last === undefined || last === date ? row : { ...row, date: last } }),
    })).filter((group) => group.rows.length),
  }
}

const round = (value: number) => { const read = Number(value.toFixed(1)); return read === 0 ? 0 : read }
/** How much of its year a day has lived. */
const lived = (date: string) => { const year = Number(date.slice(0, 4)), first = Date.UTC(year, 0, 1); return ((Date.parse(date) - first) / 86_400_000 + 1) / ((Date.UTC(year + 1, 0, 1) - first) / 86_400_000) }

/** The last price of a year is where the next one starts. A year that still runs counts for the part of it that went by. */
export function readCoinYears(payload: unknown, id: string, money: string): CoinYears {
  const raw = object(payload, 'answer')
  if (missingIn(raw)) return { grid: null, money, missing: 'no_rate', sources: [] }
  const [row, ...others] = each(object)(raw.rows, 'rows')
  if (!row || others.length || row.instrument !== id || object(row.unit, 'unit').currency !== money) refuse('rows')
  oneOf('price')(row.figure, 'figure')
  const years = each(day)(raw.dates, 'dates').map((date) => Number(date.slice(0, 4))), values = each(orNull(number))(row.values, 'values'), days = each(orNull(day))(row.days, 'days'), to = years[years.length - 1], last = days[days.length - 1]
  if (values.length !== years.length || days.length !== years.length || years.some((year, index) => index > 0 && year !== years[index - 1] + 1)) refuse('values')
  const price = new Map(years.map((year, index) => [year, values[index]])), whole = !last || last.endsWith('-12-31')
  const cells = years.slice(1).flatMap((bought) => years.filter((year) => year >= bought).map((sold): EntryExitCell => {
    const start = price.get(bought - 1), end = price.get(sold)
    if (!start || !end) return { bought, sold, value: null, missing: 'No price' }
    const times = end / start, length = sold - bought + (sold === to && last ? lived(last) : 1), total = round((times - 1) * 100)
    return { bought, sold, total, value: length < 1 ? total : round((times ** (1 / length) - 1) * 100) }
  }))
  return { grid: cells.some(({ value }) => value !== null) ? { from: years[1], to, ...(whole ? {} : { lastDate: last }), cells } : null, money, missing: null, sources: sourcesIn(raw.sources, { price: 'Returns by holding period' }) }
}

/** The usual day of several assets of any kind, `id` first, on two days five years apart. Nothing when that one has none; another without it is left out. */
export function readDailyMoves(payload: unknown, id: string): DailyMoves {
  const raw = object(payload, 'answer'), names = each((item, where) => { const one = object(item, where); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments')
  if (names[0]?.[0] !== id || each(day)(raw.dates, 'dates').length !== 2) refuse('instruments')
  const held = new Map(each((item, where): readonly [string, readonly (number | null)[]][] => {
    const one = object(item, where), values = each(orNull(number))(one.values, `${where}.values`)
    oneOf('usual_day')(one.figure, `${where}.figure`)
    oneOf('percent')(object(one.unit, `${where}.unit`).kind, `${where}.unit.kind`)
    if (values.length !== 2) refuse(`${where}.values`)
    // Of an index, the line its page opens on.
    return (maybe(words)(one.line, `${where}.line`) ?? 'level') === 'level' ? [[words(one.instrument, `${where}.instrument`), values]] : []
  })(raw.rows, 'rows').flat())
  const rows = names.flatMap(([key, name]): DailyMove[] => { const [now, before] = held.get(key) ?? []; return typeof now === 'number' ? [{ key, name, now, before: before ?? null }] : [] })
  return rows[0]?.key === id ? { rows, sources: sourcesIn(raw.sources ?? [], { usual_day: 'Usual daily move' }) } : { rows: [], sources: [] }
}

/* ---------- /related ---------- */

const GROUPS: Readonly<Record<MarketKind, string>> = { index: 'Share indexes', crypto: 'Coins', commodity: 'Commodities', credit: 'Credit markets' }
const AROUND: Readonly<Record<MarketKind, string>> = { index: 'Related indexes', crypto: 'Related coins', commodity: 'Related commodities', credit: 'Related credit markets' }

/** More names than this cover each other on a phone. The table of the markets of the world has every one. */
export const ON_THE_WHEEL = 20

/** Null for one with nothing to compare: an index that is no price of shares, a money without a rate, the only one of its kind. */
export function readMarketRelated(payload: unknown, id: string, { kind, money }: MarketIn): MarketRelated | null {
  const { raw } = headOf(payload, id, kind), own = orNull(object)(raw.own, 'own')
  if (!own || maybe(oneOf('no_return', 'no_rate', 'no_source'))(own.missing, 'own.missing')) return null
  if (kind === 'crypto' && own.currency !== money) refuse('own.currency')
  const counted = kind === 'crypto' ? `in ${moneyWords(money)}` : dividendsOf(object(own.change, 'own.change'), 'own.change')
  const peers = peersIn(raw, own, {
    kind, group: GROUPS[kind], naming: publishers(raw.sources),
    basis: kind === 'crypto' ? () => `price, ${counted}` as `price, in ${string}` : dividendsOf,
    said: (change) => (kind === 'index' && change.basis !== counted ? change.basis ?? null : null),
  })
  const near = closestFirst(peers.map(({ connection }) => connection))
  return { connections: near.slice(0, ON_THE_WHEEL), held: near.length, line: lineOf(own.line, 'own.line'), counted, sources: sourcesIn(raw.sources, { change_1y: AROUND[kind] }) }
}
