import 'server-only'
import { isProAccess, planLapsed, planOf } from './account/plan-model'
import type { PlanKey } from './account/model'
import { isAccountClosing } from './platform-client'
import { platformAccess, type PlatformAccess } from './platform-server'

// One reading of "Pro" for the server and the browser: lib/account/plan-model.ts.
export { isProAccess } from './account/plan-model'

/** The plan the account page names. Null: paid, and no name for it is served. */
export type BillingPlan = PlanKey | null

export type ViewerAccess = {
  userId: string | null
  isSignedIn: boolean
  /** A name to show. It outlives the subscription, so nothing opens on it: read `isPro`. */
  plan: BillingPlan
  /** A paid plan that opens nothing now. */
  lapsed: boolean
  /** Paid features are open now. */
  isPro: boolean
}

const DEFAULT_ACCESS: ViewerAccess = {
  userId: null,
  isSignedIn: false,
  plan: 'free',
  lapsed: false,
  isPro: false,
}

export async function getViewerAccess(options: { publicPage?: boolean } = {}): Promise<ViewerAccess> {
  // Marketing pages deliberately have no Clerk middleware or per-user access.
  if (options.publicPage) return DEFAULT_ACCESS
  const { auth } = await import('@clerk/nextjs/server')
  const state = await auth()
  if (!state.userId) return DEFAULT_ACCESS
  let access: PlatformAccess
  try {
    access = (await platformAccess()).access
  } catch (error) {
    // A closed account has no access of its own: the market pages answer it as they answer a visitor.
    if (isAccountClosing(error)) return DEFAULT_ACCESS
    throw error
  }
  const plan = planOf(access)
  return { userId: state.userId, isSignedIn: true, plan: plan.key, lapsed: planLapsed(plan), isPro: isProAccess(access) }
}
