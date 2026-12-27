const PREFIX_SYMBOL: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  HKD: 'HK$',
  CNY: 'CN¥',
  INR: '₹',
  JPY: '¥',
  KRW: '₩',
}

/** Currencies quoted without minor units. */
const WHOLE_UNIT_CURRENCIES = new Set(['JPY', 'KRW'])

const KR_SUFFIX_CURRENCIES = new Set(['DKK', 'SEK', 'NOK'])

/** A currency and how many units of a label make one of it. `short` ends an amount written in that label: 7,500p. */
export type CurrencyUnit = { currency: string; divisor: number; short?: string }

const PENCE: CurrencyUnit = { currency: 'GBP', divisor: 100, short: 'p' }
const CENTS: CurrencyUnit = { currency: 'ZAR', divisor: 100, short: 'c' }
const AGOROT: CurrencyUnit = { currency: 'ILS', divisor: 100, short: ' agorot' }
const FILS: CurrencyUnit = { currency: 'KWD', divisor: 1000, short: ' fils' }

/** The labels of a part of a currency, letter for letter. The only list of them on the site. */
const MINOR_UNITS: Record<string, CurrencyUnit> = {
  GBp: PENCE, GBX: PENCE, GBx: PENCE,
  ZAc: CENTS, ZAC: CENTS,
  ILA: AGOROT, ILa: AGOROT,
  KWF: FILS,
}

/** The ISO code for no currency: the figure is not money. */
const NO_CURRENCY = 'XXX'

/** The case of a label counts: GBp is pence and GBP is pounds. One written wholly in lower case is read in capitals, because then its case says nothing. */
function labelCode(label: string | null | undefined): string {
  const raw = label?.trim() ?? ''
  return raw === raw.toLowerCase() ? raw.toUpperCase() : raw
}

/** What a currency label says. Null when it says no currency or is not known. */
export function currencyUnit(label: string | null | undefined): CurrencyUnit | null {
  const code = labelCode(label)
  if (Object.hasOwn(MINOR_UNITS, code)) return MINOR_UNITS[code]
  return /^[A-Z]{3}$/.test(code) && code !== NO_CURRENCY ? { currency: code, divisor: 1 } : null
}

/** The currencies of the exchanges that quote in whole units, by the suffix of their tickers. */
const WHOLE_UNIT_EXCHANGES: Record<string, string> = {
  DE: 'EUR', AS: 'EUR', PA: 'EUR', LS: 'EUR',
  CO: 'DKK', AX: 'AUD', HK: 'HKD', SS: 'CNY', SZ: 'CNY', NS: 'INR', BO: 'INR', T: 'JPY',
}

/**
 * The label of a listing's prices: its own, letter for letter. A listing without one is read by its
 * ticker: dollars when no suffix names an exchange (the letters of a share class or a warrant are none:
 * BRK-B, BRK.B, NE-WTA), and the currency of an exchange that quotes in whole units. Null for every other
 * suffix, London's pence among them, and for a ticker of no share: an index (^GSPC), a rate, a future
 * (CL=F), a pair (EURUSD=X, BTC-USD).
 * For prices only: an amount of the company has the label of its own row.
 */
export function priceLabel(ticker: string, label: string | null | undefined): string | null {
  if (label?.trim()) return label
  const code = ticker.trim().toUpperCase()
  if (/^[A-Z0-9]+(?:-[A-Z]{1,2}|-WT[A-Z]|\.[A-C])?$/.test(code)) return 'USD'
  return WHOLE_UNIT_EXCHANGES[/^[^^=]+\.([A-Z]+)$/.exec(code)?.[1] ?? ''] ?? null
}

/**
 * An amount in whole units of its currency, and the code to write beside it. An unknown label
 * stays as it came and its amount is not converted. Without a label the code is empty.
 */
export function normalizeMoneyValue(value: number, label: string | null | undefined): { value: number; currency: string } {
  const unit = currencyUnit(label)
  if (unit) return { value: value / unit.divisor, currency: unit.currency }
  return { value, currency: labelCode(label) === NO_CURRENCY ? '' : label?.trim() ?? '' }
}

/** A price as the exchange quotes it, when that is a part of the currency: 7,500p for £75.00. Null for every other label. */
export function formatQuotedPrice(value: number | null, label: string | null | undefined): string | null {
  const unit = currencyUnit(label)
  if (value === null || !Number.isFinite(value) || !unit?.short) return null
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}${unit.short}`
}

/**
 * An amount in whole units of its currency: £75.00 for 7500 GBp, 75.00 without a label. An amount
 * of pence under a pound keeps the decimals of its quote: £0.5534 for 55.34 GBp.
 */
export function formatMoney(value: number, currency: string | null | undefined): string
export function formatMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null

  const { value: amount, currency: code } = normalizeMoneyValue(value, currency)
  if (WHOLE_UNIT_CURRENCIES.has(code)) return withCurrency(Math.round(amount).toLocaleString('en-US'), code)
  const part = (currencyUnit(currency)?.divisor ?? 1) > 1 && Math.abs(amount) < 1
  return withCurrency(part ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : amount.toFixed(2), code)
}

/** Variação assinada na moeda dada (ex. "+€1.20" / "-£0.40"). */
export function formatSignedMoney(value: number, currency: string | null | undefined): string
export function formatSignedMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatSignedMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  const sign = value >= 0 ? '+' : '-'
  return `${sign}${formatMoney(Math.abs(value), currency) ?? ''}`
}

/** A number already written, with the sign of its currency on the side where it goes: $1.2B, 1.2B kr. No code, no sign. */
export function withCurrency(text: string, code: string): string {
  if (!code) return text
  if (KR_SUFFIX_CURRENCIES.has(code)) return `${text} kr`
  const symbol = PREFIX_SYMBOL[code]
  return symbol ? `${symbol}${text}` : `${text} ${code}`
}

export function formatCompactMoney(value: number, currency: string | null | undefined): string
export function formatCompactMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatCompactMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null

  const normalized = normalizeMoneyValue(value, currency)
  const formatted = new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(normalized.value)
  return withCurrency(formatted, normalized.currency)
}

/**
 * A short amount for writing on a chart: three significant figures, compact,
 * with the minus sign ahead of the currency (−$3.2B, $394B, $0.24).
 */
export function formatChartMoney(value: number, currency: string | null | undefined): string
export function formatChartMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatChartMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  const normalized = normalizeMoneyValue(Math.abs(value), currency)
  const formatted = new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumSignificantDigits: 3,
  }).format(normalized.value)
  return `${value < 0 ? '−' : ''}${withCurrency(formatted, normalized.currency)}`
}
