'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { AccountPrompt, ManageBilling, SeePlans, useRetry } from '@/components/account/parts'
import PlanLines, { type PlanLinesRow } from '@/components/plans/PlanLines'
import MissingValue from '@/components/ui/MissingValue'
import Skeleton from '@/components/ui/Skeleton'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { billingAccess, closedLine, confirmedLine, planFacts, planName, rowStateLabel } from '@/lib/account/facts'
import type { AccountModel, AccountPlanModel, PlanRow } from '@/lib/account/model'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import Room from './Room'
import { PANEL_TITLES } from './panels'
import type { Reached } from './useReach'
import styles from './Plan.module.css'

const copy = ACCOUNT_COPY.plan
/** As many rows as a plan has, so the panel keeps its height when they arrive. */
const WAITING: readonly PlanLinesRow[] = Array.from({ length: 5 }, (_, index) => ({ key: `waiting-${index}`, label: <Skeleton className={styles.waitingLabel} />, value: <Skeleton className={styles.waitingValue} /> }))

type Props = Readonly<{ plan: AccountModel['plan']; onRetry: () => void; reached: Reached; className?: string }>

/**
 * What the account opens: how far back a company's statements go, then each tool with its own state.
 * A read that failed takes the panel's place: it is not a box inside a box.
 */
export default function Plan({ plan, onRetry, reached, className }: Props) {
  const retry = useRetry(plan.status, onRetry, { ready: ACCOUNT_COPY.loaded.plan, failed: stateCopy('account.plan.failed').title })
  // The failed state is a panel of its own, so the title the reader was at goes away with it.
  const asked = useRef(false)
  useEffect(() => {
    if (!asked.current) return
    asked.current = plan.status !== 'ready'
    const now = document.activeElement
    if (!now || now === document.body) document.querySelector<HTMLElement>('#plan [data-panel-title]')?.focus({ preventScroll: true })
  }, [plan.status])
  if (plan.status === 'failed') {
    return (
      <section id="plan" className={cn(styles.failed, className)} aria-label={PANEL_TITLES.plan}>
        <h2 className="sr-only" tabIndex={-1} data-panel-title="">{PANEL_TITLES.plan}</h2>
        <AccountPrompt id="account.plan.failed" headingLevel="h3" onAction={() => { asked.current = true; retry() }} />
      </section>
    )
  }
  const value = plan.status === 'ready' ? plan.value : null
  const closed = value ? closedLine(value) : null
  return (
    <Room
      id="plan"
      title={value === null ? PANEL_TITLES.plan : value.key === null ? planName(value) : `${planName(value)} plan`}
      heading={value ? <span className={styles.name} data-plan={value.key ?? undefined}>{planName(value)}{value.key === null ? null : <span className="sr-only"> plan</span>}</span> : <><Skeleton className={styles.waitingName} /><span className="sr-only">{PANEL_TITLES.plan}</span></>}
      className={cn(styles.room, className)}
      reached={reached}
      first
      aside={value ? (
        <>
          <p className={styles.fact}>{planFacts(value).map((fact, index) => <span key={fact}>{index > 0 ? <span className="sr-only">, </span> : null}{fact}</span>)}</p>
          {closed ? <Closed plan={value} line={closed} /> : null}
        </>
      ) : null}
    >
      <div className={styles.plan}>
        <div className={styles.drawn} data-named={value ? '' : undefined} data-side={value === null || (!closed && hasSide(value)) || undefined}>
          <PlanLines className={styles.lines} reach={value ? value.years : null} whose="This account" rows={value ? value.rows.map(rowOf) : WAITING} />
          {value && !closed ? <Side plan={value} /> : null}
          {value ? null : <div className={cn(styles.side, styles.waitingSide)} aria-hidden="true"><Skeleton /><Skeleton /><Skeleton /></div>}
        </div>
        {value ? null : <p className="sr-only" role="status">Loading your plan</p>}
      </div>
    </Room>
  )
}

const hasSide = (plan: AccountPlanModel) => plan.key === 'free' || billingAccess(plan) !== 'none'

function rowOf(row: PlanRow): PlanLinesRow {
  return {
    key: row.key,
    label: row.label,
    // The drawing's own closed row, dashed down to a hollow mark, is the one it calls `plan`.
    state: row.state === 'closed' ? 'plan' : row.state,
    value: row.state === 'unknown' ? <MissingValue variant="label" subject={row.label} reason={rowStateLabel(row.state)} /> : rowStateLabel(row.state),
    action: row.state === 'open' && row.href ? <Link href={row.href} className={styles.view}>View<span className="sr-only"> {row.label}</span></Link> : undefined,
  }
}

/** Beside the rows: the way to the plans on Free, the billing portal for whoever ever paid. */
function Side({ plan }: { plan: AccountPlanModel }) {
  const access = billingAccess(plan)
  if (!hasSide(plan)) return null
  if (plan.key === 'free' && access === 'none') {
    return (
      <div className={styles.side}>
        <h3>Pro and Premium</h3>
        <p>{copy.notOnSale}</p>
        <SeePlans className={styles.offer} />
      </div>
    )
  }
  const confirmed = confirmedLine(plan)
  return (
    <div className={styles.side}>
      <h3>{copy.billing}</h3>
      <p>{access === 'portal' ? copy.billingLine : copy.billingAdmin}</p>
      {confirmed ? <p className={styles.small}>{confirmed}</p> : null}
      <ManageBilling plan={plan} className={styles.portal} />
      {plan.key === 'free' ? <SeePlans className={styles.offer} /> : null}
    </div>
  )
}

/** A paid plan that opens nothing now: why, and the one thing to do about it, on the name's own line where it fits, so nothing under it moves when it arrives. */
function Closed({ plan, line }: { plan: AccountPlanModel; line: string }) {
  const confirmed = confirmedLine(plan)
  return (
    <div className={styles.closed}>
      <div>
        <p className={styles.reason}>{line}</p>
        {confirmed ? <p className={styles.small}>{confirmed}</p> : null}
        {billingAccess(plan) === 'admin' ? <p className={styles.small}>{copy.billingAdmin}</p> : null}
      </div>
      <ManageBilling plan={plan} className={styles.settle} />
    </div>
  )
}
