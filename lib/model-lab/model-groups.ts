import { KNOWN_JOBS, type Job } from './jobs'
import { jobName } from './compare'
import type { ModelSummary } from './models'

/*
 * Models grouped by job (round-3 Models board, FO-7). One model has one job and is
 * measured only by that job's measure, so a list never ranks across jobs: each group is
 * its own table, and a model whose job is not recorded sits in a last group that claims
 * no measure. Plain data, so the page, its filter and the tests read the same words.
 */

/** The measure each built job is judged by (design data `JOB_MEASURE`). A job outside it names no measure. */
export const JOB_MEASURE: Readonly<Record<string, string>> = {
  beat: 'Points ahead of SPY, after costs',
  rise: 'Hit rate',
  barrier: 'Return after costs',
  size: 'Prediction error',
}

/** The filter value and group key of the models whose job is not recorded. */
export const NOT_RECORDED = 'not_recorded'
export const NOT_RECORDED_NAME = 'Job not recorded'
export const ALL_JOBS = 'all'

/** What the capabilities say about a job; absent when they are not served. */
export type JobFacts = Readonly<{ name: string; question: string | null }>

export type ModelGroup = Readonly<{
  /** The job word, or `NOT_RECORDED`. */
  key: string
  job: Job | null
  name: string
  question: string | null
  measure: string | null
  models: readonly ModelSummary[]
}>

const jobRank = (job: string): number => {
  const i = (KNOWN_JOBS as readonly string[]).indexOf(job)
  return i < 0 ? KNOWN_JOBS.length : i
}

/** Groups in the catalogue's job order, a newer job after the known ones, "Job not recorded" last. Models keep their order. */
export function groupModelsByJob(models: readonly ModelSummary[], facts: Readonly<Record<string, JobFacts>> = {}): readonly ModelGroup[] {
  const by = new Map<string, ModelSummary[]>()
  for (const m of models) by.set(m.job ?? NOT_RECORDED, [...(by.get(m.job ?? NOT_RECORDED) ?? []), m])
  const keys = [...by.keys()].filter((k) => k !== NOT_RECORDED).sort((a, b) => jobRank(a) - jobRank(b) || a.localeCompare(b))
  if (by.has(NOT_RECORDED)) keys.push(NOT_RECORDED)
  return keys.map((key): ModelGroup => {
    const job = key === NOT_RECORDED ? null : key
    return {
      key,
      job,
      name: job === null ? NOT_RECORDED_NAME : facts[job]?.name ?? jobName(job),
      question: job === null ? null : facts[job]?.question ?? null,
      measure: job === null ? null : JOB_MEASURE[job] ?? null,
      models: by.get(key) ?? [],
    }
  })
}

/** The job filter's choices: "All jobs" and each group, only when at least two jobs have models (FV-29); else null. */
export function jobFilter(groups: readonly ModelGroup[]): readonly Readonly<{ value: string; label: string }>[] | null {
  if (groups.length < 2) return null
  return [{ value: ALL_JOBS, label: 'All jobs' }, ...groups.map((g) => ({ value: g.key, label: g.name }))]
}

/** The groups the chosen filter keeps; a value that is no group's key keeps all. */
export function applyJobFilter(groups: readonly ModelGroup[], value: string | null | undefined): readonly ModelGroup[] {
  if (!value || value === ALL_JOBS || !groups.some((g) => g.key === value)) return groups
  return groups.filter((g) => g.key === value)
}
