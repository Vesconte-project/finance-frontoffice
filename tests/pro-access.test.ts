import assert from 'node:assert/strict'
import test from 'node:test'
import { isProAccess, planRows } from '../lib/account/plan-model'
import { historyTier } from '../lib/statement-period'

type Features = Parameters<typeof isProAccess>[0]['features']

/*
 * `GET /v1/accounts/{id}/access` as finance-backend answers it (`AccessStore._decision`): `research.ai`
 * is in every plan but open to `internal` alone, or, once released, to all of them.
 * `companies.figures` needs no plan: open, its answer names none.
 */
const FEATURES = ['atlas.pro', 'rankings.read', 'research.ai'] as const
const PLANS = {
  free: ['research.ai'],
  pro: FEATURES,
  premium: FEATURES,
  internal: FEATURES,
} as const

function access(plan: keyof typeof PLANS, research: 'internal' | 'released'): { features: Features } {
  const planned = FEATURES.map((feature) => {
    const inPlan = (PLANS[plan] as readonly string[]).includes(feature)
    const held = feature === 'research.ai' && research === 'internal' && plan !== 'internal'
    return [feature, { allowed: inPlan && !held, reason: held ? 'feature_internal' : inPlan ? 'authorized' : 'entitlement_required', plan_key: plan }]
  })
  return { features: { 'companies.figures': { allowed: true, reason: 'account_access', plan_key: null }, ...Object.fromEntries(planned) } }
}

const exportRow = (features: Features) => planRows({ features }).find((row) => row.key === 'export')?.state === 'open'

test('Pro is read from the plan, whether or not AI research is open to everyone', () => {
  for (const research of ['internal', 'released'] as const) {
    for (const [plan, pro] of [['free', false], ['pro', true], ['premium', true], ['internal', true]] as const) {
      const { features } = access(plan, research)
      assert.equal(isProAccess({ features }), pro, `${plan}, research.ai ${research}`)
      // The account page says the export is open exactly when the export route serves it.
      assert.equal(exportRow(features), pro, `${plan} export, research.ai ${research}`)
    }
  }
})

test('Model Lab runs follow their own feature and the Lab’s balance; the question box answers nobody yet', () => {
  const rows = (research: 'internal' | 'released', labRuns: boolean) => planRows(access('pro', research), { labRuns }).filter((row) => ['research', 'lab'].includes(row.key)).map((row) => row.state)
  assert.deepEqual(rows('internal', true), ['not-open', 'not-open'])
  assert.deepEqual(rows('released', true), ['not-open', 'open'])
  assert.deepEqual(rows('released', false), ['not-open', 'unknown'])
})

test('the AI research row leaves the plan once every reader has the assistant', () => {
  const keys = (assistant: boolean) => planRows(access('pro', 'internal'), { assistant }).map((row) => row.key)
  assert.deepEqual(keys(false), ['rankings', 'atlas', 'export', 'research', 'lab'])
  assert.deepEqual(keys(true), ['rankings', 'atlas', 'export', 'lab'])
})

test('a subscription with no named plan is Pro while it opens something', () => {
  const stripe = (allowed: boolean) => ({ features: { 'rankings.read': { allowed, reason: allowed ? 'authorized' : 'subscription_ineligible', plan_key: null } } })
  assert.equal(isProAccess(stripe(true)), true)
  assert.equal(isProAccess(stripe(false)), false)
})

test('a plan that opens nothing now, and an account with no decision, are not Pro', () => {
  assert.equal(isProAccess({ features: { 'rankings.read': { allowed: false, reason: 'billing_stale', plan_key: 'pro' } } }), false)
  assert.equal(isProAccess({ features: {} }), false)
})

test('a feature open to any account does not make it Pro', () => {
  const open = { 'companies.figures': { allowed: true, reason: 'account_access', plan_key: null } }
  assert.equal(isProAccess({ features: open }), false)
  assert.equal(isProAccess({ features: { ...open, ...access('pro', 'internal').features } }), true)
  assert.equal(isProAccess({ features: { ...open, ...access('free', 'internal').features } }), false)
})

test('a right that waits only for a usage policy counts, on a paid plan or a subscription with no named one', () => {
  const waiting = (plan_key: string | null) => ({ features: {
    'rankings.read': { allowed: false, reason: 'entitlement_required', requires_reservation: false, plan_key },
    'research.ai': { allowed: false, reason: 'usage_policy_unconfigured', requires_reservation: true, plan_key },
  } })
  for (const [plan, pro] of [['pro', true], [null, true], ['free', false]] as const) assert.equal(isProAccess(waiting(plan)), pro, String(plan))
})

test('a lapsed or unconfirmed plan is not Pro', () => {
  for (const reason of ['billing_stale', 'billing_unavailable', 'policy_unconfigured', 'entitlement_expired', 'confirmed_period_expired', 'subscription_ineligible'])
    assert.equal(isProAccess({ features: { 'rankings.read': { allowed: false, reason, plan_key: 'pro' }, 'research.ai': { allowed: false, reason, requires_reservation: true, plan_key: 'pro' } } }), false, reason)
})

test('the statement history follows the plan, whether or not AI research is open', () => {
  for (const research of ['internal', 'released'] as const) {
    assert.equal(historyTier({ isSignedIn: true, isPro: isProAccess(access('pro', research)) }), 'subscription', research)
    assert.equal(historyTier({ isSignedIn: true, isPro: isProAccess(access('free', research)) }), 'free', research)
  }
})

test('a plan this site has no name for is Pro by what it opens, more than Free holds', () => {
  const named = (opens: readonly string[]) => ({
    features: Object.fromEntries(FEATURES.map((feature) => [feature, { allowed: opens.includes(feature), reason: opens.includes(feature) ? 'authorized' : 'entitlement_required', plan_key: 'team_plus' }])),
  })
  assert.equal(isProAccess(named(FEATURES)), true)
  assert.equal(isProAccess(named(['atlas.pro'])), true)
  assert.equal(isProAccess(named(['research.ai'])), false, 'Free holds it too')
  assert.equal(isProAccess(named([])), false)
})
