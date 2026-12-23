import 'server-only'
import { cache } from 'react'
import { backendOriginHeaders } from './backend-origin'
import { auth } from '@clerk/nextjs/server'
import { headers } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import { createPlatformClient, PlatformError } from './platform-client'
import { reportPlatformSessionFailure, type PlatformSessionPhase } from './platform-session-diagnostics'

export type PlatformAccount = {
  id: string; type: 'personal' | 'organization'; status: 'active' | 'suspended' | 'closed'
  role: 'owner' | 'admin' | 'member' | 'unmapped'; clerk_organization_id: string | null
}
export type PlatformAccess = {
  account_id: string; policy_version: string; can_manage_billing: boolean
  /** `plan_key`: the account's plan, the same on every feature; null for a subscription with no named plan. */
  features: Record<string, { allowed: boolean; reason: string; plan_key?: string | null }>
  commercial_sync: { status: string; last_confirmed_at: string | null; operational_read_until: string | null }
  research_actions: Record<string, unknown> | null
}
export type PlatformSession = Awaited<ReturnType<typeof platformSession>>

/** There is no account to ask about: signed out, an organization the Backend does not know, or an account that is not active. */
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

/** Resolve the active Clerk organization to an account verified by the Backend. */
export async function platformSession() {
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
    if (account.status !== 'active') throw new NoActiveAccount(403)
    return { request, account, clerkUserId: session.userId, userId: me.user.id }
  } catch (error) {
    unstable_rethrow(error)
    reportPlatformSessionFailure(phase, error)
    throw error
  }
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
    return { ...session, access }
  } catch (error) {
    reportPlatformSessionFailure(phase, error)
    throw error
  }
})
