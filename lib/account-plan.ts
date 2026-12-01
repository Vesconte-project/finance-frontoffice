import 'server-only'
import { isProAccess } from './billing'
import { labContext } from './model-lab/context'
import { platformAccess } from './platform-server'

export type AccountAllowance = Readonly<{
  remaining: number
  limit: number
  unit: Readonly<{ one: string; many: string }>
  periodEndsAt: string | null
}>

export type AccountPlan =
  | Readonly<{
      ok: true
      /** The reader's own account id: the billing portal is opened for it. */
      accountId: string
      plan: 'free' | 'pro'
      /** Personal owner or organization admin (`can_manage_billing`). */
      canManageBilling: boolean
      /** A billing customer exists for the account: the portal has something to open. */
      hasBillingCustomer: boolean
      /** Null when the balance cannot be read or the plan has none. Never shown as zero. */
      allowance: AccountAllowance | null
    }>
  | Readonly<{ ok: false }>

/**
 * What the account page shows about the plan, read from verified contracts only:
 * `GET /v1/accounts/{id}/access` (plan, billing rights, billing customer) and the
 * Model Lab viewer's quota (the reader-facing credit balance). Nothing is derived
 * beyond them: no price, renewal date or invoice, which only the billing portal holds.
 */
export async function loadAccountPlan(): Promise<AccountPlan> {
  let read
  try {
    read = await platformAccess()
  } catch {
    return { ok: false }
  }
  const { access, account } = read
  const plan = isProAccess(access) ? 'pro' : 'free'
  return {
    ok: true,
    accountId: account.id,
    plan,
    canManageBilling: access.can_manage_billing === true,
    // `not_confirmed`: no billing customer was ever reconciled for this account.
    hasBillingCustomer: access.commercial_sync?.status !== undefined && access.commercial_sync.status !== 'not_confirmed',
    allowance: plan === 'pro' ? await readAllowance() : null,
  }
}

async function readAllowance(): Promise<AccountAllowance | null> {
  try {
    const { viewer } = await labContext()
    const { quota } = viewer
    if (quota.kind !== 'credits' || quota.remaining === null || quota.limit === null || quota.limit <= 0) return null
    return { remaining: quota.remaining, limit: quota.limit, unit: quota.unit, periodEndsAt: quota.periodEndsAt }
  } catch {
    // The Model Lab is not open for this account, or its balance did not load.
    return null
  }
}
