import type { SetResults, StageCounts, TrialCounts } from './contract'

/*
 * Words for R5's counted work and honest set results (finance-backend #164, #166, #173):
 * the same figures at every depth, counts in words, no verdict.
 */

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`

/** "27 variants · 3 trainings · 9 rule sets": distinct work by stage. */
export function stageCountsText(c: StageCounts): string {
  return [plural(c.variants, 'variant', 'variants'), plural(c.trainings, 'training', 'trainings'), plural(c.ruleSets, 'rule set', 'rule sets')].join(' · ')
}

/** "3 of 27 repeat another" when the platform found exact copies; null when none. */
export function copiesText(c: StageCounts): string | null {
  const copies = c.variants - c.distinctVariants
  return copies > 0 ? `${copies} of ${c.variants} repeat another` : null
}

/** "v001 = v002 = v003; v004 = v005": the groups of exact copies. */
export function groupsText(groups: readonly (readonly string[])[]): string {
  return groups.map((g) => g.join(' = ')).join('; ')
}

/** The copies a refusal names: every member of a group but its first. */
export function copiesIn(groups: readonly (readonly string[])[]): number {
  return groups.reduce((n, g) => n + Math.max(0, g.length - 1), 0)
}

/** "12 of 15 distinct results": what the ledger counts once each (G1), over the variant slots completed. Null on an older backend. */
export function distinctText(scope: TrialCounts | null | undefined): string | null {
  if (!scope || scope.distinctServedResults == null) return null
  return `${scope.distinctServedResults.toLocaleString('en-US')} of ${scope.completed.toLocaleString('en-US')} distinct results`
}

/** "38 from the search": the configurations "Search settings for me" tried, counted as trials (ENG-828). Null when it searched nothing or an older backend. */
export function searchedText(scope: TrialCounts | null | undefined): string | null {
  const n = searchTrialsOf(scope)
  return n ? `${n.toLocaleString('en-US')} from the search` : null
}

/** The ledger scope's `searchTrials` (ENG-828), counted in `countedTrials`; null when not served (an older backend). */
export function searchTrialsOf(scope: TrialCounts | null | undefined): number | null {
  const n = (scope as (TrialCounts & { searchTrials?: unknown }) | null | undefined)?.searchTrials
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : null
}

/** "34%": a probability on its own, never a verdict. */
export const percentText = (p: number) => `${Math.round(p * 100)}%`

/** The variant whose claims are capped until the hold-out: the kept one, when it is not the base (D6). */
export function pickedAfterResults(set: SetResults | null | undefined, variantId: string): boolean {
  return !!set && set.keptPickedAfterResults && set.keptVariantId === variantId
}
