import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { parseCapabilities } from '../lib/model-lab/capabilities'
import { ModelLabError, type ThesisSummary } from '../lib/model-lab/contract'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { DEFAULT_FIXTURE_STATE, FixtureSource, fixtureWorldName, parseFixtureState, resetFixtureWorld, worldNamed, type FixtureState } from '../lib/model-lab/fixtures/source'
import { benchmarkGroups, benchmarkSymbol, formatMeasure, groupMeasure, jobsToRead, latestPair, lineBand, lineBenchmark, measureFor, modelShort, position, rangeKey, rangeRows, runsByBenchmark, thesisRuns, tickLabel, totalRuns } from '../lib/model-lab/run-strip'
import { readDatasetStamp, readResolvedDataset } from '../lib/model-lab/dataset'
import { reasonText, reasonWord } from '../lib/model-lab/results'
import { RECENT_RUNS, jobInfo, modelsByJob, recentRunsJob, stocksLabel, thesesByJob, thesisFamily } from '../lib/model-lab/lab-home'
import type { ModelSummary } from '../lib/model-lab/models'
import { parseRunIndex, type RunIndexItem, type RunIndexPage } from '../lib/model-lab/run-index'
import { parseThesisSummary } from '../lib/model-lab/theses'
import { MISSING_REASON } from '../lib/missing-value'
import {
  EMPTY_VIEW,
  MAX_JOB_SEGMENTS,
  RUNS_PER_PAGE,
  groupByThesis,
  jobChoices,
  largestJob,
  missingReason,
  nextView,
  pageNumber,
  parseRunsView,
  thesisRunsSource,
  percent,
  previousView,
  rowsLine,
  runName,
  runsHref,
  runsQueryOf,
  universeWords,
  withFilters,
} from '../lib/model-lab/runs-view'
import { addedChoice } from '../lib/added-choice'
import { stateCopy } from '../lib/state-copy'
import { readRepoFile } from './copy-scan'

/*
 * FO-5: the Lab home (theses by job, kept models, one job's recent runs) and the Runs index
 * (one job at a time, its address, its paging, its row words) on the FO-1 sources.
 */

beforeEach(() => resetFixtureWorld())

const source = (state: Partial<FixtureState> = {}) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, ...state })
const catalogue = parseCapabilities(structuredClone(CAPABILITIES_V1)).jobs
const read = readRepoFile

/* ---------- the Runs address ---------- */

test('the Runs address keeps every filter and drops what does not fit, never failing', () => {
  const view = parseRunsView(new URLSearchParams('job=beat&q=%20winners%20&kept=true&universe_kind=list&thesis=f4d8f08f-2d1a-461f-82c1-a60642b1a5ed&cursor=abc_1&trail=x1~x2'))
  assert.deepEqual(view, { job: 'beat', q: 'winners', kept: true, universeKind: 'list', thesisId: 'f4d8f08f-2d1a-461f-82c1-a60642b1a5ed', cursor: 'abc_1', trail: ['x1', 'x2'] })
  assert.equal(runsHref(view), '/lab/runs?job=beat&q=winners&kept=true&universe_kind=list&thesis=f4d8f08f-2d1a-461f-82c1-a60642b1a5ed&cursor=abc_1&trail=x1%7Ex2')
  // A sector, an unknown kept word, a bad uuid or cursor: the filter is off, the page still opens.
  assert.deepEqual(parseRunsView({ job: 'Beat!', kept: 'yes', universe_kind: 'sector', thesis: 'nope', cursor: 'a b', trail: 'x' }), EMPTY_VIEW)
  // Repeated values are not guessed between.
  assert.equal(parseRunsView({ job: ['beat', 'rise'] }).job, null)
  // A trail means nothing on page 1.
  assert.deepEqual(parseRunsView({ job: 'beat', trail: 'x1' }).trail, [])
  assert.equal(runsHref(EMPTY_VIEW), '/lab/runs')
})

test('paging: next joins the trail, previous walks it back, a filter change goes to page 1', () => {
  const first = parseRunsView({ job: 'beat', kept: 'false' })
  assert.equal(pageNumber(first), 1)
  assert.equal(previousView(first), null)
  const second = nextView(first, 'c2')
  assert.equal(pageNumber(second), 2)
  assert.deepEqual(second.trail, [])
  const third = nextView(second, 'c3')
  assert.equal(pageNumber(third), 3)
  assert.deepEqual(third.trail, ['c2'])
  assert.deepEqual(previousView(third), second)
  assert.deepEqual(previousView(second), first)
  // The address round-trips.
  assert.deepEqual(parseRunsView(new URL(runsHref(third), 'http://x').searchParams), third)
  assert.deepEqual(withFilters(third, { q: 'apple' }), { ...first, q: 'apple' })
  assert.equal(rowsLine(third, 25, 212), 'Rows 51–75 of 212')
  assert.equal(rowsLine(first, 0, 0), '0 of 0')
})

test('the query sent to the index carries the job, the filters, the cursor and 25 a page', () => {
  const view = parseRunsView({ job: 'rise', q: 'x', kept: 'true', universe_kind: 'one', cursor: 'c' })
  assert.deepEqual(runsQueryOf(view, 'beat'), { job: 'beat', universeKind: 'one', kept: true, q: 'x', cursor: 'c', limit: RUNS_PER_PAGE })
  assert.deepEqual(runsQueryOf(EMPTY_VIEW, 'beat'), { job: 'beat', limit: 25 })
})

test('it opens on the largest job; the switcher lists jobs with runs, a select past five', () => {
  assert.equal(largestJob({ beat: 212, rise: 96, barrier: 141, size: 37 }), 'beat')
  assert.equal(largestJob({ rise: 3, beat: 3 }), 'beat') // a tie follows the catalogue
  assert.equal(largestJob({ beat: 0, rise: 0 }), null)
  const four = jobChoices({ beat: 212, rise: 96, barrier: 141, size: 37, crash: 0 }, 'beat')
  assert.deepEqual(four.choices.map((c) => c.job), ['beat', 'barrier', 'rise', 'size'])
  assert.equal(four.control, 'segments')
  // The job asked for stays, even with no run.
  assert.deepEqual(jobChoices({ beat: 2 }, 'rank').choices, [{ job: 'beat', count: 2 }, { job: 'rank', count: 0 }])
  const six = jobChoices({ beat: 1, rise: 1, barrier: 1, size: 1, crash: 1, risk: 1 }, 'beat')
  assert.equal(six.choices.length, MAX_JOB_SEGMENTS + 1)
  assert.equal(six.control, 'select')
})

/* ---------- rows ---------- */

const item = (over: Partial<RunIndexItem>): RunIndexItem => ({
  testId: 't', runId: 'r', thesisId: 'a', thesisTitle: 'A', statement: 'A', job: 'beat', universe: { kind: 'list', count: 8 }, at: '2026-12-03T10:00:00Z', finishedAt: null,
  status: 'completed', failureCode: null, variants: 1, kept: false, cost: 1, numbers: { returnAfterCosts: 1, benchmarkReturn: 1, worstFall: -1, excessPoints: 0, excessPointsInterval90: null, unavailable: { excessPointsInterval90: 'not_in_durable_record' } }, models: ['logit'], horizons: [10], benchmark: null, unavailable: { benchmark: 'not_served' }, ...over,
})

test('runs group by thesis in served order; rows read the served words and reasons', () => {
  const groups = groupByThesis([item({ testId: '1', thesisId: 'a' }), item({ testId: '2', thesisId: 'b', thesisTitle: 'B' }), item({ testId: '3', thesisId: 'a' })])
  assert.deepEqual(groups.map((g) => [g.thesisId, g.runs.map((r) => r.testId)]), [['a', ['1', '3']], ['b', ['2']]])
  assert.equal(runName({ variants: 1 }), 'Single run')
  assert.equal(runName({ variants: 6 }), 'Set of 6 variants')
  assert.equal(universeWords({ kind: 'one', count: 1 }), 'One stock')
  assert.equal(universeWords({ kind: 'list', count: 40 }), 'List · 40 stocks')
  assert.equal(universeWords({ kind: null, count: 0 }), null)
  assert.equal(universeWords(null), null)
  assert.equal(percent(-0.74), '−0.7%')
  assert.equal(percent(6.3), '+6.3%')
  assert.equal(percent(-0.01), '+0.0%')
  assert.equal(missingReason('test_is_a_set').word, 'Per variant')
  assert.equal(missingReason('testIsASet').word, 'Per variant')
  assert.equal(missingReason('durableRecordMissing').word, 'Not recorded')
  // Any other code has the words every page has for it, and none is ever shown as a code.
  assert.deepEqual(missingReason('cutoffNotRecorded'), { word: reasonWord('cutoff_not_recorded'), detail: reasonText('cutoff_not_recorded') })
  assert.notEqual(missingReason('cutoff_not_recorded').word, 'Not calculated')
  assert.deepEqual(missingReason('something_new'), { word: 'Not known', detail: 'No reason given.' })
  assert.deepEqual(missingReason(undefined), { word: 'Not calculated', detail: null })
  for (const code of ['notCompleted', 'notRecorded', 'noPositionsSimulated', 'jobPurged']) assert.ok(missingReason(code).word.split(' ').length <= 3)
})

/* ---------- the home ---------- */

const thesis = (id: string, job: string | null, over: Partial<ThesisSummary> = {}): ThesisSummary => ({
  id, statement: id, sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
  assets: ['AAPL', 'MSFT'], status: 'tested', checksHolding: 0, checksTotal: 0, testedAt: '2026-12-01T00:00:00Z', returnAfterCosts: 10, benchmarkReturn: 5, sparkline: null, sharedAt: null, job, ...over,
})
const model = (id: string, thesisId: string, keptAt: string, job?: string | null): ModelSummary => ({ id, thesisId, testId: id, variantId: 'v001', statement: id, mine: true, standing: true, kept: { keepIndex: 1, keptBy: 'me', keptAt }, ...(job === undefined ? {} : { job }) })

test('theses group by job in the catalogue order; no recorded job last; drafts last in a group; kept counted per thesis', () => {
  const theses = [
    thesis('draft', 'beat', { status: 'draft', testedAt: null }),
    thesis('old', 'beat', { testedAt: '2026-11-01T00:00:00Z' }),
    thesis('none', null),
    thesis('new', 'beat', { testedAt: '2026-12-04T00:00:00Z' }),
    thesis('up', 'rise'),
    thesis('future', 'tomorrow_job'),
  ]
  const groups = thesesByJob(theses, [model('m1', 'old', '2026-11-02T00:00:00Z'), model('m2', 'old', '2026-11-03T00:00:00Z'), model('m3', 'up', '2026-11-04T00:00:00Z')], catalogue)
  assert.deepEqual(groups.map((g) => g.job), ['beat', 'rise', 'tomorrow_job', null])
  assert.deepEqual(groups[0].theses.map((l) => l.thesis.id), ['new', 'old', 'draft'])
  assert.deepEqual(groups[0].theses.map((l) => l.kept), [0, 2, 0])
  assert.equal(groups[0].kept, 2)
  assert.equal(groups[0].name, 'Beat a benchmark')
  assert.equal(groups[2].name, 'Tomorrow job') // a job the catalogue does not name yet
  assert.equal(groups[3].name, 'Job not recorded')
  // Without the catalogue, the job word still names its group.
  assert.equal(thesesByJob([thesis('x', 'rise')], [], null)[0].name, 'Rise')
})

test('a failed models read leaves every kept count not known, never zero (review C2)', () => {
  const groups = thesesByJob([thesis('a', 'beat'), thesis('b', 'beat'), thesis('c', 'rise')], null, catalogue)
  assert.deepEqual(groups.map((g) => g.kept), [null, null])
  assert.ok(groups.every((g) => g.theses.every((l) => l.kept === null)))
  // An empty list is a real zero, unlike a failed read.
  assert.deepEqual(thesesByJob([thesis('a', 'beat')], [], catalogue)[0].theses.map((l) => l.kept), [0])
})

test('kept models group by job, inheriting the thesis job when the model has none', () => {
  const theses = [thesis('a', 'beat'), thesis('b', 'rise')]
  const groups = modelsByJob([model('m1', 'a', '2026-11-01T00:00:00Z'), model('m2', 'b', '2026-11-02T00:00:00Z'), model('m3', 'a', '2026-11-05T00:00:00Z'), model('m4', 'zz', '2026-11-05T00:00:00Z', 'barrier')], theses, catalogue)
  assert.deepEqual(groups.map((g) => [g.job, g.models.map((m) => m.id)]), [['beat', ['m3', 'm1']], ['rise', ['m2']], ['barrier', ['m4']]])
})

test('the recent runs read one job, the latest run thesis job; families and stocks for the marks', () => {
  assert.equal(recentRunsJob([thesis('a', 'beat', { testedAt: '2026-11-01T00:00:00Z' }), thesis('b', 'rise', { testedAt: '2026-12-01T00:00:00Z' }), thesis('c', null, { testedAt: '2026-12-05T00:00:00Z' })]), 'rise')
  assert.equal(recentRunsJob([thesis('c', null)]), null)
  assert.equal(thesisFamily(thesis('a', 'beat')), 'Momentum')
  assert.equal(thesisFamily({ sentence: { ...thesis('a', null).sentence, who: 'lowvol' } }), 'Volatility')
  assert.equal(thesisFamily({ sentence: { ...thesis('a', null).sentence, who: 'earnings' } }), 'Other')
  assert.equal(stocksLabel(['NVDA']), 'One stock · NVDA')
  assert.equal(stocksLabel(['A', 'B', 'C']), 'My list · 3 stocks')
  assert.equal(stocksLabel([]), null)
  assert.equal(jobInfo('beat', catalogue).question, catalogue.find((j) => j.id === 'beat')?.question)
})

/* ---------- the fixture sources the pages read ---------- */

test('fixture theses carry the job their sentence derives, as the platform serves it since BE-2', async () => {
  const theses = await source().listTheses()
  const jobs = new Map(theses.map((t) => [t.statement.slice(0, 20), t.job]))
  assert.ok([...jobs.values()].includes('beat'))
  assert.ok([...jobs.values()].includes(null)) // fall-less has no job
  const one = theses.find((t) => t.job === 'beat')!
  assert.equal((await source().getThesis(one.id)).summary.job, 'beat')
})

test('fixture thesis lines are in percent and agree with the run index for the same run (thesis row = Recent runs)', async () => {
  const theses = await source().listTheses()
  let compared = 0
  for (const job of ['beat', 'rise', 'barrier']) {
    const page = await source().listRuns({ job, limit: 100 })
    for (const t of theses.filter((x) => x.job === job && x.testId && x.returnAfterCosts !== null)) {
      const run = page.items.find((i) => i.testId === t.testId)
      if (!run) continue
      assert.equal(percent(t.returnAfterCosts!), percent(run.numbers.returnAfterCosts!), t.statement)
      if (run.numbers.benchmarkReturn !== null && t.benchmarkReturn !== null) assert.equal(percent(t.benchmarkReturn), percent(run.numbers.benchmarkReturn), t.statement)
      compared++
    }
  }
  // Not an empty proof: the fixture world has a single completed run on both lists.
  assert.ok(compared >= 1, `compared ${compared}`)
  // Percent, not a fraction: a whole-year thesis line is several points, not a few hundredths.
  assert.ok(theses.some((t) => t.returnAfterCosts !== null && Math.abs(t.returnAfterCosts) > 1))
})

test('the run index preview states fail as a platform would: 404 before install, upstream, timeout, signed out', async () => {
  for (const [runIndex, code] of [['absent', 'not-found'], ['fail', 'upstream'], ['timeout', 'unavailable'], ['unauthorized', 'unauthenticated']] as const) {
    await assert.rejects(source({ runIndex }).listRuns({ job: 'beat' }), (e: unknown) => e instanceof ModelLabError && e.code === code)
  }
  assert.equal(parseFixtureState('runIndex=absent').runIndex, 'absent')
  assert.equal(parseFixtureState('runIndex=bogus').runIndex, 'served')
  // Served: the home's one read of recent runs.
  const page = await source().listRuns({ job: 'beat', limit: RECENT_RUNS })
  assert.ok(page.items.length <= RECENT_RUNS && page.items.every((i) => i.job === 'beat'))
})

test('the heavy account opens on its largest job and pages 25 at a time to the end', async () => {
  const heavy = source({ scale: 'heavy' })
  const probe = await heavy.listRuns(runsQueryOf(EMPTY_VIEW, 'beat'))
  const job = largestJob(probe.counts.byJob)
  assert.equal(job, 'beat')
  assert.equal(probe.counts.byJob.beat, 212)
  let view = parseRunsView({ job: job! })
  let seen = 0
  let pages = 0
  for (;;) {
    const page = await heavy.listRuns(runsQueryOf(view, job!))
    pages += 1
    seen += page.items.length
    assert.ok(page.items.length <= RUNS_PER_PAGE)
    if (!page.nextCursor) break
    view = nextView(view, page.nextCursor)
    assert.equal(pageNumber(view), pages + 1)
  }
  assert.equal(seen, 212)
  assert.equal(pages, Math.ceil(212 / RUNS_PER_PAGE))
  // Previous from the last page is the page before it.
  assert.equal(pageNumber(previousView(view)!), pages - 1)
})

/* ---------- the pages keep the rules ---------- */

test('the Runs page never offers every run, compares only two runs of one job, and draws only the served kinds as filters', () => {
  const page = read('app/(app)/lab/runs/page.tsx')
  const pick = read('components/model-lab/runs/ComparePick.tsx')
  assert.doesNotMatch(page + pick, /All jobs|All runs|Compare all/i)
  assert.match(pick, /now\.length >= 2 \? now/) // never a third pick
  assert.match(pick, /labHref\.compare\(\{ testId: a\.id \}, \{ testId: b\.id \}\)/)
  assert.match(page, /RUN_FILTER_KINDS\.map/)
  assert.match(page, /lab\.runs\.unpublished/) // the index not installed is a PromptPanel, not a crash
  const home = read('app/(app)/lab/page.tsx')
  // The home reads the run index once, for one job: never once per job or per thesis.
  assert.equal(home.match(/listRuns\(/g)?.length, 1)
})

test('the runs states have their words', () => {
  for (const id of ['lab.runs.unpublished', 'lab.runs.none', 'lab.runs.job-empty', 'lab.runs.filtered'] as const) {
    const copy = stateCopy(id)
    assert.ok(copy.title.split(' ').length <= 6, id)
    assert.ok(copy.primary.split(' ').length <= 3, id)
  }
})

test('the thesis page uses the run index only when its counts account for every run of the thesis (review C7)', () => {
  const item = { testId: 't1' } as RunIndexItem
  const page = (byJob: Record<string, number>, notRecorded = 0, items: readonly RunIndexItem[] = [item]): RunIndexPage => ({
    job: 'beat', items, nextCursor: null, counts: { total: byJob.beat ?? 0, byJob, jobNotRecorded: notRecorded },
  })
  // All runs are of this job: the index, no other job named.
  assert.deepEqual(thesisRunsSource(page({ beat: 2, rise: 0 }), 2), { kind: 'index', others: [] })
  // Runs of another job (after an edit) are named with their count, never dropped.
  assert.deepEqual(thesisRunsSource(page({ beat: 2, rise: 1, barrier: 3 }), 6), { kind: 'index', others: [{ job: 'barrier', count: 3 }, { job: 'rise', count: 1 }] })
  // Runs the index cannot place in a job, counts that disagree with the thesis, no row or no index: the thesis's own list.
  assert.deepEqual(thesisRunsSource(page({ beat: 2 }, 1), 3), { kind: 'thesis' })
  assert.deepEqual(thesisRunsSource(page({ beat: 2 }), 12), { kind: 'thesis' })
  assert.deepEqual(thesisRunsSource(page({ beat: 0 }, 0, []), 0), { kind: 'thesis' })
  assert.deepEqual(thesisRunsSource(null, 4), { kind: 'thesis' })
})

/* ---------- the run strip (round-3 Home, HomePhone and Runs) ---------- */

const points = (over: Partial<RunIndexItem>, value: number | null, reason?: string): RunIndexItem =>
  item({ ...over, numbers: { returnAfterCosts: 1, benchmarkReturn: 1, worstFall: -1, excessPoints: value, excessPointsInterval90: null, unavailable: value === null ? { excessPoints: reason ?? 'test_is_a_set', excessPointsInterval90: reason ?? 'test_is_a_set' } : { excessPointsInterval90: 'not_in_durable_record' } } })
const page = (items: readonly RunIndexItem[], nextCursor: string | null = null): RunIndexPage => ({ job: 'beat', items, nextCursor, counts: { total: items.length, byJob: { beat: items.length, rise: 3 }, jobNotRecorded: 2 } })

test('a job’s measure: points ahead of its one benchmark for Beat, return after costs otherwise, widened to fit every served value', () => {
  const beat = measureFor('beat', ['SPY'], [3.2, -1])
  assert.deepEqual([beat.kind, beat.title, beat.min, beat.max], ['points', 'Points ahead of SPY, after costs', -15, 15])
  assert.deepEqual(beat.ticks, [-15, -10, -5, 0, 5, 10, 15])
  // Two benchmarks in one group: no symbol is named.
  assert.equal(measureFor('beat', ['SPY', 'QQQ'], []).title, 'Points ahead of benchmark, after costs')
  // Widened in a nice step (1, 2, 5 × 10ⁿ), never into more than seven labels.
  assert.deepEqual(measureFor('beat', ['SPY'], [22.4]).ticks, [-30, -20, -10, 0, 10, 20, 30])
  const rise = measureFor('rise', [], [51.1, -14])
  assert.deepEqual([rise.kind, rise.title, rise.min, rise.max], ['return', 'Return after costs', -20, 60])
  assert.deepEqual(rise.ticks, [-20, 0, 20, 40, 60])
  assert.deepEqual(measureFor('rise', [], []).ticks, [-10, 0, 10, 20, 30, 40])
  assert.equal(position(0, beat), 0.5)
  assert.equal(position(99, beat), 1)
  // Units as served: points without %, percent with it, a true minus.
  assert.deepEqual([formatMeasure(11.758, 'points'), formatMeasure(-4.25, 'return'), formatMeasure(-0.01, 'points')], ['+11.8', '−4.3%', '+0.0'])
  assert.deepEqual([tickLabel(-15, 'points'), tickLabel(0, 'points'), tickLabel(10, 'return')], ['−15', '0', '+10%'])
  // finance-backend BENCHMARK_SYMBOLS; a list, cash or an unknown choice names none.
  assert.deepEqual([benchmarkSymbol({ benchmark: 'market' }), benchmarkSymbol({ benchmark: 'big-tech' }), benchmarkSymbol({ benchmark: 'cash' }), benchmarkSymbol(null)], ['SPY', 'QQQ', null, null])
  assert.equal(modelShort('gbm'), 'Boosting')
})

test('a thesis’s strip: runs with a value, oldest first, the newest filled; a set is no mark, never 0; the count only from a whole read', () => {
  const runs = [points({ testId: 'r3', thesisId: 'a', kept: true }, 4), points({ testId: 'r2', thesisId: 'a' }, null), points({ testId: 'x', thesisId: 'b' }, 1), points({ testId: 'r1', thesisId: 'a' }, -2)]
  const whole = thesisRuns(page(runs), 'a', { kind: 'points' })!
  assert.deepEqual(whole.marks.map((m) => [m.testId, m.value, m.latest, m.kept]), [['r1', -2, false, false], ['r3', 4, true, true]])
  assert.equal(whole.count, 3)
  // One page of more: the count is not known, never the page's.
  assert.equal(thesisRuns(page(runs, 'next'), 'a', { kind: 'points' })!.count, null)
  assert.equal(thesisRuns(null, 'a', { kind: 'points' }), null)
  // Every run of every job under the same filters, from any one read.
  assert.equal(totalRuns(page(runs)), 4 + 3 + 2)
})

test('the newest two finished single runs of one thesis make its pair, A the older; the jobs the home reads', () => {
  const runs = [points({ testId: 'b2', thesisId: 'b', variants: 4 }, null), points({ testId: 'a2', thesisId: 'a' }, 3), points({ testId: 'b1', thesisId: 'b' }, 2), points({ testId: 'a1', thesisId: 'a' }, 1)]
  assert.deepEqual(Object.values(latestPair(runs.filter((r) => r.thesisId === 'a'))!).map((r) => r.testId), ['a1', 'a2'])
  // The jobs read: tested ones, in group order, at most four; drafts only and no job are not read.
  const t = (status: 'draft' | 'tested') => ({ thesis: { status } as ThesisSummary })
  assert.deepEqual(jobsToRead([{ job: 'beat', theses: [t('tested')] }, { job: 'rank', theses: [t('draft')] }, { job: null, theses: [t('tested')] }, { job: 'rise', theses: [t('tested')] }]), ['beat', 'rise'])
})

test('each e2e spec names its own fixture world in the preview cookie, fresh the first time', () => {
  assert.equal(fixtureWorldName('account=many;world=home'), 'home')
  assert.equal(fixtureWorldName('account=many'), null)
  assert.equal(fixtureWorldName('world=../x'), null)
  assert.equal(fixtureWorldName(undefined), null)
  assert.notEqual(worldNamed('home'), worldNamed(null))
  assert.equal(worldNamed('home'), worldNamed('home'))
  assert.notEqual(worldNamed('home'), worldNamed('runs'))
})

test('the home\'s job groups and "N more jobs" never hide rows behind a closed <details> on a wide screen (review round 2, N2)', async () => {
  const { readFile } = await import('node:fs/promises')
  const home = await readFile('components/model-lab/home/LabHome.tsx', 'utf8')
  const fold = await readFile('components/model-lab/home/JobFold.tsx', 'utf8')
  // No closed-by-default <details> whose contents only `::details-content` could show from 640 px.
  for (const source of [home, fold]) assert.doesNotMatch(source, /details-content/)
  assert.doesNotMatch(home, /<details open=/)
  // The phone fold hides its contents below 640 px only, and draws its toggle there only.
  assert.match(fold, /!open && 'max-sm:hidden'/)
  assert.match(fold, /className="flex items-center gap-x-3 sm:hidden"/)
  assert.match(home, /<JobFold\n\s+kind="job"/)
  assert.match(home, /<JobFold\n\s+kind="more"/)
})

/* ---------- the chance range on the strip (the thesis line's served 90% range) ---------- */

const beatRuns = (items: readonly RunIndexItem[]): RunIndexPage => ({ job: 'beat', items, nextCursor: null, counts: { total: items.length, byJob: { beat: items.length }, jobNotRecorded: 0 } })

test('the range is drawn only on the latest mark of the line’s own run, in points, and is never derived', () => {
  const runs = beatRuns([points({ testId: 'new', thesisId: 'a' }, 3.9), points({ testId: 'old', thesisId: 'a' }, -0.9)])
  const marks = thesisRuns(runs, 'a', { kind: 'points' })!.marks
  const line = thesis('a', 'beat', { testId: 'new', excessPoints: 3.9, excessPointsInterval90: [-6.7, 13.8] })
  assert.deepEqual(lineBand(line, marks, { kind: 'points' }), [-6.7, 13.8])
  // Another run than the strip's latest, another measure, a draft, or no range served: nothing.
  assert.equal(lineBand({ ...line, testId: 'old' }, marks, { kind: 'points' }), null)
  assert.equal(lineBand(line, marks, { kind: 'return' }), null)
  assert.equal(lineBand({ ...line, status: 'draft' }, marks, { kind: 'points' }), null)
  assert.equal(lineBand({ ...line, excessPointsInterval90: null }, marks, { kind: 'points' }), null)
  assert.equal(lineBand(line, [], { kind: 'points' }), null)
})

test('the "Chance range" key item: with a drawn band, locked by the plan, Being built when nothing serves it, else none', () => {
  const marks = thesisRuns(beatRuns([points({ testId: 'x', thesisId: 'a' }, 2)]), 'a', { kind: 'points' })!.marks
  const row = (over: Partial<ThesisSummary>) => ({ thesis: thesis('a', 'beat', { testId: 'x', excessPoints: 2, ...over }), marks })
  const missing = (reason: string, over: Partial<ThesisSummary> = {}) => row({ excessPointsInterval90: null, unavailable: { excessPointsInterval90: reason }, ...over })
  assert.deepEqual(rangeKey([row({ excessPointsInterval90: [-1, 5] })]), { state: 'drawn' })
  // The plan withholds a range a line has a point for: "Locked · plan", whatever else the rows say.
  assert.deepEqual(rangeKey([missing('test_is_a_set'), missing('pro_plan_required')]), { state: 'locked', reason: 'pro_plan_required' })
  // A plan reason on a line with no point keys nothing.
  assert.deepEqual(rangeKey([missing('pro_plan_required', { excessPoints: null })]), { state: 'none' })
  // Served as missing for a run's own reason: the rows say it; the legend keys no band.
  for (const reason of ['test_is_a_set', 'results_expired', 'too_few_trading_days', 'something_new']) assert.deepEqual(rangeKey([missing(reason)]), { state: 'none' }, reason)
  // Every row serves a range, but none is on its strip's latest mark: nothing to key, and not Being built.
  assert.deepEqual(rangeKey([row({ excessPointsInterval90: [-1, 5], testId: 'older' })]), { state: 'none' })
  // An older platform (absent field) or the run index's own reason on every row: Being built.
  assert.deepEqual(rangeKey([missing('not_served'), missing('not_in_durable_record')]), { state: 'not-served' })
  // No row at all: no strip can draw a range, so no key item, not Being built (ENG-826).
  assert.deepEqual(rangeKey([]), { state: 'none' })
  // A home with only "Go up" theses, its job's runs read: no points row, no key item (ENG-826).
  const riseOnly = [{ job: 'rise' as const, theses: [{ thesis: thesis('r', 'rise', { testId: 'x' }) }] }]
  const riseRead: RunIndexPage = { ...beatRuns([]), job: 'rise', counts: { total: 0, byJob: { rise: 0 }, jobNotRecorded: 0 } }
  assert.deepEqual(rangeRows(riseOnly, () => riseRead), [])
  assert.deepEqual(rangeKey(rangeRows(riseOnly, () => riseRead)), { state: 'none' })
  // A points job whose runs could not be read, or whose only theses are drafts: no row, no key item.
  const beatOnly = [{ job: 'beat' as const, theses: [{ thesis: thesis('a', 'beat', { testId: 'x' }) }] }]
  assert.deepEqual(rangeKey(rangeRows(beatOnly, () => null)), { state: 'none' })
  const draftsOnly = [{ job: 'beat' as const, theses: [{ thesis: thesis('d', 'beat', { status: 'draft' }) }] }]
  assert.deepEqual(rangeKey(rangeRows(draftsOnly, () => beatRuns([]))), { state: 'none' })
  // Only tested theses of the points measure, from the job's read, speak for the key.
  const groups = [{ job: 'beat' as const, theses: [{ thesis: thesis('a', 'beat', { testId: 'x' }) }, { thesis: thesis('d', 'beat', { status: 'draft' }) }] }, { job: 'rise' as const, theses: [{ thesis: thesis('r', 'rise') }] }]
  const rows = rangeRows(groups, (job) => (job === 'beat' ? beatRuns([points({ testId: 'x', thesisId: 'a' }, 2)]) : null))
  assert.deepEqual(rows.map((r) => [r.thesis.id, r.marks.length]), [['a', 1]])
})

test('the Lab home draws a served range on the board account and keeps the scale around it', async () => {
  const s = source({ account: 'board' })
  const theses = await s.listTheses()
  const runs = await s.listRuns({ job: 'beat', limit: 100 })
  const drawn = theses.flatMap((t) => {
    const band = lineBand(t, thesisRuns(runs, t.id, { kind: 'points' })?.marks ?? [], { kind: 'points' })
    return band ? [band] : []
  })
  assert.ok(drawn.length > 0)
  // The group's own scale (groupMeasure) holds every band it draws.
  const beat = thesesByJob(theses, [], catalogue).find((g) => g.job === 'beat')!
  const measure = groupMeasure(beat, runs)
  for (const [lo, hi] of drawn) assert.ok(measure.min <= lo && hi <= measure.max)
  // Free: the plan's reason, never a range.
  const free = await source({ account: 'board', plan: 'free' }).listTheses()
  assert.ok(free.every((t) => t.excessPointsInterval90 === null))
  assert.ok(free.some((t) => t.unavailable?.excessPointsInterval90 === 'pro_plan_required'))
})

test('the capabilities serve the research data’s last day, or why not; Being built only when neither key is sent', async () => {
  const body = (dataset: unknown, unavailable?: unknown) => ({ ...(structuredClone(CAPABILITIES_V1) as Record<string, unknown>), ...(dataset === undefined ? {} : { dataset }), ...(unavailable === undefined ? {} : { unavailable }) })
  const read = (dataset: unknown, unavailable?: unknown) => parseCapabilities(body(dataset, unavailable)).dataset
  // An older platform sends neither key: Being built.
  assert.deepEqual(read(undefined), { state: 'not-served' })
  // Null with its served reason: the reason, in the dashed mark.
  assert.deepEqual(read(null, { dataset: 'dataset_not_published' }), { state: 'missing', reason: 'dataset_not_published' })
  assert.deepEqual(read(null, { dataset: 'dataset_unreadable' }), { state: 'missing', reason: 'dataset_unreadable' })
  // Sent but unreadable, or null without a reason: missing, reason not known; never Being built.
  for (const bad of [null, 'x', { sha256: 'ab', cutoff: 'Nov 11' }, { sha256: 'ab', cutoff: null, unavailable: {} }, { cutoff: '2026-11-11', unavailable: {} }]) assert.deepEqual(read(bad), { state: 'missing', reason: null }, JSON.stringify(bad))
  assert.deepEqual(read({ sha256: 'ab', cutoff: '2026-11-11', unavailable: {} }), { state: 'served', dataset: { sha256: 'ab', cutoff: '2026-11-11', unavailable: {} } })
  assert.deepEqual(read({ sha256: 'ab', cutoff: null, unavailable: { cutoff: 'cutoff_not_recorded' } }), { state: 'served', dataset: { sha256: 'ab', cutoff: null, unavailable: { cutoff: 'cutoff_not_recorded' } } })
  // `sha256` missing while every other field is valid: no dataset.
  assert.equal(readResolvedDataset({ cutoff: '2026-11-11', unavailable: {} }), null)
  assert.deepEqual(readDatasetStamp(undefined, { dataset: 'dataset_not_published' }), { state: 'missing', reason: 'dataset_not_published' })
  // The reasons in the result pages' words: short, factual, in the budget.
  assert.deepEqual([reasonWord('dataset_not_published'), reasonWord('dataset_unreadable'), reasonWord('cutoff_not_recorded')], ['Not reported', 'Not known', 'Not recorded'])
  for (const code of ['dataset_not_published', 'dataset_unreadable']) assert.notEqual(reasonText(code), 'No reason given.')
  // The fixtures serve it as the resolver does, and each state the backend can send.
  const caps = async (universes: FixtureState['universes']) => (await source({ universes }).capabilities()).dataset
  const served = await caps('served')
  assert.ok(served.state === 'served' && /^\d{4}-\d{2}-\d{2}$/.test(served.dataset.cutoff ?? ''))
  assert.deepEqual(await caps('pre-dataset'), { state: 'not-served' })
  const gaps = await caps('dataset-gaps')
  assert.ok(gaps.state === 'served' && gaps.dataset.cutoff === null)
  assert.deepEqual(await caps('dataset-not-published'), { state: 'missing', reason: 'dataset_not_published' })
  assert.deepEqual(await caps('dataset-unreadable'), { state: 'missing', reason: 'dataset_unreadable' })
})

test('a group’s scale holds a served range beyond its runs, and a very wide one in at most seven labels', () => {
  const group = (band: readonly [number, number]) => ({ job: 'beat' as const, theses: [{ thesis: thesis('a', 'beat', { testId: 'x', excessPoints: 3, excessPointsInterval90: band }) }] })
  const runs = beatRuns([points({ testId: 'x', thesisId: 'a' }, 3), points({ testId: 'y', thesisId: 'a' }, -2)])
  // The runs alone fit the board's −15…+15; the range's ends widen it.
  const near = groupMeasure(group([-4, 9]), runs)
  assert.deepEqual([near.min, near.max, near.ticks.length], [-15, 15, 7])
  const beyond = groupMeasure(group([-40, 55]), runs)
  assert.ok(beyond.min <= -40 && beyond.max >= 55)
  assert.ok(beyond.ticks.includes(0) && beyond.ticks.length <= 7, String(beyond.ticks))
  const wide = groupMeasure(group([-250, 400]), runs)
  assert.ok(wide.min <= -250 && wide.max >= 400, `${wide.min} ${wide.max}`)
  assert.ok(wide.ticks.includes(0) && wide.ticks.length <= 7, String(wide.ticks))
  assert.deepEqual(wide.ticks, [-400, -200, 0, 200, 400])
  // Every step is 1, 2 or 5 × 10ⁿ.
  for (const m of [beyond, wide]) assert.match(String(m.ticks[1] - m.ticks[0]), /^[125]0*$/)
  // A range on an older run than the strip's latest is not drawn, so it does not widen the scale.
  assert.deepEqual([groupMeasure({ job: 'beat', theses: [{ thesis: thesis('a', 'beat', { testId: 'y', excessPoints: 3, excessPointsInterval90: [-250, 400] }) }] }, runs).max], [15])
  // Without a read, the lines' values alone.
  assert.equal(groupMeasure(group([-250, 400]), null).max, 15)
})

test('a points group splits by benchmark: one group per benchmark in first-seen order, each line keeping its place in the job\'s list', () => {
  const line = (id: string, benchmark: string) => ({ thesis: { id, sentence: { benchmark } } }) as unknown as { thesis: ThesisSummary }
  const groups = benchmarkGroups([line('a', 'market'), line('b', 'big-tech'), line('c', 'market'), line('d', 'peers')])
  assert.deepEqual(groups.map((g) => [g.key, g.symbol, g.label, g.lines.map((l) => l.rank)]), [
    ['market:SPY', 'SPY', 'SPY', [0, 2]],
    ['big-tech:QQQ', 'QQQ', 'QQQ', [1]],
    ['peers:d', null, 'the rest of my list', [3]],
  ])
  // One benchmark: one group, so the home keeps a single axis.
  assert.equal(benchmarkGroups([line('a', 'market'), line('b', 'market')]).length, 1)
})

test('ENG-956: a thesis against its own ticker, its own list or an unknown choice is alone in its group, its own axis and scale', () => {
  // AAPL and MSFT both read `benchmark: ticker`; neither the thesis line nor the run index serves the symbol.
  const line = (id: string, benchmark: string) => ({ thesis: { id, sentence: { benchmark } } }) as unknown as { thesis: ThesisSummary }
  const groups = benchmarkGroups([line('aapl', 'ticker'), line('spy', 'market'), line('msft', 'ticker'), line('p1', 'peers'), line('p2', 'peers'), line('c1', 'cash'), line('c2', 'cash'), line('u1', 'sector'), line('u2', 'sector')])
  assert.deepEqual(groups.map((g) => [g.key, g.symbol, g.label, g.lines.map((l) => l.rank)]), [
    ['ticker:aapl', null, 'a ticker', [0]],
    ['market:SPY', 'SPY', 'SPY', [1]],
    ['ticker:msft', null, 'a ticker', [2]],
    ['peers:p1', null, 'the rest of my list', [3]],
    ['peers:p2', null, 'the rest of my list', [4]],
    ['cash', null, 'cash', [5, 6]],
    ['sector:u1', null, 'its benchmark', [7]],
    ['sector:u2', null, 'its benchmark', [8]],
  ])
  // Every thesis of the job against a ticker: still split, never one band "a ticker" over both.
  assert.equal(benchmarkGroups([line('aapl', 'ticker'), line('msft', 'ticker')]).length, 2)
  // One ticker thesis alone: one group, one axis, and no symbol is guessed for its title.
  assert.equal(benchmarkGroups([line('aapl', 'ticker')]).length, 1)
  assert.equal(measureFor('beat', [benchmarkSymbol({ benchmark: 'ticker' } as never)], []).title, 'Points ahead of benchmark, after costs')
  // Each band is scaled to its own runs only: MSFT's +60 never widens AAPL's ±15.
  const thesis = (id: string, excessPoints: number) => ({ thesis: { id, status: 'tested', sentence: { benchmark: 'ticker' }, excessPoints, returnAfterCosts: null, unavailable: {} } }) as unknown as { thesis: ThesisSummary }
  const [aapl, msft] = benchmarkGroups([thesis('aapl', 5), thesis('msft', 60)])
  const scale = (g: typeof aapl) => groupMeasure({ job: 'beat', theses: g.lines.map((l) => l.line) }, null)
  assert.deepEqual([scale(aapl).min, scale(aapl).max], [-15, 15])
  assert.ok(scale(msft).max >= 60)
})

/* ---------- ENG-966/967/968: the served benchmark (finance-backend #289) ---------- */

const served = (kind: string, symbol: string | null) => ({ benchmark: { kind, symbol }, unavailable: {} })
/** A thesis line from a backend that serves the benchmark, judged against `kind`/`symbol` with every run on one benchmark unless `mixed`. */
const servedLine = (id: string, kind: string, symbol: string | null, over: Partial<ThesisSummary> = {}): ThesisSummary =>
  thesis(id, 'beat', { sentence: { ...thesis(id, 'beat').sentence, benchmark: kind as never }, benchmark: { kind, symbol }, benchmarksMixed: false, unavailable: {}, ...over })

test('the run index and the thesis line read the served benchmark; absent on an older backend it is not served, never guessed', () => {
  const wire = (patch: Record<string, unknown>) => ({
    job: 'beat', next_cursor: null, counts: { total: 1, by_job: { beat: 1 }, job_not_recorded: 0 },
    items: [{ test_id: 't1', run_id: 'j1', thesis_id: 'th1', thesis_title: 'A', statement: 'A', job: 'beat', universe: { kind: 'one', count: 1 }, at: '2026-12-04T10:00:00+00:00', finished_at: null, status: 'completed', failure_code: null, variants: 1, kept: false, cost: 1, models: ['logit'], horizons: [10], numbers: { return_after_costs: 1, benchmark_return: 1, worst_fall: -1, excess_points: 0, excess_points_interval_90: null, unavailable: { excess_points_interval_90: 'not_in_durable_record' } }, unavailable: {}, ...patch }],
  })
  assert.deepEqual(parseRunIndex(wire({ benchmark: { kind: 'ticker', symbol: 'AAPL' } })).items[0].benchmark, { kind: 'ticker', symbol: 'AAPL' })
  const old = parseRunIndex(wire({})).items[0]
  assert.deepEqual([old.benchmark, old.unavailable.benchmark], [null, 'not_served'])
  const unrecorded = parseRunIndex(wire({ benchmark: null, unavailable: { benchmark: 'not_recorded' } })).items[0]
  assert.deepEqual([unrecorded.benchmark, unrecorded.unavailable.benchmark], [null, 'not_recorded'])
  // A null without its reason, or a shape that does not fit, fails the read.
  assert.throws(() => parseRunIndex(wire({ benchmark: null })))
  assert.throws(() => parseRunIndex(wire({ benchmark: { kind: 'ticker' } })))
  const line = (patch: Record<string, unknown>) => parseThesisSummary({
    id: 'th1', statement: 'A', sentence: { benchmark: 'ticker' }, assets: ['AAPL'], status: 'tested', checks_holding: 0, checks_total: 0, tested_at: null,
    return_after_costs: 1, benchmark_return: 1, sparkline: null, shared_at: null, unavailable: { sparkline: 'not_recorded' }, ...patch,
  })
  const mixed = line({ benchmark: { kind: 'ticker', symbol: 'MSFT' }, benchmarks_mixed: true })
  assert.deepEqual([mixed.benchmark, mixed.benchmarksMixed], [{ kind: 'ticker', symbol: 'MSFT' }, true])
  const older = line({})
  assert.deepEqual([older.benchmark, older.benchmarksMixed, older.unavailable?.benchmark, older.unavailable?.benchmarksMixed], [null, null, 'not_served', 'not_served'])
  const unknown = line({ benchmark: null, benchmarks_mixed: null, unavailable: { sparkline: 'not_recorded', benchmark: 'not_recorded', benchmarks_mixed: 'not_recorded' } })
  assert.deepEqual([unknown.benchmark, unknown.benchmarksMixed], [null, null])
  assert.throws(() => line({ benchmarks_mixed: 'yes' }))
})

test('ENG-956/967: theses share a band only when every run of each used the same served benchmark, kind and symbol together', () => {
  const lines = [
    servedLine('aapl1', 'ticker', 'AAPL'),
    servedLine('spy', 'market', 'SPY'),
    servedLine('aapl2', 'ticker', 'AAPL'),
    servedLine('msft', 'ticker', 'MSFT'),
    servedLine('p1', 'peers', null),
    servedLine('p2', 'peers', null),
    servedLine('mixed', 'ticker', 'AAPL', { benchmarksMixed: true }),
    servedLine('unknown', 'ticker', 'AAPL', { benchmarksMixed: null, unavailable: { benchmarksMixed: 'not_recorded' } }),
  ].map((t) => ({ thesis: t }))
  assert.deepEqual(benchmarkGroups(lines).map((g) => [g.key, g.label, g.lines.map((l) => l.rank)]), [
    // Two theses against AAPL, served: one band, one scale.
    ['ticker:AAPL', 'AAPL', [0, 2]],
    ['market:SPY', 'SPY', [1]],
    ['ticker:MSFT', 'MSFT', [3]],
    // Each list is the thesis's own.
    ['peers:p1', 'the rest of my list', [4]],
    ['peers:p2', 'the rest of my list', [5]],
    // Mixed or not recorded: never on another thesis's scale, even when its latest benchmark matches; without its own run read, none is named.
    ['own:mixed', null, [6]],
    ['own:unknown', null, [7]],
  ])
  // A thesis without runs yet (benchmark null, mixed false) reads its sentence; an older backend too (ENG-956 fallback).
  assert.deepEqual(lineBenchmark(servedLine('new', 'market', null, { benchmark: null, unavailable: { benchmark: 'no_runs' } }), null), { key: 'market:SPY', symbol: 'SPY', label: 'SPY', missing: null, shared: true, runs: null, sure: true })
  assert.equal(lineBenchmark(thesis('old', 'beat', { sentence: { ...thesis('x', 'beat').sentence, benchmark: 'ticker' } }), null).key, 'ticker:old')
})

test('ENG-967: a mixed thesis\'s strip draws only the runs against its own run\'s benchmark; the others are counted off the scale', () => {
  const t = servedLine('t', 'ticker', 'MSFT', { benchmarksMixed: true, testId: 'aapl-new', excessPoints: 5 })
  const runs = beatRuns([
    points({ testId: 'msft-run', thesisId: 't', at: '2026-12-05T00:00:00Z', benchmark: { kind: 'ticker', symbol: 'MSFT' }, unavailable: {} }, 60),
    points({ testId: 'aapl-new', thesisId: 't', at: '2026-12-04T00:00:00Z', ...served('ticker', 'AAPL') }, 5),
    points({ testId: 'aapl-old', thesisId: 't', at: '2026-12-03T00:00:00Z', ...served('ticker', 'AAPL') }, -2),
    points({ testId: 'legacy', thesisId: 't', at: '2026-12-01T00:00:00Z', benchmark: null, unavailable: { benchmark: 'not_recorded' } }, 9),
  ])
  // The line's number is the AAPL run's, so the row is judged against AAPL even though the newest run is against MSFT.
  const b = lineBenchmark(t, runs)
  assert.deepEqual([b.key, b.label, b.shared, b.runs, b.sure], ['own:t', 'AAPL', false, 'ticker:AAPL', true])
  const strip = thesisRuns(runs, 't', { kind: 'points' }, t)!
  assert.deepEqual(strip.marks.map((m) => m.testId), ['aapl-old', 'aapl-new'])
  assert.deepEqual([strip.count, strip.others], [4, 2])
  // Its own run with no recorded benchmark: that run alone, never beside another run not recorded.
  const legacy = beatRuns([
    points({ testId: 'l2', thesisId: 'l', benchmark: null, unavailable: { benchmark: 'not_recorded' } }, 4),
    points({ testId: 'l1', thesisId: 'l', benchmark: null, unavailable: { benchmark: 'not_recorded' } }, 40),
  ])
  const old = servedLine('l', 'market', null, { benchmark: null, benchmarksMixed: null, testId: 'l2', unavailable: { benchmark: 'not_recorded', benchmarksMixed: 'not_recorded' } })
  assert.deepEqual(thesisRuns(legacy, 'l', { kind: 'points' }, old)!.marks.map((m) => m.testId), ['l2'])
  assert.deepEqual([lineBenchmark(old, legacy).label, lineBenchmark(old, legacy).missing], [null, 'Not recorded'])
  // MSFT's +60 never widens the AAPL scale.
  assert.deepEqual([groupMeasure({ job: 'beat', theses: [{ thesis: t }] }, runs).max, groupMeasure({ job: 'beat', theses: [{ thesis: t }] }, runs).title], [15, 'Points ahead of AAPL, after costs'])
  // Its own run not in the read: nothing says what its number is against, so no benchmark is named and no run is drawn.
  const elsewhere = lineBenchmark({ ...t, testId: 'gone' }, runs)
  assert.deepEqual([elsewhere.label, elsewhere.missing, elsewhere.symbol, elsewhere.sure], [null, 'Not known', null, false])
  const blind = thesisRuns(runs, 't', { kind: 'points' }, { ...t, testId: 'gone' })!
  assert.deepEqual([blind.marks.length, blind.others], [0, 4])
  assert.equal(groupMeasure({ job: 'beat', theses: [{ thesis: { ...t, testId: 'gone' } }] }, runs).title, 'Points ahead of benchmark, after costs')
  // Not mixed: every run of the thesis is drawn.
  const one = servedLine('o', 'ticker', 'AAPL', { testId: 'a2' })
  const same = beatRuns([points({ testId: 'a2', thesisId: 'o', ...served('ticker', 'AAPL') }, 1), points({ testId: 'a1', thesisId: 'o', ...served('ticker', 'AAPL') }, 2)])
  assert.deepEqual([thesisRuns(same, 'o', { kind: 'points' }, one)!.marks.length, thesisRuns(same, 'o', { kind: 'points' }, one)!.others], [2, 0])
})

test('ENG-968: a lone thesis names its benchmark, and the group\'s axis says it', () => {
  const lone = servedLine('aapl', 'ticker', 'AAPL', { testId: 'x', excessPoints: 3 })
  const runs = beatRuns([points({ testId: 'x', thesisId: 'aapl', ...served('ticker', 'AAPL') }, 3)])
  assert.equal(benchmarkGroups([{ thesis: lone }], runs).length, 1)
  assert.equal(lineBenchmark(lone, runs).label, 'AAPL')
  assert.equal(groupMeasure({ job: 'beat', theses: [{ thesis: lone }] }, runs).title, 'Points ahead of AAPL, after costs')
  // A list has no symbol: its words, never a guessed one.
  assert.equal(lineBenchmark(servedLine('p', 'peers', null), null).label, 'the rest of my list')
  // An older backend: the sentence's words for a ticker ("a ticker"), as ENG-956 left it.
  assert.equal(lineBenchmark(thesis('t', 'beat', { sentence: { ...thesis('x', 'beat').sentence, benchmark: 'ticker' } }), null).label, 'a ticker')
  const home = read('components/model-lab/home/LabHome.tsx')
  assert.match(home, /benchmark && !banded \? \(\s*<span data-thesis-benchmark="">vs \{benchmark\.label/)
})

test('ENG-966: the Runs page splits one job\'s runs by served benchmark, each part with its own scale', () => {
  const thesisOf = (id: string) => ({ a: servedLine('a', 'market', 'SPY'), b: servedLine('b', 'big-tech', 'QQQ'), m: servedLine('m', 'ticker', 'AAPL', { benchmarksMixed: true }) } as Record<string, ThesisSummary>)[id]
  const parts = runsByBenchmark([
    points({ testId: '1', thesisId: 'a', ...served('market', 'SPY') }, 3),
    points({ testId: '2', thesisId: 'b', ...served('big-tech', 'QQQ') }, 12),
    points({ testId: '3', thesisId: 'm', ...served('ticker', 'AAPL') }, 1),
    points({ testId: '4', thesisId: 'm', ...served('ticker', 'MSFT') }, -4),
    points({ testId: '5', thesisId: 'a', ...served('market', 'SPY') }, -1),
    points({ testId: '6', thesisId: 'm', benchmark: null, unavailable: { benchmark: 'not_recorded' } }, 2),
  ], thesisOf)
  assert.deepEqual(parts.map((p) => [p.key, p.label, p.items.map((i) => i.testId)]), [
    ['market:SPY', 'SPY', ['1', '5']],
    ['big-tech:QQQ', 'QQQ', ['2']],
    ['ticker:AAPL', 'AAPL', ['3']],
    ['ticker:MSFT', 'MSFT', ['4']],
    ['unknown:Not recorded', null, ['6']],
  ])
  // Runs whose benchmark is not known are listed, but on no scale.
  assert.deepEqual(parts.map((p) => p.scaled), [true, true, true, true, false])
  // A run with no benchmark says why, in the reader's words, never "not recorded" for every reason.
  const why = runsByBenchmark([
    points({ testId: 's', thesisId: 'a', benchmark: null, unavailable: { benchmark: 'no_positions_simulated' } }, null, 'no_positions_simulated'),
    points({ testId: 'w', thesisId: 'a', benchmark: null, unavailable: { benchmark: 'several_benchmarks_compared' } }, 1),
    points({ testId: 'o', thesisId: 'a', benchmark: null, unavailable: { benchmark: 'not_served' } }, 1),
  ], () => undefined)
  assert.deepEqual(why.map((p) => [p.missing, p.items.length, p.scaled]), [['No positions', 1, false], ['Not known', 2, false]])
  // The words are the site's (one term per reason, FV-19).
  assert.deepEqual(['not_recorded', 'several_benchmarks_compared', 'no_positions_simulated'].map(reasonWord), [MISSING_REASON.notRecorded, MISSING_REASON.notKnown, 'No positions'])
  // Two lists of a mixed thesis, or of a thesis not read, are two benchmarks; one thesis's own list otherwise.
  assert.deepEqual(runsByBenchmark([points({ testId: 'p1', thesisId: 'z', ...served('peers', null) }, 1), points({ testId: 'p2', thesisId: 'z', ...served('peers', null) }, 1)], () => undefined).map((p) => p.key), ['peers:p1', 'peers:p2'])
  const peers = runsByBenchmark([points({ testId: 'p1', thesisId: 'm', ...served('peers', null) }, 1), points({ testId: 'p2', thesisId: 'm', ...served('peers', null) }, 1)], thesisOf)
  assert.deepEqual(peers.map((p) => p.key), ['peers:p1', 'peers:p2'])
  assert.deepEqual(runsByBenchmark([points({ testId: 'p1', thesisId: 'a', ...served('peers', null) }, 1), points({ testId: 'p2', thesisId: 'a', ...served('peers', null) }, 1)], thesisOf).map((p) => p.key), ['peers:a'])
  // An older backend: the sentence, as the Lab home's bands (ENG-956).
  assert.deepEqual(runsByBenchmark([points({ testId: '1', thesisId: 'x' }, 1), points({ testId: '2', thesisId: 'y' }, 1)], (id) => thesis(id, 'beat')).map((p) => p.key), ['market:SPY'])
  const page = read('app/(app)/lab/runs/page.tsx')
  assert.match(page, /<RunsByBenchmark job=\{job\} items=\{items\}/)
  assert.doesNotMatch(page, /<RunsTable /)
})

test('a choice is added to the address that stands, whatever was chosen since its page was drawn', () => {
  // The Runs page, open without a job in its address, makes its options from the address of the job it opened on.
  const on = (standing: string, chooses: string, to: string, from = '?job=beat', drawn = '') => addedChoice(standing, { chooses, from, to, drawn })
  assert.equal(on('?job=rise', 'kept', '?job=beat&kept=true'), '?job=rise&kept=true', 'the job chosen meanwhile stays')
  assert.equal(on('', 'kept', '?job=beat&kept=true'), '?kept=true&job=beat', 'the job the page opened on is named')
  assert.equal(on('?job=beat&kept=true&q=Apple', 'job', '?job=rise', '?job=beat', '?job=beat'), '?job=rise&kept=true&q=Apple')
  assert.equal(on('?job=beat&kept=true', 'kept', '?job=beat', '?job=beat', '?job=beat'), '?job=beat', 'put back to what was drawn')
  assert.equal(on('?job=rise', 'job', '?job=beat'), '?job=beat', 'put back to the job the page opened on')
  assert.equal(on('?job=beat&universe_kind=one', 'q', '?job=beat&kept=true', '?job=beat&kept=true&q=Apple', '?job=beat&kept=true&q=Apple'), '?job=beat&universe_kind=one', 'a choice taken out meanwhile is not put back')
  const second = '?job=beat&cursor=b&trail=a'
  assert.equal(on(second, 'kept', '?job=beat&kept=false', second, second), '?job=beat&kept=false', 'another filter is back on the first page')
  assert.equal(on(second, 'group', `${second}&group=none`, second, second), `${second}&group=none`)
  assert.equal(on('?job=rise', 'group', `${second}&group=none`, second, second), '?job=rise&group=none', 'the page of another job is not taken along')
})
