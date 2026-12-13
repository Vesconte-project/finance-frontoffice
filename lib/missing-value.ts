/**
 * Reasons a single value can be missing, in the reader's words, for `components/ui/MissingValue.tsx`
 * (founder decision FV-19, 2026-12-01). One term per reason across the site. A plain module, not
 * the client component, so server components can read the words.
 */
export const MISSING_REASON = {
  notScored: 'Not scored',
  notReported: 'Not reported',
  notCalculated: 'Not calculated',
  notKnown: 'Not known',
  notRecorded: 'Not recorded',
  notTested: 'Not tested',
  /** A measure the platform has no engine for yet (Model Lab checks). */
  notBuilt: 'Not built yet',
  notTracked: 'Not tracked',
  /** A value whose read failed: not known on this screen, never zero (Model Lab home kept counts). */
  notLoaded: 'Not loaded',
  /** A built figure the source publishes empty for now (stale or incomplete quarters); not `BeingBuilt`. */
  notAvailableNow: 'Not available now',
  /** A Model Lab job that trains no model, so it has no classes (a signal test). */
  noModel: 'No model',
  /** A figure the platform has not named yet (a Model Lab job's measure). */
  notNamed: 'Not named yet',
} as const

export type MissingReason = (typeof MISSING_REASON)[keyof typeof MISSING_REASON] | (string & {})

/** Folds case, spacing and a closing period: "Not built yet" and "Not built yet." read the same. */
const reading = (text: string) => text.trim().replace(/[.\s]+$/, '').replace(/\s+/g, ' ').toLowerCase()

/**
 * The longer reason when it says more than the short one; null when it only repeats it, so a
 * screen reader hears "Not built yet" once, never "Not built yet. Not built yet."
 */
export function extraDetail(reason: string, detail: string | null | undefined): string | null {
  return detail && reading(detail) !== reading(reason) ? detail : null
}

/** The accessible name of a missing value: what is missing, why, and the longer reason when it adds to it. */
export function missingName(subject: string | undefined, reason: string, detail: string | null | undefined): string {
  const more = extraDetail(reason, detail)
  return [subject, reason].filter(Boolean).join(': ') + (more ? `. ${more}` : '')
}
