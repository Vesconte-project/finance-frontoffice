import 'server-only'
import { isProAccess } from './billing'
import { labContext } from './model-lab/context'
import { platformAccess, type PlatformAccess } from './platform-server'
import { LAB_BASE } from './model-lab/ia'

/*
 * What a plan opens on the site, each row tied to what gates it today
 * (`GET /v1/accounts/{id}/access`, the backend's feature catalog):
 * - `research.ai`: AI research and Model Lab tests (a run needs it);
 * - `rankings.read`: the ranked picks lists (`lib/picks-access.ts`);
 * - no feature: the spreadsheet export, open to every Pro account (`isProAccess`).
 * The watchlist (any account) and the weekly picks (everyone) are not gated by
 * plan, so they are not rows.
 */
export const PLAN_FEATURES = [
  { key: 'research', label: 'AI research', href: '/dashboard/research', feature: 'research.ai' },
  { key: 'lab', label: 'Model Lab runs', href: LAB_BASE, feature: 'research.ai' },
  { key: 'rankings', label: 'Picks in rank order', href: '/picks/long-term', feature: 'rankings.read' },
  { key: 'export', label: 'Spreadsheet export', href: null, feature: null },
] as const

export type PlanFeatureRow = Readonly<{ key: string; label: string; href: string | null; open: boolean }>

export type AccountAllowance = Readonly<{
  remaining: number
  limit: number
  unit: Readonly<{ one: string; many: string }>
  /** `credits` for customers, `budget` for admins (an internal budget). */
  kind: 'credits' | 'budget'
  /** Only a period end still ahead; a past one is dropped, never shown as current. */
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
      /** Each plan row and whether this account has it now, from its own feature decisions. */
      features: readonly PlanFeatureRow[]
      /** Null when no balance is served or it cannot be read. Never shown as zero. */
      allowance: AccountAllowance | null
    }>
  | Readonly<{ ok: false }>

/**
 * What the account page shows about the plan, read from verified contracts only:
 * `GET /v1/accounts/{id}/access` (plan, feature decisions, billing rights, billing
 * customer) and the Model Lab viewer's quota (the reader-facing credit balance).
 * Nothing is derived beyond them: no price, renewal date or invoice, which only
 * the billing portal holds.
 */
export async function loadAccountPlan(): Promise<AccountPlan> {
  let read
  try {
    read = await platformAccess()
  } catch {
    return { ok: false }
  }
  const { access, account } = read
  return {
    ok: true,
    accountId: account.id,
    plan: isProAccess(access) ? 'pro' : 'free',
    canManageBilling: access.can_manage_billing === true,
    // `not_confirmed`: no billing customer was ever reconciled for this account.
    hasBillingCustomer: access.commercial_sync?.status !== undefined && access.commercial_sync.status !== 'not_confirmed',
    features: planFeatures(access),
    allowance: await readAllowance(),
  }
}

export function planFeatures(access: Pick<PlatformAccess, 'features'>): readonly PlanFeatureRow[] {
  return PLAN_FEATURES.map(({ key, label, href, feature }) => ({
    key,
    label,
    href,
    open: feature === null ? isProAccess(access) : access.features[feature]?.allowed === true,
  }))
}

async function readAllowance(): Promise<AccountAllowance | null> {
  try {
    const { viewer } = await labContext()
    const { quota } = viewer
    if (quota.remaining === null || quota.limit === null || quota.limit <= 0) return null
    const ends = quota.periodEndsAt ? Date.parse(quota.periodEndsAt) : Number.NaN
    return {
      remaining: quota.remaining,
      limit: quota.limit,
      unit: quota.unit,
      kind: quota.kind,
      periodEndsAt: Number.isFinite(ends) && ends > Date.now() ? quota.periodEndsAt : null,
    }
  } catch {
    // The Model Lab is not open for this account, or its balance did not load.
    return null
  }
}
