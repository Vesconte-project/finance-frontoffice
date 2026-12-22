import assert from 'node:assert/strict'
import test from 'node:test'
import { withDisplayCurrency } from '../lib/display-currency'
import { carryViewParams, viewValue, withViewParam, type ViewChoice } from '../lib/view-params'

const grade: ViewChoice = { param: 'grade', label: 'Grade', defaultValue: 'high', options: [{ value: 'investment', label: 'Investment grade' }, { value: 'high', label: 'High yield' }] }

test('a choice is written beside the other parameters, and the default is not written', () => {
  assert.equal(withViewParam('/credit/us?range=5y#spread', 'grade', 'investment'), '/credit/us?range=5y&grade=investment#spread')
  assert.equal(withViewParam('/credit/us?grade=investment', 'grade', null), '/credit/us')
  assert.equal(withDisplayCurrency('/stocks/QAQ?x=1', 'EUR'), withViewParam('/stocks/QAQ?x=1', 'currency', 'EUR'))
})

test('the next tab gets the page-wide choices and nothing else', () => {
  const from = new URLSearchParams('range=5y&known=2025-06&currency=EUR&beside=germany')
  assert.equal(carryViewParams('/countries/japan/economy', from), '/countries/japan/economy?currency=EUR&beside=germany&known=2025-06')
  assert.equal(carryViewParams('/countries/japan', null), '/countries/japan')
})

test('an address that names no option reads as the default', () => {
  assert.equal(viewValue(grade, 'investment'), 'investment')
  assert.equal(viewValue(grade, ['investment', 'high']), 'investment')
  assert.equal(viewValue(grade, 'junk'), 'high')
  assert.equal(viewValue({ ...grade, defaultValue: undefined }, null), 'investment')
})
