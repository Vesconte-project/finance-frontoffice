import { CONTACT_EMAIL } from '../components/marketing/site-config'
import { ACCOUNT_DELETION_COPY } from './state-copy'

/** Clerk user IDs: `user_` and letters and digits. Anything else is not put in the email. */
const ACCOUNT_ID = /^user_[A-Za-z0-9]+$/

/*
 * The account page's "Request deletion": an email to support naming the
 * account, for a backend that does not delete accounts yet and for whoever it
 * refuses (founder FV-21, FV-126). Everyone else asks on the page itself.
 * Only the account ID goes in it; the sender's address names the reader.
 */
export function accountDeletionRequest(accountId: string | null | undefined) {
  const id = accountId && ACCOUNT_ID.test(accountId) ? accountId : null
  const query = id
    ? `?subject=${encodeURIComponent(ACCOUNT_DELETION_COPY.subject.replace('{id}', id))}&body=${encodeURIComponent(ACCOUNT_DELETION_COPY.body.replace('{id}', id))}`
    : `?subject=${encodeURIComponent(ACCOUNT_DELETION_COPY.subject.replace(' ({id})', ''))}`
  return {
    title: ACCOUNT_DELETION_COPY.title,
    action: ACCOUNT_DELETION_COPY.action,
    line: ACCOUNT_DELETION_COPY.line.replace('{email}', CONTACT_EMAIL),
    href: `mailto:${CONTACT_EMAIL}${query}`,
  }
}
