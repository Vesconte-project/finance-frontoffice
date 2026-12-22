/**
 * The free weekly ranking as the backend serves it (`GET /v1/screener/rankings/weekly`),
 * for browser QA. Income in a long-named sector, so the capital line and the longest
 * heading are drawn. Every company is synthetic; the second has a name that must truncate.
 */
export const WEEKLY_SECTOR = 'Communication Services'
export const WEEKLY_SYMBOLS = Array.from({ length: 10 }, (_, index) => `QWEEK${String(index + 1).padStart(2, '0')}`)

export function weeklyRankingFixture({ rows = WEEKLY_SYMBOLS.length } = {}) {
  return {
    weekStart: '2026-12-21',
    reading: 'income',
    sector: WEEKLY_SECTOR,
    asOf: '2026-12-18',
    filters: { minCoverage: 0.5, eligibility: null, includeNonCompanies: false, nonCompanyRule: null, sector: WEEKLY_SECTOR },
    items: WEEKLY_SYMBOLS.slice(0, rows).map((ticker, index) => ({
      position: index + 1,
      ticker,
      name: index === 1 ? 'Weekly Fixture International Telecommunications and Media Holdings' : `Weekly Fixture ${index + 1}`,
      sector: WEEKLY_SECTOR,
      score: 88 - index * 3,
      coverage: 1,
      capitalPerThousandIncome: 14_200 + index * 1_850,
      components: [
        { key: 'yield', label: 'Yield', score: 91 - index * 4, available: true, detail: null },
        { key: 'cover', label: 'Cover', score: 72 + index, available: true, detail: null },
        { key: 'record', label: 'Record', score: 95 - index * 6, available: true, detail: '25 years of payments' },
      ],
    })),
  }
}
