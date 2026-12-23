import 'server-only'
import { platformAccess, type PlatformAccess } from './platform-server'

export type BillingPlan = 'free' | 'pro'

export type ViewerAccess = {
  userId: string | null
  isSignedIn: boolean
  plan: BillingPlan
  isPro: boolean
}

const DEFAULT_ACCESS: ViewerAccess = {
  userId: null,
  isSignedIn: false,
  plan: 'free',
  isPro: false,
}

export async function getViewerAccess(options: { publicPage?: boolean } = {}): Promise<ViewerAccess> {
  // Marketing pages deliberately have no Clerk middleware or per-user access.
  if (options.publicPage) return DEFAULT_ACCESS
  const { auth } = await import('@clerk/nextjs/server')
  const state = await auth()
  if (!state.userId) return DEFAULT_ACCESS
  const { access } = await platformAccess()
  const isPro = isProAccess(access)
  return { userId: state.userId, isSignedIn: true, plan: isPro ? 'pro' : 'free', isPro }
}

/** The plans finance-backend marks `pro` (`app/platform_plans.py`). */
const PRO_PLANS: ReadonlySet<string> = new Set(['pro', 'premium', 'internal'])

/**
 * The site's one reading of "Pro" from the account's access, shared with the account page. It is the
 * platform's own (`market_reader` in finance-backend `app/platform_authorization.py`): the account can
 * use something its plan can hold, and its plan is not Free. An account with no plan holds what it can
 * use from a Stripe subscription, so it is Pro too. No single feature says it: `research.ai` is in every
 * plan. A feature open to any account (`account_access`) says nothing about the plan, so it never counts.
 */
export function isProAccess(access: Pick<PlatformAccess, 'features'>): boolean {
  const decisions = Object.values(access.features).filter((decision) => decision.reason !== 'account_access')
  const plan = decisions.find((decision) => decision.plan_key)?.plan_key
  return decisions.some((decision) => decision.allowed) && (!plan || PRO_PLANS.has(plan))
}
