/*
 * The reader's plan, for the plans page: the platform's access answer turned into one of the states
 * the page can draw. Pure: no request, no session. How an answer names a plan is decided in one place
 * for the whole site (`planOf`, lib/account/plan-model.ts).
 */
import { planOf } from '../../lib/account/plan-model'
import type { PlatformAccess, PlatformAccount } from '../../lib/platform-server'
import type { ReaderPlan } from './words'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** The plans in force that this page has words for. */
const PAID = ['pro', 'premium', 'internal'] as const satisfies readonly ReaderPlan[]

/** The account this session acts for, from `GET /v1/me`: the organization's, or the reader's own. Null when there is none to ask about. */
export function sessionAccountId(me: unknown, orgId: string | null | undefined): string | null {
  const accounts = (me as { accounts?: unknown } | null)?.accounts
  if (!Array.isArray(accounts)) return null
  const account = (accounts as Partial<PlatformAccount>[]).find((row) => (orgId
    ? row?.type === 'organization' && row.clerk_organization_id === orgId
    : row?.type === 'personal'))
  return account?.status === 'active' && typeof account.id === 'string' && UUID.test(account.id) ? account.id : null
}

/** The same refusals as the server's own read (`platformAccess`): another account's answer, one without its policy, a feature without a decision, two names for one plan. And one about no feature, which says nothing about a plan. */
function readable(answer: unknown, accountId: string): answer is PlatformAccess {
  const access = answer as Partial<PlatformAccess> | null
  if (access?.account_id !== accountId || typeof access.policy_version !== 'string' || !access.features || typeof access.features !== 'object') return false
  const features = Object.values(access.features)
  const names = new Set<unknown>(features.map((feature) => feature?.plan_key ?? null).filter((key) => key !== null))
  return features.length > 0 && features.every((feature) => typeof feature?.allowed === 'boolean' && typeof feature.reason === 'string')
    && names.size <= 1 && [...names].every((key) => typeof key === 'string')
}

/**
 * `GET /v1/accounts/{id}/access` as this page says it. A paid plan is the reader's only while it is in
 * force. One that ended, one with no name and one this page has no box for are `unknown`: nothing is
 * claimed, and nothing is offered in its place.
 */
export function readerPlanOf(answer: unknown, accountId: string): ReaderPlan {
  if (!readable(answer, accountId)) return 'unknown'
  const { key, inForce } = planOf(answer)
  if (key === 'free') return 'free'
  return (inForce && PAID.find((plan) => plan === key)) || 'unknown'
}
