import { ModelLabError, type Contribution, type Note, type TestSummary, type ThesisDetail, type ThesisEvidence, type Version } from '../contract'
import { daysAgoIso } from './world'
import { fixtureId, rng, round } from './random'

/*
 * Detail and evidence variants of one thesis for design review (thesis and results
 * unit). They change only what the thesis page reads, never the list on /models:
 * - `full`: the thesis as the fixtures build it;
 * - `new`: tested once, nothing since: no tests listed, no notes, one version, one re-test;
 * - `busy`: a long statement, 18 stocks, 12 tests in every status (two with no recorded
 *   cost), 8 notes, 5 versions and a year of monthly re-tests;
 * - `failing`: the evidence read fails, so its tabs show their inline error.
 */
export type ThesisDetailScenario = 'full' | 'new' | 'busy' | 'failing'

const BUSY_STATEMENT = 'Large, profitable companies with strong balance sheets and rising free cash flow keep beating the market over the following quarter, also when rates are rising'
const BUSY_ASSETS = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'BRK.B', 'JPM', 'V', 'MA', 'UNH', 'LLY', 'COST', 'HD', 'PG', 'AVGO', 'ORCL', 'ADBE'] as const

function busyTests(id: string): TestSummary[] {
  const rows: [TestSummary['kind'], number, number | null, TestSummary['status'], number][] = [
    ['set', 27, 8.6, 'running', 0],
    ['single', 1, 2.4, 'completed', 3],
    ['reuse', 9, 1.2, 'completed', 9],
    ['set', 12, 6.1, 'failed', 16],
    ['single', 1, 2.4, 'cancelled', 23],
    ['set', 18, 7.4, 'completed', 31],
    ['single', 1, null, 'completed', 44],
    ['reuse', 4, 0.8, 'completed', 52],
    ['set', 6, 3.9, 'completed', 67],
    ['single', 1, 2.4, 'failed', 88],
    ['set', 9, null, 'expired', 140],
    ['single', 1, 2.4, 'expired', 190],
  ]
  return rows.map(([kind, variants, cost, status, days], i) => ({ id: fixtureId(`busy-test:${id}:${i}`), kind, at: daysAgoIso(days), variants, cost, status }))
}

function busyNotes(id: string): Note[] {
  const texts = [
    'Holding off on adding banks until the recent-months check holds again.',
    'Costs check moved after the cost assumption went from 5 to 8 bps. Keep 8.',
    'Asked myself whether the simple rule explains it. It does not, by about 2 points.',
    'Added ORCL and ADBE. Two more stocks, same rule.',
    'Read the Q3 reports for the three largest weights. Nothing changes the idea.',
    'First full year of re-tests. The periods check has held every month.',
    'Wrote this down so I remember: I will not trade on one good month.',
    'Started after reading about quality factors in rising-rate years.',
  ]
  return texts.map((text, i) => ({ id: fixtureId(`busy-note:${id}:${i}`), at: daysAgoIso(6 + i * 41), text, checksHolding: [3, 3, 4, 3, 2, 3, 2, 1][i] }))
}

function busyVersions(id: string): Version[] {
  const summaries = ['First version', 'Horizon changed from 10 to 60 days.', 'Five stocks added.', 'Cost assumption raised to 8 bps.', 'Two stocks added; benchmark unchanged.']
  return summaries.map((summary, i) => ({ id: fixtureId(`busy-version:${id}:${i}`), label: `v${i + 1}`, at: daysAgoIso(330 - i * 78), summary, current: i === summaries.length - 1 }))
}

export function thesisDetailVariant(scenario: ThesisDetailScenario, detail: ThesisDetail): ThesisDetail {
  const id = detail.summary.id
  if (scenario === 'new') {
    return { ...detail, tests: [], notes: [], versions: detail.versions.slice(0, 1).map((v) => ({ ...v, current: true })) }
  }
  if (scenario === 'busy') {
    return {
      ...detail,
      summary: { ...detail.summary, statement: BUSY_STATEMENT, assets: BUSY_ASSETS },
      tests: busyTests(id),
      notes: busyNotes(id),
      versions: busyVersions(id),
    }
  }
  return detail
}

function busyContributions(seed: number): Contribution[] {
  const r = rng(seed)
  const rows = BUSY_ASSETS.map((ticker) => ({ ticker, share: 0.2 + r() * r(), hitRate: round(0.44 + r() * 0.16, 3), signals: 12 + Math.floor(r() * 40) }))
  const total = rows.reduce((a, x) => a + x.share, 0)
  return rows.map((x) => ({ ...x, share: x.share / total })).sort((a, z) => z.share - a.share)
}

const MONTHS = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Now']

export function thesisEvidenceVariant(scenario: ThesisDetailScenario, evidence: ThesisEvidence): ThesisEvidence {
  if (scenario === 'failing') throw new ModelLabError('upstream')
  const holding = evidence.change.currentHolding
  if (scenario === 'new') {
    return { ...evidence, change: { ...evidence.change, previousHolding: holding, movedCheck: null }, history: [{ label: 'Now', holding }], fading: false }
  }
  if (scenario === 'busy') {
    const r = rng(77)
    const history = MONTHS.map((label, i) => ({ label, holding: i === MONTHS.length - 1 ? holding : Math.max(0, Math.min(5, holding + Math.round((r() - 0.5) * 2.4))) }))
    return {
      ...evidence,
      coverage: { used: BUSY_ASSETS.length - evidence.coverage.left.length, total: BUSY_ASSETS.length, left: evidence.coverage.left.length ? ['BRK.B', 'ADBE'] : [] },
      contributions: busyContributions(91),
      history,
    }
  }
  return evidence
}
