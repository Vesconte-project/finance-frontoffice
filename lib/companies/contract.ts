/**
 * What `GET /v1/screener/figures` answers, as the companies page reads it: some figures, and
 * every company with its value for each. Pure: the page's fetch and its tests share it.
 *
 * The backend offers a figure only when enough companies have it, so any one to eight can come.
 * A figure this file does not know, or whose unit or period is not the one the page writes, is
 * left out: the page never puts a name or a unit on a number it cannot read.
 */
export const FIGURE_KEYS = [
  'dividendYield',
  'earningsGrowth',
  'marketCap',
  'netMargin',
  'payoutRatio',
  'priceToEarnings',
  'priceToSales',
  'revenueGrowth',
] as const

export type FigureKey = (typeof FIGURE_KEYS)[number]
export type FigureUnit = 'fraction' | 'multiple' | 'usd'
export type FigurePeriod = 'latest' | 'last-12-months' | 'last-four-quarters' | 'last-fiscal-year'
/** `filings`, `yahoo`, `both` for those two together, or the name of any other source. A list when it is made of any other two. */
export type FigureSource = string | readonly string[]

export const MISSING_CODES = [
  'loss',
  'earlier-loss',
  'no-sales',
  'half-yearly',
  'out-of-date',
  'currency',
  'checking',
  'unavailable',
] as const
export type MissingCode = (typeof MISSING_CODES)[number]

type Shape = {
  unit: FigureUnit
  period: FigurePeriod
  /** Its values span so much that equal steps of its scale are equal ratios. */
  logarithmic?: true
  /** Many companies have exactly none of it: they stand together, outside the scale. */
  zerosApart?: true
}

const SHAPE: Record<FigureKey, Shape> = {
  dividendYield: { unit: 'fraction', period: 'last-12-months', zerosApart: true },
  earningsGrowth: { unit: 'fraction', period: 'last-fiscal-year' },
  marketCap: { unit: 'usd', period: 'latest', logarithmic: true },
  netMargin: { unit: 'fraction', period: 'last-four-quarters' },
  payoutRatio: { unit: 'fraction', period: 'last-12-months', zerosApart: true },
  priceToEarnings: { unit: 'multiple', period: 'last-12-months', logarithmic: true },
  priceToSales: { unit: 'multiple', period: 'last-four-quarters', logarithmic: true },
  revenueGrowth: { unit: 'fraction', period: 'last-fiscal-year' },
}

export type Figure = Shape & {
  key: FigureKey
  /** The ends of its scale: strictly beyond one stands apart, equal is on the scale. */
  low: number
  high: number
}

/** One number of one company: the value with its dates and source, or null and the reason. */
export type FigureValue = {
  value: number | null
  /** The day of the price inside the value. */
  asOf: string | null
  periodEnd: string | null
  /** Null also for a value whose source has no name. */
  source: FigureSource | null
  reason: MissingCode | null
}

export type Company = {
  symbol: string
  /** Its other listings: the site search finds the company by any of them. */
  otherSymbols: readonly string[]
  name: string
  sector: string | null
  /** The code as sent; `placeOfListing` writes it. */
  exchange: string | null
  exchangeMic: string | null
  /** One entry for each figure offered. */
  values: Readonly<Partial<Record<FigureKey, FigureValue>>>
}

export type CompanyFigures = {
  version: string
  /** The newest day that most of the dated values reach. */
  asOf: string
  /** By name, A to Z. */
  figures: readonly Figure[]
  /** By name, A to Z. */
  companies: readonly Company[]
}

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value : null)
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => list.includes(value as T)

function parseFigure(raw: unknown): Figure | null {
  if (!isFields(raw) || !isOneOf(FIGURE_KEYS, raw.key)) return null
  const shape = SHAPE[raw.key]
  if (raw.unit !== shape.unit || raw.period !== shape.period) return null
  if (!finite(raw.low) || !finite(raw.high) || raw.low >= raw.high || (shape.logarithmic && raw.low <= 0)) return null
  return { ...shape, key: raw.key, low: raw.low, high: raw.high }
}

/**
 * A reason the page has no words for reads as "not available now", never as a value. A number that
 * comes with a reason is one that is not to be used.
 */
function parseValue(raw: unknown): FigureValue {
  if (!isFields(raw) || !finite(raw.value) || (raw.reason ?? null) !== null) {
    const reason = isFields(raw) && isOneOf(MISSING_CODES, raw.reason) ? raw.reason : 'unavailable'
    return { value: null, asOf: null, periodEnd: null, source: null, reason }
  }
  return {
    value: raw.value,
    asOf: text(raw.asOf),
    periodEnd: text(raw.periodEnd),
    source: Array.isArray(raw.source) ? (raw.source.length && raw.source.every((one) => text(one)) ? raw.source : null) : text(raw.source),
    reason: null,
  }
}

function parseCompany(raw: unknown, figures: readonly Figure[]): Company | null {
  if (!isFields(raw)) return null
  const symbol = text(raw.symbol)
  const name = text(raw.name)
  if (!symbol || !name) return null
  const values = isFields(raw.values) ? raw.values : {}
  return {
    symbol,
    otherSymbols: Array.isArray(raw.otherSymbols) ? raw.otherSymbols.filter((other) => typeof other === 'string') : [],
    name,
    sector: text(raw.sector),
    exchange: text(raw.exchange),
    exchangeMic: text(raw.exchangeMic),
    values: Object.fromEntries(figures.map(({ key }) => [key, parseValue(values[key])])),
  }
}

/** Null when there is nothing to choose from: no figure or no company the page can read. */
export function parseCompanyFigures(payload: unknown): CompanyFigures | null {
  if (!isFields(payload) || !Array.isArray(payload.figures) || !Array.isArray(payload.companies)) return null
  const version = text(payload.version)
  const asOf = text(payload.asOf)
  const figures = payload.figures.map(parseFigure).filter((figure) => figure !== null)
  const companies = payload.companies.map((raw) => parseCompany(raw, figures)).filter((company) => company !== null)
  return version && asOf && figures.length > 0 && companies.length > 0 ? { version, asOf, figures, companies } : null
}

/** The company a code names, by any of its listings. */
export const companyOf = (companies: readonly Company[], symbol: string): Company | null =>
  companies.find((company) => company.symbol === symbol || company.otherSymbols.includes(symbol)) ?? null

/** Every source of the values of these companies, each once: `filings`, `yahoo`, the name of any other, and last a null when the source of a value has no name. */
export function sourcesOf(companies: readonly Company[]): readonly (string | null)[] {
  const found = new Set(companies.flatMap(({ values }) => Object.values(values).flatMap(({ value, source }) => (value === null ? [] : source === 'both' ? ['filings', 'yahoo'] : source))))
  const named = [...found].filter((source) => source !== null).sort((a, b) => a.localeCompare(b, 'en'))
  return found.has(null) ? [...named, null] : named
}

/** The number itself, or null when it is missing. */
export function valueOf(company: Company, key: FigureKey): number | null {
  return company.values[key]?.value ?? null
}
