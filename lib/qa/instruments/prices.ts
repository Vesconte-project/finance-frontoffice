import type { SeriesPoint } from '../../instruments/view'
import { dailySeries, LAST_DAY } from './seed'

/**
 * The prices that more than one page names: the euro in every currency, oil, gold and the
 * world fund. Their one home: a page reads them from here and never makes its own.
 * tests/instrument-world.test.ts fails when two pages state a different value.
 */

/** US dollars for one euro. */
export const EURO_PRICE = dailySeries('1999-01-04', {
  seed: 11, noise: 0.022, memory: 0.98, decimals: 4,
  through: [['1999-01-04', 1.17], ['2000-10-26', 0.84], ['2004-12-30', 1.35], ['2005-11-15', 1.18], ['2008-04-22', 1.58], ['2010-06-07', 1.21], ['2011-05-02', 1.46], ['2015-03-13', 1.07], ['2018-02-01', 1.23], ['2022-09-27', 0.97], ['2025-06-30', 1.16], [LAST_DAY, 1.069]],
})
/** US dollars a barrel. */
export const OIL_PRICE = dailySeries('1986-01-02', {
  seed: 23, noise: 0.05, memory: 0.965,
  through: [['1986-01-02', 25], ['1986-07-01', 12], ['1990-07-01', 19], ['1990-10-10', 38], ['1991-03-01', 20], ['1998-12-10', 11.5], ['2006-07-01', 74], ['2008-07-03', 140], ['2008-12-22', 34], ['2011-04-29', 112], ['2014-06-20', 104], ['2016-02-11', 28], ['2018-10-03', 75], ['2020-03-02', 47], ['2020-04-27', 14], ['2022-06-08', 119], ['2024-06-01', 78], [LAST_DAY, 68]],
}).map((point) => (point.date === '2020-04-20' ? { ...point, value: -35.2 } : point))

/** US dollars an ounce. */
export const GOLD_PRICE = dailySeries('2000-01-03', {
  seed: 1013, noise: 0.014,
  through: [['2000-01-03', 284], ['2008-03-14', 1005], ['2008-11-12', 720], ['2011-09-05', 1860], ['2015-12-17', 1055], ['2020-08-06', 2035], ['2022-10-20', 1640], ['2024-10-30', 2760], ['2026-02-10', 4390], [LAST_DAY, 4120]],
})
/** US dollars a share of the Qa World Equity ETF. */
export const FUND_PRICE = dailySeries('2007-03-01', {
  seed: 53, noise: 0.018,
  through: [['2007-03-01', 40], ['2009-03-09', 19], ['2015-05-20', 62], ['2016-02-11', 51], ['2020-02-19', 81], ['2020-03-23', 54], ['2021-12-30', 107], ['2022-10-12', 78], [LAST_DAY, 131]],
})

const round = (value: number, digits = 2) => Number(value.toFixed(digits))

/* ---------- Currencies ---------- */

const STOPS = ['1999-01-04', '2003-01-01', '2008-04-01', '2012-01-02', '2016-01-04', '2020-03-20', '2022-10-03', '2025-06-30', '2025-12-18', LAST_DAY]
/** Units for one US dollar on the dates above, and the weight in the euro's trade basket. */
export const CURRENCIES: readonly (readonly [code: string, name: string, slug: string, weight: number, levels: readonly number[]])[] = [
  ['GBP', 'British pound', 'british-pound', 11, [0.61, 0.62, 0.503, 0.645, 0.68, 0.86, 0.885, 0.73, 0.748, 0.806]],
  ['JPY', 'Japanese yen', 'japanese-yen', 5, [112, 119, 100, 77, 119, 110, 145, 144, 155.4, 164.3]],
  ['CHF', 'Swiss franc', 'swiss-franc', 6, [1.38, 1.39, 0.99, 0.94, 1.0, 0.985, 0.99, 0.797, 0.881, 0.873]],
  ['CNY', 'Chinese yuan', 'chinese-yuan', 18, [8.28, 8.28, 7.01, 6.3, 6.53, 7.1, 7.12, 7.17, 7.04, 7.12]],
  ['SEK', 'Swedish krona', 'swedish-krona', 4, [8.1, 8.7, 5.94, 6.9, 8.44, 10.3, 11.1, 9.5, 9.42, 10.02]],
  ['NOK', 'Norwegian krone', 'norwegian-krone', 2, [7.6, 6.9, 5.08, 5.98, 8.85, 11.4, 10.9, 10.1, 10.15, 10.94]],
  ['DKK', 'Danish krone', 'danish-krone', 2, [6.34, 7.1, 4.73, 5.74, 6.85, 6.95, 7.63, 6.36, 6.85, 7.16]],
  ['PLN', 'Polish zloty', 'polish-zloty', 7, [3.5, 3.83, 2.22, 3.42, 3.94, 4.2, 4.95, 3.62, 3.88, 4.02]],
  ['CZK', 'Czech koruna', 'czech-koruna', 4, [30, 30.1, 15.9, 19.7, 24.8, 25.6, 25.2, 21, 22.1, 23.2]],
  ['HUF', 'Hungarian forint', 'hungarian-forint', 2, [216, 225, 164, 241, 290, 327, 432, 340, 351, 388]],
  ['TRY', 'Turkish lira', 'turkish-lira', 3, [0.32, 1.65, 1.31, 1.88, 2.94, 6.5, 18.6, 39.8, 38.9, 47.1]],
  ['INR', 'Indian rupee', 'indian-rupee', 3, [42.5, 48, 40, 53, 66.2, 75, 82, 85.7, 87.9, 91.2]],
  ['KRW', 'South Korean won', 'south-korean-won', 3, [1190, 1190, 975, 1155, 1186, 1250, 1430, 1355, 1424, 1466]],
  ['CAD', 'Canadian dollar', 'canadian-dollar', 2, [1.53, 1.57, 1.02, 1.01, 1.39, 1.44, 1.37, 1.365, 1.42, 1.452]],
  ['AUD', 'Australian dollar', 'australian-dollar', 2, [1.63, 1.77, 1.09, 0.97, 1.37, 1.72, 1.55, 1.526, 1.51, 1.598]],
  ['SGD', 'Singapore dollar', 'singapore-dollar', 1, [1.66, 1.73, 1.38, 1.29, 1.42, 1.45, 1.43, 1.274, 1.34, 1.348]],
  ['MXN', 'Mexican peso', 'mexican-peso', 2, [9.9, 10.4, 10.6, 13.7, 17.3, 24.1, 20.1, 18.7, 19.9, 21.4]],
  ['BRL', 'Brazilian real', 'brazilian-real', 2, [1.2, 3.53, 1.75, 1.86, 3.95, 5.05, 5.35, 5.45, 5.98, 6.31]],
  ['ZAR', 'South African rand', 'south-african-rand', 1, [5.9, 8.6, 8.1, 8.1, 15.5, 17.5, 18, 17.8, 19.1, 19.4]],
]
const decimalsOf = (code: string) => (['JPY', 'HUF', 'KRW', 'INR'].includes(code) ? 2 : 4)

const inOther = new Map<string, readonly SeriesPoint[]>([['USD', EURO_PRICE]])
CURRENCIES.forEach(([code, , , , levels], index) => {
  const dollar = dailySeries(STOPS[0], { seed: 401 + index * 13, noise: code === 'DKK' ? 0.001 : 0.011, memory: 0.985, decimals: 6, through: STOPS.map((date, at) => [date, levels[at]] as const) })
  inOther.set(code, EURO_PRICE.map((point, at) => ({ date: point.date, value: round(point.value * dollar[at].value, decimalsOf(code)) })))
})
/** One euro in another currency, day by day. */
export const euroIn = (code: string): readonly SeriesPoint[] => inOther.get(code)!

const WEIGHTS: readonly (readonly [code: string, weight: number])[] = [['USD', 20], ...CURRENCIES.map(([code, , , weight]) => [code, weight] as const)]
const allWeight = WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0)
/** The euro against 20 trading partners at once, weighted by trade; 100 on Jan 4, 1999. */
export const BASKET: SeriesPoint[] = EURO_PRICE.map((point, at) => ({
  date: point.date,
  value: round(100 * Math.exp(WEIGHTS.reduce((sum, [code, weight]) => sum + (weight / allWeight) * Math.log(euroIn(code)[at].value / euroIn(code)[0].value), 0)), 2),
}))
/** The US dollar against the same partners, the euro in its own place; 100 on Jan 4, 1999. */
export const DOLLAR_PRICE: SeriesPoint[] = EURO_PRICE.map((point, at) => ({ date: point.date, value: round(BASKET[at].value * (EURO_PRICE[0].value / point.value) ** (1 + WEIGHTS[0][1] / allWeight), 2) }))

/** What one unit of a currency was worth in another, by date. */
export function rateBetween(from: string, to: string): SeriesPoint[] {
  const own = from === 'EUR' ? null : euroIn(from), other = to === 'EUR' ? null : euroIn(to)
  return EURO_PRICE.map(({ date }, at) => ({ date, value: (other?.[at].value ?? 1) / (own?.[at].value ?? 1) }))
}
