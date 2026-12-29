import type { Metadata } from 'next'
import { ClosingContainer } from '@/components/account/AccountContainer'
import { readClosing } from '@/lib/account-removals'
import { ACCOUNT_COPY } from '@/lib/account/copy'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: ACCOUNT_COPY.closing.tab,
  robots: { index: false, follow: false },
}

/**
 * Until when a closed account can be kept. Read on the server, so the date is there before any
 * script; an open account has no such page and goes to its own.
 */
export default async function ClosingRoute() {
  return <ClosingContainer answer={await readClosing()} />
}
