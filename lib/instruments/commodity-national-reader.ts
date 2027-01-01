import 'server-only'
import { FLOWS, PERCENT, STOCKS, type FlowKey, type National, type NationalFlow, type NationalStocks, type StocksKey } from './commodity-national'
import { breaksOf, count, day, each, holesOf, inPeriods, linksIn, maybe, number, object, oneOf, orNull, overPeriod, periodOf, points, refuse, sourcesIn, words, type Raw } from './contract'
import { countryNamed } from './dependence-reader'
import type { SeriesRange } from './view'

/** The one file that knows how the backend speaks of the weeks and months of one country: `national` of `/supply`. */

const FIGURES = { national_stocks: 'stocks', national_flows: 'supply and use', usual_stocks: 'usual range', week_change: 'weekly change' }
/** As the page writes them, where that is shorter than the name. */
const SHORT: Readonly<Record<string, string>> = { US: 'US' }

function lineOf<K extends string>(raw: Raw, where: string, names: Readonly<Record<K, string>>) {
  const key = oneOf(...(Object.keys(names) as K[]))(raw.key, `${where}.key`), unit = words(raw.unit, `${where}.unit`), rhythm = oneOf('week', 'month')(raw.every, `${where}.every`), every = rhythm === 'week' ? 'day' : 'month'
  const line = inPeriods(points(raw.points, `${where}.points`), every, `${where}.points`), last = line[line.length - 1].date
  const ranges = each((item, at): SeriesRange => {
    const range = object(item, at), name = words(range.key, `${at}.key`), from = periodOf(day(range.from, `${at}.from`), every, `${at}.from`), change = orNull(number)(range.change, `${at}.change`)
    return { key: name, from, changes: change === null ? [] : [{ series: key, value: change, unit: unit === PERCENT ? 'points' : 'percent', ...(unit === PERCENT ? { decimals: 1 } : {}), tone: 'neutral', period: overPeriod(name, from, last) }] }
  })(raw.ranges, `${where}.ranges`)
  return {
    key, title: words(raw.title, `${where}.title`), unit, every: rhythm, ranges, gaps: holesOf(maybe(each(object))(raw.holes, `${where}.holes`) ?? [], `${where}.holes`, every === 'month' ? 'month' : 'day').map((gap) => ({ ...gap, series: key })),
    series: { key, label: names[key], points: line, ...breaksOf(raw, where, every) },
  }
}

const stocksOf = (item: unknown, where: string): NationalStocks => {
  const raw = object(item, where)
  return {
    ...lineOf<StocksKey>(raw, where, STOCKS),
    usual: maybe(each((one, at) => { const week = object(one, at), low = number(week.low, `${at}.low`), high = number(week.high, `${at}.high`); return low <= high ? { date: day(week.date, `${at}.date`), low, high, years: count(week.years, `${at}.years`) } : refuse(at) }))(raw.usual, `${where}.usual`) ?? [],
    weeks: maybe(each((one, at) => {
      const week = object(one, at), usual = orNull(object)(week.usual, `${at}.usual`)
      return { date: day(week.date, `${at}.date`), change: orNull(number)(week.change, `${at}.change`), usual: usual && { change: number(usual.change, `${at}.usual.change`), years: count(usual.years, `${at}.usual.years`) } }
    }))(raw.weeks, `${where}.weeks`) ?? [],
  }
}

/** Null where there is nothing of it, and from a backend that does not know it yet: the blocks then keep saying what they will show. */
export function readNational(payload: unknown): National | null {
  const raw = maybe(object)(object(payload, 'answer').national, 'national')
  if (!raw) return null
  const area = words(raw.area, 'national.area')
  return {
    place: SHORT[area] ?? countryNamed(area) ?? area, stocks: each(stocksOf)(raw.stocks, 'national.stocks'),
    flows: each((item, at): NationalFlow => lineOf<FlowKey>(object(item, at), at, FLOWS))(raw.flows, 'national.flows'), sources: sourcesIn(raw.sources, FIGURES), links: linksIn(raw.links), changedOn: day(raw.changedOn, 'national.changedOn'),
  }
}
