import 'server-only'
import { breaksOf, day, each, headOf, holesOf, inPeriods, maybe, number, object, oneOf, orNull, overPeriod, periodOf, points, refuse, sourcesIn, unitOf, words, NOT_PUBLISHED, type Every, type Raw } from './contract'
import { AFTER_INFLATION, BEFORE_INFLATION, LOANS, PERCENT, type HomePrices, type HomesAndIncomes, type LoanRates, type LoansAgreed, type PricesByCountry } from './property'
import { RECOUNTED_ALONE } from './recounted'
import type { InstrumentChange, InstrumentDate, InstrumentSeries, SeriesGap, SeriesPoint, SeriesRange } from './view'

/**
 * The one file that knows how the backend speaks of homes: four lines of `/study` of a country, and one figure of
 * `/values` of them all. An answer of another shape is refused whole. A country without a line is null.
 */
const REAL = 'house_price_index_real', NOMINAL = 'house_price_index', NEW_RATE = 'new_home_loan_rate', ALL_RATE = 'home_loan_rate', AREA = 'euro_area', RATIO = 'price_to_income', FROM_AVERAGE = 'from_own_average', LENT = 'new_home_loans', QUARTERS = 'quarter_sum'
export const PROPERTY_LINES = { prices: REAL, rates: NEW_RATE, incomes: RATIO, loans: LENT } as const
export const TEN_YEARS = `${REAL}_10y`
/** The ranges worth choosing on figures of a month or a quarter, each kept where the line is as long. */
const OFFERED: ReadonlySet<string> = new Set(['5Y', '10Y', '20Y', 'All'])

/** The answer on a line, or null where none of the sources has it for the country. */
function lineIn(payload: unknown, id: string, line: string, every: Every): Raw | null {
  const { raw } = headOf(payload, id, 'country')
  oneOf(line)(raw.line, 'line')
  if (maybe(oneOf('no_source'))(raw.missing, 'missing')) return null
  oneOf(every)(raw.every, 'every')
  return raw
}
type Line = Pick<InstrumentSeries, 'key' | 'points' | 'breaks'> & { gaps: SeriesGap[] }
function lineOf(value: unknown, where: string, every: Every): Line {
  const one = object(value, where), key = words(one.key, `${where}.key`)
  return { key, points: inPeriods(points(one.points, `${where}.points`), every, `${where}.points`), ...breaksOf(one, where, every), gaps: holesOf(one.holes, `${where}.holes`, every).map((gap) => ({ ...gap, series: key })) }
}
const drawnOf = ({ key, points: of, breaks }: Line, label: string): InstrumentSeries => ({ key, label, points: of, ...(breaks ? { breaks } : {}) })

/** The ranges with the changes of the lines that are drawn. */
const rangesOf = (raw: Raw, every: Every, unit: 'percent' | 'points', drawn: ReadonlySet<string>): SeriesRange[] => each((item, where): SeriesRange => {
  const range = object(item, where), key = words(range.key, `${where}.key`)
  return {
    key, from: periodOf(day(range.from, `${where}.from`), every, `${where}.from`),
    changes: each((sent, at): InstrumentChange & { series: string } => {
      const change = object(sent, at), [from, to] = (['from', 'to'] as const).map((end) => periodOf(day(change[end], `${at}.${end}`), every, `${at}.${end}`))
      oneOf(unit)(change.unit, `${at}.unit`)
      return { series: words(change.series, `${at}.series`), value: number(change.value, `${at}.value`), unit, tone: 'neutral', period: overPeriod(key, from, to), ...(unit === 'points' ? { decimals: 2 } : {}) }
    })(range.changes, `${where}.changes`).filter(({ series }) => drawn.has(series)),
  }
})(raw.ranges, 'ranges').filter(({ key }) => OFFERED.has(key))

/** What a source gave, with the changes, which are always worked out. */
const creditsOf = (raw: Raw, names: Readonly<Record<string, string>>, changes: boolean) => sourcesIn(raw.sources, names).map((source) => (changes ? { ...source, figures: [...source.figures, 'changes'], ours: ['changes', ...source.ours] } : source))

/* ---------- House prices ---------- */

/** A line as its change since the first quarter of a range. Nothing where the backend measures no change over it: the two ends are not of one line. */
function since({ points: all }: Line, { from, changes }: SeriesRange, key: string): SeriesPoint[] {
  const base = all.find(({ date }) => date === from)
  return base && base.value > 0 && changes.some(({ series }) => series === key) ? all.filter(({ date }) => date >= from).map(({ date, value }) => ({ date, value: (value / base.value - 1) * 100 })) : []
}

export function readHomePrices(payload: unknown, id: string): HomePrices | null {
  const raw = lineIn(payload, id, REAL, 'quarter')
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

/* ---------- Loans ---------- */

export function readLoanRates(payload: unknown, id: string): LoanRates | null {
  const raw = lineIn(payload, id, NEW_RATE, 'month')
  if (!raw) return null
  oneOf('percent')(object(raw.unit, 'unit').kind, 'unit.kind')
  const names: Readonly<Record<string, string>> = { [id]: LOANS.own, [ALL_RATE]: LOANS.all, [AREA]: LOANS.area }, lines = each((item, where) => lineOf(item, where, 'month'))(raw.series, 'series')
  if (lines[0]?.key !== id) refuse('series')
  const drawn = lines.filter(({ key }) => Object.hasOwn(names, key)), ranges = rangesOf(raw, 'month', 'points', new Set(drawn.map(({ key }) => key)))
  return { series: drawn.map((line) => drawnOf(line, names[line.key])), gaps: drawn.flatMap(({ gaps }) => gaps), ranges, sources: creditsOf(raw, { [NEW_RATE]: 'new loans', [ALL_RATE]: 'all loans', [AREA]: 'euro area' }, ranges.some(({ changes }) => changes.length > 0)) }
}

/** What is worked out of a line, or null: where the line is counted in two ways, or has nothing recent to work with, it is not sent. */
const measureOf = (raw: Raw, key: string) => { const all = each(object)(raw.measures, 'measures'), at = all.findIndex((one) => one.key === key); return at < 0 ? null : { one: all[at], where: `measures[${at}]` } }
const ownLine = (raw: Raw, id: string, every: Every): Line => { const [own] = each((item, where) => lineOf(item, where, every))(raw.series, 'series'); return own?.key === id ? own : refuse('series') }

/** Every quarter from one to another, both with them. */
function quartersBetween(from: InstrumentDate, to: InstrumentDate): InstrumentDate[] {
  const at = (date: InstrumentDate) => Number(date.slice(0, 4)) * 4 + Number(date.slice(-1)) - 1
  return Array.from({ length: at(to) - at(from) + 1 }, (_, step) => { const quarter = at(from) + step; return `${Math.floor(quarter / 4)}-Q${(quarter % 4) + 1}` })
}
const quarterOf = (month: InstrumentDate) => `${month.slice(0, 4)}-Q${Math.ceil(Number(month.slice(5, 7)) / 3)}`
const ofNames = { [LENT]: 'new home loans', [QUARTERS]: 'sum of each quarter' }
export function readLoansAgreed(payload: unknown, id: string): LoansAgreed | null {
  const raw = lineIn(payload, id, LENT, 'month')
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
  const raw = lineIn(payload, id, RATIO, 'year')
  if (!raw) return null
  oneOf('own_average')(raw.basis, 'basis')
  const measure = measureOf(raw, FROM_AVERAGE), sources = sourcesIn(raw.sources, { [RATIO]: 'prices over incomes', [FROM_AVERAGE]: 'distance from the average' })
  if (measure) oneOf('percent')(object(measure.one.unit, `${measure.where}.unit`).kind, `${measure.where}.unit.kind`)
  const { points: all, breaks, gaps } = measure ? lineOf(measure.one, measure.where, 'year') : ownLine(raw, id, 'year')
  // It is set against all of its years, so only a new way of counting among them takes it away.
  if (!measure && !breaks?.some((date) => date > all[0].date && date <= all[all.length - 1].date)) return refuse(`measures.${FROM_AVERAGE}`)
  return { compared: measure !== null, points: all, ...(breaks ? { breaks } : {}), gaps: gaps.map(({ from, to, reason }) => ({ from, to, reason })), sources }
}

/* ---------- Every country ---------- */

/** All of them to one quarter: beside each other's newest ones, a country that is a quarter ahead would have another ten years. */
export function readPricesByCountry(payload: unknown): PricesByCountry | null {
  const raw = object(payload, 'answer'), sent = each(object)(raw.rows, 'rows')
  if (!sent.length) return null
  const names = new Map(each((item, where) => { const one = object(item, where); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments')), newest = day(raw.newestOfAll, 'newestOfAll')
  const read = sent.map((row, index) => {
    const where = `rows[${index}]`, id = words(row.instrument, `${where}.instrument`)
    oneOf(TEN_YEARS)(row.figure, `${where}.figure`)
    oneOf('quarter')(row.every, `${where}.every`)
    oneOf('percent')(object(row.unit, `${where}.unit`).kind, `${where}.unit.kind`)
    const value = maybe((item, at) => { const own = object(item, at); return own.date === newest ? number(own.value, `${at}.value`) : refuse(`${at}.date`) })(row.atNewestOfAll, `${where}.atNewestOfAll`)
    return { id, name: names.get(id) ?? refuse(where), value }
  })
  const rows = read.flatMap(({ value, ...row }) => (value === null ? [] : [{ ...row, value }])).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'en'))
  return { quarter: periodOf(newest, 'quarter', 'newestOfAll'), rows, without: read.flatMap(({ name, value }) => (value === null ? [name] : [])).sort((a, b) => a.localeCompare(b, 'en')), sources: sourcesIn(raw.sources, { [TEN_YEARS]: 'changes' }) }
}
