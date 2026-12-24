/**
 * Synthetic personal area for browser QA: a signed-in reader's watchlist,
 * company scorecards and saved AI research, served by the fixture backend
 * (scripts/e2e-backend-stub.mjs) to e2e/personal-area.spec.ts.
 *
 * Every value here is invented for layout and state checks. The symbols reuse
 * the synthetic ticker pages (e2e/fixtures/ticker-page.mjs), so a row's links
 * open real fixture pages.
 */

export const PERSONAL_ACCOUNT_ID = '00000000-0000-4000-8000-0000000000a1'
/** The account of an organization the reader works in, for a session that sits there. */
export const PERSONAL_ORGANIZATION_ACCOUNT_ID = '00000000-0000-4000-8000-0000000000a2'
export const PERSONAL_USER_ID = '00000000-0000-4000-8000-0000000000b1'

/** Names the ticker index serves for the personal fixture symbols. */
export const PERSONAL_TICKERS = [
  { symbol: 'QAS', name: 'Qa Short Inc.' },
  { symbol: 'QAM', name: 'Quality Assurance Micro Devices, Inc.' },
  { symbol: 'QAL', name: 'Quality Assurance Northern Atlantic Semiconductor Manufacturing Company Limited' },
  { symbol: 'QAK', name: 'Qa Korea Electronics Co., Ltd.' },
  { symbol: 'QANEW', name: 'Qa Newly Listed Inc.' },
  { symbol: 'QAFAIL', name: 'Qa Failed History Inc.' },
]

/** Seven more watched companies, for a longer list (the `many` scenario). */
export const PERSONAL_MORE_TICKERS = [
  { symbol: 'QAB', name: 'Qa Brightline Logistics Corp.' },
  { symbol: 'QAC', name: 'Qa Coastal Utilities Inc.' },
  { symbol: 'QAD', name: 'Qa Delta Pharmaceuticals plc' },
  { symbol: 'QAE', name: 'Qa Evergreen Foods Co.' },
  { symbol: 'QAG', name: 'Qa Granite Industrials Inc.' },
  { symbol: 'QAH', name: 'Qa Harbor Bank Corp.' },
  { symbol: 'QAN', name: 'Qa Northwind Software Inc.' },
]

/** Watched companies that have figures (e2e/fixtures/companies.mjs); those above have none. */
export const PERSONAL_WATCHED_TICKERS = [
  { symbol: 'QSLS', name: 'Silverbeck Shipping' },
  { symbol: 'QKRE', name: 'Kestrelholm Energy' },
  { symbol: 'QBIR', name: 'Brindlow Rail' },
  { symbol: 'QIEO', name: 'Inverlock Orchards' },
]

const AXES = ['value', 'potential', 'health', 'income', 'momentum']
const LABELS = { value: 'Value', potential: 'Potential', health: 'Health', income: 'Income', momentum: 'Momentum' }

function scorecard(scores, { readiness = 'scorecard_ready', asOf = '2026-11-27', label = 'Solid', grade = 'B' } = {}) {
  const ready = readiness === 'scorecard_ready'
  return {
    asOf: ready ? asOf : null,
    readiness,
    buildStatus: readiness,
    missingInputs: [],
    buildReadiness: ready ? 'full' : 'unknown',
    buildMissingInputs: [],
    hasPrices: true,
    hasTechnicals: true,
    hasScorecard: ready,
    overall: { score: ready ? 60 : null, grade: ready ? grade : '–', label: ready ? label : 'Being built' },
    axes: AXES.map((key) => {
      const score = ready ? scores[key] ?? null : null
      return {
        key,
        label: LABELS[key],
        score,
        available: score !== null,
        hint: score === null && key === 'income' ? 'Dividend history is not captured yet.' : null,
      }
    }),
  }
}

const SCORECARDS = {
  QAS: scorecard({ value: 38, potential: 81, health: 74, income: null, momentum: 88 }, { label: 'Solid' }),
  QAM: scorecard({ value: 64, potential: 57, health: 82, income: 46, momentum: 41 }, { label: 'Solid', asOf: '2026-11-27' }),
  QAL: scorecard({ value: 72, potential: 49, health: 91, income: 77, momentum: 55 }, { label: 'Strong', asOf: '2026-11-26' }),
  QAK: scorecard({ value: 83, potential: 34, health: 58, income: 62, momentum: 22 }, { label: 'Mixed', asOf: '2026-11-27' }),
  QANEW: scorecard({}, { readiness: 'pending_build' }),
  // Limited coverage: two of five dimensions scored (e2e/fixtures/ticker-page.mjs).
  QAPART: scorecard({ value: 57, momentum: 44 }, { label: 'Mixed', asOf: '2026-11-27' }),
  QAB: scorecard({ value: 55, potential: 62, health: 48, income: 31, momentum: 70 }),
  QAC: scorecard({ value: 61, potential: 28, health: 66, income: 92, momentum: 35 }, { asOf: '2026-11-26' }),
  QAD: scorecard({ value: 47, potential: 76, health: 39, income: null, momentum: 64 }),
  QAE: scorecard({ value: 69, potential: 41, health: 71, income: 58, momentum: 49 }),
  QAG: scorecard({ value: 52, potential: 58, health: 63, income: 44, momentum: 79 }),
  QAH: scorecard({ value: 88, potential: 36, health: 52, income: 81, momentum: 27 }),
  QAN: scorecard({ value: 24, potential: 93, health: 85, income: null, momentum: 91 }),
}

/** A scorecard read: the stored snapshot, or a 503 for the company whose read fails. */
export function personalScorecard(symbol) {
  if (symbol === 'QAFAIL') return { status: 503, body: { detail: 'fixture_scorecard_unavailable' } }
  const body = SCORECARDS[symbol]
  return body ? { status: 200, body } : null
}

const RUNS = [
  {
    id: '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d01',
    ticker: 'QAM',
    promptLabel: 'What changed in the latest quarter?',
    question: 'What changed in the latest quarter, and does it alter the long-term case?',
    signalDirection: 'neutral',
    conviction: null,
    predictionHorizon: null,
    signalDate: null,
    provider: 'perplexity',
    model: 'sonar-pro',
    status: 'completed',
    responseExcerpt:
      'Revenue grew for the third quarter in a row, led by data-centre parts, while gross margin slipped about one point on a heavier mix of lower-priced consumer products.\n\nManagement kept its full-year outlook. The balance sheet still carries more cash than debt, so the slower margin does not change the long-term case on its own. The next filing will show whether the mix shift is temporary.',
    citations: [
      'https://example.com/qam/quarterly-report',
      'https://example.com/qam/earnings-call-transcript',
      'https://example.com/industry/semiconductor-demand',
    ],
    errorMessage: null,
    createdAt: '2026-11-28T14:12:00Z',
    completedAt: '2026-11-28T14:12:40Z',
  },
  {
    id: '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d02',
    ticker: 'QAS',
    promptLabel: null,
    question: 'How exposed is QAS to a slowdown in consumer spending?',
    signalDirection: 'neutral',
    conviction: null,
    predictionHorizon: null,
    signalDate: null,
    provider: 'perplexity',
    model: 'sonar-pro',
    status: 'completed',
    responseExcerpt:
      'About a third of sales come from discretionary consumer products. In past slowdowns those sales fell faster than the rest of the business, but services revenue held up and now makes up a larger share.',
    citations: ['https://example.com/qas/annual-report'],
    errorMessage: null,
    createdAt: '2026-11-26T09:40:00Z',
    completedAt: '2026-11-26T09:40:31Z',
  },
  {
    id: '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d03',
    ticker: 'QAL',
    promptLabel: 'Is the dividend covered?',
    question: 'Is the dividend covered by free cash flow?',
    signalDirection: 'neutral',
    conviction: null,
    predictionHorizon: null,
    signalDate: null,
    provider: 'perplexity',
    model: 'sonar-pro',
    status: 'failed',
    responseExcerpt: null,
    citations: [],
    errorMessage: 'The research provider did not answer in time.',
    createdAt: '2026-11-24T18:05:00Z',
    completedAt: null,
  },
  {
    id: '7a1d2c3e-1f2a-4b3c-8d4e-5f6a7b8c9d04',
    ticker: 'QAK',
    promptLabel: null,
    question: 'Who are the largest customers and how concentrated are sales?',
    signalDirection: 'neutral',
    conviction: null,
    predictionHorizon: null,
    signalDate: null,
    provider: 'perplexity',
    model: null,
    status: 'started',
    responseExcerpt: null,
    citations: [],
    errorMessage: null,
    createdAt: '2026-11-22T08:01:00Z',
    completedAt: null,
  },
]

/**
 * The scenarios the personal spec switches between: a full list with every
 * coverage case, a list whose scores all arrived, a longer list of twelve, one with
 * figures for all but one of its companies, a list of one, a new reader with nothing saved, and personal reads that fail upstream.
 */
export const PERSONAL_SCENARIOS = {
  several: { watchlist: PERSONAL_TICKERS.map((ticker) => ticker.symbol), runs: RUNS },
  scored: { watchlist: ['QAS', 'QAM', 'QAL', 'QAK'], runs: RUNS.filter((run) => run.status === 'completed') },
  many: {
    watchlist: ['QAS', 'QAM', 'QAL', 'QAK', ...PERSONAL_MORE_TICKERS.map((ticker) => ticker.symbol), 'QANEW'],
    runs: RUNS.filter((run) => run.status === 'completed'),
  },
  figures: { watchlist: ['QSLS', 'QAS', 'QKRE', 'QBIR', 'QIEO'], runs: RUNS },
  one: { watchlist: ['QBIR'], runs: RUNS },
  empty: { watchlist: [], runs: [] },
  error: { watchlist: null, runs: null },
}

export function personalRun(scenario, id) {
  return (PERSONAL_SCENARIOS[scenario]?.runs ?? RUNS).find((run) => run.id === id) ?? null
}
