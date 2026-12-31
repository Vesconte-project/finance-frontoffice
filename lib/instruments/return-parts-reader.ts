import 'server-only'
import { ready, type Answer } from './answer'
import { acrossRates, apart, day, each, words, flag, number, object, oneOf, orNull, refuse, type Raw } from './contract'
import { DIVIDENDS } from './markets'
import { NO_PARTS, type NoParts, type ReturnParts, type ReturnPeriod } from './return-parts'

/** Reads `parts` of the `/study` of an index and of the market of a country: one or the other of `parts` and `noParts`, and neither from a backend that does not know the question. */

const PERIODS = ['1Y', '5Y', '10Y', 'All'], BASES = ['with_dividends', 'without_dividends'] as const
/** What is said of a part without a figure. A reason that is not known here is a part that nobody has worked out: it is said, and never read as no part at all. */
const NOT_WORKED_OUT = 'Not worked out'
const DIVIDENDS_WHY: Readonly<Record<string, string | null>> = { not_held: null, short: null, in_the_price: null }, CURRENCY_WHY: Readonly<Record<string, string | null>> = { same_money: null, in_no_money: null, fund_money: 'Inside the price' }
const whyOf = (known: Readonly<Record<string, string | null>>, reason: string) => (Object.hasOwn(known, reason) ? known[reason] : NOT_WORKED_OUT)
/** Each figure is sent with four decimals, which the product of three of them can be off by. */
const ROUNDED = 0.01
const times = (percent: number | null) => 1 + (percent ?? 0) / 100

function periodOf(value: unknown, where: string): ReturnPeriod {
  const raw = object(value, where), without = object(raw.without, `${where}.without`), figure = (key: string) => orNull(number)(raw[key], `${where}.${key}`)
  const key = oneOf(...PERIODS)(raw.range, `${where}.range`), from = day(raw.from, `${where}.from`), to = day(raw.to, `${where}.to`), yearly = flag(raw.yearly, `${where}.yearly`)
  const total = number(raw.total, `${where}.total`), price = number(raw.price, `${where}.price`), dividends = figure('dividends'), currency = figure('currency'), basis = oneOf(...BASES)(raw.basis, `${where}.basis`)
  // Each that is not there says why, and each that is has no reason.
  const why = dividends === null ? words(without.dividends, `${where}.without.dividends`) : null, inPrice = why === 'in_the_price', apartWhy = why && whyOf(DIVIDENDS_WHY, why)
  const rateWhy = currency === null ? whyOf(CURRENCY_WHY, words(without.currency, `${where}.without.currency`)) : null
  if ((dividends !== null && without.dividends !== undefined) || (currency !== null && without.currency !== undefined)) refuse(`${where}.without`)
  if (from >= to || yearly !== (key !== '1Y') || (!apartWhy && (basis === 'with_dividends') !== (dividends !== null || inPrice))) refuse(where)
  if (Math.abs((times(price) * times(dividends) * times(currency) - 1) * 100 - total) > ROUNDED * times(Math.abs(total))) refuse(`${where}.total`)
  return { key, from, to, yearly, basis: DIVIDENDS[basis], total, price, dividends, inPrice, currency, ...(currency !== null && acrossRates(raw, where) ? { acrossRates: true as const } : {}), unsaid: { ...(apartWhy ? { dividends: apartWhy } : {}), ...(rateWhy ? { currency: rateWhy } : {}) } }
}

export function returnPartsIn(kind: string, raw: Raw): Answer<ReturnParts | null> {
  if (raw.parts === undefined && raw.noParts === undefined) return ready(null)
  return apart(kind, (): ReturnParts => {
    if ((raw.parts === undefined) === (raw.noParts === undefined)) refuse('noParts')
    if (raw.noParts !== undefined) return { periods: [], none: oneOf(...Object.keys(NO_PARTS) as NoParts[])(raw.noParts, 'noParts') }
    // Only the periods with two parts or more are sent: one of the chart can be missing.
    const periods = each(periodOf)(raw.parts, 'parts')
    if (!periods.length || periods.some(({ key, dividends, currency }, index) => (dividends === null && currency === null) || (index > 0 && PERIODS.indexOf(key) <= PERIODS.indexOf(periods[index - 1].key)))) refuse('parts')
    return { periods, none: null }
  })
}
