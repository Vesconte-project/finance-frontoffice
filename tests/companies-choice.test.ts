import assert from 'node:assert/strict'
import test from 'node:test'
import {
  chooseFigure, needOf, nextNeed, NO_CHOICE, phaseOf, readWeight, readWeights, removeFigure, restoreChoice, rulesOf, setDirection, type Choice,
} from '../lib/companies/choice'
import type { FigureKey } from '../lib/companies/contract'

const needs = (choice: Choice) => choice.chosen.map((figure) => needOf(figure, choice))
const pick = (choice: Choice, key: FigureKey, direction: 'high' | 'low') => setDirection(chooseFigure(choice, key), key, direction)

test('nothing is filled in: a figure waits for its direction, then for a weight from the second on', () => {
  let choice = chooseFigure(NO_CHOICE, 'netMargin')
  assert.equal(phaseOf(NO_CHOICE), 'blank')
  assert.equal(phaseOf(choice), 'choosing')
  assert.deepEqual(needs(choice), ['direction'])
  choice = setDirection(choice, 'netMargin', 'high')
  assert.equal(phaseOf(choice), 'ordered')
  assert.deepEqual(rulesOf(choice), [{ key: 'netMargin', direction: 'high', weight: 1 }])

  choice = chooseFigure(choice, 'priceToEarnings')
  assert.deepEqual(needs(choice), ['weight', 'direction'])
  assert.deepEqual(choice.counted, ['netMargin'], 'the last order stays while the new figure is incomplete')
  assert.equal(nextNeed(choice)?.figure.key, 'priceToEarnings', 'every direction comes before the weights')
  choice = readWeights(setDirection(choice, 'priceToEarnings', 'low'), { netMargin: '5' })
  assert.deepEqual(choice.counted, ['netMargin'])
  assert.deepEqual(nextNeed(choice), { figure: choice.chosen[1], need: 'weight' })
  choice = readWeights(choice, { priceToEarnings: ' 3 ' })
  assert.deepEqual(rulesOf(choice), [
    { key: 'netMargin', direction: 'high', weight: 5 },
    { key: 'priceToEarnings', direction: 'low', weight: 3 },
  ])
  assert.equal(nextNeed(choice), null)
})

test('a weight is a whole number from 1 to 100', () => {
  assert.deepEqual(['1', '100', ' 42 ', '007'].map(readWeight), [1, 100, 42, 7])
  assert.deepEqual(['', '0', '101', '2.5', '-3', '1e1', 'ten', '٣'].map(readWeight), Array(8).fill(null))
})

test('an erased or wrong weight keeps the last order and asks again', () => {
  const both = readWeights(pick(pick(NO_CHOICE, 'netMargin', 'high'), 'marketCap', 'high'), { netMargin: '5', marketCap: '2' })
  for (const [typed, need] of [['', 'weight'], ['0', 'whole-weight'], ['101', 'whole-weight'], ['2.5', 'whole-weight']] as const) {
    const choice = readWeights(both, { marketCap: typed })
    assert.deepEqual(rulesOf(choice), rulesOf(both), typed)
    assert.deepEqual(needs(choice), [need, null], typed)
  }
  assert.equal(readWeights(both, { marketCap: ' 2 ' }), both, 'the same text is no change')
})

test('five figures at most, each with the first free colour, kept until it is removed', () => {
  const keys: FigureKey[] = ['revenueGrowth', 'netMargin', 'marketCap', 'payoutRatio', 'dividendYield']
  let choice = keys.reduce(chooseFigure, NO_CHOICE)
  assert.deepEqual(choice.chosen.map((figure) => [figure.key, figure.slot]), [
    ['dividendYield', 5], ['marketCap', 3], ['netMargin', 2], ['payoutRatio', 4], ['revenueGrowth', 1],
  ])
  assert.deepEqual(chooseFigure(choice, 'priceToSales').chosen, choice.chosen)
  choice = chooseFigure(removeFigure(choice, 'netMargin'), 'priceToSales')
  assert.equal(choice.chosen.find((figure) => figure.key === 'priceToSales')!.slot, 2)
  assert.equal(choice.chosen.find((figure) => figure.key === 'marketCap')!.slot, 3)
})

test('a removed figure leaves the order at once; with none left the list is A to Z again', () => {
  const both = readWeights(pick(pick(NO_CHOICE, 'netMargin', 'high'), 'marketCap', 'low'), { netMargin: '5', marketCap: '2' })
  assert.deepEqual(rulesOf(removeFigure(both, 'netMargin')), [{ key: 'marketCap', direction: 'low', weight: 1 }])
  assert.deepEqual(removeFigure(removeFigure(both, 'netMargin'), 'marketCap'), NO_CHOICE)
  // The only counted figure goes while two others wait: those that are ready take its place.
  const waiting = chooseFigure(chooseFigure(pick(NO_CHOICE, 'netMargin', 'high'), 'marketCap'), 'payoutRatio')
  assert.equal(phaseOf(removeFigure(waiting, 'netMargin')), 'choosing')
  assert.deepEqual(removeFigure(setDirection(waiting, 'payoutRatio', 'low'), 'netMargin').counted, ['payoutRatio'])
})

test('a stored choice comes back without the figures no longer offered', () => {
  const both = readWeights(pick(pick(NO_CHOICE, 'netMargin', 'high'), 'priceToEarnings', 'low'), { netMargin: '5', priceToEarnings: '2' })
  assert.deepEqual(restoreChoice(both.chosen, ['netMargin', 'priceToEarnings']), { choice: both, gone: 0 })
  const { choice, gone } = restoreChoice(both.chosen, ['netMargin', 'marketCap'])
  assert.equal(gone, 1)
  assert.deepEqual(rulesOf(choice), [{ key: 'netMargin', direction: 'high', weight: 1 }])
})
