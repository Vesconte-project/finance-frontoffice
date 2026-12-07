/**
 * Reported statement values for the Fundamentals and Financials tabs.
 *
 * Everything here selects and orders what the backend reports; nothing is
 * computed from it. Growth, period-over-period changes, ratios and differences
 * between line items (a cost of sales taken as revenue minus gross profit) are
 * owned by the backend (ENG-90, ENG-170) and appear as "Being built" until it
 * sends them. The founder's rule for these tabs, 2026-10-04: only reported
 * values.
 */

export type StatementRowLike = {
  lineItemId: string
  source?: string | null
  displayLabel: string | null
  value: number | null
  currency: string | null
  periodType: string
  fiscalYear: number | null
  periodEnd: string
  /** Provenance of the value (backend #113); absent from older payloads. */
  definitionId?: string | null
  concept?: string | null
  accession?: string | null
  composition?: ReadonlyArray<{ lineItemId: string; concept: string | null }> | null
  emptyReason?: string | null
  fiscalQuarter?: string | null
  dataQualityFlags?: unknown
}

export type ReportedPoint = {
  periodEnd: string
  /** Fiscal year when the backend states it, else the calendar year of the period end. */
  year: number
  value: number
  currency: string | null
  /** Quarterly points only: the fiscal quarter ("Q3") as the backend states it. */
  quarter?: string
  /** Quarterly points only: how a worked-out quarter was derived (`dataQualityFlags.derived`). */
  derived?: string
  /** Annual points: the fiscal year's length in months (`dataQualityFlags.periodMonths`), when served. */
  periodMonths?: number
  /** Annual points: the first year in a new reporting currency (`dataQualityFlags.currencyChange`). */
  currencyChange?: CurrencyChangeFlag
}

/** `dataQualityFlags.currencyChange` (finance-feature-store docs/statement-sources.md, "Reporting-currency eras"). */
export type CurrencyChangeFlag = { from: string; to: string; firstPeriodEnd: string | null; firstFiscalYear: number | null }

type Flags = Record<string, unknown>
const flagsOf = (row: StatementRowLike): Flags => (row.dataQualityFlags && typeof row.dataQualityFlags === 'object' && !Array.isArray(row.dataQualityFlags) ? row.dataQualityFlags as Flags : {})

/** Period length and currency change as the feature store flags them on annual rows; absent keys stay absent. */
function eraOf(row: StatementRowLike): Pick<ReportedPoint, 'periodMonths' | 'currencyChange'> {
  const flags = flagsOf(row)
  const months = flags.periodMonths
  const change = flags.currencyChange as Partial<CurrencyChangeFlag> | null | undefined
  return {
    ...(typeof months === 'number' && Number.isFinite(months) ? { periodMonths: months } : {}),
    ...(change && typeof change === 'object' && typeof change.from === 'string' && typeof change.to === 'string'
      ? { currencyChange: { from: change.from, to: change.to, firstPeriodEnd: typeof change.firstPeriodEnd === 'string' ? change.firstPeriodEnd : null, firstFiscalYear: typeof change.firstFiscalYear === 'number' ? change.firstFiscalYear : null } }
      : {}),
  }
}

type DetailRatioKey = `${'researchAndDevelopment' | 'sga' | 'interestExpense' | 'nonOperatingInterestExpense'}${'Share' | 'Growth'}`

type CoreMeasureKey = 'revenue' | 'grossProfit' | 'operatingIncome' | 'netIncome'
/** SEC components shown by name beside the lines they belong to (spec "Definições próprias das rubricas V1", 3.1 and 3.4). */
type ComponentKey = 'shareBasedPayExpense' | 'restructuringCharges' | 'goodwillImpairment' | 'investmentInterestIncome' | 'interestPaid'
export type MeasureKey = CoreMeasureKey | DetailRatioKey | ComponentKey | 'generalAndAdministrative' | 'sellingAndMarketing' | 'interestIncome' | 'netInterestIncome' | 'costOfSales' | 'operatingCosts' | 'incomeTax' | 'researchAndDevelopment' | 'sga' | 'interestExpense' | 'nonOperatingInterestExpense' | 'revenueGrowth' | 'netIncomeGrowth' | 'revenueShare' | 'grossProfitShare' | 'operatingIncomeShare' | 'netIncomeShare' | 'costOfSalesShare' | 'operatingCostsShare' | 'incomeTaxShare' | 'grossProfitGrowth' | 'operatingIncomeGrowth' | 'costOfSalesGrowth' | 'operatingCostsGrowth' | 'incomeTaxGrowth'

type MeasureMatcher = {
  /** Exact `lineItemId` spellings, tried first (the vocabulary is undocumented, ENG-87). */
  prefer: RegExp
  /** Tolerant fallback over the id and the display label together. */
  accept: RegExp
  reject: RegExp
}

const MEASURES: Record<MeasureKey, MeasureMatcher> = {
  shareBasedPayExpense: { prefer: /^stock_based_compensation_expense$/, accept: /^stock_based_compensation_expense$/, reject: /(?!) / },
  restructuringCharges: { prefer: /^restructuring_charges$/, accept: /^restructuring_charges$/, reject: /(?!) / },
  goodwillImpairment: { prefer: /^goodwill_impairment$/, accept: /^goodwill_impairment$/, reject: /(?!) / },
  investmentInterestIncome: { prefer: /^investment_interest_income$/, accept: /^investment_interest_income$/, reject: /(?!) / },
  interestPaid: { prefer: /^interest_paid$/, accept: /^interest_paid$/, reject: /(?!) / },
  generalAndAdministrative: { prefer: /^general_and_administrative$/, accept: /^general_and_administrative$/, reject: /(?!) / },
  sellingAndMarketing: { prefer: /^selling_and_marketing$/, accept: /^selling_and_marketing$/, reject: /(?!) / },
  interestIncome: { prefer: /^interest_income$/, accept: /^interest_income$/, reject: /(?!) / },
  netInterestIncome: { prefer: /^net_interest_income$/, accept: /^net_interest_income$/, reject: /(?!) / },
  researchAndDevelopmentShare: { prefer: /^research_and_development_share_of_revenue$/, accept: /^research_and_development_share_of_revenue$/, reject: /(?!) / },
  researchAndDevelopmentGrowth: { prefer: /^research_and_development_growth_yoy$/, accept: /^research_and_development_growth_yoy$/, reject: /(?!) / },
  sgaShare: { prefer: /^selling_general_and_administrative_share_of_revenue$/, accept: /^selling_general_and_administrative_share_of_revenue$/, reject: /(?!) / },
  sgaGrowth: { prefer: /^selling_general_and_administrative_growth_yoy$/, accept: /^selling_general_and_administrative_growth_yoy$/, reject: /(?!) / },
  interestExpenseShare: { prefer: /^interest_expense_share_of_revenue$/, accept: /^interest_expense_share_of_revenue$/, reject: /(?!) / },
  interestExpenseGrowth: { prefer: /^interest_expense_growth_yoy$/, accept: /^interest_expense_growth_yoy$/, reject: /(?!) / },
  nonOperatingInterestExpenseShare: { prefer: /^non_operating_interest_expense_share_of_revenue$/, accept: /^non_operating_interest_expense_share_of_revenue$/, reject: /(?!) / },
  nonOperatingInterestExpenseGrowth: { prefer: /^non_operating_interest_expense_growth_yoy$/, accept: /^non_operating_interest_expense_growth_yoy$/, reject: /(?!) / },
  grossProfitGrowth: { prefer: /^gross_profit_growth_yoy$/, accept: /^gross_profit_growth_yoy$/, reject: /(?!) / },
  operatingIncomeGrowth: { prefer: /^operating_income_growth_yoy$/, accept: /^operating_income_growth_yoy$/, reject: /(?!) / },
  costOfSalesGrowth: { prefer: /^cost_of_revenue_growth_yoy$/, accept: /^cost_of_revenue_growth_yoy$/, reject: /(?!) / },
  operatingCostsGrowth: { prefer: /^operating_expenses_growth_yoy$/, accept: /^operating_expenses_growth_yoy$/, reject: /(?!) / },
  incomeTaxGrowth: { prefer: /^income_tax_expense_growth_yoy$/, accept: /^income_tax_expense_growth_yoy$/, reject: /(?!) / },
  costOfSales: { prefer: /^cost_of_revenue$/, accept: /^cost_of_revenue$/, reject: /(?!) / },
  operatingCosts: { prefer: /^operating_expenses$/, accept: /^operating_expenses$/, reject: /(?!) / },
  incomeTax: { prefer: /^income_tax_expense$/, accept: /^income_tax_expense$/, reject: /(?!) / },
  researchAndDevelopment: { prefer: /^research_and_development$/, accept: /^research_and_development$/, reject: /(?!) / },
  sga: { prefer: /^selling_general_and_administrative$/, accept: /^selling_general_and_administrative$/, reject: /(?!) / },
  interestExpense: { prefer: /^interest_expense$/, accept: /^interest_expense$/, reject: /(?!) / },
  nonOperatingInterestExpense: { prefer: /^non_operating_interest_expense$/, accept: /^non_operating_interest_expense$/, reject: /(?!) / },
  revenueGrowth: { prefer: /^revenue_growth_yoy$/, accept: /^revenue_growth_yoy$/, reject: /(?!) / },
  netIncomeGrowth: { prefer: /^net_income_growth_yoy$/, accept: /^net_income_growth_yoy$/, reject: /(?!) / },
  revenueShare: { prefer: /^revenue_share_of_revenue$/, accept: /^revenue_share_of_revenue$/, reject: /(?!) / },
  grossProfitShare: { prefer: /^gross_profit_share_of_revenue$/, accept: /^gross_profit_share_of_revenue$/, reject: /(?!) / },
  operatingIncomeShare: { prefer: /^operating_income_share_of_revenue$/, accept: /^operating_income_share_of_revenue$/, reject: /(?!) / },
  netIncomeShare: { prefer: /^net_income_share_of_revenue$/, accept: /^net_income_share_of_revenue$/, reject: /(?!) / },
  costOfSalesShare: { prefer: /^cost_of_revenue_share_of_revenue$/, accept: /^cost_of_revenue_share_of_revenue$/, reject: /(?!) / },
  operatingCostsShare: { prefer: /^operating_expenses_share_of_revenue$/, accept: /^operating_expenses_share_of_revenue$/, reject: /(?!) / },
  incomeTaxShare: { prefer: /^income_tax_expense_share_of_revenue$/, accept: /^income_tax_expense_share_of_revenue$/, reject: /(?!) / },
  revenue: {
    prefer: /^(total_revenue|revenue|revenues|net_sales|total_net_sales|net_revenue|operating_revenue)$/,
    accept: /revenue|net sales/i,
    reject: /cost|expense|growth|per share|segment|deferred/i,
  },
  grossProfit: {
    prefer: /^(gross_profit|gross_income)$/,
    accept: /gross (profit|income)/i,
    reject: /margin|per share/i,
  },
  operatingIncome: {
    prefer: /^(operating_income|operating_income_loss|total_operating_income_as_reported)$/,
    accept: /operating (income|profit)/i,
    reject: /margin|per share|non.?operating/i,
  },
  netIncome: {
    prefer: /^(net_income|net_income_common_stockholders|net_income_continuous_operations|profit_loss)$/,
    accept: /net income/i,
    reject: /per share|margin|discontinued|minority|noncontrolling|extraordinary/i,
  },
}

function yearOf(row: StatementRowLike): number {
  return row.fiscalYear ?? Number(row.periodEnd.slice(0, 4))
}

/**
 * One reported value per annual period for a measure, oldest first. When the
 * same period arrives twice the first row wins: the backend orders revisions
 * newest first.
 */
export function annualSeries(rows: readonly StatementRowLike[], measure: MeasureKey): ReportedPoint[] {
  return periodSeries(rows, measure, 'annual')
}

/**
 * The same selection for annual or quarterly rows (a quarterly read of the route,
 * `periodType=quarterly`). Quarterly points carry the fiscal quarter and, for a
 * worked-out quarter, how the backend derived it.
 */
export function periodSeries(rows: readonly StatementRowLike[], measure: MeasureKey, period: 'annual' | 'quarterly'): ReportedPoint[] {
  return pointsOf(chosenRows(rows, measure, period), measure.endsWith('Share') || measure.endsWith('Growth'))
}

/**
 * Every reported year in whatever currency each was reported. `annualSeries` keeps only
 * the latest currency's years; the growth block needs the years on both sides of a change
 * of reporting currency to say why a year has no growth.
 */
export function annualSeriesEveryCurrency(rows: readonly StatementRowLike[], measure: MeasureKey): ReportedPoint[] {
  return pointsOf(chosenRows(rows, measure, 'annual'), true)
}

/** The quarterly equivalent: every reported quarter in its own currency (the quarterly Growth block). */
export function quarterlySeriesEveryCurrency(rows: readonly StatementRowLike[], measure: MeasureKey): ReportedPoint[] {
  return pointsOf(chosenRows(rows, measure, 'quarterly'), true)
}

/**
 * Served annual growth rows, values and empty ones, oldest first: an empty growth row carries
 * the backend's `emptyReason` (for example `nonpositive_comparison_base`) and the feature
 * store's `dataQualityFlags.growthReason`; a year before a reporting-currency change, whose
 * amount is not published, is flagged `earlierCurrency`.
 */
export type ServedGrowthRow = {
  periodEnd: string; year: number; value: number | null; emptyReason: string | null; growthReason: string | null; earlierCurrency: boolean
  /** The earlier currency's code, when the feature store names it in `earlierCurrency`. */
  earlierCurrencyCode?: string
  /** Quarterly rows: the fiscal quarter ("Q3"). */
  quarter?: string
  /** Quarterly rows: `dataQualityFlags.periodDaysDiffer`, [this quarter's days, the compared quarter's days]. */
  periodDaysDiffer?: [number, number]
}
export function annualGrowthRows(rows: readonly StatementRowLike[], measure: MeasureKey): ServedGrowthRow[] {
  return growthRows(rows, measure, 'annual')
}

/**
 * Served quarterly growth rows (finance-feature-store `financial_ratios.quarterly_growth.v1`): each
 * quarter on the same quarter a year earlier. Rows without a fiscal quarter are skipped (the
 * feature store publishes them for unlabelled quarters), as every quarterly read does.
 */
export function quarterlyGrowthRows(rows: readonly StatementRowLike[], measure: MeasureKey): ServedGrowthRow[] {
  return growthRows(rows, measure, 'quarterly')
}

function growthRows(rows: readonly StatementRowLike[], measure: MeasureKey, period: 'annual' | 'quarterly'): ServedGrowthRow[] {
  const seen = new Set<string>()
  return chosenRows(rows, measure, period).flatMap((row) => {
    if (seen.has(row.periodEnd)) return []
    seen.add(row.periodEnd)
    const value = row.value !== null && Number.isFinite(row.value) ? row.value : null
    const flags = flagsOf(row)
    const differ = flags.periodDaysDiffer
    return [{
      periodEnd: row.periodEnd, year: yearOf(row), value, emptyReason: row.emptyReason ?? null,
      growthReason: typeof flags.growthReason === 'string' ? flags.growthReason : null,
      // The feature store names the earlier currency ("USD"); older fixtures sent `true`.
      earlierCurrency: flags.earlierCurrency === true || (typeof flags.earlierCurrency === 'string' && flags.earlierCurrency !== ''),
      ...(typeof flags.earlierCurrency === 'string' && flags.earlierCurrency !== '' ? { earlierCurrencyCode: flags.earlierCurrency } : {}),
      ...(period === 'quarterly' && row.fiscalQuarter ? { quarter: row.fiscalQuarter } : {}),
      ...(Array.isArray(differ) && differ.length === 2 && differ.every((d) => typeof d === 'number' && Number.isFinite(d) && d > 0)
        ? { periodDaysDiffer: [differ[0], differ[1]] as [number, number] } : {}),
    }]
  }).sort((left, right) => left.periodEnd.localeCompare(right.periodEnd))
}

/** The rows of one period type for the one line item chosen for a measure, newest revision first. */
function chosenRows(rows: readonly StatementRowLike[], measure: MeasureKey, period: 'annual' | 'quarterly'): StatementRowLike[] {
  const matcher = MEASURES[measure]
  const derivedMeasure = measure.endsWith('Share') || measure.endsWith('Growth')
  const annual = rows.filter((row) => {
    if (row.periodType !== period || !/^\d{4}-\d{2}-\d{2}/.test(row.periodEnd)) return false
    if (period === 'quarterly' && !row.fiscalQuarter) return false
    // Ratios travel on the same route as statement amounts. Exclude them before
    // matching raw IDs/labels so an absent amount cannot fall back to a ratio.
    const derivedRow = row.source === 'derived_reported_statements'
      || /_(share_of_revenue|growth_yoy)$/i.test(row.lineItemId)
    return derivedMeasure || !derivedRow
  })
  const byId = new Map<string, StatementRowLike[]>()
  for (const row of annual) {
    const list = byId.get(row.lineItemId)
    if (list) list.push(row)
    else byId.set(row.lineItemId, [row])
  }
  const entries = [...byId.entries()]
  const exact = entries.filter(([id]) => matcher.prefer.test(id.toLowerCase()))
  const candidates = exact.length > 0
    ? exact
    : entries.filter(([id, list]) => {
      const subject = `${id} ${list[0].displayLabel ?? ''}`
      return matcher.accept.test(subject) && !matcher.reject.test(subject)
    })
  if (candidates.length === 0) return []
  // The most complete series is the one to chart; the shortest id breaks a tie
  // towards the headline item rather than a qualified variant of it.
  return candidates.sort((left, right) => right[1].length - left[1].length || left[0].length - right[0].length)[0][1]
}

/** The quarter and derivation of a quarterly row; nothing for an annual one. */
export function quarterOf(row: StatementRowLike): { quarter?: string; derived?: string } {
  if (!row.fiscalQuarter) return {}
  const flags = row.dataQualityFlags as { derived?: unknown } | null | undefined
  return { quarter: row.fiscalQuarter, ...(typeof flags?.derived === 'string' ? { derived: flags.derived } : {}) }
}

function pointsOf(chosen: readonly StatementRowLike[], ratio: boolean): ReportedPoint[] {
  const byPeriod = new Map<string, ReportedPoint>()
  const seen = new Set<string>()
  for (const row of chosen) {
    if (seen.has(row.periodEnd)) continue
    seen.add(row.periodEnd)
    if (row.value === null || !Number.isFinite(row.value)) continue
    byPeriod.set(row.periodEnd, { periodEnd: row.periodEnd, year: yearOf(row), value: row.value, currency: row.currency, ...quarterOf(row), ...(row.fiscalQuarter ? {} : eraOf(row)) })
  }
  const ordered = [...byPeriod.values()].sort((left, right) => left.periodEnd.localeCompare(right.periodEnd))
  if (ratio) return ordered
  const currency = ordered.at(-1)?.currency
  return currency ? ordered.filter((point) => point.currency === currency) : []
}

export type IncomeSeries = Record<CoreMeasureKey, ReportedPoint[]> & Partial<Record<Exclude<MeasureKey, CoreMeasureKey>, ReportedPoint[]>>

export function incomeSeries(rows: readonly StatementRowLike[]): IncomeSeries {
  return {
    revenue: annualSeries(rows, 'revenue'),
    grossProfit: annualSeries(rows, 'grossProfit'),
    operatingIncome: annualSeries(rows, 'operatingIncome'),
    netIncome: annualSeries(rows, 'netIncome'),
    grossProfitGrowth: annualSeries(rows, 'grossProfitGrowth'),
    operatingIncomeGrowth: annualSeries(rows, 'operatingIncomeGrowth'),
    costOfSalesGrowth: annualSeries(rows, 'costOfSalesGrowth'),
    operatingCostsGrowth: annualSeries(rows, 'operatingCostsGrowth'),
    incomeTaxGrowth: annualSeries(rows, 'incomeTaxGrowth'),

    costOfSales: annualSeries(rows, 'costOfSales'),
    operatingCosts: annualSeries(rows, 'operatingCosts'),
    incomeTax: annualSeries(rows, 'incomeTax'),
    researchAndDevelopment: annualSeries(rows, 'researchAndDevelopment'),
    sga: annualSeries(rows, 'sga'),
    generalAndAdministrative: annualSeries(rows, 'generalAndAdministrative'),
    sellingAndMarketing: annualSeries(rows, 'sellingAndMarketing'),
    interestIncome: annualSeries(rows, 'interestIncome'),
    netInterestIncome: annualSeries(rows, 'netInterestIncome'),
    researchAndDevelopmentShare: annualSeries(rows, 'researchAndDevelopmentShare'),
    researchAndDevelopmentGrowth: annualSeries(rows, 'researchAndDevelopmentGrowth'),
    sgaShare: annualSeries(rows, 'sgaShare'),
    sgaGrowth: annualSeries(rows, 'sgaGrowth'),
    interestExpenseShare: annualSeries(rows, 'interestExpenseShare'),
    interestExpenseGrowth: annualSeries(rows, 'interestExpenseGrowth'),
    nonOperatingInterestExpenseShare: annualSeries(rows, 'nonOperatingInterestExpenseShare'),
    nonOperatingInterestExpenseGrowth: annualSeries(rows, 'nonOperatingInterestExpenseGrowth'),
    interestExpense: annualSeries(rows, 'interestExpense'),
    nonOperatingInterestExpense: annualSeries(rows, 'nonOperatingInterestExpense'),
    revenueGrowth: annualSeries(rows, 'revenueGrowth'),
    netIncomeGrowth: annualSeries(rows, 'netIncomeGrowth'),
    revenueShare: annualSeries(rows, 'revenueShare'),
    grossProfitShare: annualSeries(rows, 'grossProfitShare'),
    operatingIncomeShare: annualSeries(rows, 'operatingIncomeShare'),
    netIncomeShare: annualSeries(rows, 'netIncomeShare'),
    costOfSalesShare: annualSeries(rows, 'costOfSalesShare'),
    operatingCostsShare: annualSeries(rows, 'operatingCostsShare'),
    incomeTaxShare: annualSeries(rows, 'incomeTaxShare'),
    shareBasedPayExpense: annualSeries(rows, 'shareBasedPayExpense'),
    restructuringCharges: annualSeries(rows, 'restructuringCharges'),
    goodwillImpairment: annualSeries(rows, 'goodwillImpairment'),
    investmentInterestIncome: annualSeries(rows, 'investmentInterestIncome'),
  }
}

/** The fiscal years any income measure reports, newest first, at most `limit`. */
export function reportedYears(series: IncomeSeries, limit = Number.POSITIVE_INFINITY): number[] {
  const years = new Set<number>()
  for (const points of Object.values(series)) for (const point of points ?? []) years.add(point.year)
  return [...years].sort((left, right) => right - left).slice(0, limit)
}

export function valueInYear(points: readonly ReportedPoint[] | undefined, year: number): ReportedPoint | null {
  return points?.find((point) => point.year === year) ?? null
}

/** Compact year for narrow charts: 2025 → '25. */
export function shortYear(year: number): string {
  return `'${String(year).slice(-2)}`
}

export type CorporateActionLike = {
  actionType: string | null
  exDate: string | null
  cashAmount: number | null
  adjustedCashAmount: number | null
  currency: string | null
}

export type DividendPayment = {
  exDate: string
  amount: number
  currency: string | null
}

export type DividendHistory = {
  payments: DividendPayment[]
  /** True when the amounts are the source's split-adjusted ones. */
  adjusted: boolean
}

/**
 * Reported dividends per share over the last `years`, oldest first, by ex-date.
 *
 * Amounts are never mixed: the source's split-adjusted amount is used when it
 * reports one for every payment in the window, otherwise the amount as paid. A
 * window spanning a split then reads as paid, which is what was reported.
 */
export function dividendHistory(
  rows: readonly CorporateActionLike[],
  today: string,
  years?: number,
): DividendHistory {
  const start = years === undefined ? '0001-01-01' : `${Number(today.slice(0, 4)) - years}${today.slice(4, 10)}`
  const byDate = new Map<string, CorporateActionLike>()
  for (const row of rows) {
    if (row.actionType !== 'dividend' || !row.exDate) continue
    const exDate = row.exDate.slice(0, 10)
    if (exDate > today || exDate <= start || byDate.has(exDate)) continue
    byDate.set(exDate, row)
  }
  const window = [...byDate.entries()].sort(([left], [right]) => left.localeCompare(right))
  const usable = (value: number | null): value is number => value !== null && Number.isFinite(value) && value > 0
  const adjusted = window.length > 0 && window.every(([, row]) => usable(row.adjustedCashAmount))
  const payments = window.flatMap(([exDate, row]) => {
    const amount = adjusted ? row.adjustedCashAmount : row.cashAmount
    return usable(amount) ? [{ exDate, amount, currency: row.currency }] : []
  })
  return { payments, adjusted }
}

/**
 * A latest-fundamentals figure from the ticker summary, the same source the
 * Overview reads, so a fact has one value across the tabs. Ratios arrive as
 * fractions or as percentages; the Overview's convention (≤ 1.5 is a fraction)
 * is kept so both pages print the same number.
 */
export function summaryPercent(
  rows: ReadonlyArray<{ metric: string; metricLabel: string; valueNumber: number | null; unit?: string | null }>,
  pattern: RegExp,
): number | null {
  const row = rows.find((candidate) => pattern.test(candidate.metricLabel || candidate.metric.replace(/_/g, ' ')))
  const value = row?.valueNumber
  if (value === null || value === undefined || !Number.isFinite(value)) return null
  return row?.unit === 'fraction' ? value * 100 : Math.abs(value) <= 1.5 ? value * 100 : value
}

type SummaryRowLike = { metric: string; metricLabel: string; valueNumber: number | null; unit?: string | null; emptyReason?: string | null }

/**
 * What a headline figure's place shows. These figures are built: a row without a value
 * (published empty on purpose when its quarters are stale or incomplete) or no row at all
 * is "not available now", never "Being built". `reason` is the backend's `emptyReason` in
 * the reader's words, null when it sends none.
 */
export type SummaryFigure =
  | { state: 'value'; value: number }
  | { state: 'unavailable'; reason: string | null }

export function summaryFigure(rows: ReadonlyArray<SummaryRowLike>, pattern: RegExp, read: 'percent' | 'amount'): SummaryFigure {
  const value = read === 'percent' ? summaryPercent(rows, pattern) : summaryAmount(rows, pattern)
  if (value !== null) return { state: 'value', value }
  const row = rows.find((candidate) => pattern.test(candidate.metricLabel || candidate.metric.replace(/_/g, ' ')))
  return { state: 'unavailable', reason: currentEmptyReasonText(row?.emptyReason) }
}

export function summaryAmount(
  rows: ReadonlyArray<{ metric: string; metricLabel: string; valueNumber: number | null }>,
  pattern: RegExp,
): number | null {
  const row = rows.find((candidate) => pattern.test(candidate.metricLabel || candidate.metric.replace(/_/g, ' ')))
  const value = row?.valueNumber
  return value === null || value === undefined || !Number.isFinite(value) ? null : value
}

/**
 * The date a summary figure refers to (its period end, else when it was
 * observed), so each block can show the date of its own data (Spec: "Dados
 * desatualizados").
 */
export function summaryDate(
  rows: ReadonlyArray<{ metric: string; metricLabel: string; periodEnd?: string | null; asOf?: string | null }>,
  pattern: RegExp,
): string | null {
  const row = rows.find((candidate) => pattern.test(candidate.metricLabel || candidate.metric.replace(/_/g, ' ')))
  const date = row?.periodEnd ?? row?.asOf ?? null
  return date && /^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : null
}

/** Exact same-period alignment; a year label alone must not join different accounts. */
export function valueInPeriod(points: readonly ReportedPoint[] | undefined, periodEnd: string): ReportedPoint | null {
  return points?.find((point) => point.periodEnd === periodEnd) ?? null
}

export function formatFraction(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 }).format(value)
}

export type AnnualChange = { measure: MeasureKey; label: string; value: number; cost: boolean }

/** Rank the backend's supplied changes; never calculate a change in the browser. */
export function largestAnnualChanges(series: IncomeSeries, periodEnd: string): AnnualChange[] {
  const candidates: Array<[MeasureKey, string, boolean]> = [
    ['revenueGrowth', 'Sales', false], ['grossProfitGrowth', 'Gross profit', false],
    ['operatingIncomeGrowth', 'Operating income', false], ['netIncomeGrowth', 'Net income', false],
    ['costOfSalesGrowth', 'Cost of sales', true], ['operatingCostsGrowth', 'Operating costs', true],
    ['incomeTaxGrowth', 'Income tax', true],
  ]
  return candidates.flatMap(([measure, label, cost]) => {
    const point = valueInPeriod(series[measure], periodEnd)
    return point ? [{ measure, label, value: point.value, cost }] : []
  }).sort((left, right) => Math.abs(right.value) - Math.abs(left.value) || left.label.localeCompare(right.label)).slice(0, 4)
}


export function summaryCurrency(
  rows: ReadonlyArray<{ metric: string; metricLabel: string; currency?: string | null }>,
  pattern: RegExp,
): string | null {
  return rows.find((row) => pattern.test(row.metricLabel || row.metric.replace(/_/g, ' ')))?.currency ?? null
}

/** Where a published value comes from, as the backend states it. Nothing is inferred. */
export type ValueOrigin = {
  periodEnd: string
  year: number
  /** The provider of the series: `sec_selection` for the company's own filings. */
  source: string | null
  definitionId: string | null
  /** The reported concept, for a value taken as reported (us-gaap:Revenues). */
  concept: string | null
  /** The SEC filing (accession number) the value comes from. */
  accession: string | null
  /** For a value our definition composes: the reported lines it adds, from that one filing. */
  composition: ReadonlyArray<{ lineItemId: string; concept: string | null }>
}

/** A period the provider has, but whose value is published empty, with the reason. */
export type EmptyPeriod = { periodEnd: string; year: number; reason: string }

export type SeriesOrigin = {
  /** Origin of the newest value with a figure; null when the backend sent no provenance for it. */
  latest: ValueOrigin | null
  /** Periods whose newest revision is empty with a stated reason, oldest first. */
  empty: EmptyPeriod[]
}

function originOf(chosen: readonly StatementRowLike[]): SeriesOrigin {
  const seen = new Set<string>()
  const newest: StatementRowLike[] = []
  for (const row of chosen) {
    if (seen.has(row.periodEnd)) continue
    seen.add(row.periodEnd)
    newest.push(row)
  }
  newest.sort((left, right) => left.periodEnd.localeCompare(right.periodEnd))
  const valued = newest.filter((row) => row.value !== null && Number.isFinite(row.value))
  const last = valued.at(-1)
  const stated = last && (last.definitionId || last.concept || last.accession || last.composition?.length)
  return {
    latest: last && stated ? {
      periodEnd: last.periodEnd,
      year: yearOf(last),
      source: last.source ?? null,
      definitionId: last.definitionId ?? null,
      concept: last.concept ?? null,
      accession: last.accession ?? null,
      composition: last.composition ?? [],
    } : null,
    empty: newest.flatMap((row) => (row.value === null && row.emptyReason
      ? [{ periodEnd: row.periodEnd, year: yearOf(row), reason: row.emptyReason }]
      : [])),
  }
}

/** Origin and empty periods of the series `annualSeries` charts for a measure. */
export function measureOrigin(rows: readonly StatementRowLike[], measure: MeasureKey): SeriesOrigin {
  return originOf(chosenRows(rows, measure, 'annual'))
}

/** Origin and empty periods of one exact annual line item. */
export function lineItemOrigin(rows: readonly StatementRowLike[], lineItemId: string): SeriesOrigin {
  return originOf(rows.filter((row) => row.lineItemId === lineItemId && row.periodType === 'annual'
    && row.source !== 'derived_reported_statements' && /^\d{4}-\d{2}-\d{2}/.test(row.periodEnd)))
}

/**
 * Why a value is empty, in the reader's words. The codes are the backend's
 * `emptyReason` (feature-store docs/statement-sources.md); an unknown code is
 * still shown as missing, never as zero.
 */
export function emptyReasonText(reason: string): string {
  switch (reason) {
    case 'mixed_sources': return 'it would combine figures from different data providers'
    case 'definition_changed': return 'the two years are measured on different definitions'
    case 'no_same_filing_comparison': return 'no single filing reports both years'
    case 'exceeds_productive_asset_purchases': return 'the investment lines add up to more than the company’s own total for them, so they may overlap'
    case 'split_history_unverified': return 'the share count could not be put on today’s share basis'
    case 'split_basis_conflict': return 'the filings present this year on another share basis'
    case 'split_rounding_unresolved': return 'the reported figure is too rounded to restate after the split'
    default: return 'the figure could not be verified'
  }
}

/**
 * Why a current headline figure (a margin, a multiple, net cash) is empty, in a few words.
 * The codes are the closed vocabulary of feature-store `CURRENT_EMPTY_REASONS`
 * (docs/financial-ratios-lot3.md, "Empty reasons"), grouped into a handful of messages.
 * No code: null, and the place says only that the figure is not available now. An unknown
 * code is still shown as missing, never as zero.
 */
export function currentEmptyReasonText(reason: string | null | undefined): string | null {
  if (!reason) return null
  switch (reason) {
    case 'stale_quarters':
    case 'stale_balance':
      return 'Latest figures are out of date'
    case 'insufficient_quarters':
    case 'non_contiguous_quarters':
    case 'missing_quarter':
    case 'newer_quarter_incomplete':
      return 'Needs four complete quarters'
    case 'missing_input':
      return 'A figure it needs is missing'
    case 'mixed_sources':
    case 'definition_changed':
    case 'definition_unknown':
    case 'snapshot_mismatch':
    case 'balance_end_mismatch':
      return 'Our sources could not be combined'
    case 'currency_unknown':
    case 'currency_mismatch':
    case 'currency_unattested':
    case 'fx_rate_unavailable':
      return 'Its currency could not be confirmed'
    case 'sector_excluded':
      return 'Not shown for this kind of company'
    case 'non_positive_revenue':
      return 'Not meaningful at zero or negative sales'
    case 'non_positive_input':
      return 'Not meaningful at zero or negative values'
    // negative_input (a balance item below zero) and unclassified say only that it was not verified.
    default:
      return 'The figure could not be verified'
  }
}

const SOURCE_NAMES: Record<string, string> = {
  sec_selection: 'The company’s SEC filing',
  yahoo_finance: 'Yahoo Finance, as it publishes the figure',
}

/** The provider of a value, named for the reader. */
export function sourceName(source: string | null): string | null {
  if (!source) return null
  return SOURCE_NAMES[source] ?? source.replace(/_/g, ' ').replace(/^./, (first) => first.toUpperCase())
}

const LINE_NAMES: Record<string, string> = {
  long_term_debt_including_current: 'Long-term debt, including the part due within a year',
  long_term_debt_current_portion: 'Long-term debt due within a year',
  long_term_debt: 'Long-term debt due after a year',
  commercial_paper: 'Commercial paper',
  capital_expenditure: 'Purchases of property and equipment',
  intangible_asset_purchases: 'Purchases of intangible assets',
  capitalized_software_payments: 'Capitalised software',
  productive_asset_purchases: 'The company’s own total of those purchases',
  operating_cash_flow: 'Cash from operations',
}

/** The name of a line our definition adds, for the reader. */
export function lineName(lineItemId: string): string {
  return LINE_NAMES[lineItemId] ?? lineItemId.replace(/_/g, ' ').replace(/^./, (first) => first.toUpperCase())
}
