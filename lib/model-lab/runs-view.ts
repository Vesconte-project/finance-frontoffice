import { KNOWN_JOBS, readJob, type Job } from './jobs'
import { LAB_BASE, RUN, labHref } from './ia'
import { RUN_FILTER_KINDS, RUNS_PAGE, type RunFilterKind, type RunsQuery } from './read-models'
import type { RunIndexItem, RunIndexPage } from './run-index'
import { readRunSearch, runSearchFilter } from './run-search'
import { failedWhy } from './test-periods'

/*
 * The Runs index page (FO-5, round-3 Runs board): its address, the job it opens on, its
 * paging and the words of its rows. Plain data, so the page, its client islands and the
 * tests read the same rules.
 *
 * - It opens on ONE job (N-decisions §1). Without a job in the address it opens on the
 *   job with the most runs, read from the served `counts.by_job`. Nothing lists all runs.
 * - The address holds every filter: `job`, `q`, `kept`, `universe_kind`, `thesis`, the
 *   keyset `cursor` and `trail`, the cursors of the pages before this one, so Previous is
 *   a plain link and the back button works.
 * - Numbers are the served ones. A null number is the dashed mark with its reason.
 */

export const RUNS_PATH = `${LAB_BASE}/runs`

/** The run index's page size (`RUNS_PAGE`, the backend's default). */
export const RUNS_PER_PAGE = RUNS_PAGE

/** At most this many earlier cursors ride in the address (486 runs are 20 pages). */
export const MAX_TRAIL = 60

/** Up to this many jobs the switcher is a segmented control; more become a select. */
export const MAX_JOB_SEGMENTS = 5

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const CURSOR = /^[A-Za-z0-9_.:=-]{1,512}$/
const TRAIL_SEPARATOR = '~'
const MAX_SEARCH = 100

/** What the Runs page shows, read from its address. Every field but the job is optional. */
export type RunsView = Readonly<{
  /** Null: no job asked for; the page opens on the largest one. */
  job: Job | null
  /**
   * The search as typed (`run-search.ts` reads it: theses, a ticker or days). The address keeps
   * the words; a search that cannot be sent (not a real day) stays in the box, filtering nothing.
   */
  q: string | null
  kept: boolean | null
  universeKind: RunFilterKind | null
  /** One thesis's runs only (a group's "This thesis" link, the thesis page). */
  thesisId: string | null
  cursor: string | null
  /** The cursors of the pages before this one, oldest first; page 1 has none. */
  trail: readonly string[]
  /** "Group by: None" (round-3 Runs): one list instead of thesis groups. Absent or false: grouped by thesis. */
  flat?: boolean
}>

export const EMPTY_VIEW: RunsView = { job: null, q: null, kept: null, universeKind: null, thesisId: null, cursor: null, trail: [] }

type Params = Readonly<Record<string, string | string[] | undefined>> | URLSearchParams

function one(params: Params, key: string): string | null {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key]
  if (Array.isArray(value)) return value.length === 1 ? value[0] : null
  return typeof value === 'string' ? value : null
}

/**
 * The view an address asks for. A page address is typed by people and shared, so a value
 * that does not fit is dropped (the filter is off), never an error page.
 */
export function parseRunsView(params: Params): RunsView {
  const q = one(params, 'q')?.trim() ?? ''
  const kept = one(params, 'kept')
  const kind = one(params, 'universe_kind')
  const thesis = one(params, 'thesis')
  const cursor = one(params, 'cursor')
  const trail = (one(params, 'trail') ?? '').split(TRAIL_SEPARATOR).filter((c) => CURSOR.test(c))
  const cursorOk = cursor !== null && CURSOR.test(cursor)
  return {
    job: readJob(one(params, 'job')),
    q: q && q.length <= MAX_SEARCH ? q : null,
    kept: kept === 'true' ? true : kept === 'false' ? false : null,
    universeKind: kind !== null && (RUN_FILTER_KINDS as readonly string[]).includes(kind) ? (kind as RunFilterKind) : null,
    thesisId: thesis !== null && UUID.test(thesis) ? thesis : null,
    cursor: cursorOk ? cursor : null,
    // Earlier pages mean nothing on page 1.
    trail: cursorOk ? trail.slice(-MAX_TRAIL) : [],
    ...(one(params, 'group') === 'none' ? { flat: true } : {}),
  }
}

/** The address of a view. Filters that are off are left out. */
export function runsHref(view: Partial<RunsView>): string {
  const params = new URLSearchParams()
  if (view.job) params.set('job', view.job)
  if (view.q) params.set('q', view.q)
  if (view.kept !== undefined && view.kept !== null) params.set('kept', String(view.kept))
  if (view.universeKind) params.set('universe_kind', view.universeKind)
  if (view.thesisId) params.set('thesis', view.thesisId)
  if (view.flat) params.set('group', 'none')
  if (view.cursor) {
    params.set('cursor', view.cursor)
    if (view.trail?.length) params.set('trail', view.trail.slice(-MAX_TRAIL).join(TRAIL_SEPARATOR))
  }
  const text = params.toString()
  return text ? `${RUNS_PATH}?${text}` : RUNS_PATH
}

/** The same view with other filters: back to its first page. */
export function withFilters(view: RunsView, change: Partial<Omit<RunsView, 'cursor' | 'trail'>>): RunsView {
  return { ...view, ...change, cursor: null, trail: [] }
}

/** The next page: this page's cursor joins the trail. */
export function nextView(view: RunsView, nextCursor: string): RunsView {
  return { ...view, cursor: nextCursor, trail: view.cursor ? [...view.trail, view.cursor].slice(-MAX_TRAIL) : [] }
}

/** The page before, or null on page 1. */
export function previousView(view: RunsView): RunsView | null {
  if (!view.cursor) return null
  if (view.trail.length === 0) return { ...view, cursor: null, trail: [] }
  return { ...view, cursor: view.trail[view.trail.length - 1], trail: view.trail.slice(0, -1) }
}

/** 1 on the first page. */
export const pageNumber = (view: RunsView): number => (view.cursor ? view.trail.length + 2 : 1)

/** "Rows 26–50 of 212". */
export function rowsLine(view: RunsView, shown: number, total: number): string {
  if (shown === 0) return `0 of ${total}`
  const first = (pageNumber(view) - 1) * RUNS_PER_PAGE + 1
  return `Rows ${first}–${first + shown - 1} of ${total}`
}

/** The query the run index receives for a view on a job. */
export function runsQueryOf(view: RunsView, job: Job): RunsQuery {
  return {
    job,
    ...(view.universeKind ? { universeKind: view.universeKind } : {}),
    ...(view.kept !== null ? { kept: view.kept } : {}),
    ...runSearchFilter(readRunSearch(view.q)),
    ...(view.thesisId ? { thesisId: view.thesisId } : {}),
    ...(view.cursor ? { cursor: view.cursor } : {}),
    limit: RUNS_PER_PAGE,
  }
}

const jobRank = (job: string): number => {
  const i = (KNOWN_JOBS as readonly string[]).indexOf(job)
  return i < 0 ? KNOWN_JOBS.length : i
}

/** The job with the most runs (the catalogue's order breaks a tie), or null when no job has a run. */
export function largestJob(byJob: Readonly<Record<string, number>>): Job | null {
  const jobs = Object.entries(byJob).filter(([, n]) => n > 0)
  if (jobs.length === 0) return null
  jobs.sort(([a, n], [b, m]) => m - n || jobRank(a) - jobRank(b) || a.localeCompare(b))
  return jobs[0][0]
}

export type JobChoice = Readonly<{ job: Job; count: number }>

/**
 * The jobs the switcher offers: every job with a run under the current filters, and the
 * current job even at 0, largest first. Up to five are a segmented control; more a select.
 */
export function jobChoices(byJob: Readonly<Record<string, number>>, current: Job): Readonly<{ choices: readonly JobChoice[]; control: 'segments' | 'select' }> {
  const choices = Object.entries(byJob)
    .filter(([job, n]) => n > 0 || job === current)
    .map(([job, count]) => ({ job, count }))
  if (!choices.some((c) => c.job === current)) choices.push({ job: current, count: 0 })
  choices.sort((a, b) => b.count - a.count || jobRank(a.job) - jobRank(b.job) || a.job.localeCompare(b.job))
  return { choices, control: choices.length <= MAX_JOB_SEGMENTS ? 'segments' : 'select' }
}

/* ---------- rows ---------- */

export type ThesisRuns = Readonly<{ thesisId: string; title: string; runs: readonly RunIndexItem[] }>

/** A page's runs grouped by thesis, in the order the page serves them (newest first). */
export function groupByThesis(items: readonly RunIndexItem[]): readonly ThesisRuns[] {
  const groups = new Map<string, { thesisId: string; title: string; runs: RunIndexItem[] }>()
  for (const item of items) {
    const group = groups.get(item.thesisId) ?? { thesisId: item.thesisId, title: item.thesisTitle, runs: [] }
    group.runs.push(item)
    groups.set(item.thesisId, group)
  }
  return [...groups.values()]
}

/** "Single run" or "Set of 6 variants". */
export const runName = (item: Pick<RunIndexItem, 'variants'>): string => (item.variants > 1 ? `Set of ${item.variants} variants` : `Single ${RUN.one}`)

/** "One stock" or "List · 8 stocks"; null when the asset count is not recorded or there are none. */
export function universeWords(universe: RunIndexItem['universe']): string | null {
  if (!universe || universe.count === 0) return null
  if (universe.count === 1) return 'One stock'
  return `List · ${universe.count} stocks`
}

/** A served percent, signed with the true minus: `+6.3%`, `−0.7%`. */
export function percent(value: number): string {
  const text = Math.abs(value).toFixed(1)
  return `${value < 0 && Number(text) !== 0 ? '−' : '+'}${text}%`
}

/** A run that can be compared: finished, with results. */
export const comparable = (item: Pick<RunIndexItem, 'status'>): boolean => item.status === 'completed'

/** A run that opens on its page. */
export const opens = (item: Pick<RunIndexItem, 'status'>): boolean => item.status === 'completed' || item.status === 'expired'

/** A run's page: by its test once that holds results, else by the run's own id, whose page says how far it got or why it failed. */
export const runPageHref = (item: Pick<RunIndexItem, 'status' | 'testId' | 'runId'>): string => labHref.run(opens(item) ? item.testId : item.runId ?? item.testId)

/** The backend's closed reasons for a missing number, in 1 to 3 words, with one line of detail. */
const REASONS: Readonly<Record<string, readonly [string, string]>> = {
  testIsASet: ['Per variant', 'A set has one result per variant. Open it to read them.'],
  notCompleted: ['Not finished', 'This run has no complete result.'],
  durableRecordMissing: ['Not recorded', 'This run’s durable record has no figure for it.'],
  notRecorded: ['Not recorded', 'This figure was not recorded for the run.'],
  noPositionsSimulated: ['No positions', 'The run simulated no positions.'],
  jobPurged: ['Run purged', 'The run’s files were removed.'],
}

/** A missing number's reason: words for a known code, "Not calculated" for any other. */
export function missingReason(code: string | undefined): Readonly<{ word: string; detail: string | null }> {
  if (!code) return { word: 'Not calculated', detail: null }
  const key = code.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())
  const known = REASONS[key]
  return known ? { word: known[0], detail: known[1] } : { word: 'Not calculated', detail: null }
}

type Failure = Pick<RunIndexItem, 'status'> & Partial<Pick<RunIndexItem, 'failureCode' | 'failureReason' | 'unavailable'>>

/** A failed run in the place of its number: that it failed, and why. Null for any other run. */
export function failedRun(item: Failure): Readonly<{ word: string; detail: string }> | null {
  const why = item.status === 'failed' ? failedWhy({ code: item.failureCode, reason: item.failureReason, unavailable: item.unavailable?.failureReason }) : null
  return why ? { word: STATUS_WORD.failed, detail: why } : null
}

/** Why a run of the index has no number: a failed run says why it failed, whatever the number's own reason (a failed set has no variants to open). */
export const runMissing = (item: Failure, reason: string | undefined): ReturnType<typeof missingReason> => failedRun(item) ?? missingReason(reason)

/** Status words for a run that has not completed. */
export const STATUS_WORD: Readonly<Record<RunIndexItem['status'], string>> = {
  completed: 'Completed',
  running: 'Running',
  failed: 'Failed',
  cancelled: 'Cancelled',
  expired: 'Expired',
  unknown: 'Unknown',
}

/**
 * How the thesis page lists a thesis's runs (review C7). The run index reads one job, so the
 * page uses it only when the served counts account for every run the thesis records:
 * - `index`: the index's rows, plus `others`, the other jobs with runs of this thesis, each
 *   named in one line with a link, so a run of another job (after an edit) never vanishes;
 * - `thesis`: the thesis's own list (RunsBlock), when the index has no row, cannot place some
 *   runs in a job, or its counts disagree with the thesis's runs. Nothing is guessed.
 */
export type ThesisRunsSource =
  | Readonly<{ kind: 'index'; others: readonly Readonly<{ job: string; count: number }>[] }>
  | Readonly<{ kind: 'thesis' }>

export function thesisRunsSource(page: RunIndexPage | null, testCount: number): ThesisRunsSource {
  if (!page || page.items.length === 0) return { kind: 'thesis' }
  const { counts, job } = page
  if (counts.jobNotRecorded > 0) return { kind: 'thesis' }
  const indexed = Object.values(counts.byJob).reduce((n, c) => n + c, 0)
  if (indexed !== testCount || (counts.byJob[job] ?? 0) !== counts.total) return { kind: 'thesis' }
  const others = Object.entries(counts.byJob)
    .filter(([j, n]) => j !== job && n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([j, count]) => ({ job: j, count }))
  return { kind: 'index', others }
}

/* ---------- the Compare picker: the same search and keyset pages on another address ---------- */

/** An address with a picker's search and page (`q`, `cursor`, `trail`) added; filters that are off are left out. */
export function withPickerParams(base: string, view: Pick<RunsView, 'q' | 'cursor' | 'trail'>): string {
  const params = new URLSearchParams()
  if (view.q) params.set('q', view.q)
  if (view.cursor) {
    params.set('cursor', view.cursor)
    if (view.trail.length) params.set('trail', view.trail.slice(-MAX_TRAIL).join(TRAIL_SEPARATOR))
  }
  const text = params.toString()
  return text ? `${base}${base.includes('?') ? '&' : '?'}${text}` : base
}
