import { capabilityTag, type Capabilities, type CapabilityBlock, type CapabilityJob } from './capabilities'
import type { AvailabilityTag } from './availability'
import type { Plan, ResultBlock, TestResults, Variant, VariantDetail } from './contract'
import type { BlockState } from './frame'
import type { Job } from './jobs'
import { RUN, labHref } from './ia'
import { formatDay } from '../format-date'
import { reasonText } from './results'
import { choiceParams, type RunViewChoice } from './run-view'

/*
 * The run report (FO-4; boards RunReport, RunReport-Checks, RunSet, ResultBlocks):
 * `/lab/runs/{id}` in tabs, each an address (`?tab=checks`). The blocks come from the
 * capabilities payload: each job lists its own `result_blocks`, in report order, so a new job
 * or block changes the report without a redesign. Every block is drawn in one of four states
 * (ok, does not apply, not evaluated, locked), decided here from what the platform served.
 * Plain functions of the served data: the page, its tests and the fixtures read the same rules.
 */

/* ---------- tabs ---------- */

/**
 * The run report's tabs follow the ResultBlocks board: "Overview: first two blocks · every
 * other block: its own tab", then Checks. They are generated from the job's own block list
 * (capabilities `result_blocks`), so a job that lists other blocks gets other tabs. Only the
 * blocks a board draws are given a place: the rest of the old report is not drawn (FV-36).
 * A set's variants are a page of their own, `?tab=variants`, linked at the tab row's end.
 */

/** The result blocks the boards draw (RunReport, ResultBlocks), outside the Checks tab. */
export const BOARD_RESULT_BLOCKS: ReadonlySet<string> = new Set([
  'outcome.headline', 'outcome.equity', 'outcome.drawdowns', 'tradability.costs',
  'outcome.wins_losses', 'outcome.time_to_outcome',
  'prediction.predicted_vs_actual', 'prediction.error_by_size',
  'risk_event.falls_caught', 'risk_event.false_alarms', 'risk_event.warning_time', 'risk_event.calibration',
  'ranking.top_vs_bottom', 'ranking.rank_ic', 'ranking.turnover',
])

/** The Checks board's blocks (RunReport-Checks), plus the guards that gate a keep (folded). */
export const BOARD_CHECK_BLOCKS: ReadonlySet<string> = new Set([
  'honesty.check_families', 'tradability.stress', 'honesty.chance_line', 'honesty.seed_variance', 'honesty.hold_out', 'honesty.checks',
])

/**
 * The data story the round-3 boards left out (FV-38: what the platform serves stays on the
 * report, in one reading for everyone): the leakage audit and when each input was known. After
 * FV-40 (C2) they are evidence pages under Checks, not a tab of their own: the audit is the page
 * "Placebo and leakage" and a row of the Guards card, the timing track stands on Worst fall.
 */
export const DATA_STORY_BLOCKS: ReadonlySet<string> = new Set(['honesty.leakage_audit', 'data.timing'])

/** The evidence pages under Checks (`?tab=checks&evidence=`), in the board's order (C2, gen2 EV2). */
export const EVIDENCE_PAGES = ['leak', 'timing', 'folds', 'calib', 'luck', 'drivers', 'tested'] as const
export type EvidencePage = (typeof EVIDENCE_PAGES)[number]
export const EVIDENCE_TITLE: Readonly<Record<EvidencePage, string>> = {
  leak: 'Placebo and leakage', timing: 'When data was known', folds: 'Folds and rows', calib: 'Predicted against actual',
  luck: 'Could it be luck?', drivers: 'What drove it', tested: 'What was tested',
}

/** Pages that are one block, headed by that block's own title (no second page heading above it). */
export const SINGLE_BLOCK_PAGES: ReadonlySet<EvidencePage> = new Set<EvidencePage>(['leak', 'timing'])

/**
 * "Dec 4 run": the run's day among its thesis's runs (the round-3 boards' page title), or null
 * when the thesis does not list the run or its date does not read. One formula for the page's
 * h1 and its document title, never "null run".
 */
export function runDayTitle(tests: readonly Readonly<{ id: string; at: string }>[], id: string): string | null {
  const at = tests.find((t) => t.id === id)?.at
  const day = at ? formatDay(at) : null
  return day ? `${day} ${RUN.one}` : null
}

/** The document title of an evidence page or the index, before the brand: "Placebo and leakage · Dec 4 run" (§9 "Focus on arrival"). */
export function evidenceDocumentTitle(page: EvidencePage | 'all', run: string): string {
  return `${page === 'all' ? 'All evidence' : EVIDENCE_TITLE[page]} · ${run}`
}

/** The evidence asked for in the address: the index (`all`), one page, or none (the check list). */
export function readEvidence(asked: unknown): EvidencePage | 'all' | null {
  if (asked === 'all') return 'all'
  return typeof asked === 'string' && (EVIDENCE_PAGES as readonly string[]).includes(asked) ? (asked as EvidencePage) : null
}

/** A tab's address word: short words for the board's own tabs, the block's name otherwise. */
const TAB_WORD: Readonly<Record<string, string>> = { 'outcome.drawdowns': 'falls', 'tradability.costs': 'costs' }
export const tabWord = (blockId: string): string => TAB_WORD[blockId] ?? (blockId.split('.').pop() ?? blockId).replaceAll('_', '-')

export type ReportTab = string
export type ReportLayout = Readonly<{
  /** The board blocks of the job drawn on the Overview. */
  overview: readonly string[]
  /** Every other board block of the job, each its own tab. */
  tabs: readonly Readonly<{ key: string; blockId: string; label: string }>[]
  /** Whether the job lists any block the Checks tab draws. */
  checks: boolean
}>

/** What came first in a "Gain before loss" run, and after how long: one question in two parts, drawn side by side. */
export const FIRST_AND_WHEN = ['outcome.wins_losses', 'outcome.time_to_outcome'] as const

/**
 * Each job's row on the ResultBlocks board: its two Overview blocks, then its tabs, in the
 * board's order. "Gain before loss" also opens with the headline and has the falls and costs tabs
 * of the other tested jobs (ENG-1061); its return over time keeps the board's tab, as the two
 * blocks take the Overview's room (FV-35). A board block the job does not list (or the platform
 * does not serve yet) keeps its place as "Being built"; the board's blocks a job row does not
 * draw get no place. Jobs the board does not draw fall back to the job's own order. "Measure
 * risk" draws a "Calm vs rough calls" block that no served block id names yet ([Gap]): only its
 * served block is placed.
 */
export const BOARD_JOB_LAYOUT: Readonly<Record<string, Readonly<{ overview: readonly string[]; tabs: readonly string[] }>>> = {
  beat: { overview: ['outcome.headline', 'outcome.equity'], tabs: ['outcome.drawdowns', 'tradability.costs'] },
  rise: { overview: ['outcome.headline', 'outcome.equity'], tabs: ['outcome.drawdowns', 'tradability.costs'] },
  barrier: { overview: ['outcome.headline', ...FIRST_AND_WHEN], tabs: ['outcome.equity', 'outcome.drawdowns', 'tradability.costs'] },
  size: { overview: ['prediction.predicted_vs_actual', 'prediction.error_by_size'], tabs: [] },
  crash: { overview: ['risk_event.falls_caught', 'risk_event.false_alarms'], tabs: ['risk_event.warning_time'] },
  risk: { overview: ['risk_event.calibration'], tabs: [] },
  rank: { overview: ['ranking.top_vs_bottom', 'ranking.rank_ic'], tabs: ['ranking.turnover'] },
}

/** The report's layout for one job: its ResultBlocks row where the board draws the job, else the job's own order. */
export function reportLayout(blocks: readonly Readonly<{ id: string }>[], job?: string | null): ReportLayout {
  const board = job ? BOARD_JOB_LAYOUT[job] : undefined
  const shown = blocks.map((b) => b.id).filter((id) => BOARD_RESULT_BLOCKS.has(id))
  const overview = board ? board.overview : shown.slice(0, 2)
  const tabIds = board ? board.tabs : shown.slice(2)
  return {
    overview,
    tabs: tabIds.map((id) => ({ key: tabWord(id), blockId: id, label: blockTitle(id) })),
    checks: blocks.some((b) => BOARD_CHECK_BLOCKS.has(b.id)),
  }
}

/** The tab row: Overview, each block's tab, then Checks (FV-40: the evidence pages sit under Checks). */
export function reportTabs(layout: ReportLayout): readonly Readonly<{ key: string; label: string }>[] {
  return [
    { key: 'overview', label: 'Overview' },
    ...layout.tabs.map((t) => ({ key: t.key, label: t.label })),
    ...(layout.checks ? [{ key: 'checks', label: 'Checks' }] : []),
  ]
}

/**
 * The tab asked for in the address. Variants exists for a set only; with a layout, a tab the
 * job does not have opens the Overview, as does anything else.
 */
export function readReportTab(asked: unknown, isSet: boolean, layout?: ReportLayout): ReportTab {
  if (typeof asked !== 'string' || !/^[a-z-]+$/.test(asked)) return 'overview'
  if (asked === 'variants') return isSet ? 'variants' : 'overview'
  if (!layout) return asked
  return reportTabs(layout).some((t) => t.key === asked) ? asked : 'overview'
}

/** A report address: the Overview is the bare run address; a set's chosen variant and the chosen money stay in it. */
export function reportHref(id: string, opts: Readonly<{ tab?: ReportTab; variant?: string | null; evidence?: EvidencePage | 'all' | null; /** The money the page is read in, kept from one page of the run to the next. */ view?: RunViewChoice }> = {}): string {
  const q = new URLSearchParams()
  if (opts.evidence) q.set('tab', 'checks')
  else if (opts.tab && opts.tab !== 'overview') q.set('tab', opts.tab)
  if (opts.evidence) q.set('evidence', opts.evidence)
  if (opts.variant) q.set('variant', opts.variant)
  if (opts.view) for (const [key, value] of choiceParams(opts.view)) q.set(key, value)
  const s = q.toString()
  return s ? `${labHref.run(id)}?${s}` : labHref.run(id)
}

/* ---------- which variant the report reads ---------- */

/**
 * A single run reads its one variant. A set reads the variant named in the address, else its
 * kept variant, else its base (the first, never the best: picking the best after the results is
 * the luck the Checks tab measures). `null`: the named variant is not in the set.
 */
export function leadVariant(results: TestResults, asked: string | null, keptId: string | null): Readonly<{ variant: Variant; why: 'single' | 'asked' | 'kept' | 'base' }> | null {
  const vs = results.variants
  if (!vs.length) return null
  if (vs.length === 1 && results.dimensions.length === 0) return { variant: vs[0], why: 'single' }
  if (asked !== null) {
    const found = vs.find((v) => v.id === asked)
    return found ? { variant: found, why: 'asked' } : null
  }
  const kept = keptId ? vs.find((v) => v.id === keptId) : undefined
  if (kept) return { variant: kept, why: 'kept' }
  const baseId = results.setResults?.baseVariantId
  return { variant: vs.find((v) => v.id === baseId) ?? vs[0], why: 'base' }
}

/* ---------- each job's headline measure (design shared.JOB_MEASURE) ---------- */

export type Measure = Readonly<{ key: 'excessPoints' | 'hitRate' | 'netReturn'; title: string; label: string; unit: 'pts' | 'share' | 'pct' }>

/**
 * One job, one measure: Beat reads points ahead of its benchmark, Go up its hit rate, Gain
 * before loss its return after costs. A job without a served measure here (or a run whose job
 * is not recorded) leads with the return after costs, as the report did before jobs.
 */
export function jobMeasure(job: Job | null | undefined, benchmark: string | null): Measure {
  if (job === 'beat') return { key: 'excessPoints', title: 'Ahead of benchmark', label: `Points ahead of ${benchmark ?? 'the benchmark'}, after costs`, unit: 'pts' }
  if (job === 'rise') return { key: 'hitRate', title: 'Hit rate', label: 'Share of held days that gained', unit: 'share' }
  return { key: 'netReturn', title: 'Return after costs', label: 'Return after costs', unit: 'pct' }
}

/* ---------- the blocks ---------- */

export type Place = 'lead' | 'overview' | 'checks' | 'variants'

/** Every block id this report draws with its own parts, its title (four words at most) and its tab. */
export const REPORT_BLOCKS: Readonly<Record<string, Readonly<{ title: string; place: Place }>>> = {
  'outcome.headline': { title: 'Headline', place: 'lead' },
  'outcome.equity': { title: 'Return over time', place: 'lead' },
  'outcome.wins_losses': { title: 'Wins and losses', place: 'overview' },
  'outcome.time_to_outcome': { title: 'Time to outcome', place: 'overview' },
  'outcome.drawdowns': { title: 'Worst fall', place: 'overview' },
  'outcome.periods': { title: 'Each year', place: 'overview' },
  'outcome.named_episodes': { title: 'Market episodes', place: 'overview' },
  'tradability.costs': { title: 'Trades and costs', place: 'overview' },
  'tradability.stress': { title: 'Under stress', place: 'overview' },
  'context.regimes': { title: 'Calm and rough markets', place: 'overview' },
  'context.benchmarks': { title: 'Other benchmarks', place: 'overview' },
  'context.comparisons': { title: 'Compared with', place: 'overview' },
  'prediction.calibration': { title: 'Predicted against actual', place: 'overview' },
  'prediction.predicted_vs_actual': { title: 'Predicted vs actual', place: 'overview' },
  'prediction.error_by_size': { title: 'Error by size', place: 'overview' },
  'why.importance': { title: 'What drove it', place: 'overview' },
  'data.folds': { title: 'Folds and rows', place: 'overview' },
  'data.timing': { title: 'When data was known', place: 'checks' },
  'risk_event.falls_caught': { title: 'Falls caught', place: 'overview' },
  'risk_event.false_alarms': { title: 'False alarms', place: 'overview' },
  'risk_event.warning_time': { title: 'Warning time', place: 'overview' },
  'risk_event.calibration': { title: 'Calibration', place: 'overview' },
  'ranking.top_vs_bottom': { title: 'Top vs bottom', place: 'overview' },
  'ranking.rank_ic': { title: 'Rank link (IC)', place: 'overview' },
  'ranking.turnover': { title: 'Turnover', place: 'overview' },
  'honesty.checks': { title: 'Guards', place: 'checks' },
  'honesty.check_families': { title: 'Does it hold up?', place: 'checks' },
  'honesty.intervals': { title: 'Range of outcomes', place: 'checks' },
  'honesty.chance_line': { title: 'Could it be luck?', place: 'checks' },
  'honesty.seed_variance': { title: 'Other seeds', place: 'checks' },
  'honesty.hold_out': { title: 'Hold-out', place: 'checks' },
  'honesty.leakage_audit': { title: 'Placebo and leakage', place: 'checks' },
  'honesty.envelope': { title: 'What was tested', place: 'checks' },
  'honesty.set_results': { title: 'Set results', place: 'variants' },
}

/**
 * The blocks the page knows how to draw today, in report order: the list it uses when the
 * capabilities payload is not served (an older platform). It names no job and tags nothing,
 * exactly the report this page drew before the payload existed.
 */
export const KNOWN_REPORT_ORDER: readonly string[] = [
  'outcome.headline', 'outcome.equity', 'outcome.drawdowns', 'tradability.costs', 'outcome.periods', 'outcome.named_episodes',
  'tradability.stress', 'context.regimes', 'context.benchmarks', 'prediction.calibration', 'why.importance', 'data.folds', 'data.timing',
  'honesty.checks', 'honesty.check_families', 'honesty.intervals', 'honesty.chance_line', 'honesty.seed_variance', 'honesty.hold_out',
  'honesty.leakage_audit', 'honesty.envelope', 'honesty.set_results',
]

/** The title of a block: this page's words, or the id's last part in words for a block it does not know. */
export function blockTitle(id: string): string {
  const known = REPORT_BLOCKS[id]
  if (known) return known.title
  const last = id.split('.').pop() ?? id
  const words = last.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export type ReportBlock = Readonly<{
  id: string
  title: string
  place: Place
  /** False for an id this page has no drawing for: it is drawn as a generic table of its served values. */
  known: boolean
  capability: CapabilityBlock | null
}>

/** The job's catalogue entry, or null when the payload is absent or does not list the job. */
export function jobEntry(capabilities: Capabilities | null, job: Job | null | undefined): CapabilityJob | null {
  if (!capabilities || !job) return null
  return capabilities.jobs.find((j) => j.id === job) ?? null
}

/**
 * The job's blocks, in its own order. Headline and equity always lead (every run has a result
 * and a path, even when not recorded). Without the payload or the job's entry, the page's
 * known order. A served block id outside the catalogue is added at the end, drawn generically.
 */
export function jobBlocks(capabilities: Capabilities | null, job: Job | null | undefined, served: readonly ResultBlock[] = []): readonly ReportBlock[] {
  const entry = jobEntry(capabilities, job)
  const ids = entry ? [...entry.resultBlocks] : [...KNOWN_REPORT_ORDER]
  for (const lead of ['outcome.equity', 'outcome.headline']) if (!ids.includes(lead)) ids.unshift(lead)
  for (const b of served) if (!ids.includes(b.id)) ids.push(b.id)
  const byId = new Map((capabilities?.resultBlocks ?? []).map((b) => [b.id, b]))
  return ids.map((id) => {
    const known = id in REPORT_BLOCKS
    return { id, title: blockTitle(id), place: known ? REPORT_BLOCKS[id].place : 'overview', known, capability: byId.get(id) ?? null }
  })
}

/* ---------- each block's state ---------- */

export type BlockData = Readonly<{
  results: TestResults
  variant: Variant
  /** The variant detail; null while it failed to load (`detailError`) or the run is not completed. */
  detail: VariantDetail | null
  /** Why the detail is missing: a reason code (`detail_unread`, `test_purged`). */
  detailMissing: string | null
  /** Whether the platform offers the hold-out (`holdOutShown`). Absent reads offered. */
  holdOutOffered?: boolean
  /** The run's trial ledger as the page has it (the block's other content); absent reads none. */
  ledger?: unknown
  /** How many stock contributions the evidence serves: "What drove it" also holds them. Absent reads none. */
  contributions?: number
}>

/** What the platform served for one block: present, or absent with its reason code. */
type Probe = Readonly<{ present: boolean; reason: string | null }>

const has = (value: unknown, reason: string | null | undefined): Probe => ({ present: value !== null && value !== undefined, reason: value === null || value === undefined ? (reason ?? 'not_recorded') : null })

/** A field on the detail: absent (an older backend) reads `envelope_not_served`; null reads its reason. */
function onDetail(data: BlockData, key: keyof VariantDetail & string, reasonKey: string = key): Probe {
  const d = data.detail
  if (!d) return { present: false, reason: data.detailMissing ?? 'detail_unread' }
  const value = d[key]
  if (value === undefined) return { present: false, reason: 'envelope_not_served' }
  return has(value, d.unavailable[reasonKey])
}

function anyOf(...probes: Probe[]): Probe {
  return probes.find((p) => p.present) ?? probes[0]
}

/** The served data behind each block id this page draws. */
export function probeBlock(id: string, data: BlockData): Probe | null {
  const { results: r, variant: v, detail: d } = data
  switch (id) {
    case 'outcome.headline':
      return { present: true, reason: null }
    case 'outcome.equity':
      return d?.series?.netEquity || v.series ? { present: true, reason: null } : { present: false, reason: v.unavailable.series ?? d?.unavailable['series.netEquity'] ?? data.detailMissing ?? 'not_recorded' }
    case 'outcome.drawdowns':
      return onDetail(data, 'drawdownEpisodes')
    case 'outcome.periods':
      return anyOf(onDetail(data, 'calendarYears'), onDetail(data, 'monthly'))
    case 'outcome.named_episodes':
      return onDetail(data, 'namedEpisodes')
    case 'outcome.wins_losses':
      return onDetail(data, 'winsLosses')
    case 'outcome.time_to_outcome':
      return onDetail(data, 'timeToOutcome')
    case 'tradability.costs':
      return anyOf(onDetail(data, 'costGrid'), d?.calendarYears?.some((y) => y.grossReturn !== null) ? { present: true, reason: null } : { present: false, reason: d?.unavailable['calendarYears.grossReturn'] ?? 'not_recorded' })
    case 'tradability.stress':
      return onDetail(data, 'stress')
    case 'context.regimes':
      return onDetail(data, 'regimes')
    case 'context.benchmarks':
      return onDetail(data, 'benchmarks')
    // Its own read (`run-view.ts`): the block says itself what that read could not give.
    case 'context.comparisons':
      return { present: true, reason: null }
    case 'prediction.calibration':
      if (!d) return onDetail(data, 'prediction')
      if (d.prediction === undefined) return { present: false, reason: 'envelope_not_served' }
      return d.prediction?.reliability ? { present: true, reason: null } : { present: false, reason: d.unavailable['prediction.reliability'] ?? d.unavailable.prediction ?? 'not_recorded' }
    case 'why.importance':
      // The block also holds the stocks that drove the run, served apart from the model's importance.
      if ((data.contributions ?? 0) > 0) return { present: true, reason: null }
      if (!d) return onDetail(data, 'prediction')
      return d.prediction?.importanceRanges?.length ? { present: true, reason: null } : { present: false, reason: d.unavailable['prediction.importanceRanges'] ?? d.unavailable.prediction ?? (d.prediction === undefined ? 'envelope_not_served' : 'not_recorded') }
    case 'data.folds':
      if (!d) return onDetail(data, 'folds')
      return d.prediction?.folds?.length || d.rowsByFilter || d.trainingRows ? { present: true, reason: null } : { present: false, reason: d.unavailable['prediction.folds'] ?? d.unavailable.folds ?? 'not_recorded' }
    case 'data.timing':
      return onDetail(data, 'timing')
    case 'honesty.checks':
      return v.checks === undefined ? { present: false, reason: 'envelope_not_served' } : has(v.checks, v.unavailable.checks)
    case 'honesty.envelope':
      // What was tested also holds the run's receipt and its settings, served apart from the envelope:
      // without an envelope the block stays open while either is there (each part names what is missing).
      if (!v.envelope && (r.receipt || Object.keys(v.values ?? {}).length)) return { present: true, reason: null }
      return v.envelope === undefined ? { present: false, reason: 'envelope_not_served' } : has(v.envelope, v.unavailable.envelope)
    case 'honesty.intervals':
      return v.intervals === undefined ? { present: false, reason: 'envelope_not_served' } : has(v.intervals, v.unavailable.intervals)
    case 'honesty.chance_line':
      return r.chanceLine === undefined ? { present: false, reason: 'envelope_not_served' } : has(r.chanceLine, r.unavailable.chanceLine)
    case 'honesty.check_families':
      return onDetail(data, 'checkFamilies')
    case 'honesty.seed_variance':
      return onDetail(data, 'seedVariance')
    case 'honesty.leakage_audit':
      return onDetail(data, 'leakageAudit')
    case 'honesty.hold_out':
      // The block also carries the trial ledger: without a hold-out to show, it holds only when it has that.
      return data.holdOutOffered === false && !data.results.envelope?.ledger && !data.ledger ? { present: false, reason: 'holdout_not_offered' } : { present: true, reason: null }
    case 'honesty.set_results':
      return r.setResults === undefined ? { present: false, reason: 'envelope_not_served' } : has(r.setResults, r.unavailable.setResults)
    default:
      return null
  }
}

/** Reasons that mean the block does not apply to this run: never a failure, never a pass (N-decisions §8). */
export const NOT_APPLICABLE_REASONS: ReadonlySet<string> = new Set(['benchmark_is_cash', 'benchmark_is_hypothesis', 'no_market_context', 'model_has_no_seed', 'test_is_a_set', 'holdout_not_offered', 'not_this_job'])
/** Reasons that mean the plan does not see the block (decision 5): drawn "Locked · plan", never its content. */
export const LOCKED_REASONS: ReadonlySet<string> = new Set(['internal_plan_required', 'pro_plan_required', 'premium_plan_required', 'locked_plan'])

export type ResolvedBlock = ReportBlock &
  Readonly<{
    state: BlockState
    /** One line in the reader's words; null for `ok`. */
    reason: string | null
    /** The catalogue's tag, when the block is not plainly available. */
    tag: Readonly<{ tag: AvailabilityTag; reason: string | null }> | null
    /** The served block, for an id this page draws generically. */
    served: ResultBlock | null
  }>

/**
 * A block's state, in this order:
 * 1. the backend's own block list, when it serves one for this id;
 * 2. what was served: present is `ok`, whatever the catalogue says (the backend's gate decides);
 * 3. absent: a plan reason is `locked`; a catalogue entry the plan cannot see is `locked`; a
 *    catalogue entry not built yet is `not_evaluated` with its tag; a "does not apply" reason
 *    is `not_applicable`; any other reason is `not_evaluated`, with its words.
 * A block this page does not know and the backend does not serve is `not_evaluated`.
 */
export function resolveBlock(block: ReportBlock, data: BlockData, plan: Plan): ResolvedBlock {
  const servedList = data.detail?.blocks ?? []
  const served = servedList.find((b) => b.id === block.id) ?? null
  const cap = block.capability
  const capTag = cap && cap.availability.state !== 'available' ? capabilityTag(cap.availability, { plan }) : null
  const tag = capTag ? { tag: capTag.tag, reason: capTag.reason } : null
  const out = (state: BlockState, reason: string | null, withTag = tag): ResolvedBlock => ({ ...block, state, reason: state === 'ok' ? null : reason, tag: state === 'locked' ? null : withTag, served })
  if (served) return out(served.state, served.reason ? reasonText(served.reason) : null)
  const probe = block.known ? probeBlock(block.id, data) : null
  if (probe?.present) return out('ok', null, null)
  const code = probe?.reason ?? null
  if (code && LOCKED_REASONS.has(code)) return out('locked', cap?.availability.reason ?? reasonText(code))
  if (cap?.availability.state === 'locked_plan') return out('locked', cap.availability.reason)
  if (cap && cap.availability.state !== 'available') return out('not_evaluated', cap.availability.reason)
  if (code && NOT_APPLICABLE_REASONS.has(code)) return out('not_applicable', reasonText(code), null)
  // A block the page names but has no probe for, and the backend did not serve: say it is not drawn, not that it is unrecorded.
  if (block.known && !probe) return out('not_evaluated', reasonText('not_drawn'))
  return out('not_evaluated', code ? reasonText(code) : reasonText('not_recorded'))
}

/** Every block of the report, resolved, grouped by its tab. */
export function reportBlocks(capabilities: Capabilities | null, data: BlockData, plan: Plan): Readonly<Record<Place, readonly ResolvedBlock[]>> {
  const job = data.results.job ?? data.variant.job ?? null
  const all = jobBlocks(capabilities, job, data.detail?.blocks ?? []).map((b) => resolveBlock(b, data, plan))
  return {
    lead: all.filter((b) => b.place === 'lead'),
    overview: all.filter((b) => b.place === 'overview'),
    checks: all.filter((b) => b.place === 'checks'),
    variants: all.filter((b) => b.place === 'variants'),
  }
}

/** Partial: some of the report's blocks were not evaluated (the page says so once, above the tabs). */
export function missingCount(blocks: readonly ResolvedBlock[]): number {
  return blocks.filter((b) => b.state === 'not_evaluated' && !b.tag).length
}
