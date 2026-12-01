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

/** The site's one reading of "Pro" from the account's access, shared with the account page. */
export function isProAccess(access: Pick<PlatformAccess, 'features'>): boolean {
  return access.features['research.ai']?.allowed === true
}
