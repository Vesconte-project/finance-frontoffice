import assert from 'node:assert/strict'
import test from 'node:test'
import { readWeeklyCut } from '../lib/picks-weekly'

const answer = {
  weekStart: '2026-12-21',
  reading: 'longTerm',
  sector: 'Healthcare',
  asOf: '2026-12-18',
  items: [{ position: 1, ticker: 'QA1', sector: 'Healthcare' }, { position: 2, ticker: 'QA2', sector: 'Healthcare' }],
}

test('the heading comes from the answer, not from the date the page is read', () => {
  assert.deepEqual(readWeeklyCut(answer), { reading: 'longTerm', sector: 'Healthcare', weekStart: '2026-12-21' })
  // A week whose sector has no company that qualifies still says which list it is.
  assert.deepEqual(readWeeklyCut({ ...answer, items: [] }), { reading: 'longTerm', sector: 'Healthcare', weekStart: '2026-12-21' })
})

test('a list is never shown under a heading it does not match', () => {
  assert.equal(readWeeklyCut({ ...answer, items: [...answer.items, { ticker: 'QA3', sector: 'Energy' }] }), null)
  assert.equal(readWeeklyCut({ ...answer, items: [{ ticker: 'QA3' }] }), null)
  assert.equal(readWeeklyCut({ ...answer, items: [null] }), null)
})

test('an answer that does not say which list it is is refused', () => {
  for (const broken of [
    null, 'text', {},
    { ...answer, reading: 'bestIdeas' },
    { ...answer, sector: ' ' },
    { ...answer, weekStart: 'Monday' },
    { ...answer, items: undefined },
  ]) assert.equal(readWeeklyCut(broken), null)
})
