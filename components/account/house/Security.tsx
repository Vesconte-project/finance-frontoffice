import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import Skeleton from '@/components/ui/Skeleton'
import { AccountPrompt, Address, DeviceSignOut, EmailActions, EmailAddDialog, GoogleActions, JustSaved, PasswordDialog, SignOutOthers, useRetry } from '@/components/account/parts'
import { day, deviceFacts, emailLabel, orderDevices, primaryEmail, signInFacts } from '@/lib/account/facts'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import type { AccountActions, AccountDevice, AccountModel } from '@/lib/account/model'
import { MISSING_REASON } from '@/lib/missing-value'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import Room, { askAgain } from './Room'
import { PANEL_TITLES, securityState } from './panels'
import type { Reached } from './useReach'
import rows from './Rows.module.css'
import styles from './Security.module.css'

type RoomPlace = Readonly<{ reached: Reached; className?: string }>
type Props = RoomPlace & Readonly<{ model: AccountModel; actions: AccountActions }>

/** Who can get in and where they are in now: the ways in and the devices, as one record. */
export default function Security({ model, actions, ...place }: Props) {
  const { person, signIn, options, devices } = model
  const facts = signInFacts(signIn, options.google)
  return (
    <Record {...place} fold={securityState(model)}>
      <WaysIn person={person} signIn={signIn} options={options} facts={facts} actions={actions} />
      <Devices devices={devices} beside={person.emails.length + facts.length} actions={actions} />
    </Record>
  )
}

/** Before the reader is known: the record with an address and a password in it, as every account has. */
export function SecurityWaiting(place: RoomPlace) {
  return (
    <Record {...place} fold="Loading">
      <section className={styles.ways} aria-hidden="true">
        <div className={cn(rows.caption, styles.head)}><h3>{WAYS}</h3></div>
        <WaitingRows count={2} />
      </section>
      <section className={styles.devices} aria-hidden="true">
        <DevicesCaption />
        <WaitingRows count={2} />
      </section>
    </Record>
  )
}

function Record({ fold, children, ...place }: RoomPlace & Readonly<{ fold: string; children: ReactNode }>) {
  return (
    <Room id="security" title={PANEL_TITLES.security} fold={fold} {...place}>
      <div className={styles.box}>
        <div className={styles.record}>{children}</div>
      </div>
    </Room>
  )
}

const WAYS = 'Ways in'

function WaitingRows({ count }: { count: number }) {
  return (
    <ul className={cn(rows.rows, rows.last)} aria-hidden="true">
      {Array.from({ length: count }, (_, row) => <li key={row} className={rows.row}><span className={rows.waiting}><Skeleton /><Skeleton /></span></li>)}
    </ul>
  )
}

/** Everything that signs the reader in: each address, the password, Google. */
function WaysIn({ person, signIn, options, facts, actions }: Pick<AccountModel, 'person' | 'signIn' | 'options'> & Readonly<{ facts: ReturnType<typeof signInFacts>; actions: AccountActions }>) {
  const email = primaryEmail(person)?.address ?? null
  return (
    <section className={styles.ways} aria-labelledby="house-ways">
      <div className={cn(rows.caption, styles.head)}>
        <h3 id="house-ways">{WAYS}</h3>
        <EmailAddDialog person={person} actions={actions} />
      </div>
      <ul className={rows.rows} aria-label="Email addresses">
        {person.emails.map((address) => {
          const label = emailLabel(address)
          return (
            // The primary address keeps its row, and with it the dialog that changes it while it is open.
            <li key={address.primary ? 'primary' : address.id} className={rows.row} data-verbs="under">
              <div className={rows.words}>
                <span className={rows.code}><Address address={address.address} /></span>
                <span className={cn(rows.note, !address.verified && rows.waits)}><JustSaved topic="email" id={address.id}>{label ?? 'Verified'}</JustSaved></span>
              </div>
              <EmailActions email={address} person={person} actions={actions} look="text" />
            </li>
          )
        })}
      </ul>
      <dl className={cn(rows.rows, rows.last)}>
        {facts.map((fact) => (
          <div key={fact.key} className={rows.row} data-verbs="beside">
            <div className={rows.words}>
              <dt className={rows.name}>{fact.label}</dt>
              <dd className={cn(rows.note, fact.key === 'google' && fact.active && rows.address, fact.key === 'google' && signIn.google && !fact.active && rows.waits)}>
                <JustSaved topic={fact.key}>{fact.key === 'google' && fact.active ? <Address address={fact.value} /> : fact.value}</JustSaved>
              </dd>
            </div>
            {fact.key === 'password' ? (
              <PasswordDialog signIn={signIn} email={email} actions={actions} look="text" />
            ) : (
              <GoogleActions signIn={signIn} options={options} email={email} actions={actions} look="text" />
            )}
          </div>
        ))}
      </dl>
    </section>
  )
}

const DAY = 86_400_000
/** The line of days is the same for everyone and never grows: what is older stands at its start. */
const SPAN = 30

/** The scale stands over the days it measures, so a read that failed has none. */
function DevicesCaption({ scale = true, children }: { scale?: boolean; children?: ReactNode }) {
  return (
    <div className={cn(rows.caption, styles.head, styles.caption)}>
      <h3 id="house-devices">Devices</h3>
      {scale ? <p className={styles.scale} aria-hidden="true"><span>{SPAN} days ago</span><span>Today</span></p> : null}
      {children}
    </div>
  )
}

/**
 * Each device on one line of days: how long ago it was last active, with this one at today. While
 * they are read there are as many places as rows beside them, so the panel keeps its height.
 */
function Devices({ devices, beside, actions }: Readonly<{ devices: AccountModel['devices']; beside: number; actions: AccountActions }>) {
  const retry = useRetry(devices.status, actions.retryDevices, { ready: ACCOUNT_COPY.loaded.devices, failed: stateCopy('account.devices.failed').title })
  const list = devices.status === 'ready' ? orderDevices(devices.value) : []
  const now = Date.parse(list[0]?.lastActiveAt ?? '')
  return (
    <section className={styles.devices} aria-labelledby="house-devices">
      <DevicesCaption scale={devices.status !== 'failed'}><SignOutOthers devices={devices} actions={actions} className={styles.others} /></DevicesCaption>
      {devices.status === 'failed' ? <div className={rows.state}><AccountPrompt id="account.devices.failed" headingLevel="h3" onAction={askAgain('security', retry)} /></div> : null}
      {devices.status === 'loading' ? (
        <>
          <WaitingRows count={beside} />
          <p className="sr-only" role="status">Loading your devices</p>
        </>
      ) : null}
      {list.length > 0 ? (
        <ul className={cn(rows.rows, rows.last)} aria-labelledby="house-devices">
          {list.map((device) => <Device key={device.id} device={device} now={now} actions={actions} />)}
        </ul>
      ) : null}
    </section>
  )
}

function Device({ device, now, actions }: Readonly<{ device: AccountDevice; now: number; actions: AccountActions }>) {
  const facts = deviceFacts(device)
  const age = Math.max(0, (now - Date.parse(device.lastActiveAt)) / DAY)
  return (
    <li className={cn(rows.row, styles.row)}>
      <div className={rows.words}>
        <span className={rows.name}>{facts.name}</span>
        {facts.place ? <span className={rows.note}>{facts.place}</span> : <MissingValue variant="label" subject="Place" reason={MISSING_REASON.notKnown} />}
      </div>
      <span className={styles.track} aria-hidden="true">
        {Number.isFinite(age) ? <i className={styles.since} data-current={device.current || undefined} data-older={age > SPAN || undefined} style={{ left: `${(1 - Math.min(1, age / SPAN)) * 100}%` }} /> : null}
      </span>
      <span className={styles.when} data-current={device.current || undefined}>
        {facts.current ? facts.lastActive : <><span className="sr-only">Last active </span>{day(device.lastActiveAt)}</>}
      </span>
      <DeviceSignOut device={device} actions={actions} look="text" className={styles.verb} />
    </li>
  )
}
