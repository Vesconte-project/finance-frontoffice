/**
 * What a company's own page says of its figures: each value, the companies it is higher than, the
 * time it speaks for and its source, or the reason it is missing. Nothing adds the figures up and
 * nothing says which side is better.
 */
import { formatFullDay } from '../format-date'
import type { Catalogue } from './catalogue'
import type { Company, FigureKey, FigurePeriod, FigureValue } from './contract'
import { capital, FIGURE_WORDS, MISSING_WORD, provenance, whyMissing } from './figures'
import { writeFigure } from './format'
import { standing } from './order'
import { standingWords } from './words'

export type CompanyFigure = {
  value: number | null
  /** "+8.3%", or null when it is missing. */
  written: string | null
  /** "Higher than 593 of 641", then "Same as 3" when others are equal; alone, the reason it is missing. */
  says: readonly string[]
  /** The time it speaks for, then its source. */
  from: readonly string[]
}

export const periodOf = (key: FigureKey) => capital(FIGURE_WORDS[key].period)

/** Its unit is said nowhere else beside the drawing of a market cap. */
function when(key: FigureKey, period: FigurePeriod, value: FigureValue): string {
  const day = formatFullDay(value.asOf)
  if (key === 'marketCap' && day) return `US dollars, ${day}`
  return provenance(period, value).when ?? periodOf(key)
}

/** `company` is null when the answer has no row for the page's company. */
export function figureOf({ figures, spreads }: Pick<Catalogue, 'figures' | 'spreads'>, company: Company | null, key: FigureKey): CompanyFigure {
  const figure = company?.values[key]
  const period = figures.find((offered) => offered.key === key)?.period
  if (!company || !figure || !period || figure.value === null) {
    const reason = company ? whyMissing(key, figure?.reason ?? 'unavailable') : MISSING_WORD.unavailable
    return { value: null, written: null, says: [reason], from: [periodOf(key)] }
  }
  const { ahead, equal } = standingWords(standing(spreads[key]!, figure.value, 'high'), 'high')
  const { who } = provenance(period, figure)
  return {
    value: figure.value,
    written: writeFigure(key, figure.value),
    says: equal ? [ahead, equal] : [ahead],
    from: who ? [when(key, period, figure), who] : [when(key, period, figure)],
  }
}

/** The places in the list of the companies that have a figure, smallest value first; equal ones stay A to Z. */
export function placesByValue(values: readonly (number | null)[]): number[] {
  return values
    .flatMap((value, place) => (value === null ? [] : [{ value, place }]))
    .sort((a, b) => a.value - b.value)
    .map(({ place }) => place)
}
