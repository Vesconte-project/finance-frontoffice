import { ModelLabError, type TestSummary, type ThesisDetail, type ThesisEvidence, type Version } from '../contract'
import { daysAgoIso } from './world'
import { fixtureId } from './random'

/*
 * Detail and evidence variants of one thesis for design review (thesis and results
 * unit). They change only what the thesis page reads, never the list on /models:
 * - `full`: the thesis as the fixtures build it;
 * - `new`: no run listed yet and one version, so its evidence reads `untested`;
 * - `busy`: a long statement, 18 stocks, 12 tests in every status (two with no recorded
 *   cost) and 5 versions;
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

function busyVersions(id: string): Version[] {
  const summaries = ['First version', 'Horizon changed from 10 to 60 days.', 'Five stocks added.', 'Cost assumption raised to 8 bps.', 'Two stocks added; benchmark unchanged.']
  return summaries.map((summary, i) => ({ id: fixtureId(`busy-version:${id}:${i}`), label: `v${i + 1}`, at: daysAgoIso(330 - i * 78), summary, current: i === summaries.length - 1 }))
}

export function thesisDetailVariant(scenario: ThesisDetailScenario, detail: ThesisDetail): ThesisDetail {
  const id = detail.summary.id
  if (scenario === 'new') {
    return { ...detail, tests: [], versions: detail.versions.slice(0, 1).map((v) => ({ ...v, current: true })) }
  }
  if (scenario === 'busy') {
    return {
      ...detail,
      summary: { ...detail.summary, statement: BUSY_STATEMENT, assets: BUSY_ASSETS },
      tests: busyTests(id),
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
