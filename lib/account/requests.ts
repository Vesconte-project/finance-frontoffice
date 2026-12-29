/*
 * The two things a reader asks support for: their data and the end of their account. Each is an
 * email the reader sends themselves. It carries the account ID and nothing else about them.
 */
import { CONTACT_EMAIL } from '../../components/marketing/site-config'
import { accountDeletionRequest } from '../account-deletion'
import { ACCOUNT_DATA_COPY, fillCopy } from './copy'

type AccountRequest = Readonly<{
  /** Names the row. */
  title: string
  /** The link's words. */
  action: string
  /** What pressing it does. */
  line: string
  href: string
}>

/** As in `lib/account-deletion.ts`: anything that is not a plain account ID stays out of the email. */
const ACCOUNT_ID = /^user_[A-Za-z0-9]+$/

/** "A copy of my data". */
export function accountDataRequest(accountId: string | null | undefined): AccountRequest {
  const { title, action, line, subject, body } = ACCOUNT_DATA_COPY
  const id = accountId && ACCOUNT_ID.test(accountId) ? accountId : null
  const query = id
    ? `?subject=${encodeURIComponent(fillCopy(subject, { id }))}&body=${encodeURIComponent(fillCopy(body, { id }))}`
    : `?subject=${encodeURIComponent(subject.replace(' ({id})', ''))}`
  return { title, action, line: fillCopy(line, { email: CONTACT_EMAIL }), href: `mailto:${CONTACT_EMAIL}${query}` }
}

/** "Delete account" by email, where the backend cannot do it (`lib/account-deletion.ts`): one definition for the whole site. */
export function accountDeleteRequest(accountId: string | null | undefined): AccountRequest {
  return accountDeletionRequest(accountId)
}
