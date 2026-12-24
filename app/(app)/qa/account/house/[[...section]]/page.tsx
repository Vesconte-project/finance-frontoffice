import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import AccountStage from '@/app/(app)/qa/account/AccountStage'
import { forcedAnswer } from '@/app/(app)/qa/account/fake-account'
import { ACCOUNT_SECTIONS } from '@/lib/account/model'
import { isAccountState } from '@/lib/qa/account-sample'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Account sample',
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ section?: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const BASE = '/qa/account/house'

/**
 * The account page over a made-up account: `?state=` picks the account (`free` when absent)
 * and `?fail=` the answer of every action. An unknown section or state is a 404, so a mistyped
 * address never passes for a sample.
 */
export default async function AccountSamplePage({ params, searchParams }: Props) {
  if (!stateGalleryEnabled()) notFound()
  const [{ section: path }, search] = await Promise.all([params, searchParams])
  // The overview has no address of its own under the base, in the product either.
  const section = path ? ACCOUNT_SECTIONS.find((candidate) => candidate !== 'overview' && path.length === 1 && candidate === path[0]) : 'overview'
  const state = search.state ?? 'free'
  if (!section || typeof state !== 'string' || !isAccountState(state)) notFound()

  const kept = new URLSearchParams()
  for (const name of ['state', 'fail']) {
    const value = search[name]
    if (typeof value === 'string') kept.set(name, value)
  }
  const query = kept.size > 0 ? `?${kept}` : ''
  return (
    <AccountStage
      key={query}
      state={state}
      forced={forcedAnswer(kept.get('fail') ?? undefined)}
      section={section}
      base={BASE}
      query={query}
    />
  )
}
