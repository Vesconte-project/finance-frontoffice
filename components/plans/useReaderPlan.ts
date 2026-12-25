'use client'

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import { createPlatformClient } from '@/lib/platform-client'
import { readerPlanOf, sessionAccountId } from './reader-plan'
import type { ReaderPlan } from './words'

/** `asking`: Clerk has not said yet whether anyone is signed in. */
export type Reader = ReaderPlan | 'asking'

/**
 * Who reads the page, learned in the browser, so the page itself stays the same file for everyone.
 * Clerk says who is signed in, as for the header's own control (HeaderAccountControl); the plan is the
 * platform's answer through the site's `/api/platform` route, as on the research page
 * (NativeComparison). Only a signed-in reader makes a request. Until it is answered, and after a
 * failure, the reader is `unknown`, never a guess.
 */
export function useReaderPlan(): Reader {
  const { getToken, isLoaded, orgId, userId } = useAuth()
  const session = isLoaded && userId ? `${userId}:${orgId ?? ''}` : null
  const request = useMemo(() => createPlatformClient({ baseUrl: 'same-origin', getToken }), [getToken])
  const [held, setHeld] = useState<Readonly<{ session: string; plan: ReaderPlan }> | null>(null)

  useEffect(() => {
    if (!session) return
    let live = true
    async function read(): Promise<ReaderPlan> {
      const accountId = sessionAccountId(await (await request('/me')).json(), orgId)
      return accountId ? readerPlanOf(await (await request(`/accounts/${accountId}/access`)).json(), accountId) : 'unknown'
    }
    read().catch(() => 'unknown' as const).then((plan) => { if (live) setHeld({ session, plan }) })
    return () => { live = false }
  }, [orgId, request, session])

  if (!isLoaded) return 'asking'
  if (!session) return 'visitor'
  // An answer about the account before this one says nothing about this one.
  return held?.session === session ? held.plan : 'unknown'
}
