import { ManageBillingButton } from '@/components/account/AccountPlanActions'
import type { AccountPlanModel } from '@/lib/account/model'
import { billingAccess } from '@/lib/account/facts'
import { cn } from '@/lib/utils'
import styles from './Parts.module.css'

type ManageBillingProps = Readonly<{
  plan: Pick<AccountPlanModel, 'billing'>
  /** On the wrapper: the button inside is the site's own, with its own words and its own error dialog. */
  className?: string
}>

/** Opens the billing portal. Nothing unless this account has one and this reader may open it. */
export default function ManageBilling({ plan, className }: ManageBillingProps) {
  if (billingAccess(plan) !== 'portal') return null
  return (
    <span className={cn(styles.billing, className)} data-account-part="billing">
      <ManageBillingButton accountId={plan.billing.accountId} />
    </span>
  )
}
