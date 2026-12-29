import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import Module from 'node:module'
import { createServer, type AddressInfo } from 'node:net'
import path from 'node:path'
import test from 'node:test'
import type { PlanRowState } from '../lib/account/model'
import { PlatformError } from '../lib/platform-client'
import { historyTier, HISTORY_YEARS } from '../lib/statement-period'
import { exportTicker } from '../lib/ticker-export'

/*
 * The account's plan as the site tells it, one test per kind of reader (ENG-947: Pro and
 * Premium read as Free, because "Pro" was read from `research.ai`, which no plan opens).
 *
 * The real modules run: the session, the access read and its checks, the viewer, the export's
 * gate and the account page's model. Only Clerk, the Model Lab's viewer and the network are
 * stood in for. The answers are what finance-backend's own decision code gave for each account
 * (`AuthorizationStore._decision`, policy 2026-12-04.1), never what would suit this site.
 *
 * One thing in them is not served yet: a plan's name on a Stripe grant. The backend writes those
 * grants without `plan_key` (`app/platform_billing_store.py`), so today a Stripe payer is the
 * `unnamed` account and only a plan an admin gave has a name. `pro`, `premium`, `lapsed` and
 * `billing-old` are what the same code answers once the grant carries its name.
 */

const USER = '00000000-0000-4000-8000-0000000000b1'
const ACCOUNT = '00000000-0000-4000-8000-0000000000a1'
const CONFIRMED = '2026-12-01T00:00:00Z'

type Feature = Record<string, unknown> & { allowed: boolean; reason: string }
type Facts = { plan: string | null; source: 'stripe' | 'admin' | null; reason: string; research?: string }

/** One account's answer: the two paid features share a decision, `research.ai` has its own. */
function answer({ plan, source, reason, research = 'feature_internal' }: Facts) {
  const open = (value: string) => value === 'authorized' || value === 'entitlement_active'
  const feature = (value: string, reservation = false): Feature => ({
    allowed: open(value), reason: value, policy_version: '2026-12-04.1', requires_reservation: reservation,
    usage_metric: reservation ? 'research_units' : null, grant_source: source, verified_at: source ? CONFIRMED : null,
    plan_key: plan, catalog_version: 'plans.2026-12-04.1',
  })
  const customer = source === 'stripe'
  return {
    account_id: ACCOUNT, policy_version: '2026-12-04.1', can_manage_billing: true,
    features: { 'atlas.pro': feature(reason), 'rankings.read': feature(reason), 'research.ai': feature(research, true) } as Record<string, Feature>,
    commercial_sync: {
      status: !customer ? 'not_confirmed' : reason === 'billing_stale' ? 'expired' : 'current',
      last_confirmed_at: customer ? CONFIRMED : null, operational_read_until: customer ? '2026-12-02T00:00:00Z' : null,
    },
    research_actions: { can_create: false, reason: open(research) ? 'Research usage policy is not configured unambiguously' : research },
  }
}

const ACCOUNTS = {
  none: answer({ plan: null, source: null, reason: 'entitlement_required' }),
  free: answer({ plan: 'free', source: 'admin', reason: 'entitlement_required' }),
  pro: answer({ plan: 'pro', source: 'stripe', reason: 'authorized' }),
  premium: answer({ plan: 'premium', source: 'stripe', reason: 'authorized' }),
  internal: answer({ plan: 'internal', source: 'admin', reason: 'entitlement_active', research: 'authorized' }),
  unnamed: answer({ plan: null, source: 'stripe', reason: 'authorized' }),
  lapsed: answer({ plan: 'pro', source: 'stripe', reason: 'subscription_ineligible' }),
  'billing-old': answer({ plan: 'pro', source: 'stripe', reason: 'billing_stale' }),
}

/* ---------- What is stood in for ---------- */

let signedIn = true
let served: { status: number; body: unknown } = { status: 200, body: ACCOUNTS.free }
let labStatus: 'available' | 'exhausted' | 'unavailable' = 'available'
let labReads = 0

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === 'server-only') return {}
  if (request === '@clerk/nextjs/server') return {
    auth: async () => ({ userId: signedIn ? 'user_test' : null, orgId: null, getToken: async () => 'test-token' }),
  }
  if (request.endsWith('model-lab/context')) return {
    labContext: async () => {
      labReads += 1
      const balance = labStatus === 'unavailable' ? null : labStatus === 'available' ? 78 : 0
      return { viewer: { quota: { kind: 'credits', unit: { one: 'coin', many: 'coins' }, remaining: balance, limit: balance === null ? null : 100, periodEndsAt: null, status: labStatus, reason: null } } }
    },
  }
  return load.call(this, request, ...rest)
}

const network = globalThis.fetch
process.env.BACKEND_BASE_URL = 'http://127.0.0.1:9'
globalThis.fetch = (async (input: string | URL | Request) => {
  const { pathname } = new URL(String(input))
  if (pathname === '/v1/me') return Response.json({ user: { id: USER }, accounts: [{ id: ACCOUNT, type: 'personal', status: 'active', role: 'owner', clerk_organization_id: null }] })
  if (pathname === `/v1/accounts/${ACCOUNT}/access`) return Response.json(served.body, { status: served.status })
  throw new Error(`unexpected request: ${pathname}`)
}) as typeof fetch

/** Everything the site says and opens for a signed-in reader whose access read answers this. */
async function reader(body: unknown, status = 200) {
  signedIn = true
  served = { status, body }
  labReads = 0
  const { getViewerAccess } = await import('../lib/billing')
  const { loadAccountPlan } = await import('../lib/account-plan')
  const { planLapsed } = await import('../lib/account/plan-model')
  const viewer = await getViewerAccess()
  const read = await loadAccountPlan()
  assert.ok(read.ok)
  const rows = Object.fromEntries(read.plan.rows.map((row) => [row.key, row.state])) as Record<string, PlanRowState>
  // One check for the export: what the row says is what the route does.
  assert.equal(rows.export === 'open', (await exportStatus()) !== 403)
  // Nobody gets an answer to a question yet, whatever the plan.
  assert.equal(rows.research, 'not-open')
  // The viewer and the account page name the same plan, and read as far back.
  assert.equal(viewer.plan, read.plan.key)
  assert.equal(viewer.lapsed, planLapsed(read.plan))
  assert.equal(viewer.isPro, read.plan.years === 'all')
  return { viewer, plan: read.plan, rows }
}

/** The CSV route's gate, with its own viewer check; past it, the upstream read is refused (503). */
async function exportStatus() {
  const { getViewerAccess } = await import('../lib/billing')
  const response = await exportTicker(new Request('http://localhost/api/stocks/QAS/export?dataset=prices'), 'QAS', {
    access: getViewerAccess, listing: async () => ({ state: 'available', currency: 'USD' }), read: async () => new Response(null, { status: 503 }),
  })
  return response.status
}

/* ---------- One test per kind of reader ---------- */

test('a visitor has no plan read, two years and no export', async () => {
  signedIn = false
  const { getViewerAccess } = await import('../lib/billing')
  const { loadAccountPlan } = await import('../lib/account-plan')
  const viewer = await getViewerAccess()
  assert.deepEqual(viewer, { userId: null, isSignedIn: false, plan: 'free', lapsed: false, isPro: false })
  assert.equal(HISTORY_YEARS[historyTier(viewer)], 2)
  assert.equal(await exportStatus(), 401)
  assert.deepEqual(await loadAccountPlan(), { ok: false })
})

test('Free: named Free, paid rows are Pro’s, five years, no billing', async () => {
  for (const body of [ACCOUNTS.free, ACCOUNTS.none]) {
    const { viewer, plan, rows } = await reader(body)
    assert.equal(plan.key, 'free')
    assert.equal(viewer.isPro, false)
    assert.deepEqual(rows, { rankings: 'plan', atlas: 'plan', export: 'plan', research: 'not-open', lab: 'not-open' })
    assert.equal(plan.years, 5)
    assert.deepEqual(plan.billing, { accountId: ACCOUNT, canManage: true, hasCustomer: false, confirmedAt: null })
    // A reader without the Lab's right never waits for the Lab.
    assert.equal(labReads, 0)
  }
})

for (const [key, name] of [['pro', 'Pro'], ['premium', 'Premium']] as const) {
  test(`${name}: named ${name}, in force, export open, AI and Lab not open`, async () => {
    const { planName } = await import('../lib/account/plan-model')
    const { viewer, plan, rows } = await reader(ACCOUNTS[key])
    assert.equal(plan.key, key)
    assert.equal(planName(plan.key), name)
    assert.equal(viewer.isPro, true)
    assert.deepEqual(rows, { rankings: 'open', atlas: 'open', export: 'open', research: 'not-open', lab: 'not-open' })
    assert.equal(plan.years, 'all')
    assert.deepEqual(plan.billing, { accountId: ACCOUNT, canManage: true, hasCustomer: true, confirmedAt: CONFIRMED })
  })
}

test('Internal: has its own name, and Lab runs are open only with a balance the Lab confirms', async () => {
  labStatus = 'available'
  const { plan, rows } = await reader(ACCOUNTS.internal)
  assert.equal(plan.key, 'internal')
  assert.equal(plan.inForce, true)
  assert.deepEqual(rows, { rankings: 'open', atlas: 'open', export: 'open', research: 'not-open', lab: 'open' })
  // The right is there and a run would be refused: not open, and not something a plan would open.
  for (const status of ['exhausted', 'unavailable'] as const) {
    labStatus = status
    assert.equal((await reader(ACCOUNTS.internal)).rows.lab, 'unknown')
  }
  labStatus = 'available'
})

test('paid without a name: everything paid is open and no name is guessed', async () => {
  const { planName } = await import('../lib/account/plan-model')
  const { viewer, plan, rows } = await reader(ACCOUNTS.unnamed)
  assert.equal(plan.key, null)
  assert.equal(plan.inForce, true)
  assert.equal(viewer.isPro, true)
  assert.doesNotMatch(planName(plan.key), /Pro|Premium|Free/)
  assert.deepEqual(rows, { rankings: 'open', atlas: 'open', export: 'open', research: 'not-open', lab: 'not-open' })
  assert.equal(plan.years, 'all')
})

test('a lapsed Pro: still named, opens nothing, five years, and can reach billing', async () => {
  const { planLapsed } = await import('../lib/account/plan-model')
  const { viewer, plan, rows } = await reader(ACCOUNTS.lapsed)
  assert.equal(plan.key, 'pro')
  assert.equal(plan.inForce, false)
  assert.equal(planLapsed(plan), true)
  assert.equal(viewer.isPro, false)
  // Its own tools are closed. "With Pro" would tell a Pro reader to buy what they have.
  assert.deepEqual(rows, { rankings: 'closed', atlas: 'closed', export: 'closed', research: 'not-open', lab: 'not-open' })
  assert.equal(plan.years, 5)
  assert.equal(plan.billing.canManage && plan.billing.hasCustomer, true)

  // An expired grant names the plan only on the features it held: that is one name, not a disagreement.
  const expired = answer({ plan: 'pro', source: 'stripe', reason: 'entitlement_expired' })
  Object.assign(expired.features['atlas.pro'], { reason: 'entitlement_required', plan_key: null, grant_source: null })
  const ended = await reader(expired)
  assert.equal(ended.plan.key, 'pro')
  assert.deepEqual([ended.rows.rankings, ended.rows.atlas, ended.rows.export], ['closed', 'closed', 'closed'])
  // Canceled and never named: nothing paid is left to name.
  const canceled = await reader(answer({ plan: null, source: 'stripe', reason: 'subscription_ineligible' }))
  assert.deepEqual([canceled.plan.key, canceled.rows.rankings], ['free', 'plan'])
})

test('billing old or past due: closed for now, never "buy a plan", never Free', async () => {
  // `policy_unconfigured` is what the backend answers for a past-due or trial subscription.
  for (const reason of ['billing_stale', 'billing_unavailable', 'confirmed_period_expired', 'policy_unconfigured']) {
    for (const name of ['pro', null]) {
      const { viewer, plan, rows } = await reader(answer({ plan: name, source: 'stripe', reason }))
      assert.equal(plan.key, name, reason)
      assert.equal(plan.inForce, false)
      assert.equal(viewer.isPro, false)
      assert.deepEqual(rows, { rankings: 'closed', atlas: 'closed', export: 'closed', research: 'not-open', lab: 'not-open' }, reason)
      assert.equal(plan.billing.hasCustomer, true)
    }
  }
})

test('a refusal this site does not know stays not known, and one plan’s refusal is never read into another', async () => {
  const model = await import('../lib/account/plan-model')
  const rowState = (decision: { allowed: boolean; reason: string }, plan: { key: string | null; inForce: boolean }) =>
    model.rowState({ features: { 'rankings.read': decision } }, 'rankings.read', plan)
  const refused = (reason: string) => ({ allowed: false, reason })
  const free = { key: 'free', inForce: false } as const
  const pro = { key: 'pro', inForce: true } as const
  const lapsed = { key: 'pro', inForce: false } as const
  const unnamed = { key: null, inForce: false } as const
  for (const plan of [free, pro, lapsed, unnamed]) {
    assert.equal(model.rowState({ features: {} }, 'rankings.read', plan), 'not-open', 'a feature that is not served is not released (lib/feature-access.ts)')
    assert.equal(rowState(refused('a reason added later'), plan), 'unknown')
    assert.equal(rowState(refused('feature_internal'), plan), 'not-open')
    assert.equal(rowState({ allowed: true, reason: 'authorized' }, plan), 'open')
  }
  for (const reason of ['entitlement_required', 'entitlement_expired', 'subscription_ineligible']) {
    assert.deepEqual([free, pro, lapsed, unnamed].map((plan) => rowState(refused(reason), plan)), ['plan', 'unknown', 'closed', 'closed'], reason)
  }
  // Late billing is a reason only where there is something billed.
  for (const reason of ['billing_stale', 'billing_unavailable', 'confirmed_period_expired', 'policy_unconfigured']) {
    assert.deepEqual([free, lapsed, unnamed].map((plan) => rowState(refused(reason), plan)), ['unknown', 'closed', 'closed'], reason)
  }
  // The whole answer, with a reason nobody has written yet.
  const { rows } = await reader(answer({ plan: 'pro', source: 'stripe', reason: 'a reason added later' }))
  assert.deepEqual([rows.rankings, rows.atlas, rows.export], ['unknown', 'unknown', 'unknown'])
})

test('a read that failed is not a plan: the page says so and nothing reads as Free', async () => {
  signedIn = true
  const { getViewerAccess } = await import('../lib/billing')
  const { loadAccountPlan } = await import('../lib/account-plan')
  served = { status: 503, body: { detail: 'Platform authorization is not configured' } }
  assert.deepEqual(await loadAccountPlan(), { ok: false })
  await assert.rejects(getViewerAccess(), (error: unknown) => error instanceof PlatformError && error.status === 503)
})

/* ---------- The answer's shape ---------- */

test('a plan the site has no name for shows its own name and what it opens, never Free, never an error', async () => {
  const { planName, planLapsed } = await import('../lib/account/plan-model')
  const team = await reader(answer({ plan: 'team_plus', source: 'stripe', reason: 'authorized' }))
  assert.equal(planName(team.plan.key), 'Team plus')
  assert.deepEqual([team.plan.inForce, team.viewer.isPro, team.plan.years], [true, true, 'all'])
  assert.deepEqual(team.rows, { rankings: 'open', atlas: 'open', export: 'open', research: 'not-open', lab: 'not-open' })
  // A name that is also a word of the language is still only a name.
  assert.equal(planName((await reader(answer({ plan: 'toString', source: 'stripe', reason: 'authorized' }))).plan.key), 'ToString')

  // One that opens none of the paid tools is in force with less: Pro has them, and nothing is said to have ended.
  const starter = await reader(answer({ plan: 'starter', source: 'stripe', reason: 'entitlement_required' }))
  assert.equal(planName(starter.plan.key), 'Starter')
  assert.deepEqual([starter.plan.inForce, planLapsed(starter.plan), starter.viewer.isPro, starter.plan.years], [true, false, false, 5])
  assert.deepEqual([starter.rows.rankings, starter.rows.atlas, starter.rows.export], ['plan', 'plan', 'plan'])

  // Ended, or waiting for billing: closed, as for any paid plan.
  for (const reason of ['subscription_ineligible', 'entitlement_expired', 'billing_stale']) {
    const ended = await reader(answer({ plan: 'team_plus', source: 'stripe', reason }))
    assert.equal(planLapsed(ended.plan), true, reason)
    assert.deepEqual([ended.rows.rankings, ended.rows.atlas, ended.rows.export], ['closed', 'closed', 'closed'], reason)
  }
})

test('two names for one account, or one that is not text, is refused as a broken answer', async () => {
  signedIn = true
  const { getViewerAccess } = await import('../lib/billing')
  const { loadAccountPlan } = await import('../lib/account-plan')
  const disagreeing = structuredClone(ACCOUNTS.pro)
  disagreeing.features['atlas.pro'].plan_key = 'premium'
  const nameless = structuredClone(ACCOUNTS.pro)
  for (const feature of Object.values(nameless.features)) feature.plan_key = 7
  for (const body of [nameless, disagreeing]) {
    served = { status: 200, body }
    assert.deepEqual(await loadAccountPlan(), { ok: false })
    await assert.rejects(getViewerAccess(), (error: unknown) => error instanceof PlatformError && error.status === 502)
  }
})

test('an older backend that sends no plan facts still answers, with the name not served', async () => {
  const older = (body: (typeof ACCOUNTS)['pro']) => {
    const copy = structuredClone(body)
    for (const feature of Object.values(copy.features)) for (const key of ['plan_key', 'grant_source', 'verified_at']) delete feature[key]
    delete (copy.features as Record<string, unknown>)['atlas.pro']
    return copy
  }
  const paid = await reader(older(ACCOUNTS.pro))
  assert.equal(paid.plan.key, null)
  assert.equal(paid.plan.inForce, true)
  assert.equal(paid.rows.atlas, 'not-open')
  assert.equal((await reader(older(ACCOUNTS.free))).plan.key, 'free')
})

/* ---------- What the rows rest on ---------- */

test('the export route and its row make one check, and the question box still sends nothing', () => {
  const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), 'utf8')
  assert.match(read('app/api/stocks/[ticker]/export/route.ts'), /access: async \(\) => \{\s*try \{ return await getViewerAccess\(\) \}/)
  // The day this box asks the backend, the `research` row in lib/account/plan-model.ts needs its real gate.
  assert.doesNotMatch(read('components/stocks/ai/AskQuestion.tsx'), /fetch\(|action=|useActionState|from '@\//)
})

test('the browser QA backend answers what the real one does, plan by plan', async () => {
  const port = await new Promise<number>((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port: free } = probe.address() as AddressInfo
      probe.close(() => resolve(free))
    })
  })
  const env: NodeJS.ProcessEnv = { ...process.env, E2E_BACKEND_STUB_PORT: String(port) }
  delete env.E2E_STUB_ACCOUNT
  delete env.E2E_STUB_TIER
  const stub = spawn(process.execPath, ['scripts/e2e-backend-stub.mjs'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  try {
    await new Promise<void>((resolve, reject) => {
      stub.stdout.once('data', () => resolve())
      stub.once('exit', (code) => reject(new Error(`the stub stopped (${code})`)))
    })
    const base = `http://127.0.0.1:${port}`
    const access = () => network(`${base}/v1/accounts/${ACCOUNT}/access`, { headers: { authorization: 'Bearer test' } })
    assert.deepEqual(await (await access()).json(), ACCOUNTS.free, 'free is where it starts')
    for (const [plan, expected] of Object.entries(ACCOUNTS)) {
      assert.equal((await network(`${base}/__qa/account?plan=${plan}`, { method: 'POST' })).status, 200)
      assert.deepEqual(await (await access()).json(), expected, plan)
    }
    await network(`${base}/__qa/account?plan=down`, { method: 'POST' })
    assert.equal((await access()).status, 503)
    assert.equal((await network(`${base}/__qa/account?plan=gold`, { method: 'POST' })).status, 422)
  } finally {
    stub.removeAllListeners('exit')
    stub.kill('SIGTERM')
  }
})
