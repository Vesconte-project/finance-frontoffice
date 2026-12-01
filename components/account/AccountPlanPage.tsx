import Link from 'next/link'
import { Check, Lock } from 'lucide-react'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import type { AccountAllowance, AccountPlan, PlanFeatureRow } from '@/lib/account-plan'
import { stateCopy } from '@/lib/state-copy'
import { AccountRetry, ManageBillingButton } from './AccountPlanActions'
import styles from './Account.module.css'

const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/*
 * The Vesconte plan page, drawn inside the profile frame at /account/plan. The
 * plan's name is in the identity band above, so the page starts with what the
 * plan opens: on Free, the invite to Pro with one point per gated row; on Pro,
 * the rows side by side with this account's own decisions, then billing.
 */
export default function AccountPlanPage({ plan }: { plan: AccountPlan }) {
  if (!plan.ok) {
    const failed = stateCopy('account.plan.failed')
    return (
      <div className={styles.planPage}>
        <h2 className={styles.pageTitle}>Plan</h2>
        <div className={styles.planBlock}>
          <PromptPanel
            surface="inline"
            status={failed.status}
            statusLabel={failed.statusLabel}
            title={failed.title}
            actions={<AccountRetry label={failed.primary} />}
          />
        </div>
      </div>
    )
  }

  const pro = plan.plan === 'pro'
  // The Lab balance only means something where the Lab is open; a Free account sees the Lab among Pro's points.
  const labOpen = plan.features.some((feature) => feature.key === 'lab' && feature.open)
  const billing = pro && plan.canManageBilling && plan.hasBillingCustomer
  const adminBilling = pro && !plan.canManageBilling

  return (
    <div className={styles.planPage} data-account-plan={plan.plan}>
      <h2 className={styles.pageTitle}>Plan</h2>

      {pro ? <CompareRow features={plan.features} /> : <ProInvite features={plan.features} />}

      {plan.allowance && labOpen ? <AllowanceRow allowance={plan.allowance} /> : null}

      {billing || adminBilling ? (
        <section className={styles.row} aria-labelledby="account-plan-billing">
          <h3 id="account-plan-billing" className={styles.rowTitle}>Billing</h3>
          <div className={styles.rowBody}>
            {billing ? <ManageBillingButton accountId={plan.accountId} /> : <span className={styles.quiet}>An admin manages billing</span>}
          </div>
        </section>
      ) : null}
    </div>
  )
}

/** Free: what Pro opens, as the inline invite panel and its constellation band. */
function ProInvite({ features }: { features: readonly PlanFeatureRow[] }) {
  const invite = stateCopy('account.plan.free')
  const points = features.filter((feature) => !feature.open).map((feature) => feature.label)
  return (
    <div className={styles.planBlock} data-account-invite="">
      <PromptPanel
        surface="inline"
        status={invite.status}
        statusLabel={invite.statusLabel}
        title={invite.title}
        points={points}
        actions={
          <Link href="/pricing" className={buttonClass({ variant: 'primary', size: 'md' })}>
            {invite.primary}
          </Link>
        }
      />
    </div>
  )
}

/** Pro: each gated row, Free beside Pro, the Pro column from this account's own decisions. */
function CompareRow({ features }: { features: readonly PlanFeatureRow[] }) {
  return (
    <section className={styles.row} aria-labelledby="account-plan-compare">
      <h3 id="account-plan-compare" className={styles.rowTitle}>By plan</h3>
      <table className={styles.compare}>
        <thead>
          <tr>
            <td />
            <th scope="col">Free</th>
            <th scope="col" data-current="">
              Pro<span className="sr-only">, your plan</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {features.map((feature) => (
            <tr key={feature.key}>
              <th scope="row">
                {feature.href ? (
                  <Link href={feature.href} className={styles.compareLink}>
                    {feature.label}
                  </Link>
                ) : (
                  feature.label
                )}
              </th>
              <Cell open={false} />
              <Cell open={feature.open} current />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function Cell({ open, current = false }: { open: boolean; current?: boolean }) {
  return (
    <td data-current={current ? '' : undefined} data-open={open ? '' : undefined}>
      {open ? <Check size={16} strokeWidth={1.75} aria-hidden="true" /> : <Lock size={14} strokeWidth={1.5} aria-hidden="true" />}
      <span className="sr-only">{open ? 'Included' : 'Not included'}</span>
    </td>
  )
}

/** The Model Lab balance for the period: what is left, out of how much, and until when. */
function AllowanceRow({ allowance }: { allowance: AccountAllowance }) {
  const left = Math.round(allowance.remaining * 10) / 10
  const share = Math.max(0, Math.min(100, (allowance.remaining / allowance.limit) * 100))
  const unit = left === 1 ? allowance.unit.one : allowance.unit.many
  const resets = allowance.periodEndsAt ? dayMonthYear.format(new Date(allowance.periodEndsAt)) : null
  const title = allowance.kind === 'budget' ? 'Lab budget' : 'Lab credits'
  return (
    <section className={styles.row} aria-labelledby="account-plan-allowance" data-account-allowance="">
      <h3 id="account-plan-allowance" className={styles.rowTitle}>{title}</h3>
      <div className={styles.rowBody}>
        <p className={styles.allowance}>
          <span className={styles.allowanceValue}>{left}</span>
          <span className={styles.quiet}>
            of {allowance.limit} {unit} left
          </span>
        </p>
        <div
          className={styles.meter}
          role="meter"
          aria-valuemin={0}
          aria-valuemax={allowance.limit}
          aria-valuenow={left}
          aria-label={`${title}: ${unit} left`}
        >
          <i style={{ width: `${share}%` }} />
          {[25, 50, 75].map((tick) => (
            <b key={tick} style={{ left: `${tick}%` }} aria-hidden="true" />
          ))}
        </div>
        <p className={styles.allowanceMeta}>
          <span>Spent on Model Lab tests</span>
          {resets ? (
            <span>
              Period ends <time dateTime={allowance.periodEndsAt ?? undefined} className={styles.mono}>{resets}</time>
            </span>
          ) : null}
          <Link href="/models" className={styles.inlineLink}>
            Open Model Lab
          </Link>
        </p>
      </div>
    </section>
  )
}
