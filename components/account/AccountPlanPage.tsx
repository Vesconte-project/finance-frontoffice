import Link from 'next/link'
import { Check, Lock } from 'lucide-react'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import type { AccountAllowance, AccountPlan } from '@/lib/account-plan'
import { stateCopy } from '@/lib/state-copy'
import { AccountRetry, ManageBillingButton } from './AccountPlanActions'
import styles from './Account.module.css'

const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/*
 * What each plan opens on the site today, as the site gates it: the watchlist
 * needs an account; weekly picks are free; the ranked lists and the spreadsheet
 * export need Pro (`picks.pro-only`, `export.pro-only`).
 */
const INCLUDED = [
  { key: 'watchlist', label: 'Watchlist', href: '/dashboard/watchlist', pro: false },
  { key: 'weekly', label: 'Weekly picks', href: '/picks/weekly', pro: false },
  { key: 'ranked', label: 'Picks in rank order', href: '/picks/long-term', pro: true },
  { key: 'export', label: 'Spreadsheet export', href: null, pro: true },
] as const

/** The Vesconte plan page, drawn inside Clerk's profile frame at /account/plan. */
export default function AccountPlanPage({ plan }: { plan: AccountPlan }) {
  if (!plan.ok) {
    const failed = stateCopy('account.plan.failed')
    return (
      <div className={styles.planPage}>
        <h2 className={styles.pageTitle}>Plan</h2>
        <PromptPanel
          surface="inline"
          status={failed.status}
          statusLabel={failed.statusLabel}
          title={failed.title}
          actions={<AccountRetry label={failed.primary} />}
        />
      </div>
    )
  }

  const pro = plan.plan === 'pro'
  return (
    <div className={styles.planPage} data-account-plan={plan.plan}>
      <h2 className={styles.pageTitle}>Plan</h2>

      <section className={styles.row} aria-labelledby="account-plan-current">
        <h3 id="account-plan-current" className={styles.rowTitle}>Current plan</h3>
        <div className={styles.rowBody}>
          <p className={styles.planName}>{pro ? 'Pro' : 'Free'}</p>
          <div className={styles.planActions}>
            {!pro ? (
              <Link href="/pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>
                See plans
              </Link>
            ) : plan.canManageBilling && plan.hasBillingCustomer ? (
              <ManageBillingButton accountId={plan.accountId} />
            ) : null}
            {pro && !plan.canManageBilling ? <span className={styles.quiet}>An admin manages billing</span> : null}
          </div>
        </div>
      </section>

      {plan.allowance ? <AllowanceRow allowance={plan.allowance} /> : null}

      <section className={styles.row} aria-labelledby="account-plan-compare">
        <h3 id="account-plan-compare" className={styles.rowTitle}>By plan</h3>
        <table className={styles.compare}>
          <thead>
            <tr>
              <td />
              {(['free', 'pro'] as const).map((column) => (
                <th key={column} scope="col" data-current={plan.plan === column ? '' : undefined}>
                  {column === 'pro' ? 'Pro' : 'Free'}
                  {plan.plan === column ? <span className="sr-only">, your plan</span> : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {INCLUDED.map((item) => (
              <tr key={item.key}>
                <th scope="row">
                  {item.href ? (
                    <Link href={item.href} className={styles.compareLink}>
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                </th>
                {(['free', 'pro'] as const).map((column) => {
                  const open = column === 'pro' || !item.pro
                  return (
                    <td key={column} data-current={plan.plan === column ? '' : undefined} data-open={open ? '' : undefined}>
                      {open ? (
                        <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                      )}
                      <span className="sr-only">{open ? 'Included' : 'Not included'}</span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

/** The credit balance for the period: what is left, out of how much, and until when. */
function AllowanceRow({ allowance }: { allowance: AccountAllowance }) {
  const left = Math.round(allowance.remaining * 10) / 10
  const share = Math.max(0, Math.min(100, (allowance.remaining / allowance.limit) * 100))
  const unit = left === 1 ? allowance.unit.one : allowance.unit.many
  const resets = allowance.periodEndsAt ? dayMonthYear.format(new Date(allowance.periodEndsAt)) : null
  return (
    <section className={styles.row} aria-labelledby="account-plan-allowance">
      <h3 id="account-plan-allowance" className={styles.rowTitle}>Allowance</h3>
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
          aria-label={`${allowance.unit.many} left`}
        >
          <i style={{ width: `${share}%` }} />
          {[25, 50, 75].map((tick) => (
            <b key={tick} style={{ left: `${tick}%` }} aria-hidden="true" />
          ))}
        </div>
        {resets ? (
          <p className={styles.quiet}>
            Period ends <time dateTime={allowance.periodEndsAt ?? undefined} className={styles.mono}>{resets}</time>
          </p>
        ) : null}
      </div>
    </section>
  )
}
