import assert from 'node:assert/strict'
import test from 'node:test'
import { catalogueOf, sameOrder } from '../lib/companies/catalogue'
import { chooseFigure, NO_CHOICE, readWeights, setDirection, type Choice } from '../lib/companies/choice'
import { parseCompanyFigures, type FigureKey } from '../lib/companies/contract'
import { forgetSaved, keepWork, readSaved, readWork, sameRanking, saveRanking } from '../lib/companies/keep'
import { BAR_KEY, FIVE_AT_MOST, LEDE, LEDE_ORDERED, LEDE_PHONE, ledeOf, standingWords, stepsAloud, stepWords, weightLabel } from '../lib/companies/words'
import { readRepoFile } from './copy-scan'

const catalogue = catalogueOf(parseCompanyFigures(JSON.parse(readRepoFile('tests/fixtures/company-figures.json')))!)
const pick = (choice: Choice, key: FigureKey, direction: 'high' | 'low') => setDirection(chooseFigure(choice, key), key, direction)
const TWO = readWeights(pick(pick(NO_CHOICE, 'netMargin', 'high'), 'priceToEarnings', 'low'), { netMargin: '5', priceToEarnings: '3' })

/** A browser's storage, in memory. */
function memory() {
  const kept = new Map<string, string>()
  return () => ({
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  })
}
const blocked = () => {
  throw new Error('blocked')
}

test('the order of a choice is worked out once, and only its rules can change it', () => {
  assert.equal(catalogue.orderFor(NO_CHOICE), null)
  const order = catalogue.orderFor(TWO)!
  assert.equal(order.rows.length + order.missing.length, catalogue.companies.length)
  const third = chooseFigure(TWO, 'revenueGrowth')
  assert.equal(catalogue.orderFor(third), order, 'a figure without a direction does not count yet')
  assert.ok(sameOrder(order, catalogue.orderFor(third)))
  const other = catalogue.orderFor(setDirection(TWO, 'netMargin', 'low'))!
  assert.equal(sameOrder(order, other), false)
  assert.equal(sameOrder(order, null), false)
})

test('a company is found by its code and by the code of another listing', () => {
  const listed = catalogue.companies.find((company) => company.otherSymbols.length > 0)!
  assert.equal(catalogue.find(listed.symbol), listed)
  assert.equal(catalogue.find(listed.otherSymbols[0]!), listed)
  assert.equal(catalogue.find('NOT-LISTED'), null)
  assert.equal(catalogue.placeOf(catalogue.companies[1]!.symbol), 1)
})

test('a refresh finds the work of the tab', () => {
  const store = memory()
  assert.equal(readWork(store), null)
  const work = { choice: TWO, folded: true, open: 'QA1' }
  keepWork(work, null, store)
  assert.deepEqual(readWork(store), { ...work, place: null })
  const place = { visit: 'v1', company: 'QA1', top: 140.5 }
  keepWork(work, place, store)
  assert.deepEqual(readWork(store), { ...work, place })
  keepWork(work, { ...place, top: Number.NaN }, store)
  assert.equal(readWork(store)!.place, null, 'a place that does not read is none')
})

test('one ranking is saved, opened again and deleted', () => {
  const store = memory()
  assert.equal(readSaved(store), null)
  assert.equal(saveRanking(TWO.chosen, store), true)
  assert.deepEqual(readSaved(store), TWO.chosen)
  forgetSaved(store)
  assert.equal(readSaved(store), null)
})

test('a ranking is the saved one by its figures, directions and weights, however the reader came to it', () => {
  const [margin, earnings] = TWO.chosen
  assert.ok(sameRanking(TWO.chosen, TWO.chosen.map((figure) => ({ ...figure }))))
  assert.ok(sameRanking(TWO.chosen, [{ ...earnings!, slot: 5, lastWeight: 9 }, margin!]), 'another colour or an older weight is the same ranking')
  assert.equal(sameRanking(TWO.chosen, readWeights(TWO, { netMargin: '6' }).chosen), false)
  assert.equal(sameRanking(TWO.chosen, setDirection(TWO, 'netMargin', 'low').chosen), false)
  assert.equal(sameRanking(TWO.chosen, [margin!]), false)
  assert.equal(sameRanking([margin!], [earnings!]), false)
  assert.ok(sameRanking([margin!], [{ ...margin!, typed: '', weight: null }]), 'one figure alone needs no weight')
})

test('a browser that blocks its storage keeps nothing and breaks nothing', () => {
  assert.equal(readWork(blocked), null)
  assert.equal(readSaved(blocked), null)
  assert.equal(saveRanking(TWO.chosen, blocked), false)
  assert.doesNotThrow(() => keepWork({ choice: TWO, folded: false, open: null }, null, blocked))
  assert.doesNotThrow(() => forgetSaved(blocked))
})

test('what does not read in the storage is left out', () => {
  const store = memory()
  const [margin] = TWO.chosen
  store().setItem('vesconte:companies-saved', '{not json')
  assert.equal(readSaved(store), null)
  const others = [
    { ...margin, key: 'magic' },
    margin,
    { ...margin, slot: 4 },
    { ...margin, key: 'revenueGrowth' },
    { ...margin, key: 'marketCap', slot: 3, direction: 'up', typed: '250', weight: 250 },
  ]
  store().setItem('vesconte:companies-saved', JSON.stringify(others))
  assert.deepEqual(readSaved(store), [
    margin,
    { key: 'marketCap', slot: 3, direction: null, typed: '250', weight: null, lastWeight: 5 },
  ], 'an unknown figure, one twice, a colour twice and a weight over 100 do not count')
})

test('beside the title stands what the reader has to know now', () => {
  const at = (part: Partial<Parameters<typeof ledeOf>[0]>) =>
    ledeOf({ phase: 'ordered', size: 'desk', folded: false, chosen: 2, counted: 2, offered: 8, ...part })
  assert.equal(at({ phase: 'blank', chosen: 0, counted: 0 }), LEDE)
  assert.equal(at({ phase: 'blank', size: 'phone', chosen: 0, counted: 0 }), LEDE_PHONE)
  assert.equal(at({}), BAR_KEY)
  assert.equal(at({ chosen: 1, counted: 1 }), null, 'one figure shows no bars')
  assert.equal(at({ size: 'phone' }), LEDE_ORDERED)
  assert.equal(at({ size: 'phone', folded: true }), null)
  assert.equal(at({ size: 'tablet', chosen: 5, counted: 5 }), FIVE_AT_MOST)
  assert.equal(at({ size: 'tablet', chosen: 5, counted: 5, offered: 5 }), BAR_KEY, 'with five offered nobody can want a sixth')
})

test('each figure asks for its next step, and a screen reader hears all of them', () => {
  const one = chooseFigure(NO_CHOICE, 'netMargin')
  assert.equal(stepWords(one.chosen[0]!, one), 'Choose a direction')
  const two = pick(pick(NO_CHOICE, 'netMargin', 'high'), 'priceToEarnings', 'low')
  assert.equal(stepWords(two.chosen[0]!, two), 'Add a weight from 1 to 100')
  assert.equal(weightLabel(two.chosen[0]!, two), 'Weight, 1 to 100')
  const wrong = readWeights(two, { netMargin: '2.5', priceToEarnings: '3' })
  assert.equal(stepWords(wrong.chosen[0]!, wrong), 'Whole number, 1 to 100')
  assert.equal(weightLabel(wrong.chosen[0]!, wrong), 'Whole, 1 to 100')
  assert.equal(stepsAloud(wrong), 'Net margin: Whole number, 1 to 100')
  assert.equal(stepsAloud(TWO), '')
})

test('a standing is a count of the others', () => {
  const words = (behind: number, same = 0) => standingWords({ number: (100 * behind) / 612, others: 612, behind, same }, 'high')
  assert.deepEqual(words(597), { ahead: 'Higher than 597 of 612', equal: null })
  assert.deepEqual(words(0, 311), { ahead: 'Higher than none of 612', equal: 'Same as 311' })
  assert.deepEqual(words(612), { ahead: 'Higher than all 612', equal: null })
})
