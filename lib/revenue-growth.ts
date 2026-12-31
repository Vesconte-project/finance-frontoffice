/**
 * The Growth block's data (docs/design/quarterly-view-spec.md, section 4), read only from the
 * typed fields the backend serves on statement rows (finance-backend #229, ENG-395): growth and
 * its reason, inflation, growth after inflation and the price case, the pace word and its
 * reason, fiscal-year transitions, reporting-currency changes and quarter lengths. Nothing here
 * computes a growth, an inflation, a case, a word or a reason, or infers one from dates
 * (ENG-397). A field the backend does not serve stays null and its served reason is shown.
 */
import { servedRows, yearOf, type MeasureKey, type ServedGrowthFields, type StatementRowLike } from './statement-reading'

export type PriceCase = NonNullable<ServedGrowthFields['priceCase']>
export type PaceWord = NonNullable<ServedGrowthFields['pace']>

export type GrowthPeriod = {
  /** Stable key: the period end. */
  key: string
  /** Fiscal year (a quarter's fiscal year in Quarters). */
  year: number
  /** "Q3" in Quarters. */
  quarter?: string
  /** Growth on the same period a year earlier, as served; null with `reason`. */
  growth: number | null
  /** The served `growthReason` code when `growth` is null. */
  reason?: string
  /** Months of a fiscal year that was not twelve months long (served `fiscalTransition` on that year). */
  months?: number
  /** Years: served consumer-price inflation over the fiscal year; null when not served. */
  inflation: number | null
  /** Years: months of each year that inflation compares, as served (12 or 11); null when not served. */
  inflationMonths: number | null
  /** Years: served growth after inflation; null with `inflationReason`. */
  afterInflation: number | null
  /** Years: served price case; `none` when not served or not adjusted. */
  priceCase: PriceCase
  /** Years: why `afterInflation` is null, as served. */
  inflationReason: string | null
  /** Quarters: served `periodDaysDiffer`, [this quarter's days, the compared quarter's days]. */
  daysDiffer?: [number, number]
}

export type CurrencyBreak = { key: string; year: number; from: string; to: string }

/** The pace word of the latest period, or why there is none; both as served. */
export type Pace = { word: PaceWord | null; reason: string | null }

/** Why a year has no bar (the feature store's `growthReason`, plus the backend's `not-published`). */
const YEAR_REASONS: Record<string, string> = {
  first: 'First year on record',
  currency: 'Reporting currency changed',
  'negative-base': 'Year before zero or below',
  transition: 'Fiscal year not 12 months',
  'after-transition': 'Year before was short',
  definition: 'Definition changed',
  missing: 'Not comparable',
  'not-published': 'Not published yet',
}

/**
 * The same reasons on a quarter (coordinator, 2026-12-07). The feature store sends `transition`
 * both for a fiscal year that was not 12 months and for quarters more than 20 days apart, so a
 * quarter says the calendar changed.
 */
const QUARTER_REASONS: Record<string, string> = {
  ...YEAR_REASONS,
  first: 'First year of quarters',
  'negative-base': 'Year-ago quarter zero or below',
  transition: 'Fiscal calendar changed',
  'after-transition': 'Follows a calendar change',
}

/** Why a period has no bar, in the words for years or for quarters; an unknown code reads "Not comparable". */
export function reasonWords(reason: string | undefined, quarters: boolean): string {
  return (quarters ? QUARTER_REASONS : YEAR_REASONS)[reason ?? 'missing'] ?? YEAR_REASONS.missing
}

/** Why a year has no growth after inflation, in a few words; null when the growth reason already says it. */
const INFLATION_REASONS: Record<string, string | null> = {
  'no-growth': null,
  'no-series': 'No price index',
  'index-missing': 'Price index incomplete',
  'high-inflation': 'High inflation: not adjusted',
  'prices-unreadable': 'Prices unavailable',
  'not-published': 'Inflation not published yet',
}

export function inflationWords(reason: string | null): string | null {
  if (!reason) return null
  return reason in INFLATION_REASONS ? INFLATION_REASONS[reason] : 'Not available'
}

/** Why the pace word is withheld, in one short sentence for the ⓘ. */
export function paceWords(reason: string | null, quarters: boolean): string | null {
  if (!reason) return null
  const unit = quarters ? 'quarters' : 'years'
  const count = quarters ? 'eight' : 'six'
  const sentences: Record<string, string> = {
    'too-few': `No pace word: fewer than ${count} ${unit} on record.`,
    gap: `No pace word: one of the last ${count} ${unit} is missing.`,
    'not-comparable': `No pace word: one of the last ${count} ${unit} is not comparable.`,
    'no-prices': 'No pace word: no price index for one of the last six years.',
    'high-inflation': 'No pace word: inflation too high to adjust in one of the last six years.',
    'plan-window': 'No pace word: it is judged on years before your plan.',
    'not-published': 'No pace word yet.',
  }
  return sentences[reason] ?? 'No pace word.'
}

/** True when any period carries served inflation: the block then draws against prices. */
export function hasPrices(rows: readonly GrowthPeriod[]): boolean {
  return rows.some((row) => row.inflation !== null)
}

/** One sentence for the ⓘ naming the shown years whose served inflation compares eleven months; null when none does. */
export function elevenMonthsNote(shown: readonly GrowthPeriod[]): string | null {
  const years = shown.filter((row) => row.inflation !== null && row.inflationMonths === 11).map((row) => row.year)
  if (!years.length) return null
  const named = new Intl.ListFormat('en-US', { type: 'conjunction' }).format(years.map(String))
  return `Fiscal ${named}: inflation covers 11 months instead of 12, because one month has no published price figure.`
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * Clipping (spec, section 4), a drawing rule: applied when the shown bars have at least 3 values
 * and the largest is above max(30%, 3 × the median of their sizes). Returns that limit, else null.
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

/**
 * The note on a quarter compared with one of another length (`periodDaysDiffer`): "14 weeks vs 13"
 * when both are whole weeks, else "92 days vs 85".
 */
export function lengthNote([current, prior]: readonly [number, number]): string {
  return current % 7 === 0 && prior % 7 === 0 ? `${current / 7} weeks vs ${prior / 7}` : `${current} days vs ${prior}`
}

const finite = (value: number | null | undefined): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)

/**
 * The Growth block's periods, oldest first: one per served growth row of the measure
 * (`revenueGrowth`), with its typed fields as served, plus each period with a served amount
 * (`statements`, the same period type) after the first growth row but no growth row of its own,
 * which reads `not-published` like a row built before the field (its slot stays, so a missing row
 * never closes the axis; periods before the first growth row add nothing).
 * Currency breaks come from the served `currencyChange` on the amount rows and a short fiscal
 * year's months from the served `fiscalTransition` there. The pace word is the latest growth
 * row's. Null when no growth row is served (Quarters then says "Years only").
 */
export function growthPeriods(
  growth: readonly StatementRowLike[],
  statements: readonly StatementRowLike[],
  period: 'annual' | 'quarterly',
  measure: MeasureKey = 'revenueGrowth',
): { rows: GrowthPeriod[]; breaks: CurrencyBreak[]; pace: Pace } | null {
  const served = servedRows(growth, measure, period)
  if (!served.length) return null
  const amounts = servedRows(statements, measure === 'revenueGrowth' ? 'revenue' : measure, period)
  const transition = new Map(amounts.flatMap((row) => (row.fiscalTransition ? [[row.periodEnd, row.fiscalTransition.months] as const] : [])))
  const years = period === 'annual'
  const covered = new Set(served.map((row) => row.periodEnd))
  const unserved = amounts.filter((row) => finite(row.value) !== null && !covered.has(row.periodEnd) && row.periodEnd > served[0].periodEnd)
    .map((row): StatementRowLike => ({ ...row, value: null, growthReason: 'not-published', inflationReason: null, priceCase: null, inflation: null, inflationMonthsUsed: null, afterInflation: null, periodDaysDiffer: null }))
  const rows = [...served, ...unserved].sort((left, right) => left.periodEnd.localeCompare(right.periodEnd)).map((row): GrowthPeriod => {
    const value = finite(row.value)
    const months = transition.get(row.periodEnd)
    return {
      key: row.periodEnd,
      year: yearOf(row),
      ...(row.fiscalQuarter ? { quarter: row.fiscalQuarter } : {}),
      growth: value,
      ...(value === null ? { reason: row.growthReason ?? 'missing' } : {}),
      ...(years && months !== undefined && months !== 12 ? { months } : {}),
      inflation: years ? finite(row.inflation) : null,
      inflationMonths: years ? finite(row.inflationMonthsUsed) : null,
      afterInflation: years ? finite(row.afterInflation) : null,
      priceCase: years && row.priceCase ? row.priceCase : 'none',
      inflationReason: years ? row.inflationReason ?? null : null,
      ...(value !== null && row.periodDaysDiffer ? { daysDiffer: row.periodDaysDiffer } : {}),
    }
  })
  const breaks = amounts.flatMap((row): CurrencyBreak[] => {
    const change = row.currencyChange
    return change ? [{ key: change.firstPeriodEnd, year: change.firstFiscalYear ?? yearOf(row), from: change.fromCurrency, to: change.toCurrency }] : []
  })
  const latest = served.at(-1)!
  return { rows, breaks, pace: { word: latest.pace ?? null, reason: latest.pace ? null : latest.paceReason ?? null } }
}
