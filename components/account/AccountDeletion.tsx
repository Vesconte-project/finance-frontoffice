'use client'

import { useId } from 'react'
import { useUser } from '@clerk/nextjs'
import { accountDeletionRequest } from '@/lib/account-deletion'
import styles from './Account.module.css'

/*
 * Delete account, on the Security tab, as a request to support. Clerk's own
 * delete section is hidden (`profileSection__danger`): it removed the sign-in
 * but left a paid plan billing and the account's data (founder FV-21,
 * 2026-12-01). Drawn on the grid of Clerk's rows, under its card.
 */
export default function AccountDeletion() {
  const { isLoaded, user } = useUser()
  const titleId = useId()
  const lineId = useId()
  if (!isLoaded || !user) return null

  const request = accountDeletionRequest(user.id)
  return (
    <section data-account-deletion="" className={styles.deletion} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.deletionTitle}>
        {request.title}
      </h2>
      <div className={styles.deletionBody}>
        <a href={request.href} className={styles.deletionAction} aria-describedby={lineId}>
          {request.action}
        </a>
        <p id={lineId} className={styles.deletionLine}>
          {request.line}
        </p>
      </div>
    </section>
  )
}
