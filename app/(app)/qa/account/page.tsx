import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ACCOUNT_SECTIONS, sectionHref } from '@/lib/account/model'
import { ACCOUNT_STATE_NOTES, ACCOUNT_STATES, CLOSING_SAMPLES } from '@/lib/qa/account-sample'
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
  { query: '?state=ai-open&fail=unconfirmed', name: 'fail=unconfirmed', label: 'The answer to every action is lost' },
]

/** Why the account is not deleted, one address for each answer of the backend. */
const NOT_DELETED = ['team', 'organization', 'billing', 'locked', 'five', 'unknown']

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
            <Link prefetch={false} href={sectionHref(BASE, query.includes('ai-') ? 'connections' : 'security', query)}>{name}</Link>
            <span>{label}</span>
          </li>
        ))}
        {NOT_DELETED.map((answer) => (
          <li key={answer}>
            <Link prefetch={false} href={`${BASE}?state=pro&fail=${answer}`}>fail={answer}</Link>
            <span>“Delete” is refused with this reason</span>
          </li>
        ))}
        {CLOSING_SAMPLES.map((state) => (
          <li key={state}>
            <Link prefetch={false} href={`/qa/account/closing?state=${state}`}>closing: {state}</Link>
            <span>The page of an account that waits to be deleted</span>
          </li>
        ))}
        {['1', 'unknown', 'erasing', 'locked'].map((answer) => (
          <li key={`keep-${answer}`}>
            <Link prefetch={false} href={`/qa/account/closing?state=waiting&fail=${answer}`}>closing: fail={answer}</Link>
            <span>What “Keep my account” answers</span>
          </li>
        ))}
      </ul>
      <ul className={styles.note}>
        <li>Made-up accounts. A reload starts again.</li>
        <li>Code <code>{SAMPLE_CODE}</code> verifies an email. <code>{TAKEN_EMAIL}</code> is refused. <code>{SLOW_EMAIL}</code> becomes primary at the second try.</li>
      </ul>
    </div>
  )
}
