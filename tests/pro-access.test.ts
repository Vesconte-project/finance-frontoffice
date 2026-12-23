import assert from 'node:assert/strict'
import test from 'node:test'
import { planFeatures } from '../lib/account-plan'
import { isProAccess } from '../lib/billing'

type Features = Parameters<typeof isProAccess>[0]['features']

/*
 * `GET /v1/accounts/{id}/access` as finance-backend answers it (`AccessStore._decision`): `research.ai`
 * is in every plan but open to `internal` alone, or, once released, to all of them.
 */
const FEATURES = ['atlas.pro', 'rankings.read', 'research.ai'] as const
const PLANS = {
  free: ['research.ai'],
  pro: FEATURES,
  premium: FEATURES,
  internal: FEATURES,
} as const

function access(plan: keyof typeof PLANS, research: 'internal' | 'released'): { features: Features } {
  return {
    features: Object.fromEntries(FEATURES.map((feature) => {
      const inPlan = (PLANS[plan] as readonly string[]).includes(feature)
      const held = feature === 'research.ai' && research === 'internal' && plan !== 'internal'
      return [feature, { allowed: inPlan && !held, reason: held ? 'feature_internal' : inPlan ? 'authorized' : 'entitlement_required', plan_key: plan }]
    })),
  }
}

const exportRow = (features: Features) => planFeatures({ features }).find((row) => row.key === 'export')?.open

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

test('the AI research and Model Lab rows still follow their own feature', () => {
  const rows = (research: 'internal' | 'released') => planFeatures(access('pro', research)).filter((row) => ['research', 'lab'].includes(row.key)).map((row) => row.open)
  assert.deepEqual(rows('internal'), [false, false])
  assert.deepEqual(rows('released'), [true, true])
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
  const open = { 'some.feature': { allowed: true, reason: 'account_access', plan_key: null } }
  assert.equal(isProAccess({ features: open }), false)
  assert.equal(isProAccess({ features: { ...open, ...access('pro', 'internal').features } }), true)
  assert.equal(isProAccess({ features: { ...open, ...access('free', 'internal').features } }), false)
})
