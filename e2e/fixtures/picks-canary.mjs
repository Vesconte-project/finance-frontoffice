/**
 * A full long-term ranking that only the fixture backend holds, for the locked-ranking leak
 * test (e2e/picks-gate.spec.ts). With E2E_STUB_PICKS=ranked the stub serves it at
 * /v1/screener/rankings, one hop from the app, exactly as a Pro reader's request would get it.
 * A locked reader's page, its flight data and every response the browser receives must carry
 * none of these symbols or names: the rows above the cut are never read for that reader.
 *
 * Every symbol and name is synthetic and unmistakable ("QCANARY07"), so finding one anywhere
 * in what the browser received is a leak, never a coincidence.
 */

export const CANARY_COUNT = 25

export const CANARY_SYMBOLS = Array.from({ length: CANARY_COUNT }, (_, index) => `QCANARY${String(index + 1).padStart(2, '0')}`)

export const CANARY_NAMES = CANARY_SYMBOLS.map((symbol) => `${symbol} Canary Holdings`)

export function canaryRankingFixture() {
  return {
    asOf: '2026-11-28',
    reading: 'longTerm',
    filters: { minCoverage: 0, eligibility: null, includeNonCompanies: false, nonCompanyRule: null },
    items: CANARY_SYMBOLS.map((symbol, index) => ({
      symbol,
      name: CANARY_NAMES[index],
      sector: 'Canary sector',
      score: 90 - index,
      coverage: 1,
      components: [
        { key: 'quality', label: 'Quality', score: 80 - index, available: true },
        { key: 'value', label: 'Value', score: 60 + index, available: true },
      ],
    })),
  }
}
