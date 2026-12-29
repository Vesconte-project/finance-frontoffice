import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import type { PickItem } from '../lib/picks'
import { resolvePicksFor } from '../lib/picks-resolution'
import { PICK_READING_CONTENT, PICK_READING_KEYS } from '../lib/picks-content'
import { DOT_LAYOUTS, RANKING_TOP, boardReading, boardRows, dotAt, dotBox, readingFromPath } from '../lib/ranking-board'
import { CARD_LINE_POINTS, companyIsWhole, rankingCompany, thinned, type CompanyCardSources } from '../lib/ranking-company'

/* The ranking page's board (PRD-130; FV-89, FV-91, FV-92, FV-96 to FV-99). */

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

const item = (components: PickItem['components']): PickItem => ({
  symbol: 'QAA', name: null, sector: null, score: 80, coverage: 1, capitalPerThousandIncome: null, components,
})
const part = (key: string, score: number | null, available = true) => ({ key, label: key, score, available }) as PickItem['components'][number]

test('a part goes to its own column by key, and a missing one leaves its column empty', () => {
  const [value, , potential] = ['value', 'health', 'potential']
  const rows = boardRows('longTerm', [
    item([part(potential!, 40.4), part(value!, 61.6), part('health', 90)]),
    item([part('health', 90), part(potential!, 40)]),
    item([part('health', 90, false), part(value!, null), part(potential!, 140), part('unknown', 12)]),
  ])
  assert.deepEqual(rows.map((row) => row.parts), [[90, 62, 40], [90, null, 40], [null, null, 100]])
})

test('every ranking has three measures with a key of their own, a short name and at most one fixed weight sum', () => {
  for (const reading of PICK_READING_KEYS) {
    const { measures } = PICK_READING_CONTENT[reading]
    assert.equal(measures.length, 3, reading)
    assert.equal(new Set(measures.map((measure) => measure.key)).size, 3, reading)
    const weights = measures.map((measure) => (measure.weight ? Number.parseFloat(measure.weight) : null))
    // Income fixes no weight, so none is shown; the others add up to the whole.
    if (weights.every((weight) => weight === null)) continue
    assert.equal(weights.reduce<number>((sum, weight) => sum + (weight ?? 0), 0), 100, reading)
  }
})

test('only the three ranking addresses name a ranking', () => {
  assert.equal(readingFromPath('/picks/long-term'), 'longTerm')
  assert.equal(readingFromPath('/picks/income/'), 'income')
  for (const other of [null, '/picks', '/picks/weekly', '/picks/long-term/x', '/qa/rankings']) assert.equal(readingFromPath(other), null)
})

test('the dots: one per company, inside the box, the top 25 first in either flow', () => {
  for (const layout of Object.values(DOT_LAYOUTS)) {
    for (const count of [1, 25, 26, 640, 1530]) {
      const box = dotBox(layout, count)
      const seen = new Set<string>()
      for (let index = 0; index < count; index += 1) {
        const { x, y } = dotAt(layout, index)
        assert.ok(x > 0 && x < box.width && y > 0 && y < box.height, `${layout.flow} ${count} #${index}`)
        seen.add(`${x},${y}`)
      }
      assert.equal(seen.size, count)
    }
  }
  const column = Array.from({ length: RANKING_TOP }, (_, index) => dotAt(DOT_LAYOUTS.rail, index).x)
  assert.equal(new Set(column).size, 1, 'the top 25 is the first column')
})

test('what the board receives: a locked reader gets a status and nothing else, whatever the ranking holds', async () => {
  const filters = { minCoverage: 0.7, eligibility: null, includeNonCompanies: false, nonCompanyRule: null, sector: null }
  const items = Array.from({ length: 25 }, (_, index) => ({ ...item([]), symbol: `QCANARY${index}`, name: 'Canary' }))
  const loaders = {
    ranking: async () => ({ asOf: '2026-12-18', reading: 'longTerm' as const, filters, items }),
    summary: async () => ({ asOf: '2026-12-18', ranked: { longTerm: 575, income: 0 } }),
  }
  for (const tier of ['anonymous', 'free'] as const) {
    assert.deepEqual(boardReading(await resolvePicksFor('longTerm', tier, loaders)), { status: 'locked' })
    assert.deepEqual(boardReading(await resolvePicksFor('income', tier, loaders)), { status: 'empty' })
  }
  assert.deepEqual(boardReading({ status: 'locked', reading: 'longTerm', tier: 'free' }), { status: 'locked' })
  assert.deepEqual(boardReading({ status: 'unavailable', reading: 'longTerm', tier: 'pro' }), { status: 'failed' })
  // Positive control: the same loaders give a Pro reader the canary rows.
  const open = boardReading(await resolvePicksFor('longTerm', 'pro', loaders))
  assert.ok(open.status === 'ranked' && open.rows.length === 25 && open.rows[0]!.symbol === 'QCANARY0')
})

/* ---- The company's card ---- */

const day = (offset: number) => new Date(Date.UTC(2026, 11, 18) - offset * 86_400_000).toISOString().slice(0, 10)
const history = (days: number, first: number, last: number) =>
  Array.from({ length: days + 1 }, (_, index) => ({ date: day(days - index), close: first + ((last - first) * index) / days }))
const sources = (over: Partial<CompanyCardSources> = {}): CompanyCardSources => ({
  summary: {
    lifecycle_state: 'active',
    asset: { currency: 'USD' },
    quote: { name: 'Sample', price: 120, marketCapText: null },
    marketStats: null,
    fundamentalsSummary: { marketCap: 48_200_000_000, trailingPe: 18.42, currency: 'USD' },
    profile: { marketCap: null, trailingPe: null, dividendYield: 1.2 },
  },
  readings: {
    ticker: 'QAA', asOf: '2026-12-18', readings: [
      { reading: 'longTerm', status: 'ranked', standing: { position: 112, universeSize: 1482, coverage: 1, rawScore: 71.4 }, absenceReason: null },
      { reading: 'income', status: 'absent', standing: null, absenceReason: 'pays_no_dividend' },
      { reading: 'shortTerm', status: 'ranked', standing: { position: 3, universeSize: 1530, coverage: 1 }, absenceReason: null },
    ],
  },
  history: history(364, 100, 120),
  ...over,
})

test('the card: a year of closes, its change, and where the company stands in each ranking', () => {
  const card = rankingCompany('QAA', sources())
  assert.equal(card.line?.length, CARD_LINE_POINTS)
  assert.equal(card.line?.[0], 100)
  assert.equal(card.line?.at(-1), 120)
  assert.deepEqual(card.change, { percent: 20, span: '1Y' })
  assert.deepEqual(card.standings?.longTerm, { status: 'ranked', position: 112, universeSize: 1482 })
  assert.deepEqual(card.standings?.shortTerm, { status: 'ranked', position: 3, universeSize: 1530 })
  assert.equal(card.standings?.income.status, 'absent')
  assert.equal(card.trailingPe, '18.4')
  // The route has no entitlement check: the score is paid with the list and never leaves here.
  assert.doesNotMatch(JSON.stringify(card), /score|71/i)
  assert.equal(companyIsWhole(card), true)
  // The figure decides, whatever the reading says.
  assert.equal(card.dividend, '1.20%')
})

test('the card says since when for a short history, and leaves out what it could not read', () => {
  assert.match(rankingCompany('QAA', sources({ history: history(90, 100, 90) })).change!.span, /^since /)
  assert.deepEqual(rankingCompany('QAA', sources({ history: [] })).line, [], 'no history is empty')
  const bare = rankingCompany('QAA', sources({ history: null, readings: null }))
  assert.deepEqual([bare.line, bare.change, bare.standings, bare.dividend], [null, null, null, '1.20%'])
  // An answer with a failed piece is not one to keep.
  assert.equal(companyIsWhole(bare), false)
  assert.match(readRepoFile('app/api/stocks/[ticker]/card/route.ts'), /companyIsWhole\(company\) \? 'private, max-age=300' : 'no-store'/)
  assert.equal(rankingCompany('QAA', sources({ history: history(10, 0, 5) })).change, null, 'no change from a zero close')
  assert.deepEqual(thinned([1, 2, 3, 4, 5], 3), [1, 3, 5])
})

test('the card says a dividend of exactly zero in words, and only that one', () => {
  const { summary, readings } = sources()
  const dividend = (dividendYield: number | null, over: Partial<CompanyCardSources> = {}) =>
    rankingCompany('QAA', sources({ summary: { ...summary, profile: { ...summary.profile!, dividendYield } }, ...over })).dividend
  assert.equal(dividend(0), 'No dividend in the last year')
  assert.equal(dividend(0.004), '<0.01%')
  // The reading speaks only for a company whose yield is not known.
  assert.equal(dividend(null), 'No dividend in the last year')
  const others = { ...(readings as object), readings: (readings as { readings: { reading: string }[] }).readings.map((item) => (item.reading === 'income' ? { ...item, absenceReason: 'missing_inputs' } : item)) }
  assert.equal(dividend(null, { readings: others }), null)
  assert.equal(dividend(null, { readings: null }), null)
})

test('the card of a paused company has no price of today, and is a whole answer', () => {
  const { summary } = sources()
  const card = rankingCompany('QAA', sources({ summary: { ...summary, lifecycle_state: 'suspended', suspension_reason: 'invalid_source_data', suspended_at: '2026-09-23T12:00:00Z', lifecycle_revision: 'synthetic' } }))
  assert.deepEqual([card.price, card.change, card.line], [null, null, []])
  assert.deepEqual(card.listingMark, { kind: 'paused', since: '2026-09-23' })
  assert.equal(companyIsWhole(card), true)
})

test('the site search asks the board only where a list can answer, and never while suggesting', () => {
  const board = readRepoFile('components/picks/ranking/RankingBoard.tsx')
  assert.match(board, /const answers = ranked !== null\n\s+useEffect\(\(\) => \{\n\s+if \(!answers\) return\n\s+return answerRankingPicks/)
  assert.match(readRepoFile('components/HeaderSearch.tsx'), /onAtlas \? announceAtlasPick : onRanking \? announceRankingPick : undefined/)
  assert.doesNotMatch(readRepoFile('components/search/TickerSearchCombobox.tsx'), /api\/stocks/)
})
