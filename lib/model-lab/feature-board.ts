/*
 * The Feature Lab's round-3 boards, as pictures: each feature's link, whether it holds up, its
 * look-alikes, a verdict, the staircase by tenth and the link over time; each family set's alikeness,
 * versions and look-alike groups; the lens they are measured on.
 *
 * These are view shapes for the round-3 charts, filled only by the fixture source with made-up values
 * ("Podes testar com fatos inventados", FV-37). `BackendSource.featureBoard()` answers null without a
 * request, so production draws every one of them as "Being built" (FV-36, FV-37). They are not the
 * evidence contract: the engine gives no verdict, adjusted p or benchmark (design v2). The contract and
 * its reader are `feature-stats.ts`; the catalogue and dossier move onto it, and these shapes go, with
 * F2 and F3.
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
  /** The link per window (`FeatureBoard.windowDays` long), oldest first, with each window's end as an ISO date. */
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

export type FeatureBoard = Readonly<{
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
