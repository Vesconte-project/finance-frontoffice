/**
 * The Growth block's rules (docs/design/quarterly-view-spec.md, section 4), kept pure so
 * they are unit tested and shared by the server page and the client chart.
 *
 * Adopted 2026-12-07 (founder, with economic advice): the bar is reported growth; when a
 * price series is served, a tick marks that period's inflation and the distance from tick
 * to bar end is the change after inflation, (1 + g) / (1 + i) − 1, never a subtraction and
 * never called "real growth".
 *
 * Inflation is not served yet (spec, section 8, item 6), so every period's `inflation` is
 * null today and the block draws the spec's "no price series" case: plain reported-growth
 * bars, no tick, no legend, and the pace word judged on reported growth. The two-tone cases
 * switch on, without a redesign, as soon as a caller passes served inflation.
 */

/** Why a period has no growth bar (the pipeline's reason codes, spec section 8, item 5). */
export type NoGrowth = 'first' | 'before-plan' | 'currency' | 'negative-base' | 'transition' | 'after-transition' | 'definition' | 'missing'

/** Why a year has no bar, in the hover label and the header. */
export const REASONS: Record<NoGrowth, string> = {
  first: 'First year on record',
  'before-plan': 'Year before not on your plan',
  currency: 'Reporting currency changed',
  'negative-base': 'Year before zero or below',
  transition: 'Fiscal year not 12 months',
  'after-transition': 'Year before was short',
  definition: 'Definition changed',
  missing: 'Not comparable',
}

/**
 * The same reasons on a quarter (coordinator, 2026-12-07). The feature store sends `transition`
 * both for a fiscal year that was not 12 months and for quarters more than 20 days apart, so a
 * quarter says the calendar changed. `definition`, `currency` and `missing` read the same.
 */
const QUARTER_REASONS: Record<NoGrowth, string> = {
  ...REASONS,
  first: 'First year of quarters',
  'before-plan': 'Year-ago quarter not on your plan',
  'negative-base': 'Year-ago quarter zero or below',
  transition: 'Fiscal calendar changed',
  'after-transition': 'Follows a calendar change',
}

/** Why a period has no bar, in the words for years or for quarters. */
export function reasonWords(reason: NoGrowth | undefined, quarters: boolean): string {
  return (quarters ? QUARTER_REASONS : REASONS)[reason ?? 'missing']
}

export type GrowthPeriod = {
  /** Stable key: the period end. */
  key: string
  /** Fiscal year (a quarter's fiscal year in Quarters). */
  year: number
  /** "Q3" in Quarters. */
  quarter?: string
  /** Growth on the same period a year earlier, as reported; null with a `reason`. */
  growth: number | null
  reason?: NoGrowth
  /** Months in a fiscal year that was not twelve months long (only on that year). */
  months?: number
  /** Consumer-price inflation over the period in the reporting currency's area; null without a price series. */
  inflation: number | null
  currency: string | null
  /** Quarters: the growth is published but the two quarters differ in length, [this quarter's days, the compared quarter's days]. */
  daysDiffer?: [number, number]
}

export type CurrencyBreak = { key: string; year: number; from: string; to: string }

/** Inflation above this is not adjusted for: the bar is drawn plain and says why. */
export const HIGH_INFLATION = 0.1
/** Growth within half a point of inflation reads "in line" (no sliver is drawn). */
export const IN_LINE = 0.005

/** How a bar relates to that period's prices. */
export type PriceCase = 'none' | 'high' | 'in-line' | 'above' | 'below'

export function priceCase(growth: number | null, inflation: number | null): PriceCase {
  if (growth === null || inflation === null) return 'none'
  if (Math.abs(inflation) > HIGH_INFLATION) return 'high'
  if (Math.abs(growth - inflation) < IN_LINE) return 'in-line'
  return growth > inflation ? 'above' : 'below'
}

/** Growth after inflation: (1 + growth) / (1 + inflation) − 1, never a subtraction; null when not adjusted. */
export function realGrowth(growth: number | null, inflation: number | null): number | null {
  const kind = priceCase(growth, inflation)
  return kind === 'none' || kind === 'high' ? null : (1 + (growth as number)) / (1 + (inflation as number)) - 1
}

/** True when any period carries a price series: the block then judges and draws against prices. */
export function hasPrices(rows: readonly GrowthPeriod[]): boolean {
  return rows.some((row) => row.inflation !== null)
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export type PaceWord = 'Growing faster' | 'Steady' | 'Growing slower' | 'Shrinking'

/**
 * The header's pace word: the median of the last three years against the median of the
 * three before (Quarters: four and four). In Years it is judged on growth after inflation, so
 * there is no word when any of those years has no price series (spec, section 4) — today,
 * always. Dead band: the larger of 1.5 points and a quarter of the earlier median. "Shrinking"
 * when the recent median is below zero. No word with fewer than six years (eight quarters), or
 * when any of them is not comparable or not adjusted (high inflation).
 */
export function growthWord(rows: readonly GrowthPeriod[], quarters: boolean): PaceWord | null {
  const n = quarters ? 4 : 3
  const window = rows.slice(-2 * n)
  if (window.length < 2 * n) return null
  const values = window.map((row) => (quarters ? row.growth : realGrowth(row.growth, row.inflation)))
  if (values.some((value) => value === null)) return null
  const recent = median(values.slice(-n) as number[])
  const earlier = median(values.slice(0, n) as number[])
  const band = Math.max(0.015, Math.abs(earlier) / 4)
  if (recent < 0) return 'Shrinking'
  return recent - earlier > band ? 'Growing faster' : recent - earlier < -band ? 'Growing slower' : 'Steady'
}

/**
 * Why the pace word is withheld, in one short sentence for the ⓘ; null when a word is shown.
 * `limited`: the reader's plan cut the history, so a short series is "shown", not "on record".
 */
export function growthWordGap(rows: readonly GrowthPeriod[], quarters: boolean, limited = false): string | null {
  const n = quarters ? 4 : 3
  const count = quarters ? 'eight' : 'six'
  const unit = quarters ? 'quarters' : 'years'
  const window = rows.slice(-2 * n)
  if (window.length < 2 * n) return `No pace word: fewer than ${count} ${unit} ${limited ? 'shown' : 'on record'}.`
  if (window.some((row) => row.growth === null)) return `No pace word: one of the last ${count} ${unit} is not comparable.`
  if (quarters) return null
  if (!hasPrices(rows)) return 'No pace word until inflation data is available.'
  if (window.some((row) => priceCase(row.growth, row.inflation) === 'high')) return 'No pace word: inflation too high to adjust in one of the last six years.'
  if (window.some((row) => realGrowth(row.growth, row.inflation) === null)) return 'No pace word: no price series for one of the last six years.'
  return null
}

/**
 * Clipping (spec, section 4): applied when the shown bars have at least 3 values and the
 * largest is above max(30%, 3 × the median of their sizes). Returns that limit, else null.
 */
export function clipLimit(values: readonly number[]): number | null {
  const sizes = values.map(Math.abs).sort((a, b) => a - b)
  if (sizes.length < 3) return null
  const limit = Math.max(0.3, median(sizes) * 3)
  return sizes.at(-1)! > limit ? limit : null
}

/** Growth figures: one decimal, always, with a sign. */
export function formatGrowth(value: number): string {
  return `${value > 0 ? '+' : value < 0 ? '-' : ''}${Math.abs(value * 100).toFixed(1)}%`
}

type YearPoint = {
  periodEnd: string; year: number; value: number; currency: string | null
  /** `dataQualityFlags.periodMonths`, when served. */
  periodMonths?: number
  /** `dataQualityFlags.currencyChange`, on the first published year in a new currency. */
  currencyChange?: { from: string; to: string }
}
type ServedGrowth = {
  periodEnd: string; year: number; value: number | null; emptyReason: string | null
  /** `dataQualityFlags.growthReason`, on a growth row without a value. */
  growthReason?: string | null
  /** `dataQualityFlags.earlierCurrency`: a year before a currency change, whose amount is not published. */
  earlierCurrency?: boolean
  /** The earlier currency's code, when `earlierCurrency` names it (the feature store does). */
  earlierCurrencyCode?: string
}

/** The backend's empty-growth reasons that mean "the year before was zero or below" (fallback for older rows). */
const NEGATIVE_BASE = new Set(['nonpositive_comparison_base'])

/**
 * The feature store's `growthReason` codes (finance-feature-store docs/financial-ratios-lot3.md,
 * "Growth reasons"; closed vocabulary, never renamed or reused). An unknown code reads "missing".
 */
const SERVED_REASONS: Record<string, NoGrowth> = {
  first: 'first',
  currency: 'currency',
  'negative-base': 'negative-base',
  transition: 'transition',
  'after-transition': 'after-transition',
  definition: 'definition',
  missing: 'missing',
}

const DAY = 86_400_000
/** A fiscal year of 350 to 380 days is a normal year (the feature store's `NOMINAL_PERIODS`). */
const NORMAL_YEAR_DAYS = [350, 380] as const

/**
 * A fiscal year's length in months: served (`periodMonths`) when the pipeline sends it, else
 * inferred from the days since the year before ended, as the feature store does (days / 30.4375).
 * Only years outside 350–380 days get a length; a normal year, and the first year, get none.
 */
export function fiscalYearMonths(periods: readonly { periodEnd: string; periodMonths?: number }[]): Array<number | undefined> {
  return periods.map((point, index) => {
    if (typeof point.periodMonths === 'number' && Number.isFinite(point.periodMonths)) return point.periodMonths
    const before = periods[index - 1]
    if (!before) return undefined
    const days = (Date.parse(`${point.periodEnd.slice(0, 10)}T00:00:00Z`) - Date.parse(`${before.periodEnd.slice(0, 10)}T00:00:00Z`)) / DAY
    if (!Number.isFinite(days) || (days >= NORMAL_YEAR_DAYS[0] && days <= NORMAL_YEAR_DAYS[1])) return undefined
    // Longer than 18 months is a missing year, not a transition.
    if (days > 548) return undefined
    return Math.max(1, Math.round(days / 30.4375))
  })
}

/**
 * One growth period per fiscal year, from served rows only: the published years, and the years
 * before a reporting-currency change whose growth is served without their amounts
 * (`earlierCurrency`). The feature store's `growthReason` is read first. Without one (older
 * rows), a reason is inferred only where the data supports it: the first year shown (on a
 * plan-cut history, "the year before is not on your plan", unless the backend served that
 * year's growth); a gap in the years; a change of the reporting currency; a fiscal year whose
 * length was not twelve months (served `periodMonths`, else inferred from the period ends) and
 * the year after it; an empty growth row on a base of zero or below. Anything else is "missing".
 * Currency breaks come from the served `currencyChange`, else from the row currencies.
 */
export function yearGrowthPeriods(
  revenue: readonly YearPoint[],
  growth: readonly ServedGrowth[],
  options: { inflation?: (year: number, currency: string | null) => number | null; limited?: boolean } = {},
): { rows: GrowthPeriod[]; breaks: CurrencyBreak[] } {
  const published = new Set(revenue.map((point) => point.periodEnd))
  const change = revenue.find((point) => point.currencyChange)?.currencyChange
  const earlier = growth.filter((row) => row.earlierCurrency && !published.has(row.periodEnd) && !revenue.some((point) => point.year === row.year))
  const periods: Array<{ periodEnd: string; year: number; currency: string | null; periodMonths?: number; currencyChange?: { from: string; to: string } }> = [
    ...revenue,
    ...earlier.map((row) => ({ periodEnd: row.periodEnd, year: row.year, currency: change?.from ?? row.earlierCurrencyCode ?? null })),
  ].sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))
  const breaks: CurrencyBreak[] = []
  const lengths = fiscalYearMonths(periods)
  const odd = (index: number) => lengths[index] !== undefined && lengths[index] !== 12
  const rows = periods.map((point, index): GrowthPeriod => {
    const before = periods[index - 1]
    const served = growth.find((row) => row.periodEnd === point.periodEnd) ?? growth.find((row) => row.year === point.year)
    const months = lengths[index]
    const hasValue = served?.value !== null && served?.value !== undefined
    const switched = point.currencyChange ?? (before?.currency && point.currency && before.currency !== point.currency ? { from: before.currency, to: point.currency } : undefined)
    if (switched && before) breaks.push({ key: point.periodEnd, year: point.year, from: switched.from, to: switched.to })
    let reason: NoGrowth | undefined
    if (hasValue) reason = undefined
    else if (served?.growthReason) reason = options.limited && served.growthReason === 'first' && !before ? 'before-plan' : SERVED_REASONS[served.growthReason] ?? 'missing'
    else if (!before) reason = options.limited ? 'before-plan' : 'first'
    else if (before.year !== point.year - 1) reason = 'missing'
    else if (switched) reason = 'currency'
    else if (odd(index)) reason = 'transition'
    else if (odd(index - 1)) reason = 'after-transition'
    else if (served?.emptyReason && NEGATIVE_BASE.has(served.emptyReason)) reason = 'negative-base'
    // Older rows served a value across a short year; without a served reason the inference still holds it back.
    if (hasValue && !served?.growthReason && before && (odd(index) || odd(index - 1)) && !lengthsServed(periods)) reason = odd(index) ? 'transition' : 'after-transition'
    const value = reason ? null : served?.value ?? null
    return {
      key: point.periodEnd,
      year: point.year,
      growth: value,
      ...(value === null ? { reason: reason ?? 'missing' } : {}),
      ...(months !== undefined && months !== 12 ? { months } : {}),
      inflation: options.inflation?.(point.year, point.currency) ?? null,
      currency: point.currency,
    }
  })
  return { rows, breaks }
}

/**
 * The note on a quarter compared with one of another length (`periodDaysDiffer`): "14 weeks vs 13"
 * when both are whole weeks, else "92 days vs 85".
 */
export function lengthNote([current, prior]: readonly [number, number]): string {
  return current % 7 === 0 && prior % 7 === 0 ? `${current / 7} weeks vs ${prior / 7}` : `${current} days vs ${prior}`
}

type QuarterRevenue = { periodEnd: string; year: number; quarter?: string; currency: string | null }
type ServedQuarterGrowth = ServedGrowth & { quarter?: string; periodDaysDiffer?: [number, number]; earlierCurrencyCode?: string }

const daysBetween = (later: string, earlier: string) =>
  (Date.parse(`${later.slice(0, 10)}T00:00:00Z`) - Date.parse(`${earlier.slice(0, 10)}T00:00:00Z`)) / DAY

/**
 * One growth period per fiscal quarter, on the same quarter a year earlier
 * (finance-feature-store `financial_ratios.quarterly_growth.v1`). Null when no quarterly growth is
 * served: the block then says "Years only". The quarters are the revenue quarters in every
 * currency (pass a series that keeps each quarter's own currency, so a change draws its break), plus
 * every quarter with a served growth row (its revenue empty, or not published before a currency
 * change, `earlierCurrency`); unlabelled quarters were already skipped by the reader. The served
 * `growthReason` gives the reason a quarter has none and always stands; a quarter with no growth
 * row at all is "first" when no quarter ends a year before it (on a plan-cut history,
 * "before-plan"), else "missing". A value published across quarters of different lengths keeps `daysDiffer`.
 */
export function quarterGrowthPeriods(
  revenue: readonly QuarterRevenue[],
  growth: readonly ServedQuarterGrowth[],
  options: { limited?: boolean } = {},
): { rows: GrowthPeriod[]; breaks: CurrencyBreak[] } | null {
  const labelled = growth.filter((row) => row.quarter)
  if (!labelled.length) return null
  // Every quarter with revenue in any currency, and every quarter with a served growth row (its
  // revenue may be empty, or not published before a currency change): none is dropped.
  const published = new Set(revenue.map((point) => point.periodEnd))
  const periods: QuarterRevenue[] = [
    ...revenue.filter((point) => point.quarter),
    ...labelled.filter((row) => !published.has(row.periodEnd)).map((row) => ({ periodEnd: row.periodEnd, year: row.year, quarter: row.quarter, currency: row.earlierCurrencyCode ?? null })),
  ].sort((a, b) => a.periodEnd.localeCompare(b.periodEnd))
  const breaks: CurrencyBreak[] = []
  const rows = periods.map((point, index): GrowthPeriod => {
    const served = labelled.find((row) => row.periodEnd === point.periodEnd)
    const before = periods[index - 1]
    // As the feature store's "first": the shown series reaches back a year from this quarter.
    const reachesBack = periods.slice(0, index).some((earlier) => daysBetween(point.periodEnd, earlier.periodEnd) >= NORMAL_YEAR_DAYS[0])
    if (before?.currency && point.currency && before.currency !== point.currency) breaks.push({ key: point.periodEnd, year: point.year, from: before.currency, to: point.currency })
    const value = served?.value ?? null
    let reason: NoGrowth | undefined
    if (value === null) {
      // A served reason stands: the feature store saw the full history, so a served "first" is first.
      // Only a quarter with no served row and nothing a year back on a plan-cut history is "before-plan".
      if (served?.growthReason) reason = SERVED_REASONS[served.growthReason] ?? 'missing'
      else if (!reachesBack) reason = options.limited ? 'before-plan' : 'first'
      else reason = 'missing'
    }
    return {
      key: point.periodEnd,
      year: point.year,
      quarter: point.quarter,
      growth: value,
      ...(reason ? { reason } : {}),
      ...(value !== null && served?.periodDaysDiffer ? { daysDiffer: served.periodDaysDiffer } : {}),
      inflation: null,
      currency: point.currency,
    }
  })
  return { rows, breaks }
}

/** True when the pipeline served fiscal-year lengths: its growth values already respect them. */
function lengthsServed(periods: readonly { periodMonths?: number }[]): boolean {
  return periods.some((point) => point.periodMonths !== undefined)
}
