import { count, day, each, flag, headOf, holesOf, maybe, number, object, oneOf, orNull, points, refuse, sourcesIn, words, type Every, type Raw, type Read } from './contract'
import type { InstrumentKind } from './kinds'
import { FALLS_TITLE, periodsTitle } from './times'
import type { Basis, FallList, LineOf, OwnFall, ShareFall, Times, TimesFalls, TimesPeriod, TimesPeriods } from './times'

const EVERY = oneOf<Every>('day', 'month', 'quarter', 'half_year', 'year'), BASIS = orNull(oneOf<Exclude<Basis, null>>('with_dividends', 'without_dividends', 'front_contract', 'month_average', 'after_inflation'))
const lineOf = (raw: Raw, at: string): LineOf => ({ basis: BASIS(raw.basis, `${at}.basis`), every: EVERY(raw.every, `${at}.every`), title: orNull(words)(raw.title, `${at}.title`) })
const newestFirst = <T,>(rows: readonly T[], of: (row: T) => string | number, at: string) => { if (rows.some((row, index) => index > 0 && of(row) >= of(rows[index - 1]))) refuse(at) }

const listOf: Read<FallList> = (value, at) => {
  const raw = object(value, at), index = object(raw.index, `${at}.index`)
  return {
    key: words(raw.key, `${at}.key`), index: { id: words(index.id, `${at}.index.id`), kind: words(index.kind, `${at}.index.kind`), name: words(index.name, `${at}.index.name`) },
    basis: BASIS(raw.basis, `${at}.basis`), currency: orNull(words)(raw.currency, `${at}.currency`), every: EVERY(raw.every, `${at}.every`), since: day(raw.since, `${at}.since`), count: count(raw.count, `${at}.count`),
  }
}
const ownOf: Read<OwnFall> = (value, at) => {
  const raw = object(value, at), change = orNull(number)(raw.change, `${at}.change`), why = orNull(oneOf('not_back', 'not_below', 'no_price', 'zero_or_below', 'counted_in_two_ways', 'same_period'))(raw.why, `${at}.why`)
  // A figure that is not there always says why.
  if (change === null && !why) refuse(`${at}.why`)
  return { ...lineOf(raw, at), change, unit: oneOf('percent', 'points')(raw.unit, `${at}.unit`), back: orNull(day)(raw.back, `${at}.back`), monthsBack: orNull(count)(raw.monthsBack, `${at}.monthsBack`), why }
}
const fallOf: Read<ShareFall> = (value, at) => {
  const raw = object(value, at), from = day(raw.from, `${at}.from`), low = day(raw.low, `${at}.low`), change = number(raw.change, `${at}.change`), running = flag(raw.fromFirstDay, `${at}.fromFirstDay`)
  if (low <= from || change >= 0) refuse(at)
  return { from, low, running, change, monthsDown: count(raw.monthsDown, `${at}.monthsDown`), recovered: orNull(day)(raw.recovered, `${at}.recovered`), monthsBack: orNull(count)(raw.monthsBack, `${at}.monthsBack`), own: orNull(ownOf)(raw.own, `${at}.own`) }
}
function fallsOf(value: unknown): TimesFalls {
  const raw = object(value, 'falls'), of = oneOf('own', 'beside')(raw.of, 'falls.of'), missing = orNull(oneOf('no_index', 'index_unavailable', 'no_value', 'zero_or_below', 'counted_in_two_ways'))(raw.missing, 'falls.missing')
  const list = orNull(listOf)(raw.list, 'falls.list'), rows = each(fallOf)(raw.rows, 'falls.rows')
  if (!missing && !list) refuse('falls.list')
  // Beside another list each fall says what this one did in it, or why not.
  if (rows.some(({ own }) => (own === null) !== (of === 'own'))) refuse('falls.rows.own')
  newestFirst(rows, ({ from }) => from, 'falls.rows')
  const before = orNull((sent, at) => { const one = object(sent, at); return { since: day(one.since, `${at}.since`), falls: each((fall, where) => { const { from, low, fromFirstDay } = object(fall, where); return { from: day(from, `${where}.from`), low: day(low, `${where}.low`), running: flag(fromFirstDay, `${where}.fromFirstDay`) } })(one.falls, `${at}.falls`) } })(raw.before, 'falls.before')
  if (before) newestFirst(before.falls, ({ from }) => from, 'falls.before')
  if (list && !missing && list.count !== rows.length + (before?.falls.length ?? 0)) refuse('falls.list.count')
  const below = orNull((sent, at) => { const one = object(sent, at); return { points: points(one.points, `${at}.points`), gaps: holesOf(one.holes, `${at}.holes`) } })(raw.below, 'falls.below')
  return { of, missing, list, rows, before: before?.falls.length ? before : null, below }
}

const periodOf: Read<TimesPeriod> = (value, at) => {
  const raw = object(value, at), figure = (key: string) => orNull(number)(raw[key], `${at}.${key}`)
  const one = {
    ...lineOf(raw, at), key: words(raw.key, `${at}.key`), from: orNull(day)(raw.from, `${at}.from`), to: orNull(day)(raw.to, `${at}.to`),
    inflation: figure('inflation'), inflationBetween: figure('inflationBetween'), change: figure('change'), fall: figure('fall'), level: figure('level'), highest: figure('highest'),
    why: orNull(oneOf('short', 'no_price', 'no_inflation', 'zero_or_below', 'counted_in_two_ways'))(raw.why, `${at}.why`),
  }
  if ((one.change === null && !one.why) || (one.fall ?? 0) > 0) refuse(at)
  return one
}
const TODAY = ['1Y', '3Y', '10Y', 'All'], YEARS = /^\d{4}(-\d{4})?$/
function periodsOf(value: unknown, kind: InstrumentKind, name: string): TimesPeriods {
  const raw = object(value, 'periods'), measure = orNull(oneOf('after_inflation', 'change', 'points'))(raw.measure, 'periods.measure'), missing = orNull(oneOf('no_value', 'no_change'))(raw.missing, 'periods.missing')
  const inflation = orNull((sent, at) => { const one = object(sent, at); return { key: words(one.key, `${at}.key`), name: words(one.name, `${at}.name`), above: number(one.above, `${at}.above`), since: orNull(count)(one.since, `${at}.since`) } })(raw.inflation, 'periods.inflation')
  const moneyInflation = orNull((sent, at) => { const one = object(sent, at); return { key: words(one.key, `${at}.key`), name: words(one.name, `${at}.name`), month: day(one.month, `${at}.month`) } })(raw.moneyInflation, 'periods.moneyInflation')
  const today = each(periodOf)(raw.today, 'periods.today'), runs = each(periodOf)(raw.runs, 'periods.runs')
  if (!missing && (!measure || today.map(({ key }) => key).join() !== TODAY.join())) refuse('periods.today')
  if (runs.some(({ key }) => !YEARS.test(key))) refuse('periods.runs')
  newestFirst(runs, ({ key }) => key, 'periods.runs')
  const before = orNull((sent, at) => { const one = object(sent, at); return { since: day(one.since, `${at}.since`), runs: each((run, where) => { const { from, to } = object(run, where); return { from: count(from, `${where}.from`), to: count(to, `${where}.to`) } })(one.runs, `${at}.runs`) } })(raw.before, 'periods.before')
  if (before) newestFirst(before.runs, ({ from }) => from, 'periods.before')
  // An indicator of inflation: by its name, or by the series that the years of its place are read from.
  const series = raw.inflation === null ? null : object(raw.inflation, 'periods.inflation').title, ofInflation = kind === 'macro' && (/\binflation\b/i.test(name) || today.some(({ title }) => title !== null && title === series))
  return { measure, missing, inflation, moneyInflation, ofInflation, today, runs, before: before?.runs.length ? before : null }
}

/** What was asked about: a kind, or a `listing`, whose page is a company's whatever the registry says of it. */
export type TimesKind = InstrumentKind | 'listing'

export function readTimes(payload: unknown, id: string, asked: TimesKind): Times {
  const kind = asked === 'listing' ? 'company' : asked, { raw, name } = headOf(payload, id, ...(asked === 'listing' ? ['company', 'fund', 'unclassified'] as const : [kind]))
  const periods = periodsOf(raw.periods, kind, name)
  return { id, kind, currency: maybe(words)(raw.currency, 'currency'), falls: fallsOf(raw.falls), periods, sources: sourcesIn(raw.sources, { falls: FALLS_TITLE, own: periodsTitle(kind, periods.measure), inflation_a_year: 'Inflation' }) }
}
