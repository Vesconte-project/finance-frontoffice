import 'server-only'
import { marketName, shopsName, type ConsumerPrices, type Goods, type InflationPart, type NoFigures } from './consumer-prices'
import { breaksOf, day, each, flag, headOf, holesOf, maybe, month, monthly, number, object, oneOf, onlyRecounted, orNull, periodOf, points, refuse, sourcesIn, words, type Raw } from './contract'
import { missingIn, monthIn } from './market-reader'
import { monthTitle } from './markets'
import type { InstrumentSeries, InstrumentUnit, SeriesGap, SeriesRange } from './view'

/** The one place that knows how the backend sends what a commodity's group of goods adds to inflation and what shops charge for it (two lines of `/study`). An answer of another shape is refused whole. */

const FIGURES = { inflation_part: 'Contribution to inflation', consumer_weight: 'Weight in the index', change_12m: 'Inflation', consumer_prices_12m: 'Prices in shops', market_12m: 'Market price' }

function goodsOf(value: unknown): Goods {
  const raw = object(value, 'goods'), weight = orNull(object)(raw.weight, 'goods.weight')
  return { name: words(raw.name, 'goods.name'), weight: weight && { year: periodOf(day(weight.date, 'goods.weight.date'), 'year', 'goods.weight.date'), value: number(weight.value, 'goods.weight.value') } }
}
/** The lines by month, each with the months it has no figure of. */
function linesOf(raw: Raw): (Pick<InstrumentSeries, 'key' | 'points' | 'breaks'> & { gaps: SeriesGap[] })[] {
  oneOf('month')(raw.every, 'every')
  return each((item, at) => {
    const one = object(item, at), key = words(one.key, `${at}.key`)
    return { key, points: monthly(points(one.points, `${at}.points`)), ...breaksOf(one, at, 'month'), gaps: holesOf(one.holes, `${at}.holes`, 'month').map((gap) => ({ ...gap, series: key })) }
  })(raw.series, 'series')
}
/** What a range moved is a difference of two rates, which reads as a change of price: only its first month is taken. */
const rangesOf = (raw: Raw): SeriesRange[] => each((item, at) => { const range = object(item, at); return { key: words(range.key, `${at}.key`), from: month(range.from, `${at}.from`), changes: [] } })(raw.ranges, 'ranges')
/** The month of the answer, which is the last one of its own line. */
function monthOf(raw: Raw, unit: 'points' | 'percent', says: string, own: InstrumentSeries['points']): string {
  const said = object(raw.value, 'value'), last = own[own.length - 1]
  oneOf(says)(said.says, 'value.says')
  oneOf(unit)(object(said.unit, 'value.unit').kind, 'value.unit.kind')
  return month(said.date, 'value.date') === last.date && said.value === last.value ? last.date : refuse('value')
}

/** Of a line, its points and where they are counted anew. */
const drawnOf = ({ points, breaks }: Pick<InstrumentSeries, 'points' | 'breaks'>) => ({ points, ...(breaks ? { breaks } : {}) })

/** Null for a commodity without such a group. */
export function readInflationPart(payload: unknown, id: string): InflationPart | null {
  const { raw } = headOf(payload, id, 'commodity')
  if (missingIn(raw)) return null
  const goods = goodsOf(raw.goods), lines = linesOf(raw), sent = maybe(object)(raw.inflation, 'inflation'), [own, other] = lines
  if (own?.key !== id || lines.length !== (sent ? 2 : 1)) refuse('series')
  const at = monthOf(raw, 'points', 'inflation_part', own.points), rounded: InstrumentUnit = { kind: 'points', about: true }
  const inflation = sent && ((): InflationPart['inflation'] => {
    const of = object(sent.instrument, 'inflation.instrument'), newest = orNull(object)(sent.newest, 'inflation.newest'), last = other.points[other.points.length - 1]
    if (of.id !== other.key || (newest && (month(newest.date, 'inflation.newest.date') !== at || last.date !== at || newest.value !== last.value))) refuse('inflation')
    return { series: { key: other.key, label: words(of.name, 'inflation.instrument.name'), ...drawnOf(other) }, known: newest !== null, early: newest !== null && flag(newest.early, 'inflation.newest.early') }
  })()
  return { goods, month: at, part: { key: id, label: 'Contribution', ...drawnOf(own), unit: rounded }, inflation, ranges: rangesOf(raw), gaps: lines.flatMap(({ gaps }) => gaps), sources: sourcesIn(raw.sources, FIGURES) }
}

export function readConsumerPrices(payload: unknown, id: string): ConsumerPrices | NoFigures | null {
  const { raw } = headOf(payload, id, 'commodity')
  if (missingIn(raw)) return null
  // Each is a change over a year, so all of them can go from one way of counting to another. The backend then names no source.
  const only = onlyRecounted(raw, 'month')
  if (only) return { ...only, sources: sourcesIn(raw.sources ?? [], FIGURES) }
  const goods = goodsOf(raw.goods), lines = linesOf(raw), sent = object(raw.market, 'market'), [shops, traded] = lines
  const basis = orNull(oneOf('month_average', 'front_contract'))(sent.basis, 'market.basis'), of = monthIn(sent, 'market', basis === 'month_average'), named = orNull(words)(sent.title, 'market.title'), title = named && monthTitle(named, of.month), missing = orNull(oneOf('no_price', 'no_rate'))(sent.missing, 'market.missing')
  if (shops?.key !== id || lines.length !== (missing ? 1 : 2) || (traded && (traded.key !== 'market' || title === null))) refuse('series')
  monthOf(raw, 'percent', 'consumer_prices_12m', shops.points)
  const newest = maybe(object)(sent.newest, 'market.newest'), early = newest && maybe(flag)(newest.early, 'market.newest.early') ? month(newest.date, 'market.newest.date') : null
  if (early && early !== traded?.points.at(-1)?.date) refuse('market.newest')
  return {
    goods, series: [{ key: id, label: shopsName(goods), ...drawnOf(shops) }, ...(traded ? [{ key: traded.key, label: marketName(title!), ...drawnOf(traded) }] : [])],
    market: { title, basis, ...of, currency: orNull(words)(sent.currency, 'market.currency'), countedIn: words(sent.countedIn, 'market.countedIn'), missing, ...(early ? { early } : {}) },
    ranges: rangesOf(raw), gaps: lines.flatMap(({ gaps }) => gaps), sources: sourcesIn(raw.sources, FIGURES),
  }
}
