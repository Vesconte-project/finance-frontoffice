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
const readModels = load('lib/model-lab/read-models.ts', { './contract': contract, './jobs': jobs })
const theses = load('lib/model-lab/theses.ts', { './case': caseMod, './contract': contract, './jobs': jobs })
const runIndex = load('lib/model-lab/run-index.ts', { './case': caseMod, './contract': contract, './jobs': jobs, './read-models': readModels })
const runsView = load('lib/model-lab/runs-view.ts', { './jobs': jobs, './ia': ia, './read-models': readModels })
const formatDate = load('lib/format-date.ts', {})
const missingValue = load('lib/missing-value.ts', {})
const labHome = load('lib/model-lab/lab-home.ts', { './compare': { jobName: (job) => job }, './jobs': jobs })
const alertsView = load('lib/model-lab/alerts-view.ts', { '../format-date': formatDate })

const common = {
  ...react, 'next/link': Link, 'lucide-react': lucide, '@/lib/utils': { cn }, '@/components/ui/MissingValue': Missing,
  '@/lib/format-date': formatDate, '@/lib/missing-value': missingValue, '@/lib/model-lab/ia': ia, '@/lib/model-lab/runs-view': runsView,
}
const Home = load('components/model-lab/home/LabHome.tsx', {
  ...common,
  '@/components/model-lab/Problem': Leaf,
  '@/components/model-lab/frame/AvailTag': Leaf,
  '@/components/model-lab/frame/FamilyMark': Leaf,
  '@/lib/model-lab/capabilities': { capabilityTag: () => ({ tag: 'Open', reason: '' }) },
  '@/lib/model-lab/lab-home': labHome,
  // FOUNDATION: unserved elements draw Being built (no number inside), and board-element ids are data attributes.
  '@/components/ui/BeingBuilt': { default: Leaf, BeingBuiltCell: Leaf },
  '@/lib/model-lab/board-elements': { boardElement: (id) => ({ 'data-board-element': id }) },
})
const List = load('components/model-lab/ThesisList.tsx', {
  ...common,
  '@/components/ui/PromptPanel': Leaf,
  '@/components/ui/SegmentedControl': Leaf,
  '@/components/ui/Button': { buttonClass: () => '' },
  '@/lib/state-copy': { stateCopy: () => ({}) },
  './Sparkline': Leaf,
})
const SourceCard = load('components/model-lab/alerts/SourceCard.tsx', {
  ...common,
  '@/lib/model-lab/alerts-view': alertsView,
  '../Sparkline': Leaf,
  './AlertsPulse': Leaf,
  './marks': { NeededMark: Leaf, SourceIcon: Leaf },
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
  test_id: TEST, unavailable: { checks: 'not_built' }, shared_at: null, ...over,
})
/** `RunIndexResponse`: `numbers` in percent, from the durable record (`durable_numbers`). */
const runPage = (numbers) => ({
  job: 'beat', next_cursor: null, counts: { total: 1, by_job: { beat: 1 }, job_not_recorded: 0 },
  items: [{
    test_id: TEST, run_id: 'job-1', thesis_id: THESIS, thesis_title: 'Recent winners', statement: 'Recent winners', job: 'beat',
    universe: { kind: 'list', count: 2 }, at: '2026-12-01T10:00:00+00:00', finished_at: '2026-12-01T10:05:00+00:00', status: 'completed',
    failure_code: null, variants: 1, kept: false, cost: 1, numbers, unavailable: {},
  }],
})

const parsedLine = (over) => theses.parseTheses({ theses: [line(over)] })[0]

test('the reader keeps the thesis line in percent, as served: 51.125 is 51.125, not 0.51125', () => {
  const t = parsedLine()
  assert.equal(t.returnAfterCosts, 51.125)
  assert.equal(t.benchmarkReturn, 39.367)
  assert.equal(t.testId, TEST)
  assert.equal(t.job, 'beat')
  assert.equal(JSON.stringify(t.unavailable), JSON.stringify({ checks: 'not_built' }))
  assert.equal(runsView.percent(t.returnAfterCosts), '+51.1%')
})

test('the Lab home thesis row prints the served percent: "+51.1% vs +39.4%", never "+5112.5%"', () => {
  const [group] = labHome.thesesByJob([parsedLine()], [], null)
  const html = render(Home.JobGroupBlock, { group, viewer: {}, held: new Set() })
  const row = text(html.match(/data-latest-run="">([\s\S]*?)<time/)[1])
  assert.equal(row, 'After costs +51.1% vs +39.4%')
  assert.doesNotMatch(html, /5112|3936/)
  // A loss keeps the true minus sign.
  const [loss] = labHome.thesesByJob([parsedLine({ return_after_costs: -4.25, benchmark_return: 0.04 })], [], null)
  assert.match(text(render(Home.JobGroupBlock, { group: loss, viewer: {}, held: new Set() })), /After costs −4\.3% vs \+0\.0%/)
})

test('the thesis list row and the alerts source card print the served percent too', () => {
  const t = parsedLine()
  const row = text(render(List.ThesisRow, { thesis: t }))
  assert.match(row, /After costs \+51\.1% vs \+39\.4%/)
  assert.doesNotMatch(row, /5112|3936/)
  const card = text(render(SourceCard, { source: { key: 'thesis:x', kind: 'thesis', id: THESIS, name: 'Winners', total: 0, unread: 0, lastSevenDays: 0, lastAt: null, thesis: t, panel: null }, days: [], active: false, onToggle: () => {}, quiet: true }))
  assert.match(card, /\+51\.1% vs benchmark \+39\.4%/)
  assert.doesNotMatch(card, /5112|3936/)
})

test('guard: the thesis row and Recent runs print the same figure for the same run', () => {
  // The same settled total, as the two routes serve it: the line from the results, the index from the durable record.
  for (const value of [51.125, -0.74, 0, 7.05, 312.5]) {
    const t = parsedLine({ return_after_costs: value })
    const page = runIndex.parseRunIndex(runPage({ return_after_costs: value, benchmark_return: 39.367, worst_fall: -12.5, unavailable: {} }))
    const [group] = labHome.thesesByJob([t], [], null)
    const home = render(Home.JobGroupBlock, { group, viewer: {}, held: new Set() })
    const recent = render(Home.RecentRuns, { read: { ok: true, data: page }, catalogue: null })
    const runOfRow = home.match(/data-thesis-run="([^"]+)"/)[1]
    const recentRow = recent.match(new RegExp(`data-recent-run="${runOfRow}"[\\s\\S]*?</a>`))
    assert.ok(recentRow, `Recent runs lists the run ${runOfRow}`)
    const rowFigure = text(home.match(/<span class="sr-only">After costs <\/span>([\s\S]*?)<\/span>/)[1])
    const recentFigure = text(recentRow[0]).match(/[+−]\d+\.\d%/)[0]
    assert.equal(rowFigure, recentFigure, `${value}`)
  }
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
