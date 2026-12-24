import type { ReactNode } from 'react'
import { Avatar, Address, JustSaved, NameDialog, PhotoButton, SignOutButton } from '@/components/account/parts'
import MissingValue from '@/components/ui/MissingValue'
import Skeleton from '@/components/ui/Skeleton'
import { displayName, planPlate, primaryEmail } from '@/lib/account/facts'
import type { AccountActions, AccountModel, AccountPlanModel, Read } from '@/lib/account/model'
import { MISSING_REASON } from '@/lib/missing-value'
import styles from './Opening.module.css'

type Props = Pick<AccountModel, 'person' | 'plan'> & Readonly<{ actions: AccountActions; contents: ReactNode }>

/**
 * The reader on the sky: their picture is the node it turns around, then the name, which is the
 * largest line of the page, the plan in its plate and the address. Without a name the address takes
 * its place and is not written twice.
 */
export default function Opening({ person, plan, actions, contents }: Props) {
  const name = displayName(person)
  const address = primaryEmail(person)?.address
  return (
    <header className={styles.opening}>
      <span className={styles.picture}><Avatar person={person} className={styles.avatar} /></span>
      <div className={styles.who} data-on-sky="">
        <div className={styles.line}>
          {name ? (
            <p className={styles.name} data-length={name.length > 30 ? 'longest' : name.length > 18 ? 'long' : undefined}>
              {person.name ? name : <Address address={name} />}
            </p>
          ) : <MissingValue variant="label" subject="Name" reason={MISSING_REASON.notKnown} />}
          <Plate plan={plan} />
        </div>
        {address && address !== name ? <p className={styles.address}><JustSaved topic="photo"><JustSaved topic="name"><Address address={address} /></JustSaved></JustSaved></p> : null}
        <div className={styles.verbs}>
          <NameDialog person={person} actions={actions} look="text" />
          <PhotoButton person={person} actions={actions} look="text" />
        </div>
      </div>
      <div className={styles.contents}>{contents}</div>
      <SignOutButton actions={actions} className={styles.leave} />
    </header>
  )
}

/** The same places before anyone knows who is reading, each at the size of what comes into it. */
export function OpeningWaiting() {
  return (
    <div className={styles.opening} aria-hidden="true">
      <span className={styles.picture}><Skeleton className={styles.waitingFace} /></span>
      <div className={styles.who} data-on-sky="">
        <div className={styles.line}>
          <Skeleton className={styles.waitingName} />
          <Skeleton className={styles.waiting} />
        </div>
        <Skeleton className={styles.waitingAddress} />
        <div className={styles.verbs} />
      </div>
      <div className={styles.contents} />
    </div>
  )
}

/** Where a company writes its ticker, the reader's plan, and beside it what is not true of it now. */
function Plate({ plan }: { plan: Read<AccountPlanModel> }) {
  const plate = planPlate(plan)
  if (plate === null) return <Skeleton className={styles.waiting} />
  return (
    <span className={styles.plate} data-off={plan.status === 'failed' || plate.note !== null || undefined}>
      {plan.status === 'ready' ? <span className="sr-only">Plan: </span> : null}
      <span className={plan.status === 'ready' ? styles.plan : undefined}>{plate.name}</span>
      {plate.note ? <span className={styles.note}>{plate.note}</span> : null}
    </span>
  )
}
