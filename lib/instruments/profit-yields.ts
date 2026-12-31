import { datedBond, EURO_AREA, stepsOf, type AboveBonds, type YieldStep } from './above-bonds'
import type { HistogramBin } from './charts-rows'
import { lackingOf, whyFew, type CompanyCount } from './country-companies'

/** The profit of each company over its price, beside the yield of the bonds the page is of, today. `country-companies-reader.ts` reads them; the words are here. */

/** `of` have a profit. The losses are known too, and of the others, by reason, the profit over the price is not known. A loss that would be left out as a profit is one of those. In percent of the price. */
export type ProfitYields = CompanyCount & {
  losses: number
  /** Half of those with a profit or a loss have less, with the losses as the lowest. Null where that one has no profit, or they are too few. */
  middle: number | null
  /** How many are above the yield of the bonds: never a loss. */
  companies: number | null
  /** From the lowest, each beginning where the last ends. The losses are in none. */
  steps: readonly YieldStep[]
  missing: 'few_companies' | 'no_yield' | null
}

const many = (count: number) => count.toLocaleString('en-US')
const known = ({ of, losses }: ProfitYields) => of + losses

/** The bars of the chart. The one where the yield falls says how many of it are above. */
export const profitBars = ({ companies, steps }: ProfitYields, { value }: AboveBonds): readonly HistogramBin[] => stepsOf({ value, companies, steps, paidNothing: 0 }).bins
/** Why there is no company in the middle to name. */
export const whyNoMiddle = (profits: ProfitYields, companies: number) => (profits.steps.length ? 'Half or more of those counted had no profit' : whyFew({ of: known(profits), without: profits.without }, companies, undefined, 'Too few known figures'))
/** "of 3,579 companies counted are above the 10-year, 4.50% on Dec 22, 2026". */
export const earnedWords = (profits: ProfitYields, over: AboveBonds) => `of ${many(known(profits))} companies counted ${profits.companies === 1 ? 'is' : 'are'} above the ${datedBond(over)}`
/** What the profit is, who is left out, and that it is no promise as the interest is. */
export function profitWords(id: string, profits: ProfitYields, over: AboveBonds): string {
  const { losses } = profits, left = lackingOf(profits), one = losses === 1
  return [
    `Today only, for the companies on this site based in ${id === EURO_AREA ? 'a euro country' : 'the country'}. Profit of the last 12 months, over the share price. The source does not say when those months end, and it differs by company.`,
    ...(losses ? [profits.steps.length ? `Of those counted, ${many(losses)} had a loss or no profit: ${one ? 'it stands' : 'they stand'} apart, and ${one ? 'counts' : 'count'} as the lowest.` : `${many(losses)} ${one ? 'company' : 'companies'} had a loss or no profit.`] : []),
    ...(losses && over.value !== null && over.value < 0 ? ['A loss is not above the bond’s yield, even one under zero.'] : []),
    ...(left ? [`${many(left)} other ${left === 1 ? 'company has' : 'companies have'} no known profit over price and ${left === 1 ? 'is' : 'are'} not counted.`] : []),
    ...(id === EURO_AREA ? ['The bonds are of the governments rated AAA alone.'] : []),
    'A share can be in another currency than the bond.',
    'The interest of a bond is agreed beforehand; a profit is not, and is seldom paid out whole.',
  ].join(' ')
}
