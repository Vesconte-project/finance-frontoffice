import type { ThesisDetail, ThesisSummary } from './contract'

/*
 * The run's job (N-decisions §1): one closed `job` per thesis, run, variant and kept
 * model, derived by the backend from the stored `sentence.does` and served as an
 * additive read field. The vocabulary is catalogue data, so it grows without a
 * redesign: the reader accepts any well-formed job word and names the ones it knows.
 * An absent field (an older backend) or a malformed one is null, never a failed page.
 */

/** Version 1 of the vocabulary, in the catalogue's order. */
export const KNOWN_JOBS = ['beat', 'rise', 'barrier', 'size', 'crash', 'risk', 'rank', 'signal', 'rating', 'rebound', 'fair'] as const
export type KnownJob = (typeof KNOWN_JOBS)[number]
/** A job word; one outside `KNOWN_JOBS` comes from a newer catalogue. */
export type Job = string

const JOB_WORD = /^[a-z][a-z0-9_]{0,31}$/

/** The served job, or null when it is absent, null or not a job word. */
export function readJob(value: unknown): Job | null {
  return typeof value === 'string' && JOB_WORD.test(value) ? value : null
}

export const isKnownJob = (job: Job | null | undefined): job is KnownJob => !!job && (KNOWN_JOBS as readonly string[]).includes(job)

/** A signal test (finance-backend kind K1) measures one signal. It has no strategy, and neither has the thesis it starts. */
export const isSignalTest = (of: Readonly<{ job?: Job | null }>): boolean => of.job === 'signal'

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

/** A thesis as served, with its `job` read: a job word or null, whatever an older or newer backend sends. */
export function withThesisJob(summary: ThesisSummary): ThesisSummary {
  return isRecord(summary) ? { ...summary, job: readJob(summary.job) } : summary
}

/** A thesis page as served, with the job of the thesis and of each run read. */
export function withDetailJobs(detail: ThesisDetail): ThesisDetail {
  if (!isRecord(detail)) return detail
  return {
    ...detail,
    summary: withThesisJob(detail.summary),
    tests: Array.isArray(detail.tests) ? detail.tests.map((t) => (isRecord(t) ? { ...t, job: readJob(t.job) } : t)) : detail.tests,
  }
}
