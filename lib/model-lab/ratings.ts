/*
 * Our ratings beside the Lab's models (round-3 Models "Our ratings" and RatingsVsModels).
 *
 * Nothing here is served yet. finance-backend ranks three readings today
 * (`/v1/screener/rankings`, `longTerm`, `income`, `shortTerm`) with no weights in any schema,
 * and the `rating` job is `needs_data`: "It will test our scores as one signal, once they are in the
 * research data with their dates." (`app/model_lab_capabilities.py`). A model's call for today is not served
 * either (BE-42 `daily_inference_not_available`). So the real source returns every part null
 * (`RATINGS_NOT_SERVED`, no request) and the pages draw each chart as "Being built" at its
 * final size. The fixture source fills the same shape with made-up facts so the whole design
 * can be seen and tested (founder: "Build every chart; fixtures may use made-up facts;
 * production never invents data").
 *
 * Units: `weight`, `ours`, `learned` are percent of the rating (40 is 40%); `points` are
 * percentage points; `chance` is a probability 0–1; `score` is 0–100.
 */

export type RatingKey = 'longTerm' | 'shortTerm' | 'research' | 'income'

/** The site's rating names, in the Models board's order. */
export const RATINGS: readonly Readonly<{ key: RatingKey; name: string }>[] = [
  { key: 'longTerm', name: 'Long term' },
  { key: 'shortTerm', name: 'Short term' },
  { key: 'research', name: 'Research score' },
  { key: 'income', name: 'Income' },
]

export const ratingName = (key: RatingKey): string => RATINGS.find((r) => r.key === key)?.name ?? key
export const isRatingKey = (value: unknown): value is RatingKey => RATINGS.some((r) => r.key === value)

export type RatingWeight = Readonly<{ part: string; weight: number }>
export type RatingLine = Readonly<{ key: RatingKey; name: string; weights: readonly RatingWeight[] | null }>

/** The Models page's "Our ratings": the ratings, their weights and how many companies they rate. */
export type RatingsRead = Readonly<{ ratings: readonly RatingLine[]; companies: number | null }>

export const WINDOWS = ['10d', '3m'] as const
export type RatingsWindow = (typeof WINDOWS)[number]
export const WINDOW_NAME: Readonly<Record<RatingsWindow, string>> = { '10d': '10 trading days', '3m': '3 months' }

export type RankedStock = Readonly<{ symbol: string; score: number; chance: number }>
export type Quadrant = Readonly<{ points: number; cases: number }>

export type RatingsComparison = Readonly<{
  /** The last day of prices both sides read. */
  dataTo: string | null
  /** Today: each stock's rating score and the model's chance of beating the benchmark. */
  ranked: readonly RankedStock[] | null
  /** The model's heaviest features. */
  features: Readonly<{ total: number; top: readonly Readonly<{ feature: string; weight: number }>[] }> | null
  /** Who was right afterwards, over the window: the average return against the stocks' average, in points. */
  afterwards: Readonly<{ from: string; to: string; both: Quadrant; onlyRating: Quadrant; onlyModel: Quadrant; neither: Quadrant }> | null
  /** Where they disagreed, how often each was right. */
  luck: Readonly<{ cases: number; modelRight: number; ratingRight: number; chanceLow: number; chanceHigh: number }> | null
  /** Rank agreement each month, −1 to +1. */
  agreement: Readonly<{ months: readonly Readonly<{ month: string; value: number }>[]; average: number; chanceBand: number; storedFrom: string }> | null
  /** The rating's parts, its own weights and weights fitted to returns. */
  learned: readonly Readonly<{ part: string; ours: number; learned: number }>[] | null
}>

export const RATINGS_NOT_SERVED: RatingsRead = { ratings: RATINGS.map((r) => ({ ...r, weights: null })), companies: null }

export const COMPARISON_NOT_SERVED: RatingsComparison = { dataTo: null, ranked: null, features: null, afterwards: null, luck: null, agreement: null, learned: null }

/** The rank of each stock under a score, highest first; ties keep the symbol order. */
export function ranks<T extends Readonly<{ symbol: string }>>(rows: readonly T[], by: (row: T) => number): ReadonlyMap<string, number> {
  const sorted = [...rows].sort((a, b) => by(b) - by(a) || a.symbol.localeCompare(b.symbol))
  return new Map(sorted.map((r, i) => [r.symbol, i + 1]))
}

/** How many places a stock moves between the two rankings. */
export function rankGaps(stocks: readonly RankedStock[]): ReadonlyMap<string, number> {
  const left = ranks(stocks, (s) => s.score)
  const right = ranks(stocks, (s) => s.chance)
  return new Map(stocks.map((s) => [s.symbol, Math.abs((left.get(s.symbol) ?? 0) - (right.get(s.symbol) ?? 0))]))
}
