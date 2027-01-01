import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import * as JSXRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

/*
 * Production showed "+5112.5% vs +3936.7%" on a thesis row while Recent runs showed +51.1% for
 * the same run: finance-backend serves the thesis line's returns in PERCENT
 * (`app/model_lab_evidence.py` `summary_performance`, `net_return = total*100`;
 * `docs/model-lab-api.md` "Linha de uma tese") and the rows formatted them as fractions.
 *
 * These tests feed backend-shaped payloads (snake_case, percent, as the backend serves them)
 * through the REAL readers (`theses.ts`, `run-index.ts`) and the REAL row components, and read
 * the printed text. Only presentational leaves with no number in them are stubbed; an
 * unlisted import fails the test.
 */

function load(file, imports) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file, // a `.ts` file has no JSX: `<T>(…)` is a generic function there
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, URLSearchParams, Intl, require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import in ${file}: ${name}`); return imports[name] } }, { filename: file })
  return exports
}

const h = React.createElement
const cn = (...args) => args.flat().filter((a) => typeof a === 'string' && a).join(' ')
const Link = ({ href, children, ...rest }) => h('a', { href, ...rest }, children)
const Icon = () => h('svg')
const lucide = new Proxy({}, { get: () => Icon })
const ChoiceLink = { default: ({ from, ...props }) => h(Link, props) }
const Leaf = ({ children }) => h('span', null, children)
const Missing = ({ reason, subject }) => h('span', { 'data-missing': subject }, reason)
const styles = new Proxy({}, { get: (_, key) => String(key) })
const render = (type, props) => renderToStaticMarkup(h(type, props))
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const react = { react: React, 'react/jsx-runtime': JSXRuntime }
const contract = load('lib/model-lab/contract.ts', {})
const caseMod = load('lib/model-lab/case.ts', {})
const jobs = load('lib/model-lab/jobs.ts', {})
const ia = load('lib/model-lab/ia.ts', {})
const formatDate = load('lib/format-date.ts', {})
const runSearch = load('lib/model-lab/run-search.ts', { '../format-date': formatDate })
const readModels = load('lib/model-lab/read-models.ts', { './contract': contract, './jobs': jobs, './run-search': runSearch })
const missingValue = load('lib/missing-value.ts', {})
const testPeriods = load('lib/model-lab/test-periods.ts', { '../missing-value': missingValue })
const runIndex = load('lib/model-lab/run-index.ts', { './case': caseMod, './contract': contract, './jobs': jobs, './read-models': readModels, './test-periods': testPeriods })
const theses = load('lib/model-lab/theses.ts', { './case': caseMod, './contract': contract, './jobs': jobs, './run-index': runIndex })
// Only its words for a missing figure are read here, so its readers of test results are left out.
const results = load('lib/model-lab/results.ts', { './contract': contract, './calendar-days': {}, './check-summary': {}, './counted-days': {}, '../missing-value': missingValue, './jobs': jobs, './result-blocks': {}, './run-context': {}, './test-periods': testPeriods })
const runsView = load('lib/model-lab/runs-view.ts', { './jobs': jobs, './ia': ia, './results': results, './read-models': readModels, './run-search': runSearch, './test-periods': testPeriods })
const thesisSentence = load('lib/model-lab/thesis-sentence.ts', {})
const labHome = load('lib/model-lab/lab-home.ts', { './compare': { jobName: (job) => job }, './jobs': jobs, './thesis-sentence': thesisSentence })
const alertsView = load('lib/model-lab/alerts-view.ts', { '../format-date': formatDate })
const frame = load('lib/model-lab/frame.ts', {})
const runStrip = load('lib/model-lab/run-strip.ts', { './run-index': runIndex, './runs-view': runsView, './thesis-sentence': thesisSentence })
const boardElements = { boardElement: (id) => ({ 'data-board-element': id }) }

const common = {
  ...react, 'next/link': Link, '@/components/ui/ChoiceLink': ChoiceLink, 'lucide-react': lucide, '@/lib/utils': { cn }, '@/components/ui/MissingValue': Missing,
  '@/lib/format-date': formatDate, '@/lib/missing-value': missingValue, '@/lib/model-lab/ia': ia, '@/lib/model-lab/runs-view': runsView,
}
// The real run strip and its numbers (the strip draws no text; its value cell does).
const Strip = load('components/model-lab/home/RunStrip.tsx', { ...common, '@/lib/model-lab/board-elements': boardElements, '@/lib/model-lab/run-strip': runStrip })
// The real phone fold (a client component; on the server it renders its default state).
const Fold = load('components/model-lab/home/JobFold.tsx', { ...common })
const Home = load('components/model-lab/home/LabHome.tsx', {
  ...common,
  '@/components/model-lab/home/JobFold': Fold,
  '@/components/model-lab/Problem': Leaf,
  '@/components/model-lab/frame/AvailTag': Leaf,
  '@/components/model-lab/frame/FamilyMark': Leaf,
  '@/components/ui/PromptPanel': Leaf,
  '@/components/ui/Button': { buttonClass: () => '' },
  '@/components/model-lab/home/RunStrip': Strip,
  // The price stamp holds a date, not a run's number; the key's reason words are the result pages'.
  '@/components/model-lab/frame/PricesStamp': { default: Leaf },
  '@/lib/model-lab/results': { reasonWord: (reason) => reason, reasonText: () => '' },
  '@/lib/model-lab/capabilities': { capabilityTag: () => ({ tag: 'Open', reason: '' }) },
  '@/lib/model-lab/frame': frame,
  '@/lib/model-lab/lab-home': labHome,
  '@/lib/model-lab/run-index': runIndex,
  '@/lib/model-lab/run-strip': runStrip,
  '@/lib/model-lab/thesis-sentence': thesisSentence,
  '@/lib/state-copy': { stateCopy: () => ({}) },
  // FOUNDATION: unserved elements draw Being built (no number inside), and board-element ids are data attributes.
  '@/components/ui/BeingBuilt': { default: Leaf, BeingBuiltCell: Leaf, BeingBuiltBadge: Leaf },
  '@/lib/model-lab/board-elements': boardElements,
})
const List = load('components/model-lab/ThesisList.tsx', {
  ...common,
  '@/components/ui/PromptPanel': Leaf,
  '@/components/ui/SegmentedControl': Leaf,
  '@/components/ui/Button': { buttonClass: () => '' },
  '@/lib/state-copy': { stateCopy: () => ({}) },
  './Sparkline': Leaf,
})
const Runs = load('components/model-lab/thesis/RunsBlock.tsx', {
  ...common,
  '@/components/ui/StatePrompt': Leaf,
  '@/components/ui/Button': { buttonClass: () => '' },
  '../PhoneFold': { PhoneMoreList: Leaf },
  '@/lib/model-lab/phone-fold': { PHONE_OPEN_RUNS: 3, phoneFoldAttr: () => ({}), phoneFoldCount: () => 0 },
  '@/lib/model-lab/test-periods': testPeriods,
}).default
// The other places that draw a row of the run index: its list, the run page's rail and the compare picker, with the real missing mark.
const rowImports = {
  ...common,
  '@/components/ui/MissingValue': load('components/ui/MissingValue.tsx', { ...react, '@/lib/missing-value': missingValue, '@/lib/utils': { cn }, './MissingValue.module.css': styles }),
  '@/components/ui/BeingBuilt': { default: Leaf, BeingBuiltCell: Leaf, BeingBuiltHead: Leaf },
  '@/lib/model-lab/board-elements': boardElements,
  '@/lib/model-lab/results-view': load('lib/model-lab/results-view.ts', { '../format-date': formatDate, './params': {}, './results': { reasonWord: (reason) => reason, reasonText: () => '' }, './run-index': runIndex, './runs-view': runsView, './test-periods': testPeriods }),
  './marks': { KeptRing: Leaf, toneClass: () => '' },
}
const RunRail = load('components/model-lab/results/RunRail.tsx', rowImports).default
const { PickRow } = load('components/model-lab/results/PickRow.tsx', rowImports)
const RunsTable = load('components/model-lab/runs/RunsTable.tsx', {
  ...rowImports,
  '@/components/model-lab/frame/FamilyMark': Leaf,
  '@/components/model-lab/home/RunStrip': Strip,
  '@/components/ui/DataTable': { TableBase: Leaf, TableShell: Leaf },
  '@/lib/model-lab/frame': frame,
  '@/lib/model-lab/phone-fold': { phoneFoldAttr: () => ({}) },
  '@/lib/model-lab/run-index': runIndex,
  '@/lib/model-lab/run-strip': runStrip,
  './ComparePick': { PickBox: Leaf },
}).default
const SourceCard = load('components/model-lab/alerts/SourceCard.tsx', {
  ...common,
  '@/lib/model-lab/alerts-view': alertsView,
  '../Sparkline': Leaf,
  './AlertsPulse': Leaf,
  './marks': { SourceIcon: Leaf },
  './alerts.module.css': styles,
}).default

/* ---------- payloads exactly as finance-backend serves them ---------- */

const TEST = '0f3c1a2b-0000-4000-8000-000000000001'
const THESIS = 'f4d8f08f-2d1a-461f-82c1-a60642b1a5ed'
const SENTENCE = { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] }

/** `_summary` + `summary_performance`: percent, as `variant['net_return']` and `benchmark_total_return*100`. */
const line = (over = {}) => ({
  id: THESIS, statement: 'Recent winners outperform the market over two weeks', sentence: SENTENCE, job: 'beat',
  assets: ['AAPL', 'MSFT'], status: 'tested', checks_holding: 0, checks_total: 0, tested_at: '2026-12-01T10:00:00+00:00',
  return_after_costs: 51.125, benchmark_return: 39.367, sparkline: { thesis: [1, 1.2, 1.51125], benchmark: [1, 1.1, 1.39367] },
  // BE-38 (finance-backend 419741c `ThesisLine`): points ahead after costs, the 90% range (Pro and up;
  // Free gets null with `internal_plan_required`), and the model and horizon of the accepted variant.
  excess_points: 11.758, excess_points_interval_90: [-2.4, 25.1], models: ['logit'], horizons: [10], benchmark: { kind: 'market', symbol: 'SPY' }, benchmarks_mixed: false,
  test_id: TEST, unavailable: { checks: 'not_built' }, shared_at: null, ...over,
})
/** `RunIndexResponse`: `numbers` in percent and points, from the durable record (`durable_numbers`); the range is never in it. */
const runPage = (numbers, job = 'beat') => ({
  job, next_cursor: null, counts: { total: 1, by_job: { [job]: 1 }, job_not_recorded: 0 },
  items: [{
    test_id: TEST, run_id: 'job-1', thesis_id: THESIS, thesis_title: 'Recent winners', statement: 'Recent winners', job,
    universe: { kind: 'list', count: 2 }, at: '2026-12-01T10:00:00+00:00', finished_at: '2026-12-01T10:05:00+00:00', status: 'completed',
    failure_code: null, variants: 1, kept: false, cost: 1, models: ['logit'], horizons: [10], benchmark: { kind: 'market', symbol: 'SPY' },
    numbers: { excess_points_interval_90: null, ...numbers, unavailable: { excess_points_interval_90: 'not_in_durable_record', ...numbers.unavailable } }, unavailable: {},
  }],
})
const ok = (data) => ({ ok: true, data })
/** The home's props for one job group and its read of the run index. */
const groupProps = (group, page) => ({ group, viewer: {}, held: new Set(), read: page ? ok(page) : null, open: true })

const parsedLine = (over) => theses.parseTheses({ theses: [line(over)] })[0]

test('the reader keeps the thesis line in percent, as served: 51.125 is 51.125, not 0.51125', () => {
  const t = parsedLine()
  assert.equal(t.returnAfterCosts, 51.125)
  assert.equal(t.benchmarkReturn, 39.367)
  assert.equal(t.testId, TEST)
  assert.equal(t.job, 'beat')
  assert.equal(JSON.stringify(t.unavailable), JSON.stringify({ checks: 'not_built' }))
  assert.equal(t.excessPoints, 11.758)
  assert.equal(runsView.percent(t.returnAfterCosts), '+51.1%')
})

test('the reader keeps BE-38 points as served; a line from before BE-38 marks them not served, never 0', () => {
  const t = parsedLine()
  assert.equal(t.excessPoints, 11.758)
  assert.deepEqual([...t.excessPointsInterval90], [-2.4, 25.1])
  assert.deepEqual([[...t.models], [...t.horizons]], [['logit'], [10]])
  const free = parsedLine({ excess_points_interval_90: null, unavailable: { checks: 'not_built', excess_points_interval_90: 'internal_plan_required' } })
  assert.equal(free.excessPointsInterval90, null)
  assert.equal(free.unavailable.excessPointsInterval90, 'internal_plan_required')
  const older = { ...line() }
  for (const key of ['excess_points', 'excess_points_interval_90', 'models', 'horizons']) delete older[key]
  const [before] = theses.parseTheses({ theses: [older] })
  assert.equal(before.excessPoints, null)
  assert.equal(before.unavailable.excessPoints, 'not_served')
})

test('the Lab home thesis row prints its job’s measure as served: points for Beat (+11.8), percent for Go up (+51.1%), never "+5112.5%"', () => {
  const page = runIndex.parseRunIndex(runPage({ return_after_costs: 51.125, benchmark_return: 39.367, worst_fall: -12.5, excess_points: 11.758 }))
  const [group] = labHome.thesesByJob([parsedLine()], [], null)
  const html = render(Home.JobGroupBlock, groupProps(group, page))
  const latest = (h) => text(h.match(/data-latest-run="">([\s\S]*?)<time/)[1])
  // The number with its unit, then what SPY itself returned over the run (the figure the points are counted from).
  assert.equal(latest(html), 'Latest, Points ahead of SPY, after costs: +11.8 pts vs SPY , which returned +39.4%')
  assert.match(text(html), /Points ahead of SPY, after costs/)
  assert.match(text(html), /vs SPY/)
  assert.doesNotMatch(html, /5112|3936|1175/)
  // Its strip has the run as one mark.
  assert.match(html, /data-strip-marks="1"/)
  // Go up reads the return after costs, in percent; a loss keeps the true minus sign.
  const rise = (over) => parsedLine({ job: 'rise', sentence: { ...SENTENCE, does: 'rise' }, ...over })
  const risePage = runIndex.parseRunIndex(runPage({ return_after_costs: 51.125, benchmark_return: 39.367, worst_fall: -12.5, excess_points: 11.758 }, 'rise'))
  const [up] = labHome.thesesByJob([rise()], [], null)
  assert.equal(latest(render(Home.JobGroupBlock, groupProps(up, risePage))), 'Latest, Return after costs: +51.1%')
  const [loss] = labHome.thesesByJob([rise({ return_after_costs: -4.25, benchmark_return: 0.04 })], [], null)
  assert.match(text(render(Home.JobGroupBlock, groupProps(loss, risePage))), /Return after costs: −4\.3%/)
})

test('the thesis list row and the alerts source card print the served percent too', () => {
  const t = parsedLine()
  const row = text(render(List.ThesisRow, { thesis: t }))
  assert.match(row, /After costs \+51\.1% vs \+39\.4%/)
  assert.doesNotMatch(row, /5112|3936/)
  const card = text(render(SourceCard, { source: { key: 'thesis:x', kind: 'thesis', id: THESIS, name: 'Winners', total: 0, unread: 0, lastAt: null, thesis: t }, days: [], active: false, onToggle: () => {}, quiet: true }))
  assert.match(card, /\+51\.1% vs benchmark \+39\.4%/)
  assert.doesNotMatch(card, /5112|3936/)
})

test('guard: the thesis row and Recent runs print the same figure for the same run, in each job’s measure', () => {
  // The same settled totals, as the two routes serve them: the line from the results, the index from the durable record.
  for (const [job, does] of [['beat', 'outperform'], ['rise', 'rise']]) {
    for (const value of [51.125, -0.74, 0, 7.05, 312.5]) {
      const points = Math.round((value - 39.367) * 1000) / 1000
      const t = parsedLine({ job, sentence: { ...SENTENCE, does }, return_after_costs: value, excess_points: points })
      const page = runIndex.parseRunIndex(runPage({ return_after_costs: value, benchmark_return: 39.367, worst_fall: -12.5, excess_points: points }, job))
      const [group] = labHome.thesesByJob([t], [], null)
      const home = render(Home.JobGroupBlock, groupProps(group, page))
      const measures = new Map([[job, Home.groupMeasure(group, ok(page))]])
      const recent = render(Home.RecentRuns, { reads: [{ job, read: ok(page) }], catalogue: null, measures, families: new Map(), held: new Set(), total: 1 })
      const runOfRow = home.match(/data-thesis-run="([^"]+)"/)[1]
      const recentRow = recent.match(new RegExp(`data-recent-run="${runOfRow}"[\\s\\S]*?</a>`))
      assert.ok(recentRow, `Recent runs lists the run ${runOfRow}`)
      const figure = /[+−]\d+\.\d%?/
      const rowFigure = text(home.match(/data-return="">([\s\S]*?)<\/span><\/span>/)[1]).match(figure)[0]
      const recentFigure = text(recentRow[0]).match(figure)[0]
      assert.equal(rowFigure, recentFigure, `${job} ${value}`)
    }
  }
})

/** The run index with one run that has no numbers: a set's say `test_is_a_set`, whatever its state. */
const withoutNumbers = (over) => {
  const reason = over.variants > 1 ? 'test_is_a_set' : 'not_completed'
  const page = runPage({ return_after_costs: null, benchmark_return: null, worst_fall: null, excess_points: null, excess_points_interval_90: null, unavailable: { return_after_costs: reason, benchmark_return: reason, worst_fall: reason, excess_points: reason, excess_points_interval_90: reason } })
  Object.assign(page.items[0], over)
  return runIndex.parseRunIndex(page)
}
const LATE = { status: 'failed', failure_code: 'timeout', failure_reason: null, unavailable: { failure_reason: 'not_a_training_failure' } }

test('a failed run says why in the list of runs, on a run page’s rail and in the compare picker, single or a set', () => {
  const measure = runStrip.measureFor('beat', [], [])
  const places = {
    list: (item) => render(RunsTable, { groups: [{ thesisId: THESIS, title: 'Recent winners', runs: [item] }], facts: new Map(), caption: 'Runs', measure }),
    rail: (item) => render(RunRail, { items: [item], currentId: 'another', jobName: null, thesisId: THESIS }),
    picker: (item) => render(PickRow, { item, aId: 'another', bId: null, hrefA: '#a', hrefB: '#b' }),
  }
  for (const [place, draw] of Object.entries(places)) {
    const said = (over) => draw(withoutNumbers(over).items[0]).match(/aria-label="Points ahead[^":]*: ([^"]*)"/)?.[1]
    assert.equal(said(LATE), 'Failed. The time limit was reached before the work was done.', place)
    assert.equal(said({ ...LATE, variants: 3 }), 'Failed. The time limit was reached before the work was done.', `${place}, a set`)
    assert.equal(said({ ...LATE, failure_code: 'a_newer_code' }), 'Failed. The reason was not recorded.', `${place}, a new code`)
    // Any other run keeps its number's own reason.
    for (const over of [{ status: 'cancelled' }, { status: 'completed', variants: 3 }]) assert.doesNotMatch(draw(withoutNumbers(over).items[0]), /: Failed|time limit|not recorded/, `${place}, ${over.status}`)
  }
})

test('a run without results opens on its own page, where it says why; one with results opens by its test', () => {
  const page = (over) => withoutNumbers({ run_id: 'the-run', ...over })
  const links = (index) => [
    render(RunRail, { items: index.items, currentId: 'another', jobName: null, thesisId: THESIS }).match(/<a href="([^"]*)"[^>]*data-rail-run/)[1],
    render(Home.RecentRuns, { reads: [{ job: 'beat', read: ok(index) }], catalogue: null, measures: new Map(), families: new Map(), held: new Set(), total: 1 }).match(/<a href="([^"]*)"[^>]*data-recent-run/)[1],
  ]
  for (const status of ['failed', 'cancelled', 'running']) assert.deepEqual(links(page({ status })), ['/lab/runs/the-run', '/lab/runs/the-run'], status)
  for (const status of ['completed', 'expired']) assert.deepEqual(links(page({ status, variants: 3 })), [`/lab/runs/${TEST}`, `/lab/runs/${TEST}`], status)
  // Its job purged, only the test is left.
  assert.deepEqual(links(page({ status: 'failed', run_id: null })), [`/lab/runs/${TEST}`, `/lab/runs/${TEST}`])
})

test('a failed run says why on the home and on its thesis, never its code and never "has not finished"', () => {
  // The run index carries the code and the reason (`failure_code`, `failure_reason`); a failed set too, whose numbers say `test_is_a_set`.
  const drawn = (over) => render(Home.RecentRuns, { reads: [{ job: 'beat', read: ok(withoutNumbers({ status: 'failed', ...over })) }], catalogue: null, measures: new Map(), families: new Map(), held: new Set(), total: 1 })
  // What a reader sees: neither a tip (its words are in no text) nor the words for assistive technology alone.
  const recent = (over) => text(drawn(over).replace(/<span class="sr-only">[^<]*<\/span>/g, ''))
  const late = LATE
  assert.match(recent(late), /The time limit was reached before the work was done\. Failed$/)
  assert.match(recent({ ...late, variants: 3 }), /The time limit was reached before the work was done\. Failed$/)
  assert.match(recent({ failure_code: 'training_failed', failure_reason: 'machine_ran_out' }), /The server ran out of room before the work was done\./)
  assert.match(recent({ failure_code: 'a_newer_code' }), /The reason was not recorded\. Failed$/)
  // Said once: not again to assistive technology, nor in a tip.
  assert.equal(drawn(late).match(/The time limit was reached/g).length, 1)
  // A run still going is not a failed one.
  assert.match(recent({ status: 'running' }), /Not finished$/)
  assert.doesNotMatch(drawn({ status: 'running' }), /data-failed-why|Failed/)
  // `tests[]` of a thesis carries the code alone.
  const listed = (over) => render(Runs, { thesisId: THESIS, unit: { one: 'coin', many: 'coins' }, tests: [{ id: TEST, kind: 'single', at: '2026-12-01T10:00:00+00:00', variants: 1, cost: 1, status: 'failed', ...over }] })
  assert.match(text(listed({ failureCode: 'timeout' })), /Failed · Dec 1(, 2026)? The time limit was reached before the work was done\./)
  assert.match(text(listed({ failureCode: 'training_failed' })), /It failed during its main calculation\. (?!The reason)/)
  assert.match(text(listed({ failureCode: null })), /The reason was not recorded\./)
  for (const quiet of [{}, { status: 'completed', failureCode: null }, { status: 'cancelled', failureCode: null }]) assert.doesNotMatch(listed(quiet), /data-failed-why/)
  assert.doesNotMatch(recent(late) + recent({ failure_code: 'a_newer_code' }) + listed({ failureCode: 'timeout' }), /has not finished|a_newer_code|not_completed/)
})

test('the reader rejects a malformed theses payload instead of drawing it', () => {
  const refuses = (body) => assert.throws(() => theses.parseTheses(body), (e) => e instanceof contract.ModelLabError && e.code === 'upstream')
  refuses(null)
  refuses({})
  refuses({ theses: {} })
  refuses({ theses: [null] })
  refuses({ theses: [line({ return_after_costs: '51.1' })] })
  refuses({ theses: [line({ benchmark_return: Number.NaN })] })
  refuses({ theses: [line({ status: 'live' })] })
  refuses({ theses: [line({ assets: 'AAPL' })] })
  refuses({ theses: [line({ checks_holding: -1 })] })
  refuses({ theses: [line({ tested_at: 'yesterday' })] })
  refuses({ theses: [line({ sparkline: { thesis: [1, '2'], benchmark: [] } })] })
  refuses({ theses: [line({ unavailable: undefined })] })
  refuses({ theses: [line({ sentence: 'momentum' })] })
  // A null number must say why (finance-backend `summary_unavailable` always does).
  refuses({ theses: [line({ return_after_costs: null })] })
  refuses({ theses: [line({ sparkline: null })] })
  // With its reason, a null is read and stays null.
  const set = parsedLine({ return_after_costs: null, benchmark_return: null, sparkline: null, unavailable: { checks: 'not_built', return_after_costs: 'test_is_a_set', benchmark_return: 'test_is_a_set', sparkline: 'test_is_a_set' } })
  assert.equal(set.returnAfterCosts, null)
  assert.equal(set.unavailable.returnAfterCosts, 'test_is_a_set')
})
