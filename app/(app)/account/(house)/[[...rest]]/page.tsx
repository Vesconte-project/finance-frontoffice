import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { accountAddress, accountTitle } from '@/lib/account/address'
import { sectionHref } from '@/lib/account/model'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ rest?: string[] }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const section = accountAddress((await params).rest)?.section ?? 'overview'
  return {
    title: accountTitle(section),
    robots: { index: false, follow: false },
  }
}

/*
 * One route for every section of the account page, which the layout above draws
 * (`app/(app)/account/(house)/layout.tsx`); this decides only whether the address is one. The proxy
 * protects the route; a signed-out reader is sent to sign in.
 */
export default async function AccountRoute({ params }: Props) {
  const address = accountAddress((await params).rest)
  if (!address) notFound()
  if (address.moved) redirect(sectionHref('/account', address.section))
  return null
}
