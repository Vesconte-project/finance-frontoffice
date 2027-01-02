import 'server-only'
import type { AccountPlanModel } from './account/model'
import { accountPlanModel } from './account/plan-model'
import { assistantReleased } from './assistant/released'
import { featureState } from './feature-access'
import { labContext } from './model-lab/context'
import { platformAccess, type PlatformAccess } from './platform-server'

export type AccountPlan = Readonly<{ ok: true; plan: AccountPlanModel }> | Readonly<{ ok: false }>

/**
 * What the account page shows about the plan, read from verified contracts only:
 * `GET /v1/accounts/{id}/access` (plan, feature decisions, billing rights, billing
 * customer) and, for an account that holds the Lab's right, whether the Model Lab
 * has a balance for it to run with. Nothing is derived beyond them: no price, renewal
 * date or invoice, which only the billing portal holds.
 */
export async function loadAccountPlan(): Promise<AccountPlan> {
  let access: PlatformAccess
  try {
    access = (await platformAccess()).access
  } catch {
    return { ok: false }
  }
  // Without the right there is nothing to run, so the page does not wait for the Lab.
  const [labRuns, assistant] = await Promise.all([featureState(access, 'research.ai') === 'open' && labCanRun(), assistantReleased()])
  return { ok: true, plan: accountPlanModel(access, { labRuns, assistant }) }
}

/** The Lab's own word on this account: whether it has a balance to run with. */
async function labCanRun(): Promise<boolean> {
  try {
    return (await labContext()).viewer.quota.status === 'available'
  } catch {
    // The Model Lab is not open for this account, or its balance did not load.
    return false
  }
}
