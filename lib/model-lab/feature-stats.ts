/*
 * The Feature Lab's statistics, as the round-3 boards draw them: each feature's link to the
 * target (IC), whether it holds up, its look-alikes, a verdict, the staircase by tenth and the
 * link over time; each family set's alikeness, versions and look-alike groups; the lens they
 * are measured on.
 *
 * No platform route serves any of this (finance-backend main: no feature-statistics, look-alike
 * or sets route; the signal test is off and per run). So `BackendSource.featureStatistics()`
 * answers null without a request, and every page draws these elements as "Being built" in place
 * (FV-36, FV-37). Only the fixture source fills them, with made-up values, so the charts can be
 * seen and tested ("Podes testar com fatos inventados", FV-37). Production never shows them.
 *
 * These are view shapes for the charts, not an API contract: when a route exists, its reader
 * maps onto them.
 */

export type Verdict = 'candidate' | 'watch' | 'weak' | 'not_admissible'
export const VERDICT_WORDS: Readonly<Record<Verdict, string>> = { candidate: 'Candidate', watch: 'Watch', weak: 'Weak', not_admissible: 'Not admissible' }
export const VERDICTS: readonly Verdict[] = ['candidate', 'watch', 'weak', 'not_admissible']

export type FeatureStat = Readonly<{
  /** Rank correlation with the target, signed, about −0.1 to +0.1. */
  link: number
  t: number
  adjustedP: number
  /** Windows where the sign held, of how many. */
  signHeld: Readonly<{ held: number; of: number }>
  holdsUp: boolean
  /** Look-alike group: `leads` when this feature leads it (with its size), else the feature it goes with. */
  lookAlike: Readonly<{ kind: 'leads'; size: number; group: number }> | Readonly<{ kind: 'with'; leader: string; group: number }>
  verdict: Verdict
  /** Admissibility checks passed, of how many. */
  admissible: Readonly<{ passed: number; of: number }>
  /** Share of stock-days that beat the benchmark, per tenth of the feature, lowest first, in percent. */
  staircase: readonly number[]
  /** The base rate over all test days, in percent. */
  baseRate: number
  /** Stock-days in each tenth. */
  perTenth: number
  /** The link per window (`FeatureStatistics.windowDays` long), oldest first, with each window's end as an ISO date. */
  overTime: readonly Readonly<{ end: string; link: number }>[]
  /** The two halves' mean link. */
  halves: readonly [number, number]
}>

export type SetVersion = Readonly<{ version: number; at: string; size: number; runs: number; added: readonly string[]; removed: readonly string[] }>

export type SetStat = Readonly<{
  /** Average |ρ| between members, 0–1. */
  alike: number
  lookAlikeGroups: number
  medianLink: number
  updated: string
  runs: number
  catalogueVersion: string
  versions: readonly SetVersion[]
}>

export type FeatureLens = Readonly<{
  job: string
  stocks: string
  /** Return windows in trading days, as the lens offers them, and the one chosen. */
  horizons: readonly number[]
  horizon: number
  against: readonly string[]
  benchmark: string
  fromThesis: string | null
  dataTo: string
}>

export type FeatureStatistics = Readonly<{
  lens: FeatureLens
  features: Readonly<Record<string, FeatureStat>>
  /** How many features were scored. */
  scored: number
  /** The length in trading days of each window the link over time and the sign test use. */
  windowDays: number
  /** The look-alike grouping: how many groups, and the |ρ| cut that joins two features. */
  lookAlike: Readonly<{ groups: number; cut: number }>
  sets: Readonly<Record<string, SetStat>>
  health: Readonly<{ labelledDays: number; notStationary: number; lookAheadFlags: number }>
  /** The verdict rule's bars. */
  rule: Readonly<{ link: number; p: number; sign: number }>
}>

/** The lens a reader asked for (`?over=10&against=SPY`), or null for the default. */
export type LensAsk = Readonly<{ over: number | null; against: string | null }>

/** A horizon in trading days in the reader's words: 5 → "1 week", 10 → "2 weeks", 21 → "1 month", 63 → "3 months". */
export function horizonWords(days: number): string {
  if (days === 5) return '1 week'
  if (days === 10) return '2 weeks'
  if (days === 21 || days === 20) return '1 month'
  if (days === 63 || days === 60) return '3 months'
  return `${days} days`
}
