'use client'

import Link from 'next/link'
import { useClerk } from '@clerk/nextjs'
import { ArrowRight } from 'lucide-react'

/**
 * The account menu's intro actions, in place of the View link the other menus
 * carry: Clerk calls rather than one route.
 */
export default function HeaderAccountActions({ onNavigate }: { onNavigate: () => void }) {
  const clerk = useClerk()
  return (
    <div className="site-header__tile-actions">
      <Link href="/account" className="site-header__tile-view" onClick={onNavigate}>
        Manage account
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <button
        type="button"
        className="site-header__tile-signout"
        onClick={() => {
          onNavigate()
          void clerk.signOut()
        }}
      >
        Sign out
      </button>
    </div>
  )
}
