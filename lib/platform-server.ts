import 'server-only'
import { cache } from 'react'
import { backendOriginHeaders } from './backend-origin'
import { auth } from '@clerk/nextjs/server'
import { headers } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import { ACCOUNT_CLOSING } from './account/closing'
import { createPlatformClient, PlatformError } from './platform-client'
import { reportPlatformSessionFailure, type PlatformSessionPhase } from './platform-session-diagnostics'
import type { PlanKey } from './account/model'

export type PlatformAccount = {
  id: string; type: 'personal' | 'organization'; status: 'active' | 'suspended' | 'closing' | 'closed'
  role: 'owner' | 'admin' | 'member' | 'unmapped'; clerk_organization_id: string | null
}
export type PlatformFeature = {
  allowed: boolean; reason: string
  /** The feature is used against a balance: the right is held even while no policy gives it one. */
  requires_reservation?: boolean
  /**
   * The account's plan, the same on every feature that names one. Null when none is selected, and for a
   * subscription with no named plan. The backend can name a plan this site does not know yet.
   */
  plan_key: PlanKey | null
  grant_source: 'stripe' | 'admin' | null
  verified_at: string | null
}
export type PlatformAccess = {
  account_id: string; policy_version: string; can_manage_billing: boolean
  features: Record<string, PlatformFeature>
  commercial_sync: { status: string; last_confirmed_at: string | null; operational_read_until: string | null }
  research_actions: Record<string, unknown> | null
}
export type PlatformSession = Awaited<ReturnType<typeof platformSession>>

/**
 * There is no account to ask about: signed out, an organization the Backend does not know, or an
 * account that is not active. One that waits to be deleted says so in its detail (`isAccountClosing`).
 */
export class NoActiveAccount extends PlatformError {}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function platformEnabled() {
  const mode = process.env.NEXT_PUBLIC_PLATFORM_API_ENABLED
  if (mode === undefined || mode === 'false') return false
  if (mode !== 'true') throw new PlatformError(503)
  return true
}

/**
 * Clerk's reasons for calling a request signed out while the browser still holds its session. The
 * session token lives about a minute; a page load renews it at Clerk, but a request made by an
 * open page just goes without a reader until the browser has the next token.
 */
const LAPSED = /^(?:session-token-expired|session-token-iat-before-client-uat|client-uat-but-no-session-token)/

async function sessionLapsed() {
  return LAPSED.test((await headers()).get('x-clerk-auth-reason') ?? '')
}

/**
 * Resolve the active Clerk organization to an account verified by the Backend, whatever its status:
 * for the page of an account that waits to be deleted. Everything else asks `platformSession`.
 * Read once per rendered request.
 */
export const platformIdentity = cache(async () => {
  let phase: PlatformSessionPhase = 'identity'
  try {
    const session = await auth()
    // A lapsed token is not an absent reader: the same 401, but nothing is known about the account.
    if (!session.userId) throw await sessionLapsed() ? new PlatformError(401) : new NoActiveAccount(401)
    phase = 'client'
    const request = createPlatformClient({ baseUrl: process.env.BACKEND_BASE_URL || '',
      originHeaders: backendOriginHeaders,
      // Server auth has no skipCache option. An explicit lifetime requests a new
      // default session token from Clerk on the single 401 retry, never a template.
      getToken: options => session.getToken(options?.skipCache ? { expiresInSeconds: 60 } : undefined) })
    phase = 'account_request'
    const response = await request('/me')
    phase = 'account_response'
    const me = await response.json() as { user?: { id?: unknown }; accounts?: PlatformAccount[] }
    phase = 'account_validation'
    if (!me.user || typeof me.user.id !== 'string' || !uuid.test(me.user.id) || !Array.isArray(me.accounts))
      throw new PlatformError(502)
    phase = 'account_selection'
    const account = me.accounts.find(row => session.orgId
      ? row.type === 'organization' && row.clerk_organization_id === session.orgId
      : row.type === 'personal')
    // Do not silently switch an unverified organization request to a personal account.
    if (!account || !uuid.test(account.id)) throw new NoActiveAccount(404)
    return { request, account, clerkUserId: session.userId, userId: me.user.id }
  } catch (error) {
    unstable_rethrow(error)
    reportPlatformSessionFailure(phase, error)
    throw error
  }
})

/** The same, for an active account only. */
export async function platformSession() {
  const identity = await platformIdentity()
  const { status } = identity.account
  if (status !== 'active') throw new NoActiveAccount(403, null, status === 'closing' ? ACCOUNT_CLOSING : null)
  return identity
}

/** The account's access answer, read once per rendered request: a page, its layout and its data ask for the same one. */
export const platformAccess = cache(async () => {
  const session = await platformSession()
  let phase: PlatformSessionPhase = 'access_request'
  try {
    const response = await session.request(`/accounts/${session.account.id}/access`)
    phase = 'access_response'
    const access = await response.json() as PlatformAccess
    if (access.account_id !== session.account.id || !access.features || typeof access.policy_version !== 'string')
      throw new PlatformError(502)
    for (const feature of Object.values(access.features))
      if (!feature || typeof feature.allowed !== 'boolean' || typeof feature.reason !== 'string') throw new PlatformError(502)
    return { ...session, access: { ...access, features: planFacts(access.features) } }
  } catch (error) {
    reportPlatformSessionFailure(phase, error)
    throw error
  }
})

/**
 * The features with their plan facts checked. An account has one plan (finance-backend
 * `active_plan`), so two different names are refused; which names exist is the backend's to say. A
 * feature without a name is not a disagreement: an older backend does not send `plan_key`,
 * and an expired grant names the plan only on the features it held. The source and the date
 * decide nothing, so an unreadable one reads as not served.
 */
function planFacts(features: PlatformAccess['features']): PlatformAccess['features'] {
  const named = new Set<unknown>(Object.values(features).map((feature) => feature.plan_key ?? null).filter((key) => key !== null))
  if (named.size > 1 || [...named].some((key) => typeof key !== 'string')) throw new PlatformError(502)
  return Object.fromEntries(Object.entries(features).map(([key, feature]) => [key, {
    ...feature,
    plan_key: feature.plan_key ?? null,
    grant_source: feature.grant_source === 'stripe' || feature.grant_source === 'admin' ? feature.grant_source : null,
    verified_at: typeof feature.verified_at === 'string' && Number.isFinite(Date.parse(feature.verified_at)) ? feature.verified_at : null,
  }]))
}
