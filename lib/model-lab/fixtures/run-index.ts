import { ModelLabError } from '../contract'
import { KNOWN_JOBS, type Job } from '../jobs'
import { RUNS_PAGE, type RunsQuery, type UniverseKind } from '../read-models'
import { fixtureId, hash, rng, round } from './random'
import { isIsoDay, RUN_TICKER } from '../run-search'

/*
 * The run index's fixture rows, in the platform's snake_case shape (finance-backend BE-4
 * `RunIndexResponse`), so the fixture source answers through the same reader as the platform.
 *
 * `heavy`: the scale account of the round-3 design data (`shared.RUN_INDEX`, FV-35 "imagina que
 * faço 500 runs"): 486 runs over 31 theses, 9 kept; beat 212, rise 96, barrier 141, size 37;
 * pages of 25. Its theses have their own names, never the founder's (R3-11). The 13 `beat` theses
 * are the design's `home_data.HEAVY_THESES`, with "Gold fund" (GLD) replaced: GLD is unverified in
 * the research data (N-decisions §2). Everything is derived from seeds: the same `now` gives the
 * same page.
 */

export type RawRunItem = Readonly<Record<string, unknown>> & Readonly<{ test_id: string; thesis_id: string; at: string; job: Job | null; kept: boolean }>

type HeavyThesis = Readonly<{ title: string; job: Job; universe: Readonly<{ kind: UniverseKind; count: number }>; runs: number; kept: number }>

const one = { kind: 'one', count: 1 } as const
const listOf = (count: number) => ({ kind: 'list', count }) as const
const t = (title: string, job: Job, universe: HeavyThesis['universe'], runs: number, kept: number): HeavyThesis => ({ title, job, universe, runs, kept })

export const HEAVY_THESES: readonly HeavyThesis[] = [
  // beat: 13 theses, 212 runs, 5 kept (design `home_data.HEAVY_THESES`).
  t("Last month's leaders", 'beat', listOf(20), 38, 2),
  t('Low-swing large caps', 'beat', listOf(50), 27, 1),
  t('Sector ETFs', 'beat', listOf(11), 18, 1),
  t('Apple alone', 'beat', one, 19, 0),
  t('Dividend payers', 'beat', listOf(35), 22, 1),
  t('Tesla alone', 'beat', one, 1, 0),
  t('Big banks', 'beat', listOf(12), 15, 0),
  t('Chip makers', 'beat', listOf(15), 14, 0),
  t('Quiet volume drift', 'beat', listOf(25), 16, 0),
  t('Small caps', 'beat', one, 12, 0),
  t('Health care leaders', 'beat', listOf(30), 11, 0),
  t('Quiet weeks', 'beat', listOf(60), 9, 0),
  t('Bond funds', 'beat', listOf(3), 10, 0),
  // rise: 7 theses, 96 runs, 2 kept.
  t('Breakouts on volume', 'rise', listOf(25), 18, 1),
  t('After a dip', 'rise', listOf(30), 16, 0),
  t('Steady compounders', 'rise', listOf(40), 15, 1),
  t('Microsoft alone', 'rise', one, 14, 0),
  t('Retail names', 'rise', listOf(18), 12, 0),
  t('Energy majors', 'rise', listOf(9), 11, 0),
  t('Payment networks', 'rise', listOf(6), 10, 0),
  // barrier: 8 theses, 141 runs, 2 kept.
  t('Quick gains in leaders', 'barrier', listOf(20), 26, 1),
  t('Nvidia swings', 'barrier', one, 22, 1),
  t('Defensive gains', 'barrier', listOf(30), 20, 0),
  t('Small moves in big banks', 'barrier', listOf(12), 18, 0),
  t('Semis gain first', 'barrier', listOf(15), 17, 0),
  t('Healthy pullbacks', 'barrier', listOf(25), 15, 0),
  t('Oil price swings', 'barrier', listOf(8), 13, 0),
  t('Consumer brands', 'barrier', listOf(22), 10, 0),
  // size: 3 theses, 37 runs, none kept.
  t('How far tech moves', 'size', listOf(20), 15, 0),
  t('Move size in utilities', 'size', listOf(15), 12, 0),
  t('Amazon move size', 'size', one, 10, 0),
]

/** A heavy thesis's id: its runs and its list line carry the same one. */
export const heavyThesisId = (title: string): string => fixtureId(`heavy-thesis:${title}`)

const DAY = 86_400_000
/** The round-3 price table (`shared.PRICES`): a fixed part plus each variant's model. */
const MODELS = [['logit', 0.4], ['gbm', 0.48], ['forest', 1.13]] as const
const SET_SIZES = [4, 6, 8, 12] as const
/** The label horizons the round-3 Runs board shows (5, 10, 20 and 60 trading days). */
const HORIZONS = [10, 10, 20, 20, 5, 60] as const

/** Noon UTC of `now`'s day: the rows stay put through the day. */
const anchor = (now: number) => Math.floor(now / DAY) * DAY + 12 * 3_600_000

function heavyRows(now: number): RawRunItem[] {
  const out: RawRunItem[] = []
  const start = anchor(now)
  for (const thesis of HEAVY_THESES) {
    const r = rng(hash(`heavy:${thesis.title}`))
    const thesisId = heavyThesisId(thesis.title)
    // Newest first: the latest run is within a few days, then one every one to four days.
    let at = start - Math.floor(r() * 4) * DAY - Math.floor(r() * 8) * 3_600_000
    let keptLeft = thesis.kept
    for (let i = 0; i < thesis.runs; i++) {
      const roll = r()
      const ageDays = (start - at) / DAY
      const status = ageDays > 90 ? 'expired' : i > 0 && roll < 0.05 ? 'failed' : i > 0 && roll < 0.08 ? 'cancelled' : 'completed'
      const variants = r() < 0.6 ? 1 : SET_SIZES[Math.floor(r() * SET_SIZES.length)]
      const [model, price] = MODELS[Math.floor(r() * MODELS.length)]
      // The kept runs are the newest completed ones.
      const kept = keptLeft > 0 && status === 'completed'
      if (kept) keptLeft--
      const ret = round(8 + 22 * (r() - 0.35), 1)
      const bench = round(14 + 6 * (r() - 0.5), 1)
      const fall = round(-(8 + 18 * r()), 1)
      const settled = status === 'completed' || status === 'expired'
      const reason = variants !== 1 ? 'test_is_a_set' : settled ? null : 'not_completed'
      // BE-38: points ahead = return − benchmark from the same record; the index never has their range.
      const numbers = reason
        ? { return_after_costs: null, benchmark_return: null, worst_fall: null, excess_points: null, excess_points_interval_90: null, unavailable: { return_after_costs: reason, benchmark_return: reason, worst_fall: reason, excess_points: reason, excess_points_interval_90: reason } }
        : { return_after_costs: ret, benchmark_return: bench, worst_fall: fall, excess_points: round(ret - bench, 1), excess_points_interval_90: null, unavailable: { excess_points_interval_90: 'not_in_durable_record' } }
      // Its own seed, so adding the horizon leaves every earlier draw (and so every row) as it was.
      const horizon = HORIZONS[hash(`heavy-horizon:${thesis.title}:${i}`) % HORIZONS.length]
      const name = `heavy:${thesis.title}:${i}`
      out.push(withRunAssets({
        test_id: fixtureId(name),
        run_id: status === 'expired' ? null : fixtureId(`${name}:job`),
        thesis_id: thesisId,
        thesis_title: thesis.title,
        statement: thesis.title,
        job: thesis.job,
        universe: thesis.universe,
        at: new Date(at).toISOString(),
        finished_at: status === 'expired' ? null : new Date(at + 6 * 60_000).toISOString(),
        status,
        failure_code: status === 'failed' ? 'training_failed' : null,
        variants,
        kept,
        cost: round(0.6 + variants * price, 2),
        numbers,
        models: [model],
        horizons: [horizon],
        unavailable: status === 'expired' ? { finished_at: 'job_purged' } : {},
      }, HEAVY_ASSETS[thesis.title] ?? []))
      at -= (1 + Math.floor(r() * 4)) * DAY + Math.floor(r() * 6) * 3_600_000
    }
  }
  return out
}

/**
 * The tickers a fixture run was sent with (`draft.assets`, which the index matches `ticker` on
 * but never serves). Held beside the row, so a page carries only the served keys.
 */
const RUN_ASSETS = new WeakMap<RawRunItem, readonly string[]>()

/** A row with the assets its draft carried. */
export function withRunAssets<T extends RawRunItem>(row: T, assets: readonly string[]): T {
  RUN_ASSETS.set(row, assets)
  return row
}

/** The single-stock heavy theses' stocks; a list thesis's tickers are not named in the design data. */
const HEAVY_ASSETS: Readonly<Record<string, readonly string[]>> = {
  'Apple alone': ['AAPL'], 'Tesla alone': ['TSLA'], 'Microsoft alone': ['MSFT'], 'Nvidia swings': ['NVDA'], 'Amazon move size': ['AMZN'], 'Small caps': ['IWM'],
}

const heavyCache = new Map<number, RawRunItem[]>()

/** The heavy account's rows for the day of `now`; one array per day. */
export function heavyRunRows(now: number): readonly RawRunItem[] {
  const key = anchor(now)
  let rows = heavyCache.get(key)
  if (!rows) {
    rows = heavyRows(now)
    heavyCache.clear()
    heavyCache.set(key, rows)
  }
  return rows
}

/* ---------- one page, as finance-backend `list_runs` answers ---------- */

// The cursor text is ASCII (an ISO time and an id), so `btoa`/`atob` suffice, on the server and in the browser.
const toBase64Url = (raw: string) => btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** `[at, test id]` in unpadded base64url, the shape finance-backend's `encode_cursor` writes. */
export function encodeRunCursor(at: string, testId: string): string {
  return toBase64Url(JSON.stringify([at, testId]))
}

/** The cursor's position, or `invalid` (the backend answers 422). */
export function decodeRunCursor(cursor: string): Readonly<{ at: string; testId: string }> {
  try {
    const value: unknown = JSON.parse(atob(cursor.replace(/-/g, '+').replace(/_/g, '/')))
    if (Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && !Number.isNaN(Date.parse(value[0])) && typeof value[1] === 'string') {
      return { at: value[0], testId: value[1] }
    }
  } catch {
    // falls through
  }
  throw new ModelLabError('invalid')
}

/** Newest first, ties by id, as `ORDER BY created_at DESC, id DESC`. */
const newestFirst = (a: RawRunItem, b: RawRunItem) => (a.at === b.at ? (a.test_id < b.test_id ? 1 : -1) : a.at < b.at ? 1 : -1)
const before = (row: RawRunItem, at: string, id: string) => row.at < at || (row.at === at && row.test_id < id)

/** One page of `rows` for `query`, in the platform's shape: filters, counts by job, keyset paging. */
export function runIndexPage(rows: readonly RawRunItem[], query: RunsQuery): Record<string, unknown> {
  // As the backend: a malformed ticker or day, or a range that ends first, is 422.
  if ((query.ticker !== undefined && !RUN_TICKER.test(query.ticker)) || [query.from, query.to].some((d) => d !== undefined && !isIsoDay(d)) || (query.from && query.to && query.from > query.to)) {
    throw new ModelLabError('invalid')
  }
  const q = query.q?.toLowerCase()
  const universe = (row: RawRunItem) => (row.universe as { kind: string } | null)?.kind
  // ENG-369: an exact ticker of the run's assets; inclusive days on the UTC day the run was made.
  const day = (row: RawRunItem) => row.at.slice(0, 10)
  const filtered = rows.filter((row) =>
    (query.thesisId === undefined || row.thesis_id === query.thesisId)
    && (query.ticker === undefined || (RUN_ASSETS.get(row) ?? []).includes(query.ticker))
    && (query.from === undefined || day(row) >= query.from)
    && (query.to === undefined || day(row) <= query.to)
    && (query.universeKind === undefined || universe(row) === query.universeKind)
    && (query.kept === undefined || row.kept === query.kept)
    && (!q || String(row.thesis_title).toLowerCase().includes(q) || String(row.statement).toLowerCase().includes(q)))
  const byJob: Record<string, number> = Object.fromEntries(KNOWN_JOBS.map((job) => [job, 0]))
  let notRecorded = 0
  for (const row of filtered) {
    if (row.job === null) notRecorded++
    else byJob[row.job] = (byJob[row.job] ?? 0) + 1
  }
  const ofJob = filtered.filter((row) => row.job === query.job).sort(newestFirst)
  const position = query.cursor ? decodeRunCursor(query.cursor) : null
  const after = position ? ofJob.filter((row) => before(row, position.at, position.testId)) : ofJob
  const limit = query.limit ?? RUNS_PAGE
  const items = after.slice(0, limit)
  const last = after.length > limit ? items[items.length - 1] : null
  return {
    job: query.job,
    items,
    next_cursor: last ? encodeRunCursor(last.at, last.test_id) : null,
    counts: { total: byJob[query.job] ?? 0, by_job: byJob, job_not_recorded: notRecorded },
  }
}
