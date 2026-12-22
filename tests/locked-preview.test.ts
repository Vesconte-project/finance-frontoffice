import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { PICK_FULL_LIST, type PickTier } from '../lib/picks-access-rules'
import { resolvePicksFor, type PickLoaders } from '../lib/picks-resolution'
import type { PickItem, PickRanking } from '../lib/picks'
import { PREVIEW_ROW_COUNT, PREVIEW_SYMBOL_MARK, PREVIEW_SYMBOL_PATTERN, previewRows } from '../lib/ranking-preview'

/*
 * A locked ranking's overlay (founder decision, 2026-12-01): a made-up picture of the list
 * under the prompt, and no real row anywhere a locked reader can reach.
 *
 * Browser QA proves the signed-out case on the real route (e2e/picks-gate.spec.ts). A
 * signed-in free reader needs Clerk, which browser QA does not run, so its data path is
 * held here with the real resolver over canary loaders: the full ranking is one call away,
 * and a free or anonymous reader must never make that call or receive any of its rows.
 */

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

const CANARY: PickItem[] = Array.from({ length: PICK_FULL_LIST }, (_, index) => ({
  symbol: `QCANARY${String(index + 1).padStart(2, '0')}`,
  name: `Canary ${index + 1} Holdings`,
  sector: 'Canary sector',
  score: 90 - index,
  coverage: 1,
  capitalPerThousandIncome: null,
  components: [],
}))

function canaryLoaders() {
  const calls = { ranking: 0, summary: 0 }
  const ranking: PickRanking = {
    asOf: '2026-11-28',
    reading: 'longTerm',
    filters: { minCoverage: 0, eligibility: null, includeNonCompanies: false, nonCompanyRule: null, sector: null },
    items: CANARY,
  }
  const loaders: PickLoaders = {
    ranking: async () => {
      calls.ranking += 1
      return ranking
    },
    summary: async () => {
      calls.summary += 1
      return { asOf: '2026-11-28', ranked: { longTerm: 120, income: 0 } }
    },
  }
  return { calls, loaders }
}

const leaked = (value: unknown) => {
  const text = JSON.stringify(value)
  return CANARY.filter((item) => text.includes(item.symbol) || (item.name !== null && text.includes(item.name))).map((item) => item.symbol)
}

for (const tier of ['anonymous', 'free'] as const satisfies readonly PickTier[]) {
  test(`a ${tier} reader of a locked ranking receives a count and no row, and the ranking is never read`, async () => {
    const { calls, loaders } = canaryLoaders()
    const result = await resolvePicksFor('longTerm', tier, loaders)

    assert.equal(calls.ranking, 0, 'the full ranking was requested for a reader who may not see it')
    assert.equal(calls.summary, 1)
    assert.equal(result.status, 'ok')
    if (result.status !== 'ok') return
    assert.deepEqual(result.items, [])
    // The count is what the page already says in words ("120 companies ranked").
    assert.equal(result.lockedCount, 120)
    assert.equal(result.totalRanked, 120)
    assert.deepEqual(leaked(result), [])
  })
}

test('positive control: a Pro reader gets the canary rows, so their absence above is meaningful', async () => {
  const { calls, loaders } = canaryLoaders()
  const result = await resolvePicksFor('longTerm', 'pro', loaders)
  assert.equal(calls.ranking, 1)
  assert.equal(leaked(result).length, PICK_FULL_LIST)
})

test('with the platform on, a refused account returns locked before any ranking request', () => {
  const source = readRepoFile('lib/picks-access.ts')
  const refused = source.indexOf("access.features['rankings.read']?.allowed !== true) return readings.map((reading) => ({ status: 'locked'")
  const request = source.indexOf('request(`/rankings?')
  assert.ok(refused > 0, 'the platform refusal is where it was')
  assert.ok(request > refused, 'the ranking request must come after the refusal')
  // One refusal answers for all three rankings: the page never asks for one of them to find out.
  assert.equal(source.match(/platformAccess\(/g)?.length, 1)
})

test('the made-up rows: fixed count, impossible symbols, the same picture for the same seed', () => {
  const rows = previewRows('longTerm')
  assert.equal(rows.length, PREVIEW_ROW_COUNT)
  assert.deepEqual(previewRows('longTerm'), rows, 'deterministic for a seed')
  assert.notDeepEqual(previewRows('income'), rows, 'each ranking has its own picture')
  assert.deepEqual(rows.map((row) => row.rank), Array.from({ length: PREVIEW_ROW_COUNT }, (_, index) => index + 1))
  for (const row of rows) {
    assert.match(row.symbol, PREVIEW_SYMBOL_PATTERN)
    // No exchange's ticker format has a middle dot; a symbol with one is never a real listing.
    assert.ok(row.symbol.includes(PREVIEW_SYMBOL_MARK))
    assert.ok(row.score >= 0 && row.score <= 100)
    assert.equal(row.parts.length, 3)
    for (const part of row.parts) assert.ok(part.score >= 0 && part.score <= 100)
  }
  // Read top to bottom like a ranking.
  assert.deepEqual([...rows].sort((a, b) => b.score - a.score), rows)
  // The count of a real ranking never shapes the picture.
  assert.equal(previewRows('longTerm').length, previewRows('shortTerm').length)
})

test('the picture is built in the browser from its seed alone, never from ranking data', () => {
  const generator = readRepoFile('lib/ranking-preview.ts')
  assert.doesNotMatch(generator, /^import /m, 'the generator imports nothing')
  assert.doesNotMatch(generator, /fetch\(|XMLHttpRequest|process\.env/)

  const component = readRepoFile('components/picks/RankingPreview.tsx')
  assert.match(component, /^'use client'/)
  const imports = [...component.matchAll(/^import .* from '([^']+)'/gm)].map((match) => match[1])
  assert.deepEqual(imports.sort(), ['./ranking/RankingBoard.module.css', '@/lib/ranking-preview', 'react'])
  assert.doesNotMatch(component, /fetch\(|useEffect|\/api\//)
  // Nothing in the server's HTML: the rows exist only once the browser has hydrated.
  assert.match(component, /useSyncExternalStore\(subscribe, \(\) => true, \(\) => false\)/)
  assert.match(component, /if \(!inBrowser\) return null/)

  // The locked board hands it the ranking's key, never anything read for the reader.
  const previews = [...readRepoFile('components/picks/ranking/RankingBoard.tsx').matchAll(/preview=\{(.*)\}/g)].map((match) => match[1])
  assert.deepEqual(previews, ['<RankingPreview seed={reading} />'])
})
