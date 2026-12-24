import assert from 'node:assert/strict'
import test from 'node:test'
import { STATEMENT_YEARS } from '../lib/account/facts'
import { PLAN_STOPS, describeYears, yearsText } from '../lib/plans'
import { HISTORY_YEARS } from '../lib/statement-period'
import { readRepoFile } from './copy-scan'

test('the stops of the drawing are the years the rest of the site uses', () => {
  assert.equal(PLAN_STOPS, STATEMENT_YEARS)
  // No year limit on a subscription is `all`; were it given one, the drawing would follow.
  assert.equal(HISTORY_YEARS.subscription, null)
  assert.deepEqual(PLAN_STOPS.map((stop) => stop.years), [HISTORY_YEARS.anonymous, HISTORY_YEARS.free, 'all'])
})

test('the drawing is described once, with every stop and the reader’s own reach', () => {
  assert.equal(yearsText('all'), 'All years')
  assert.equal(yearsText(2), '2 years')
  assert.equal(yearsText(1), '1 year')
  assert.equal(
    describeYears('all', 'This account', ['Revenue', 'Debt']),
    'Years of company statements, one line each for revenue and debt. Visitor: 2 years. Free: 5 years. Pro and Premium: all years. This account: all years.',
  )
  assert.doesNotMatch(describeYears(null, 'This account', ['Revenue']), /This account/)
  const source = readRepoFile('components/plans/PlanLines.tsx')
  assert.equal(source.match(/describeYears\(/g)?.length, 1)
  assert.match(source, /className=\{styles\.picture\} aria-hidden="true"/)
})
