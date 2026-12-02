import { ModelLabError, type Note, type TestSummary, type ThesisDetail, type ThesisEvidence, type Version } from '../contract'
import { daysAgoIso } from './world'
import { fixtureId } from './random'

/*
 * Detail and evidence variants of one thesis for design review (thesis and results
 * unit). They change only what the thesis page reads, never the list on /models:
 * - `full`: the thesis as the fixtures build it;
 * - `new`: no run listed yet, no notes, one version, so its evidence reads `untested`,
 *   and nothing calculated yet, so an admin at Full reads no lineage;
 * - `busy`: a long statement, 18 stocks, 12 tests in every status (two with no recorded
 *   cost), 8 notes, 5 versions and a year of monthly re-tests;
 * - `failing`: the evidence read fails, so its block shows its inline error.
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
    return { ...detail, tests: [], notes: [], versions: detail.versions.slice(0, 1).map((v) => ({ ...v, current: true })), lineage: null }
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

/** The evidence for a scenario. `failing` is thrown by the source before it gets here. */
export function thesisEvidenceVariant(scenario: ThesisDetailScenario, evidence: ThesisEvidence): ThesisEvidence {
  if (scenario === 'failing') throw new ModelLabError('upstream')
  if (scenario === 'busy' && evidence.coverage) {
    return { ...evidence, coverage: { used: BUSY_ASSETS.length - evidence.coverage.left.length, total: BUSY_ASSETS.length, left: evidence.coverage.left.length ? ['BRK.B', 'ADBE'] : [] } }
  }
  return evidence
}
