import type { Metadata } from 'next'
import AccountPlanPage from '@/components/account/AccountPlanPage'
import AccountView from '@/components/account/AccountView'
import { loadAccountPlan } from '@/lib/account-plan'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Account | Vesconte',
  robots: { index: false, follow: false },
}

/*
 * One route for every account page. Clerk's <UserProfile /> is mounted here with
 * path routing, so /account is the profile, /account/security its security page,
 * and /account/plan the Vesconte plan page added as a custom page. The proxy
 * protects the route; a signed-out reader is sent to sign in.
 */
export default async function AccountPage() {
  const plan = await loadAccountPlan()
  return <AccountView plan={plan.ok ? plan.plan : null} planPage={<AccountPlanPage plan={plan} />} />
}
