const SUFFIX_CURRENCY: Array<[string, string]> = [
  ['.DE', 'EUR'],
  ['.AS', 'EUR'],
  ['.PA', 'EUR'],
  ['.LS', 'EUR'],
  ['.L', 'GBp'],
  ['.CO', 'DKK'],
  ['.AX', 'AUD'],
  ['.HK', 'HKD'],
  ['.SS', 'CNY'],
  ['.SZ', 'CNY'],
  ['.NS', 'INR'],
  ['.BO', 'INR'],
  ['.T', 'JPY'],
]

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

/** Moeda a partir do sufixo do ticker; sem sufixo = USD. */
export function currencyForTicker(ticker: string | null | undefined): string {
  const t = String(ticker ?? '').trim().toUpperCase()
  for (const [suffix, currency] of SUFFIX_CURRENCY) {
    if (t.endsWith(suffix)) return currency
  }
  return 'USD'
}

export function normalizeMoneyValue(
  value: number,
  currency: string | null | undefined
): { value: number; currency: string } {
  const rawCurrency = String(currency ?? 'USD').trim()
  if (rawCurrency === 'GBp' || rawCurrency.toUpperCase() === 'GBX') {
    return { value: value / 100, currency: 'GBP' }
  }
  return { value, currency: rawCurrency.toUpperCase() || 'USD' }
}

/** Formata um valor monetário na moeda dada (trata GBp->£ ÷100). */
export function formatMoney(value: number, currency: string | null | undefined): string
export function formatMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null

  const normalized = normalizeMoneyValue(value, currency)
  const code = normalized.currency

  if (KR_SUFFIX_CURRENCIES.has(code)) return `${normalized.value.toFixed(2)} kr`
  if (WHOLE_UNIT_CURRENCIES.has(code)) return `${PREFIX_SYMBOL[code]}${Math.round(normalized.value).toLocaleString('en-US')}`

  const symbol = PREFIX_SYMBOL[code]
  return symbol ? `${symbol}${normalized.value.toFixed(2)}` : `${normalized.value.toFixed(2)} ${code}`
}

/** Variação assinada na moeda dada (ex. "+€1.20" / "-£0.40"). */
export function formatSignedMoney(value: number, currency: string | null | undefined): string
export function formatSignedMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatSignedMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  const sign = value >= 0 ? '+' : '-'
  return `${sign}${formatMoney(Math.abs(value), currency) ?? ''}`
}

/** Four digits that count and no more than two decimals, with a thousands mark: 1.23B, 123.5B, 1,208T. */
function compactNumber(value: number): string {
  const size = Math.abs(value)
  // The largest word is a trillion: past it the number itself grows.
  const shown = size < 1000 ? size : size / 1000 ** Math.min(4, Math.floor(Math.log10(size) / 3))
  const decimals = size < 1000 || shown < 100 ? 2 : shown < 1000 ? 1 : 0
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: decimals, useGrouping: true }).format(value)
}

export function formatCompactMoney(value: number, currency: string | null | undefined): string
export function formatCompactMoney(value: number | null | undefined, currency: string | null | undefined): string | null
export function formatCompactMoney(value: number | null | undefined, currency: string | null | undefined): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null

  const normalized = normalizeMoneyValue(value, currency)
  const formatted = compactNumber(normalized.value)

  if (KR_SUFFIX_CURRENCIES.has(normalized.currency)) return `${formatted} kr`

  const symbol = PREFIX_SYMBOL[normalized.currency]
  return symbol ? `${symbol}${formatted}` : `${formatted} ${normalized.currency}`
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
    useGrouping: true,
  }).format(normalized.value)
  const sign = value < 0 ? '−' : ''
  if (KR_SUFFIX_CURRENCIES.has(normalized.currency)) return `${sign}${formatted} kr`
  const symbol = PREFIX_SYMBOL[normalized.currency]
  return symbol ? `${sign}${symbol}${formatted}` : `${sign}${formatted} ${normalized.currency}`
}
