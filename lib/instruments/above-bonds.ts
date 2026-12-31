import type { HistogramBin } from './charts-rows'
import { FIRST_PAGE, lackingOf, listWords, whyFew, type CompanyAsk, type CompanyCount, type CompanyPage, type CountryCompanies } from './country-companies'
import { formatInstrumentDate, formatInstrumentValue } from './format'
import type { ProfitYields } from './profit-yields'
import { maturityName } from './rates'
import type { InstrumentDate } from './view'

/** The companies of the countries whose government bonds a page is of, beside one yield of those bonds. `country-companies-reader.ts` reads them; the words are here. */

/** One bar of them: from this dividend yield up to the next, which is null for the last one. In percent. */
export type YieldStep = { from: number; to: number | null; companies: number }
/** `of` have a dividend yield, those that paid nothing too. Of the others, by reason, nobody knows on which side they are. */
export type AboveBonds = CompanyCount & {
  line: string
  /** The yield of the bonds, in percent, with its day. It can be zero, or under it; null where there is none of the last week. */
  value: number | null
  date: InstrumentDate | null
  /** How many are above it. */
  companies: number | null
  paidNothing: number
  /** From the lowest, each beginning where the last ends. */
  steps: readonly YieldStep[]
  missing: 'few_companies' | 'no_yield' | null
}
/** `list` has those above, and all of them where there is no yield to compare with. `profits` is null from a backend that counts the dividends alone. */
export type CompaniesAbove = Pick<CountryCompanies, 'on' | 'companies' | 'list' | 'sources'> & { over: AboveBonds; profits: ProfitYields | null }

/** What the list opens on. */
export const firstAbove = (line: string): CompanyAsk => ({ ...FIRST_PAGE, sort: 'dividendYield', over: line })

/** The one page whose yield is of governments that its companies are not all from. */
export const EURO_AREA = 'yields:euro-area'
const many = (count: number) => count.toLocaleString('en-US')

/**
 * The bars of the chart. Those that paid nothing stand apart (`none`), unless the bond's yield is under zero: they are then above it too. The bar where
 * the yield falls says how many of it are above, from the count of all of them, and the last one has no end.
 */
export function stepsOf({ value, companies, paidNothing, steps }: Pick<AboveBonds, 'value' | 'companies' | 'paidNothing' | 'steps'> & Partial<AboveBonds>): { bins: readonly HistogramBin[]; none: number } {
  const none = value !== null && value < 0 ? 0 : paidNothing, size = steps.length ? steps[0].to! - steps[0].from : 0
  const higher = value === null ? 0 : steps.reduce((sum, step) => sum + (step.from > value ? step.companies : 0), 0)
  return {
    none,
    bins: steps.map(({ from, to, companies: held }, index) => ({
      from, to: to ?? from + size, count: held - (index ? 0 : none), ...(to === null ? { open: true as const } : {}),
      ...(value !== null && companies !== null && from <= value && (to === null || value < to) ? { past: companies - higher } : {}),
    })),
  }
}

/** "10-year, 4.50%". */
export const bondWords = ({ line, value }: AboveBonds) => (value === null ? null : `${maturityName(line)}, ${formatInstrumentValue(value, { kind: 'percent', decimals: 2 })}`)
/** "10-year, 4.50% on Dec 22, 2026". */
export const datedBond = (over: AboveBonds) => `${bondWords(over)}${over.date ? ` on ${formatInstrumentDate(over.date)}` : ''}`
/** Why nobody says how many are above it. */
export const whyUncounted = (over: AboveBonds, companies: number) => (over.missing === 'no_yield' ? 'No bond yield of the last week' : whyFew(over, companies, undefined, 'Too few dividend yields'))
/** "of 3,579 have a dividend yield above the 10-year, 4.50% on Dec 22, 2026": true of a yield under zero too, where some of them paid nothing. */
export const aboveWords = (over: AboveBonds) => `of ${many(over.of)} ${over.companies === 1 ? 'has' : 'have'} a dividend yield above the ${datedBond(over)}`
/** What the count is of, and what it leaves out. */
export function besideWords(id: string, over: AboveBonds): string {
  const left = lackingOf(over), under = over.value !== null && over.value < 0 && over.paidNothing > 0
  return [
    'Dividends of the last 12 months, over the share price.',
    ...(under ? [`${many(over.paidNothing)} paid nothing, which is above a yield under zero.`] : []),
    ...(left ? [`${many(left)} other ${left === 1 ? 'company has' : 'companies have'} no known dividend yield and ${left === 1 ? 'is' : 'are'} not counted.`] : []),
    ...(id === EURO_AREA ? ['Companies of every euro country, beside bonds of the governments rated AAA alone.'] : []),
  ].join(' ')
}
/** Under the list: that nothing is left out of it, and the companies that nobody knows the country of. */
export const listedWords = (list: CompanyPage, compared: boolean) => [...(compared ? [] : ['Without a yield to compare with, every company is here.']), listWords({ ...list, without: {} }, 'based')].filter(Boolean).join(' ')
