import { currencyUnit, formatCompactMoney, formatMoney, normalizeMoneyValue } from './currency'
import { dividendText, isYearsDividend } from './dividend'
import { formatFullDay } from './format-date'

/*
 * The one writer of a figure of the ticker summary. A number is written by the unit that comes with it
 * and by nothing else: never by its size, its label or the name of its field. The words are the ones of
 * finance-feature-store (`docs/figure-units.md` there), which says the unit where it makes the figure.
 */

/** The labels of the money a figure can be: an amount of the company has its own, a price the one of the listing. */
export type FigureCurrency = { amount: string | null; price: string | null }

const SIZES = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']] as const

/** 6000000000 as 6.00B. A number below `least` keeps its digits. */
function short(value: number, least: number): string {
  const size = SIZES.find(([from]) => from >= least && Math.abs(value) >= from)
  return size ? `${(value / size[0]).toFixed(2)}${size[1]}` : value.toLocaleString('en-US')
}

/** An amount of the company, in whole units of its currency: $1.04, $6.00B, £6B. */
export function writeAmount(value: number, currency: string | null): string {
  if (Math.abs(normalizeMoneyValue(value, currency).value) < 1000) return formatMoney(value, currency)
  if (currencyUnit(currency)?.currency !== 'USD') return formatCompactMoney(value, currency)
  return `${value < 0 ? '-' : ''}$${short(Math.abs(value), 1e6)}`
}

const percent = (value: number) => `${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`

function write(value: number, unit: string | null | undefined, currency: FigureCurrency): string | null {
  switch (unit) {
    case 'fraction': return percent(value * 100)
    case 'percent': return percent(value)
    case 'multiple': return value.toFixed(2)
    case 'shares': return short(value, 1e3)
    case 'amount': return writeAmount(value, currency.amount)
    case 'price': return formatMoney(value, currency.price)
    default: return null
  }
}

/**
 * The figure `name` as a reader sees it. Null when its unit is not known: no figure is better than a
 * wrong one. A dividend of exactly zero is words (`dividendText`).
 */
export function writeByUnit(name: string, value: number, unit: string | null | undefined, currency: FigureCurrency): string | null {
  const own = (number: number) => write(number, unit, currency)
  return isYearsDividend(name) ? dividendText(value, own) : own(value)
}

/** A day of the backend (2026-06-11) as the site writes days. Null for any other text. */
export function writeDay(text: string | null | undefined): string | null {
  return text && /^\d{4}-\d{2}-\d{2}(T|$)/.test(text.trim()) ? formatFullDay(text) : null
}
