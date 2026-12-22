import type { RelatedFunds } from '../../instruments/fund'
import { formatInstrumentValue } from '../../instruments/format'
import type { Connection, SeriesPoint } from '../../instruments/view'
import { boardHref } from './board'
import { REAL, SPREADS, yieldOn } from './bonds'
import { FUND_NAMES, SECTORS, stockHref, US_PRICE, type PlaceKey, type SectorKey } from './companies'
import { beside, PRICE_ONLY, trendOver } from './derive'
import { countries, QAWLD, QAWLD_EXPOSURE, sectorWeight, sharedWith, sharedYear } from './fund'
import { BOND_FUND_PRICE, pricedBy } from './fund-bond'
import { byCurrency, inCurrency, inMoney, rangeStart, returnIn } from './fund-views'
import { FUND_PRICE, REGION_PRICES } from './markets'
import { GOLD_PRICE } from './prices'
import { round, sum, valueOn } from './sums'

/** The funds around each example fund, for "Related": other funds only, by what they hold. */

const YEAR_AGO = rangeStart('1Y', '')
const styleIn = (currency: string) => ({ ...PRICE_ONLY, basis: `price${inMoney(currency)}` as const })
/** How closely two prices moved in the last year, by weekly changes; never written as 1, which only a fund with itself is. */
function tieOf(first: readonly SeriesPoint[], second: readonly SeriesPoint[]): number {
  const other = new Map(second.map((point) => [point.date, point.value])), ends = first.filter(({ date }) => date >= YEAR_AGO && new Date(date).getUTCDay() === 5 && other.has(date))
  const weeks = ends.slice(1).map((point, index) => [Math.log(point.value / ends[index].value), Math.log(other.get(point.date)! / other.get(ends[index].date)!)] as const)
  const middle = [0, 1].map((side) => sum(weeks.map((week) => week[side])) / weeks.length), size = [0, 1].map((side) => Math.sqrt(sum(weeks.map((week) => (week[side] - middle[side]) ** 2))))
  return Math.min(0.99, round(sum(weeks.map(([a, b]) => (a - middle[0]) * (b - middle[1]))) / (size[0] * size[1])))
}
const fund = (code: string, name: string, group: string, basis: string) => ({ key: code, kind: 'fund' as const, name, short: code, group, basis, href: code === 'QAWLD' || code === 'QABND' ? boardHref('fund', code.toLowerCase()) : stockHref(code) })

/* ---------- Around the world fund ---------- */

/** The tie of a market is the one the Exposure tab says. */
const linkOf = (key: string) => QAWLD_EXPOSURE.link.factors.find((factor) => factor.key === key)!.link['1Y']
const based = (...places: readonly PlaceKey[]) => `${formatInstrumentValue(round(sum(countries.filter(({ key }) => places.includes(key)).map(({ weight }) => weight))), { kind: 'percent' })} of QAWLD is there`
const GOVERNMENT = pricedBy(6, (date) => yieldOn(date, 7))
const SECTOR_FUNDS: readonly (readonly [code: string, name: string, sector: SectorKey, tie: number])[] = [
  ['QATEC', FUND_NAMES.QATEC, 'tech', 0.85], ['QAFIN', 'Qa Banks and Insurance ETF', 'finance', 0.72], ['QAIND', 'Qa Industry ETF', 'industry', 0.78], ['QAHLT', 'Qa Health Care ETF', 'health', 0.48], ['QAENR', 'Qa Energy ETF', 'energy', 0.36],
]
function aroundWorld(currency: string): Connection[] {
  const style = styleIn(currency), own = inCurrency(FUND_PRICE, currency), trend = (points: readonly SeriesPoint[]) => trendOver(inCurrency(points, currency), '1Y', style)
  const { groups } = QAWLD.inside[currency]
  return [
    { ...fund('QADIV', FUND_NAMES.QADIV, 'World', `${sharedWith('QADIV').shared}% in the same companies`), tie: 0.74, ...beside(own, 0.74, sharedYear('QADIV', currency), 1701, style) },
    { ...fund('QAWSM', 'Qa World Small Companies ETF', 'World', 'holds the smaller companies'), tie: linkOf('small'), ...beside(own, linkOf('small'), round(returnIn(8.6, YEAR_AGO, currency), 1), 1703, style) },
    { ...fund('QA500', FUND_NAMES.QA500, 'Regions', based('us')), tie: tieOf(FUND_PRICE, US_PRICE), ...trend(US_PRICE) },
    { ...fund('QAEUR', FUND_NAMES.QAEUR, 'Regions', based('euro', 'uk', 'switzerland', 'denmark')), tie: linkOf('europe'), ...trend(REGION_PRICES.europe) },
    { ...fund('QAJPN', 'Qa Japan ETF', 'Regions', based('japan')), tie: linkOf('japan'), ...trend(REGION_PRICES.japan) },
    { ...fund('QAEMG', 'Qa Emerging Markets ETF', 'Regions', 'markets QAWLD holds little of'), tie: linkOf('emerging'), ...trend(REGION_PRICES.emerging) },
    ...SECTOR_FUNDS.map(([code, name, sector, tie], order) => ({
      ...fund(code, name, 'Sectors', `${formatInstrumentValue(sectorWeight(sector), { kind: 'percent' })} of QAWLD is in ${SECTORS[sector].toLowerCase()}`), tie, ...beside(own, tie, groups.find((group) => group.key === sector)!.change!, 1711 + order, style),
    })),
    { ...fund('QABND', FUND_NAMES.QABND, 'Bonds', 'US bonds, held beside shares'), tie: tieOf(FUND_PRICE, BOND_FUND_PRICE), ...trend(BOND_FUND_PRICE) },
    { ...fund('QAGOV', FUND_NAMES.QAGOV, 'Bonds', 'US government bonds, held beside shares'), tie: tieOf(FUND_PRICE, GOVERNMENT), ...trend(GOVERNMENT) },
    { ...fund('QAGLD', 'Qa Gold Shares ETF', 'Gold', 'gold, held beside shares'), tie: linkOf('gold'), ...trend(GOLD_PRICE) },
  ]
}

/* ---------- Around the bond fund ---------- */

const over = (grade: keyof typeof SPREADS, years: number) => (date: string) => yieldOn(date, years) + valueOn(SPREADS[grade], date)
/** Each priced from the same curve as QABND: what a point more takes from it, percent, and its yield on a day. */
const BOND_FUNDS: readonly (readonly [code: string, name: string, group: string, basis: string, falls: number, yieldOf: (date: string) => number])[] = [
  ['QAGOV', FUND_NAMES.QAGOV, 'US government', 'bonds of every length', 6, (date) => yieldOn(date, 7)], ['QABIL', 'Qa Treasury Bill ETF', 'US government', 'due within 1 year', 0.4, (date) => yieldOn(date, 0.5)],
  ['QASHT', 'Qa Short Bond ETF', 'US government', 'due in 1 to 3 years', 1.9, (date) => yieldOn(date, 2)], ['QATEN', 'Qa Ten-Year Treasury ETF', 'US government', 'due in 7 to 10 years', 7.2, (date) => yieldOn(date, 8.5)], ['QALNG', 'Qa Long Bond ETF', 'US government', 'due in 20 to 30 years', 16, (date) => yieldOn(date, 25)],
  ['QACRP', 'Qa Company Bond ETF', 'Companies', 'lends to safer companies', 7.4, over('investment', 10.6)], ['QASCB', 'Qa Short Company Bond ETF', 'Companies', 'safer companies, due soon', 2.6, over('investment', 2.8)],
  ['QAHYB', 'Qa High Yield ETF', 'Companies', 'lends to riskier companies', 3.6, over('high-yield', 4.9)], ['QASHY', 'Qa Short High Yield ETF', 'Companies', 'riskier companies, due soon', 2.3, over('high-yield', 2.6)],
  ['QACOR', 'Qa Core Income ETF', 'Mixed', 'adds riskier companies', 5.2, (date) => 0.9 * over('investment', 6.8)(date) + 0.1 * over('high-yield', 5)(date)],
  ['QAINF', 'Qa Inflation Protected Bond ETF', 'Inflation protected', 'payments follow US prices', 6.3, (date) => valueOn(REAL['7y'], date)],
]
const aroundBonds = (currency: string): Connection[] => BOND_FUNDS.map(([code, name, group, basis, falls, yieldOf]) => {
  const points = pricedBy(falls, yieldOf)
  return { ...fund(code, name, group, basis), tie: tieOf(BOND_FUND_PRICE, points), ...trendOver(inCurrency(points, currency), '1Y', styleIn(currency)) }
})

const lastYear = (points: readonly SeriesPoint[], currency: string) => trendOver(inCurrency(points, currency), '1Y', PRICE_ONLY).mini
export const AROUND_QAWLD: RelatedFunds = byCurrency((currency) => ({ connections: aroundWorld(currency), lastYear: lastYear(FUND_PRICE, currency) }))
export const AROUND_QABND: RelatedFunds = byCurrency((currency) => ({ connections: aroundBonds(currency), lastYear: lastYear(BOND_FUND_PRICE, currency) }))
