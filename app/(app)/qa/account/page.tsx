import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ACCOUNT_SECTIONS, sectionHref } from '@/lib/account/model'
import { ACCOUNT_STATE_NOTES, ACCOUNT_STATES } from '@/lib/qa/account-sample'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import { SAMPLE_CODE, SLOW_EMAIL, TAKEN_EMAIL } from './fake-account'
import styles from './Gallery.module.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Account samples',
  robots: { index: false, follow: false },
}

const FORCED = [
  { query: '?state=pro&fail=1', name: 'fail=1', label: 'Every action fails' },
  { query: '?state=pro&fail=limited', name: 'fail=limited', label: 'Every action is limited' },
  { query: '?state=pro&fail=cancelled', name: 'fail=cancelled', label: 'The reader closes every identity check' },
]

const BASE = '/qa/account/house'

/** The account page in every state, on made-up accounts. */
export default function AccountGallery() {
  if (!stateGalleryEnabled()) notFound()
  return (
    <div className={styles.gallery}>
      <h1 className="text-section-title">Account samples</h1>
      <ul className={styles.sections} aria-label="Sections">
        {ACCOUNT_SECTIONS.map((section) => (
          <li key={section}><Link prefetch={false} href={sectionHref(BASE, section, '?state=pro')}>{section}</Link></li>
        ))}
      </ul>
      <ul className={styles.states} aria-label="States">
        {ACCOUNT_STATES.map((state) => (
          <li key={state}>
            <Link prefetch={false} href={`${BASE}?state=${state}`}>{state}</Link>
            <span>{ACCOUNT_STATE_NOTES[state]}</span>
          </li>
        ))}
        {FORCED.map(({ query, name, label }) => (
          <li key={query}>
            <Link prefetch={false} href={sectionHref(BASE, 'security', query)}>{name}</Link>
            <span>{label}</span>
          </li>
        ))}
      </ul>
      <ul className={styles.note}>
        <li>Made-up accounts. A reload starts again.</li>
        <li>Code <code>{SAMPLE_CODE}</code> verifies an email. <code>{TAKEN_EMAIL}</code> is refused. <code>{SLOW_EMAIL}</code> becomes primary at the second try.</li>
        <li>An API key ending in <code>refused</code> is refused. One ending in <code>no-credit</code> has no credit.</li>
      </ul>
    </div>
  )
}
