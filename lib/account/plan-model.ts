/*
 * The account's plan, read from one place: `GET /v1/accounts/{id}/access`
 * (finance-backend `app/platform_access_api.py`). `lib/platform-server.ts` checks
 * the answer; this turns it into what the site says. Pure: no request, no session.
 *
 * Two facts, never one. `plan_key` names the plan, and still says `pro` after the
 * subscription ended; `allowed` says what is open now.
 */
import { featureState, type FeatureKey } from '../feature-access'
import type { PlatformAccess, PlatformFeature } from '../platform-server'
import { LAB_BASE } from '../model-lab/ia'
import { HISTORY_YEARS, historyTier } from '../statement-period'
import type { AccountPlanModel, KnownPlan, PlanKey, PlanRow, PlanRowState } from './model'

type Decision = Pick<PlatformFeature, 'allowed' | 'reason'> & Partial<Pick<PlatformFeature, 'plan_key' | 'grant_source' | 'requires_reservation'>>
type Access = Readonly<{ features: Readonly<Record<string, Decision>> }>

/** The plans this site has a name of its own for. The backend can add one: nothing may break, or read as Free, on a name that is not here. */
const PLAN_NAMES: Readonly<Record<KnownPlan, string>> = { free: 'Free', pro: 'Pro', premium: 'Premium', internal: 'Internal' }

const isKnown = (key: string): key is KnownPlan => Object.hasOwn(PLAN_NAMES, key)

/** The name the answer carries, the same on every feature that has one. */
function namedPlan(access: Access): PlanKey | null {
  return Object.values(access.features).map((feature) => feature.plan_key).find(Boolean) ?? null
}

// The backend's refusals (`AuthorizationStore._decision`) that say the account holds no plan
// opening the feature. A paid plan opens it.
const NOT_IN_PLAN = 'entitlement_required'
const ENDED = new Set(['entitlement_expired', 'subscription_ineligible'])
// Refusals of a grant that exists, while billing is late, missing or past due.
const BILLING = new Set(['billing_stale', 'billing_unavailable', 'confirmed_period_expired', 'policy_unconfigured'])

/** What the Free plan holds too (finance-backend `app/platform_plans.py`): open, it says nothing about paying. */
const HELD_BY_FREE: ReadonlySet<string> = new Set<FeatureKey>(['research.ai'])

/** Whether a decision shows a right the plan holds, open to more than any account. */
function counts({ allowed, reason, requires_reservation }: Decision): boolean {
  return allowed ? reason !== 'account_access' : reason === 'usage_policy_unconfigured' && requires_reservation === true
}

/**
 * The site's one reading of "Pro" from the account's access, the platform's own (`market_reader` in
 * finance-backend `app/platform_authorization.py`): the account can use something its plan can hold, and
 * its plan is not Free. A right that waits only for a usage policy is the plan's all the same. An account
 * with no plan holds what it can use from a Stripe subscription, so it is Pro too. No single feature says
 * it: `research.ai` is in every plan. A feature open to any account (`account_access`) says nothing about
 * the plan, so it never counts. A plan this site does not know is read by what it opens: Pro when that is
 * more than Free holds.
 */
export function isProAccess(access: Access): boolean {
  const plan = namedPlan(access)
  if (plan === 'free') return false
  const opens = Object.entries(access.features).filter(([, decision]) => counts(decision)).map(([key]) => key)
  return plan === null || isKnown(plan) ? opens.length > 0 : opens.some((key) => !HELD_BY_FREE.has(key))
}

type PlanStatus = Pick<AccountPlanModel, 'key' | 'inForce'>

/** The paid feature whose refusal says why a paid plan opens nothing. No Free account has it. */
const PAID_FEATURE = 'rankings.read' satisfies FeatureKey

/**
 * The plan's name and whether it is in force. Without a served name: paid features open, or
 * closed only while billing is confirmed, is a paid plan whose name is not known (null);
 * anything else is Free. Pro is never guessed against Premium.
 */
export function planOf(access: Access): PlanStatus {
  const pro = isProAccess(access)
  const key = namedPlan(access)
  if (key === null) return { key: pro || awaitsBilling(access.features[PAID_FEATURE]) ? null : 'free', inForce: pro }
  return { key, inForce: pro || (!isKnown(key) && holds(access, key)) }
}

/**
 * Whether a plan this site does not know is in force though it is not Pro: the answer names it on a
 * feature it opens or leaves out, and no feature says that it ended or waits for billing.
 */
function holds(access: Access, key: PlanKey): boolean {
  const decisions = Object.values(access.features)
  return decisions.some(({ allowed, reason, plan_key }) => plan_key === key && (allowed || reason === NOT_IN_PLAN))
    && !decisions.some(({ reason }) => ENDED.has(reason) || BILLING.has(reason))
}

/** A paid plan that is named, or known to exist, and opens nothing now. */
export function planLapsed({ key, inForce }: PlanStatus): boolean {
  return key !== 'free' && !inForce
}

/**
 * The plan's name on the page. Paid without a name says that much and no more. A plan the site does
 * not know shows the backend's own name for it, as words: `team_plus` is "Team plus".
 */
export function planName(key: PlanKey | null): string {
  if (key === null) return 'Paid plan'
  if (isKnown(key)) return PLAN_NAMES[key]
  const words = key.replace(/[\s_-]+/g, ' ').trim()
  return words ? words[0].toLocaleUpperCase('en') + words.slice(1) : 'Paid plan'
}

/** A plan row's state in words, one wording for every page that lists the rows. */
export const PLAN_ROW_WORDS: Readonly<Record<PlanRowState, string>> = {
  open: 'Open',
  plan: 'With Pro',
  closed: 'Closed',
  'not-open': 'Not released yet',
  unknown: 'Not known',
}

/**
 * One feature's row: open or closed as `featureState` reads it for the whole site, and, when it is
 * locked, why. A reason this site does not know is never read as "buy a plan", and neither is any
 * refusal to an account whose paid plan has the feature: a lapsed one keeps its own tools closed, and
 * one in force has no known reason to refuse them. A plan the site does not know may leave one to Pro.
 */
export function rowState(access: Access, key: FeatureKey, plan: PlanStatus = planOf(access)): PlanRowState {
  const state = featureState(access, key)
  if (state === 'open') return 'open'
  if (state === 'closed') return 'not-open'
  const { reason } = access.features[key]
  const paid = plan.key !== 'free'
  if (reason === NOT_IN_PLAN && plan.key !== null && !isKnown(plan.key)) return 'plan'
  if (reason === NOT_IN_PLAN || ENDED.has(reason)) return paid ? (planLapsed(plan) ? 'closed' : 'unknown') : 'plan'
  return paid && BILLING.has(reason) ? 'closed' : 'unknown'
}

/** A Stripe grant is there and only its billing keeps it closed. An account without a grant has no source. */
function awaitsBilling(feature: Decision | undefined): boolean {
  return feature !== undefined && !feature.allowed && feature.grant_source === 'stripe' && BILLING.has(feature.reason)
}

/**
 * What a plan opens on the site, in the order a reader meets it. The watchlist (any account)
 * and the weekly picks (everyone) are not gated by plan, so they are not rows.
 *
 * - `export` follows `isProAccess`, the check its route makes (`app/api/stocks/[ticker]/export`).
 * - `research` is open to nobody, whatever the backend allows: the question box
 *   (`components/stocks/ai/AskQuestion.tsx`) sends nothing, and the backend refuses every new
 *   run. When answers are given, give this row their real gate. It leaves with the company's AI
 *   Research tab, once every reader has the assistant (`assistant`).
 * - `lab` needs more than the right: the backend also refuses a run without a balance, or on the
 *   internal plan without the Lab's own permission. Only the Lab's balance shows both.
 */
export function planRows(access: Access, { labRuns = false, assistant = false }: { labRuns?: boolean; assistant?: boolean } = {}): readonly PlanRow[] {
  const plan = planOf(access)
  const state = (feature: FeatureKey) => rowState(access, feature, plan)
  const lab = state('research.ai')
  return [
    { key: 'rankings', label: 'Picks in rank order', href: '/picks/long-term', state: state('rankings.read') },
    { key: 'atlas', label: 'Market Atlas Pro', href: '/markets/network', state: state('atlas.pro') },
    { key: 'export', label: 'Spreadsheet export', href: null, state: isProAccess(access) ? 'open' : state(PAID_FEATURE) },
    ...(assistant ? [] : [{ key: 'research', label: 'AI research', href: '/dashboard/research', state: 'not-open' } as const]),
    { key: 'lab', label: 'Model Lab runs', href: LAB_BASE, state: lab === 'open' && !labRuns ? 'unknown' : lab },
  ]
}

/**
 * The access answer as the account page draws it. `labRuns` is true only when the Model Lab
 * itself says this account has a balance to run with; leave it out and the row stays closed.
 */
export function accountPlanModel(access: PlatformAccess, options: { labRuns?: boolean; assistant?: boolean } = {}): AccountPlanModel {
  const { key, inForce } = planOf(access)
  const sync = access.commercial_sync
  const confirmed = sync?.last_confirmed_at
  return {
    key,
    inForce,
    rows: planRows(access, options),
    years: HISTORY_YEARS[historyTier({ isSignedIn: true, isPro: isProAccess(access) })] ?? 'all',
    billing: {
      accountId: access.account_id,
      canManage: access.can_manage_billing === true,
      // `not_confirmed`: no billing customer was ever reconciled for this account.
      hasCustomer: typeof sync?.status === 'string' && sync.status !== 'not_confirmed',
      confirmedAt: typeof confirmed === 'string' && Number.isFinite(Date.parse(confirmed)) ? confirmed : null,
    },
  }
}
