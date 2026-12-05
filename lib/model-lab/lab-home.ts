import type { CapabilityJob } from './capabilities'
import { jobName } from './compare'
import type { ThesisSummary } from './contract'
import { KNOWN_JOBS, type Job } from './jobs'
import type { ModelSummary } from './models'

/*
 * The Lab home (FO-5, round-3 Home and HomePhone boards): theses grouped by job, each with
 * its latest run and its kept count; the kept models by job; one job's recent runs. Plain
 * data, so the page and the tests read the same rules. Nothing here compares two jobs:
 * every list is split by job (FV-35, critic R3-02).
 */

/** At most this many theses show in a job group; the rest open with "Show more". */
export const THESES_SHOWN = 3
/** At most this many kept models per job on the home; the Models page lists them all. */
export const MODELS_SHOWN = 3
/** The recent runs on the home: one short list of one job. */
export const RECENT_RUNS = 4

/**
 * The family a thesis's `who` names, for its mark (FamilyMark). The stored sentence names
 * the kind of stock the thesis is about; the mark is the family that kind belongs to.
 * `earnings` has no family: its mark is drawn in ink.
 */
const WHO_FAMILY: Readonly<Record<string, string>> = {
  momentum: 'Momentum',
  lowvol: 'Volatility',
  value: 'Value',
  quality: 'Quality',
  growth: 'Growth',
  liquid: 'Liquidity',
}

/** The family of a thesis, as FamilyMark reads it; "Other" (ink) when its kind has none. */
export const thesisFamily = (thesis: Pick<ThesisSummary, 'sentence'> | null | undefined): string => WHO_FAMILY[thesis?.sentence?.who ?? ''] ?? 'Other'

/** "One stock · NVDA" or "My list · 8 stocks"; null with no stocks. */
export function stocksLabel(assets: readonly string[]): string | null {
  if (assets.length === 0) return null
  if (assets.length === 1) return `One stock · ${assets[0]}`
  return `My list · ${assets.length} stocks`
}

export type JobInfo = Readonly<{ job: Job | null; name: string; question: string | null; entry: CapabilityJob | null }>

/** The words for a job: the catalogue's name and question, or the job word itself when the catalogue is not served. */
export function jobInfo(job: Job | null, catalogue: readonly CapabilityJob[] | null): JobInfo {
  if (job === null) return { job, name: 'Job not recorded', question: null, entry: null }
  const entry = catalogue?.find((j) => j.id === job) ?? null
  return { job, name: entry?.name ?? jobName(job), question: entry?.question ?? null, entry }
}

const rank = (job: Job | null, catalogue: readonly CapabilityJob[] | null): number => {
  if (job === null) return Number.MAX_SAFE_INTEGER
  const order: readonly string[] = catalogue?.map((j) => j.id) ?? KNOWN_JOBS
  const i = order.indexOf(job)
  return i < 0 ? order.length : i
}

const time = (iso: string | null): number => (iso ? Date.parse(iso) || 0 : 0)

/** A model's job: its own, or its thesis's (a kept model inherits its thesis's job). */
export function modelJob(model: ModelSummary, thesisJob: ReadonlyMap<string, Job | null>): Job | null {
  return model.job ?? thesisJob.get(model.thesisId) ?? null
}

/** `kept` is null when the models read failed: the count is not known, never zero (review C2). */
export type ThesisLine = Readonly<{ thesis: ThesisSummary; kept: number | null }>
export type JobGroup = Readonly<JobInfo & { theses: readonly ThesisLine[]; kept: number | null }>

/**
 * The theses by job, in the catalogue's order; a job the catalogue does not name after the
 * named ones, theses with no recorded job last. In a group the latest run comes first and
 * drafts last. Each thesis carries how many of its models are kept; with `models` null (the
 * read failed) every count is null, not known, and never drawn as "None kept".
 */
export function thesesByJob(theses: readonly ThesisSummary[], models: readonly ModelSummary[] | null, catalogue: readonly CapabilityJob[] | null): readonly JobGroup[] {
  const keptBy = new Map<string, number>()
  for (const m of models ?? []) keptBy.set(m.thesisId, (keptBy.get(m.thesisId) ?? 0) + 1)
  const groups = new Map<Job | null, ThesisLine[]>()
  for (const thesis of theses) {
    const job = thesis.job ?? null
    const list = groups.get(job) ?? []
    list.push({ thesis, kept: models === null ? null : keptBy.get(thesis.id) ?? 0 })
    groups.set(job, list)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a, catalogue) - rank(b, catalogue) || String(a).localeCompare(String(b)))
    .map(([job, lines]) => ({
      ...jobInfo(job, catalogue),
      theses: [...lines].sort((x, y) => Number(x.thesis.status === 'draft') - Number(y.thesis.status === 'draft') || time(y.thesis.testedAt) - time(x.thesis.testedAt)),
      kept: models === null ? null : lines.reduce((n, l) => n + (l.kept ?? 0), 0),
    }))
}

export type ModelGroup = Readonly<JobInfo & { models: readonly ModelSummary[] }>

/** The kept models by job, newest keep first, in the same order as the theses. */
export function modelsByJob(models: readonly ModelSummary[], theses: readonly ThesisSummary[], catalogue: readonly CapabilityJob[] | null): readonly ModelGroup[] {
  const thesisJob = new Map(theses.map((t) => [t.id, t.job ?? null] as const))
  const groups = new Map<Job | null, ModelSummary[]>()
  for (const m of models) {
    const job = modelJob(m, thesisJob)
    groups.set(job, [...(groups.get(job) ?? []), m])
  }
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a, catalogue) - rank(b, catalogue) || String(a).localeCompare(String(b)))
    .map(([job, list]) => ({ ...jobInfo(job, catalogue), models: [...list].sort((x, y) => y.kept.keptAt.localeCompare(x.kept.keptAt)) }))
}

/**
 * The job whose recent runs the home shows: the job of the most recently run thesis, or of
 * any thesis with a job. One job, one read of the run index: the home never fans out.
 */
export function recentRunsJob(theses: readonly ThesisSummary[]): Job | null {
  const withJob = theses.filter((t) => t.job)
  if (withJob.length === 0) return null
  return [...withJob].sort((a, b) => time(b.testedAt) - time(a.testedAt))[0].job ?? null
}
