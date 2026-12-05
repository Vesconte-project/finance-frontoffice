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
} as const

export type MissingReason = (typeof MISSING_REASON)[keyof typeof MISSING_REASON] | (string & {})
