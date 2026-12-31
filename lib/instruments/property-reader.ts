import 'server-only'
import { day, each, maybe, number, object, oneOf, orNull, periodOf, refuse, sourcesIn, startOf, unitOf, words, NOT_PUBLISHED } from './contract'
import { creditsOf, drawnOf, lineIn, lineOf, measureOf, ownLine, rangesOf, since } from './country-line-reader'
import { AFTER_INFLATION, BEFORE_INFLATION, COMMERCIAL_KINDS, HOMES, HOMES_PRICED, LOANS, LOAN_TYPES, PERCENT, restOf, type AveragePrice, type CommercialKind, type CommercialPrices, type HomePrices, type HomesAndIncomes, type HomesPriced, type LoanRates, type LoansAgreed, type LoanTypes } from './property'
import { RECOUNTED_ALONE } from './recounted'
import type { InstrumentDate, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of property: seven lines of `/study` of a country. An answer of
 * another shape is refused whole. A country without a line is null.
 */
const REAL = 'house_price_index_real', NOMINAL = 'house_price_index', NEW_RATE = 'new_home_loan_rate', ALL_RATE = 'home_loan_rate', AREA = 'euro_area', RATIO = 'price_to_income', FROM_AVERAGE = 'from_own_average', LENT = 'new_home_loans', SHORT = 'new_home_loans_variable', QUARTERS = 'quarter_sum', COMMERCIAL = 'commercial_property_prices', AVERAGE = 'average_home_price'
export const PROPERTY_LINES = { prices: REAL, rates: NEW_RATE, incomes: RATIO, loans: LENT, types: SHORT, commercial: COMMERCIAL, average: AVERAGE } as const

/* ---------- House prices ---------- */

export function readHomePrices(payload: unknown, id: string): HomePrices | null {
  const raw = lineIn(payload, id, REAL, 'quarter')?.raw
  if (!raw) return null
  const { base } = object(raw.unit, 'unit'), lines = each((item, where) => lineOf(item, where, 'quarter'))(raw.series, 'series')
  oneOf('index')(object(raw.unit, 'unit').kind, 'unit.kind')
  oneOf('after_inflation')(raw.basis, 'basis')
  if (lines[0]?.key !== id) refuse('series')
  const drawn = lines.filter(({ key }) => key === id || key === NOMINAL), named = drawn.map((line) => ({ line, label: line.key === id ? AFTER_INFLATION : BEFORE_INFLATION }))
  const all = rangesOf(raw, 'quarter', 'percent', new Set(drawn.map(({ key }) => key)))
  // One index says nothing of a home by itself: each range is drawn as the change since it began.
  const ranges = all.flatMap((range): SeriesRange[] => (since(drawn[0], range, id).length ? [{ ...range, series: named.map(({ line, label }) => ({ ...drawnOf(line, label), points: since(line, range, line.key) })) }] : []))
  const gaps = drawn.flatMap((line) => line.gaps), to = drawn[0].points[drawn[0].points.length - 1].date, whole = ranges[ranges.length - 1]
  if (!all.length) refuse('ranges')
  const sent = maybe(each((item, where) => {
    const fall = object(item, where), quarter = (key: string) => periodOf(day(fall[key], `${where}.${key}`), 'quarter', `${where}.${key}`), change = number(fall.change, `${where}.change`)
    if (change >= 0) refuse(`${where}.change`)
    return { percent: -change, from: quarter('from'), low: quarter('low'), back: orNull(() => quarter('recovered'))(fall.recovered, `${where}.recovered`) }
  }))(raw.falls, 'falls'), first = maybe(day)(raw.fallsSince, 'fallsSince'), began = first && periodOf(first, 'quarter', 'fallsSince')
  // A range that goes over a new way of counting has no change, and one without a change of the first line is not offered.
  const lost = (key: string) => (key === id ? ranges.length < all.length : ranges.some(({ changes }) => !changes.some(({ series }) => series === key)))
  const anew = whole ? named.flatMap(({ line, label }) => { const from = (line.breaks ?? []).filter((date) => date <= to); return from.length && lost(line.key) ? [{ of: label, from, alone: line.key !== id }] : [] }) : []
  return {
    // Where not one range has a change of it, the index is drawn as it is, up to a new way of counting and from there.
    view: whole ? { series: whole.series!, unit: PERCENT, ranges, measures: [], gaps } : { series: named.map(({ line, label }) => drawnOf(line, label)), unit: { kind: 'index' }, ranges: all, measures: [], gaps },
    counts: whole ? null : `Index${typeof base === 'string' ? `, ${base} = 100` : ''}`,
    anew, falls: sent && began ? { since: began, to, largest: sent.length ? { ...sent[0], atStart: sent[0].from === began } : null } : null,
    sources: creditsOf(raw, { [REAL]: 'prices after inflation', [NOMINAL]: 'prices before inflation', ...(sent ? { falls: 'largest fall' } : {}) }, Boolean(whole)),
  }
}

/* ---------- The average price ---------- */

/** In the money of the source, whatever the reader's is. What it is of has to be known: an average of other homes, or priced in another way, is refused whole. */
export function readAveragePrice(payload: unknown, id: string): AveragePrice | null {
  const raw = lineIn(payload, id, AVERAGE, 'month', 'quarter', 'year')?.raw
  if (!raw) return null
  const every = raw.every as AveragePrice['every'], of = object(raw.homePrice, 'homePrice'), sent = object(raw.unit, 'unit'), line = ownLine(raw, id, every)
  const homes = oneOf(...(Object.keys(HOMES_PRICED) as HomesPriced[]))(of.homes, 'homePrice.homes'), price = oneOf('sold', 'appraised')(of.price, 'homePrice.price')
  oneOf('money')(sent.kind, 'unit.kind')
  oneOf('current_prices')(raw.basis, 'basis')
  const ranges = rangesOf(raw, every, 'percent', new Set([id]))
  return {
    homes, price, per: oneOf('square metre', 'home')(sent.per, 'unit.per'), every, unit: { kind: 'money', currency: words(sent.currency, 'unit.currency'), decimals: 0 }, series: [drawnOf(line, HOMES_PRICED[homes].label)], ranges, gaps: line.gaps,
    sources: creditsOf(raw, { [AVERAGE]: 'average price' }, ranges.some(({ changes }) => changes.length > 0)),
  }
}

/* ---------- Commercial property ---------- */

/**
 * Two indexes of different years are never on one scale: a range draws both from its first period, in percent, and only
 * where the backend compares them (`sameStart`). Without that the homes are left out. Where nothing is measured of the
 * line itself, its index is drawn as it is.
 */
export function readCommercialPrices(payload: unknown, id: string): CommercialPrices | null {
  const raw = lineIn(payload, id, COMMERCIAL, 'month', 'quarter', 'half_year', 'year')?.raw
  if (!raw) return null
  const every = raw.every as CommercialPrices['every'], kind = oneOf(...(Object.keys(COMMERCIAL_KINDS) as CommercialKind[]))(raw.propertyKind, 'propertyKind'), { base } = object(raw.unit, 'unit')
  oneOf('index')(object(raw.unit, 'unit').kind, 'unit.kind')
  oneOf('current_prices')(raw.basis, 'basis')
  // Homes come more often: a new way of counting them can begin inside a period, which then has no figure of theirs.
  const lines = each((item, where) => { const one = object(item, where), breaks = maybe(each(day))(one.breaks, `${where}.breaks`); return lineOf(breaks ? { ...one, breaks: [...new Set(breaks.map((date) => startOf(date, every)))] } : one, where, every) })(raw.series, 'series')
  const [own] = lines, homes = lines.find(({ key }) => key === NOMINAL)
  if (own?.key !== id) refuse('series')
  const drawable = (ranges: readonly SeriesRange[], drawn: readonly (typeof own)[]) => ranges.filter((range) => drawn.every((line) => since(line, range, line.key).length))
  const single = rangesOf(raw, every, 'percent', new Set([id])), shared = homes && raw.sameStart !== undefined ? drawable(rangesOf(raw, every, 'percent', new Set([id, NOMINAL]), 'sameStart'), [own, homes]) : []
  if (!single.length) refuse('ranges')
  const drawn = shared.length ? [own, homes!] : [own], offered = shared.length ? shared : drawable(single, drawn), last = own.points[own.points.length - 1].date
  // The last period of both, the same in every range.
  const ends = shared.length ? [...new Set(each(object)(raw.sameStart, 'sameStart').flatMap((range, at) => each(object)(range.changes, `sameStart[${at}].changes`).map(({ to }) => periodOf(day(to, 'sameStart.to'), every, 'sameStart.to'))))] : [last]
  if (ends.length !== 1) refuse('sameStart.to')
  const [to] = ends, label = (line: typeof own) => (line === own ? COMMERCIAL_KINDS[kind].label : HOMES), first = drawn.map(({ points }) => points[0].date).sort().at(-1)!
  const ranges = offered.map((range): SeriesRange => ({ ...range, series: drawn.map((line) => ({ ...drawnOf(line, label(line)), points: since(line, range, line.key).filter(({ date }) => date <= to) })) }))
  const averaged = each(object)(raw.sources, 'sources').some(({ ours }) => Array.isArray(ours) && ours.includes(NOMINAL))
  return {
    kind, id, every, to, last, counts: ranges.length ? null : `Index${typeof base === 'string' ? `, ${base} = 100` : ''}`, unit: ranges.length ? PERCENT : { kind: 'index' }, ranges,
    series: ranges.length ? ranges[ranges.length - 1].series! : [drawnOf(own, label(own))], gaps: drawn.flatMap(({ gaps }) => gaps),
    anew: ranges.length && ranges.length < single.length ? drawn.flatMap((line) => { const from = (line.breaks ?? []).filter((date) => date > first && date <= to); return from.length ? [{ of: label(line), from, alone: false }] : [] }) : [],
    sources: creditsOf(raw, { [COMMERCIAL]: COMMERCIAL_KINDS[kind].label.toLowerCase(), ...(shared.length ? { [NOMINAL]: averaged ? 'averages of homes' : 'homes' } : {}) }, ranges.length > 0),
  }
}

/* ---------- Loans ---------- */

export function readLoanRates(payload: unknown, id: string): LoanRates | null {
  const raw = lineIn(payload, id, NEW_RATE, 'month')?.raw
  if (!raw) return null
  oneOf('percent')(object(raw.unit, 'unit').kind, 'unit.kind')
  const basis = maybe(oneOf('commissions_included'))(raw.basis, 'basis'), names: Readonly<Record<string, string>> = { [id]: LOANS.own, [ALL_RATE]: LOANS.all, [AREA]: LOANS.area }, lines = each((item, where) => lineOf(item, where, 'month'))(raw.series, 'series')
  if (lines[0]?.key !== id) refuse('series')
  const drawn = lines.filter(({ key }) => Object.hasOwn(names, key)), ranges = rangesOf(raw, 'month', 'points', new Set(drawn.map(({ key }) => key)))
  return { id, ...(basis ? { withCommissions: true } : {}), series: drawn.map((line) => drawnOf(line, names[line.key])), gaps: drawn.flatMap(({ gaps }) => gaps), ranges, sources: creditsOf(raw, { [NEW_RATE]: 'new loans', [ALL_RATE]: 'all loans', [AREA]: 'euro area' }, ranges.some(({ changes }) => changes.length > 0)) }
}

export function readLoanTypes(payload: unknown, id: string): LoanTypes | null {
  const came = lineIn(payload, id, SHORT, 'month')
  if (!came) return null
  const { raw, name } = came, lines = each((item, where) => lineOf(item, where, 'month'))(raw.series, 'series'), [own] = lines, area = lines.find(({ key }) => key === AREA)
  oneOf('percent')(object(raw.unit, 'unit').kind, 'unit.kind')
  if (own ? own.key !== id : lines.length) refuse('series')
  // One month alone is no line, and the backend then sends its figure without one.
  const only = own ? null : object(raw.value, 'value')
  if (only) oneOf(SHORT)(only.says, 'value.says')
  const last = only ? { date: periodOf(day(only.date, 'value.date'), 'month', 'value.date'), value: number(only.value, 'value.value') } : own.points[own.points.length - 1]
  // A part of a whole: another number is no share, and nothing would be left of it.
  if ([last, ...lines.flatMap(({ points }) => points)].some(({ value }) => value < 0 || value > 100)) refuse('series.points')
  const drawn = own ? [own, ...(area ? [area] : [])] : [], rest = LOAN_TYPES.long.toLowerCase()
  const ranges = drawn.length ? rangesOf(raw, 'month', 'points', new Set(drawn.map(({ key }) => key))).map((range) => ({ ...range, changes: range.changes.map((change) => ({ ...change, decimals: 1 })) })) : []
  const sources = creditsOf(raw, { [SHORT]: LOAN_TYPES.short.toLowerCase(), ...(drawn.length > 1 ? { [AREA]: 'euro area' } : {}) }, ranges.some(({ changes }) => changes.length > 0))
  return {
    id, name, month: last.date, share: last.value, rest: restOf(last.value), series: drawn.map((line) => drawnOf(line, line === own ? name : 'Euro area')), gaps: drawn.flatMap(({ gaps }) => gaps), ranges,
    sources: sources.map((source) => (source.figures.includes(LOAN_TYPES.short.toLowerCase()) ? { ...source, figures: [...source.figures, rest], ours: [...source.ours, rest] } : source)),
  }
}

/** Every quarter from one to another, both with them. */
function quartersBetween(from: InstrumentDate, to: InstrumentDate): InstrumentDate[] {
  const at = (date: InstrumentDate) => Number(date.slice(0, 4)) * 4 + Number(date.slice(-1)) - 1
  return Array.from({ length: at(to) - at(from) + 1 }, (_, step) => { const quarter = at(from) + step; return `${Math.floor(quarter / 4)}-Q${(quarter % 4) + 1}` })
}
const quarterOf = (month: InstrumentDate) => `${month.slice(0, 4)}-Q${Math.ceil(Number(month.slice(5, 7)) / 3)}`
const ofNames = { [LENT]: 'new home loans', [QUARTERS]: 'sum of each quarter' }
export function readLoansAgreed(payload: unknown, id: string): LoansAgreed | null {
  const raw = lineIn(payload, id, LENT, 'month')?.raw
  if (!raw) return null
  const measure = measureOf(raw, QUARTERS), unit = unitOf(raw.unit, 'unit')
  if (unit?.kind !== 'money-compact') return refuse('unit')
  if (!measure) return { unit, breaks: [], quarters: [], sources: sourcesIn(raw.sources, ofNames) }
  const { one, where } = measure
  oneOf('quarter')(one.every, `${where}.every`)
  if (unitOf(one.unit, `${where}.unit`)?.kind !== 'money-compact') refuse(`${where}.unit`)
  const { points: sums, breaks = [] } = lineOf(one, where, 'quarter'), of = new Map(sums.map(({ date, value }) => [date, value])), { points: months, breaks: anew = [] } = ownLine(raw, id, 'month')
  // The newest quarter that is over is there without a sum too.
  const ended = months.filter(({ date }) => Number(date.slice(5, 7)) % 3 === 0).map(({ date }) => quarterOf(date)), to = [sums[sums.length - 1].date, ...ended].sort().at(-1)!
  const why = (quarter: InstrumentDate) => {
    const held = months.filter(({ date }) => quarterOf(date) === quarter)
    return !held.length ? NOT_PUBLISHED : held.length < 3 ? 'Not all months published' : anew.some((date) => quarterOf(date) === quarter) ? RECOUNTED_ALONE : refuse(`${where}.points`)
  }
  return {
    unit, breaks, sources: sourcesIn(raw.sources, { [QUARTERS]: ofNames[QUARTERS] }),
    quarters: quartersBetween(sums[0].date, to).map((date) => { const value = of.get(date); return value === undefined ? { date, value: null, missing: why(date) } : { date, value } }),
  }
}

/* ---------- Incomes ---------- */

export function readHomesAndIncomes(payload: unknown, id: string): HomesAndIncomes | null {
  const raw = lineIn(payload, id, RATIO, 'year')?.raw
  if (!raw) return null
  oneOf('own_average')(raw.basis, 'basis')
  const measure = measureOf(raw, FROM_AVERAGE), sources = sourcesIn(raw.sources, { [RATIO]: 'prices over incomes', [FROM_AVERAGE]: 'distance from the average' })
  if (measure) oneOf('percent')(object(measure.one.unit, `${measure.where}.unit`).kind, `${measure.where}.unit.kind`)
  const { points: all, breaks, gaps } = measure ? lineOf(measure.one, measure.where, 'year') : ownLine(raw, id, 'year')
  // It is set against all of its years, so only a new way of counting among them takes it away.
  if (!measure && !breaks?.some((date) => date > all[0].date && date <= all[all.length - 1].date)) return refuse(`measures.${FROM_AVERAGE}`)
  return { compared: measure !== null, points: all, ...(breaks ? { breaks } : {}), gaps: gaps.map(({ from, to, reason }) => ({ from, to, reason })), sources }
}
