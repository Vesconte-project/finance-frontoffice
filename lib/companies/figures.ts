/**
 * What the page says about each figure. Never which direction is better.
 */
import { formatFullDay } from '../format-date'
import { SOURCE_UNNAMED } from '../research-provenance'
import type { FigureKey, FigurePeriod, FigureSource, FigureValue, MissingCode } from './contract'

export type FigureWords = {
  name: string
  /** What it speaks for, in the middle of a sentence. */
  period: string
  calculation: string
  /** The calculation read aloud, without signs. */
  spoken: string
}

export const FIGURE_WORDS: Record<FigureKey, FigureWords> = {
  dividendYield: {
    name: 'Dividend yield',
    period: 'last 12 months',
    calculation: 'Dividends ÷ share price',
    spoken: 'Dividends divided by share price',
  },
  earningsGrowth: { name: 'Earnings growth', period: 'last fiscal year', calculation: 'Change in profit', spoken: 'Change in profit' },
  marketCap: {
    name: 'Market cap',
    period: 'in US dollars',
    calculation: 'Share price × all shares',
    spoken: 'Share price times all shares',
  },
  netMargin: { name: 'Net margin', period: 'last four quarters', calculation: 'Profit ÷ sales', spoken: 'Profit divided by sales' },
  payoutRatio: { name: 'Payout ratio', period: 'last 12 months', calculation: 'Dividends ÷ profit', spoken: 'Dividends divided by profit' },
  priceToEarnings: {
    name: 'P/E',
    period: 'last 12 months',
    calculation: 'Price ÷ profit per share',
    spoken: 'Price divided by profit per share',
  },
  priceToSales: {
    name: 'Price to sales',
    period: 'last four quarters',
    calculation: 'Market cap ÷ sales',
    spoken: 'Market cap divided by sales',
  },
  revenueGrowth: { name: 'Revenue growth', period: 'last fiscal year', calculation: 'Change in sales', spoken: 'Change in sales' },
}

export const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

/** "Net margin: profit ÷ sales, last four quarters". */
export function figureSentence(key: FigureKey): string {
  const { name, calculation, period } = FIGURE_WORDS[key]
  return `${name}: ${calculation.charAt(0).toLowerCase()}${calculation.slice(1)}, ${period}`
}

/** The short word in the empty place of a row. */
export const MISSING_WORD: Record<MissingCode, string> = {
  loss: 'Loss',
  'earlier-loss': 'Earlier loss',
  'no-sales': 'No sales',
  'half-yearly': 'Reports half-yearly',
  'out-of-date': 'Out of date',
  currency: 'Currency unclear',
  checking: 'Being checked',
  unavailable: 'Not available now',
}

/** The reason in full, for the open company. */
export function whyMissing(key: FigureKey, code: MissingCode): string {
  const { name } = FIGURE_WORDS[key]
  switch (code) {
    case 'loss':
      return `${name} needs a profit`
    case 'earlier-loss':
      return 'Growth can’t be measured from an earlier loss'
    case 'no-sales':
      return key === 'revenueGrowth' ? `${name} needs sales the year before` : `${name} needs sales`
    case 'half-yearly':
      return `${name} needs four quarters. This company reports every six months`
    case 'out-of-date':
      return `${name} is out of date`
    case 'currency':
      return `${name}: the currency is unclear`
    case 'checking':
      return `${name} is being checked`
    case 'unavailable':
      return `${name} is not available now`
  }
}

const UP_TO: Record<Exclude<FigurePeriod, 'latest'>, string> = {
  'last-12-months': '12 months to',
  'last-four-quarters': 'Four quarters to',
  'last-fiscal-year': 'Fiscal year to',
}

const SOURCE: Readonly<Record<string, string>> = {
  filings: 'Company filings',
  yahoo: 'Yahoo Finance',
  both: 'Company filings and Yahoo Finance',
}
/** Any other source comes with its name. */
const sourceWords = (source: FigureSource): string => (typeof source === 'string' ? [source] : source).map((one) => (Object.hasOwn(SOURCE, one) ? SOURCE[one] : one)).join(' and ')

const together = new Intl.ListFormat('en-GB', { type: 'conjunction' })
/** "Figures from company filings and Yahoo Finance.": who says the figures of a page, from `sourcesOf`, by name, and one without a name last. Null when there is none. */
export function figuresFrom(sources: readonly (string | null)[]): string | null {
  const names = sources.flatMap((source) => (source === null ? [] : source === 'filings' ? 'company filings' : sourceWords(source))).sort((a, b) => a.localeCompare(b, 'en'))
  const all = sources.includes(null) ? [...names, 'a source whose name is not available now'] : names
  return all.length ? `Figures from ${together.format(all)}.` : null
}

/**
 * The time a value speaks for, and who says it: "Four quarters to Sep 30, 2026" and "Company
 * filings". Where the answer gives no end of period, the day of the price inside the value stands.
 */
export function provenance(period: FigurePeriod, value: FigureValue): { when: string | null; day: string | null; who: string | null } {
  if (value.value === null) return { when: null, day: null, who: null }
  const end = period === 'latest' ? null : formatFullDay(value.periodEnd)
  const price = formatFullDay(value.asOf)
  return {
    when: end && period !== 'latest' ? `${UP_TO[period]} ${end}` : price ? `Price of ${price}` : null,
    day: end ?? price,
    who: value.source ? sourceWords(value.source) : SOURCE_UNNAMED,
  }
}
