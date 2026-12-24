import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { useRetry } from '@/components/account/parts'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import Skeleton from '@/components/ui/Skeleton'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { day } from '@/lib/account/facts'
import type { AccountModel, AccountPerson } from '@/lib/account/model'
import { accountDataRequest, accountDeleteRequest } from '@/lib/account/requests'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import Room, { askAgain } from './Room'
import { PANEL_TITLES, companies } from './panels'
import type { Reached } from './useReach'
import rows from './Rows.module.css'
import styles from './Data.module.css'

const copy = ACCOUNT_COPY.watchlist
/** Companies drawn by name; the rest are counted, and one press away. */
const SHOWN = 14

type Watchlist = AccountModel['work']['watchlist']
type RoomPlace = Readonly<{ reached: Reached; className?: string }>
type Props = RoomPlace & Readonly<{ person: AccountPerson; watchlist: Watchlist; onRetry: () => void }>

/** What the reader keeps here, and the two things they can ask for about it. */
export default function Data({ person, watchlist, onRetry, ...place }: Props) {
  const retry = useRetry(watchlist.status, onRetry, { ready: ACCOUNT_COPY.loaded.watchlist, failed: copy.failed })
  const requests = [accountDataRequest(person.id), accountDeleteRequest(person.id)]
  const opened = day(person.openedAt)
  return (
    <Kept
      {...place}
      count={watchlist.status === 'ready' ? companies(watchlist.value.length) : null}
      // Nothing kept yet is one line: the date stands under it, so both halves of a wide panel are as tall.
      short={watchlist.status === 'ready' && watchlist.value.length === 0}
      companies={<Companies watchlist={watchlist} onRetry={retry} />}
      opened={opened ?? <MissingValue variant="label" subject={ACCOUNT_COPY.opened} reason={MISSING_REASON.notKnown} />}
      requests={requests.map(({ title, action, href, line }) => ({ title, link: <a href={href} title={line} className={styles.link}>{action}</a> }))}
      line={requests[0].line}
    />
  )
}

/** Before the reader is known: the same rows, with nothing in them to press. */
export function DataWaiting(place: RoomPlace) {
  const wait = <span className={styles.waitLink} aria-hidden="true"><Skeleton /></span>
  return (
    <Kept
      {...place}
      count={null}
      companies={<Companies watchlist={{ status: 'loading' }} onRetry={() => {}} />}
      opened={wait}
      requests={[accountDataRequest(null).title, accountDeleteRequest(null).title].map((title) => ({ title, link: wait }))}
      line={accountDataRequest(null).line}
    />
  )
}

type KeptProps = RoomPlace & Readonly<{
  count: string | null
  short?: boolean
  companies: ReactNode
  opened: ReactNode
  requests: ReadonlyArray<Readonly<{ title: string; link: ReactNode }>>
  line: string
}>

function Kept({ count, short = false, companies: list, opened, requests, line, className, reached }: KeptProps) {
  const date = (
    <div className={rows.caption}>
      <dt>{ACCOUNT_COPY.opened}</dt>
      <dd className={styles.date}>{opened}</dd>
    </div>
  )
  return (
    <Room id="data" title={PANEL_TITLES.data} className={className} reached={reached}>
      <div className={styles.box}>
        <div className={styles.data}>
          <div>
            <section aria-labelledby="house-watchlist">
              <div className={rows.caption}>
                <h3 id="house-watchlist">{copy.title}</h3>
                {count ? <span className={styles.count}>{count}</span> : null}
              </div>
              {list}
            </section>
            {short ? <dl className={rows.rows}>{date}</dl> : null}
          </div>
          <div>
            <dl className={rows.rows}>
              {short ? null : date}
              {requests.map(({ title, link }) => (
                <div key={title} className={cn(rows.row, styles.request)}>
                  <dt className={rows.name}>{title}</dt>
                  <dd className={styles.ask}>{link}</dd>
                </div>
              ))}
            </dl>
            <p className={styles.line}>{line}</p>
          </div>
        </div>
      </div>
    </Room>
  )
}

/** The reader's own companies in their own order, each on the plate the site writes a ticker on. */
function Companies({ watchlist, onRetry }: Readonly<{ watchlist: Watchlist; onRetry: () => void }>) {
  if (watchlist.status === 'loading') {
    return (
      <div className={styles.companies}>
        <div className={styles.plates} aria-hidden="true">{Array.from({ length: SHOWN }, (_, index) => <Skeleton key={index} className={styles.wait} />)}</div>
        <span className={styles.waitLink} aria-hidden="true"><Skeleton /></span>
        <p className="sr-only" role="status">Loading your watchlist</p>
      </div>
    )
  }
  if (watchlist.status === 'failed') {
    return (
      <div className={styles.companies} data-failed="">
        <MissingValue variant="label" subject={copy.title} reason={MISSING_REASON.notLoaded} />
        <button type="button" className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-2', styles.retry)} onClick={askAgain('data', onRetry)}>
          <RotateCcw size={14} aria-hidden="true" />
          Try again
        </button>
      </div>
    )
  }
  const { value } = watchlist
  const more = value.length - SHOWN
  return (
    <div className={styles.companies}>
      {value.length > 0 ? (
        <ul className={styles.plates} aria-label="Your companies">
          {value.slice(0, SHOWN).map((ticker) => (
            <li key={ticker}><Link href={`/stocks/${encodeURIComponent(ticker)}`} prefetch={false} className={styles.plate}>{ticker}</Link></li>
          ))}
          {more > 0 ? <li className={styles.more}>and {more.toLocaleString('en-US')} more</li> : null}
        </ul>
      ) : <p className={styles.none}>Companies you follow are kept here.</p>}
      <Link href="/dashboard/watchlist" prefetch={false} className={styles.link}>
        {copy.open}
        <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </div>
  )
}
