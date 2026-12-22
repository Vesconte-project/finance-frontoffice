import { PICK_READING_KEYS, type PickReadingKey } from '../picks-content'
import { RANKING_TOP, type BoardReading, type RankingBoardData } from '../ranking-board'

/*
 * Made-up rankings for `/qa/rankings`, the page that draws the board as a Pro reader sees it:
 * signing in needs Clerk, which browser QA does not run. No company here exists and no score
 * was read anywhere; every symbol starts with "QA", like the other fixtures.
 */
const NAMES = [
  'Northgate Foods', 'Alder Rail', 'Meridian Glass', 'Copperline Energy', 'Halden Water',
  'Quarry & Finch', 'Brightwell Health', 'Tamar Shipping', 'Ostrava Steel', 'Lindqvist Paper',
  'Harrow Insurance', 'Castellan Software and Services', 'Penrose Tools', 'Vale Orchard', 'Kestrel Air',
] as const

const SIZE: Record<PickReadingKey, number> = { longTerm: 1482, income: 640, shortTerm: 1530 }
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXY'

/** Repeatable scores between 38 and 98, so every capture is the same. */
function partScore(seed: number): number {
  return 38 + ((seed * 7919 + 13) % 61)
}

function sampleReading(reading: PickReadingKey): BoardReading {
  const shift = PICK_READING_KEYS.indexOf(reading)
  return {
    status: 'ranked',
    asOf: '2026-12-18',
    filters: { minCoverage: 0.7, eligibility: null, includeNonCompanies: false, nonCompanyRule: null, sector: null },
    rows: Array.from({ length: RANKING_TOP }, (_, index) => {
      // Each ranking holds partly different companies, in its own order.
      const company = (index * 7 + shift * 3) % LETTERS.length
      return {
        symbol: `QA${LETTERS[company]}`,
        name: NAMES[company % NAMES.length]!,
        score: 94 - Math.floor(index * 0.8) - shift,
        parts: [0, 1, 2].map((part) => (index === 6 && part === 1 ? null : partScore(company * 3 + part + shift * 11))),
      }
    }),
  }
}

export function sampleRankings(status: 'ranked' | 'locked' | 'failed' | 'empty'): RankingBoardData {
  return {
    readings: Object.fromEntries(
      PICK_READING_KEYS.map((reading) => [reading, status === 'ranked' ? sampleReading(reading) : { status }]),
    ) as RankingBoardData['readings'],
    universe: SIZE,
    asOf: '2026-12-18',
  }
}
