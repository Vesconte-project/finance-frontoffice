import { Suspense } from 'react'
import AccountContainer from '@/components/account/AccountContainer'
import { loadAccountPlan } from '@/lib/account-plan'
import { readDeletion } from '@/lib/account-removals'
import type { AccountPlanModel, Read } from '@/lib/account/model'
import { loadAccountAi } from '@/lib/ai-connections'
import { platformEnabled, platformSession } from '@/lib/platform-server'
import { leaveIfClosing } from '@/lib/surface-access'
import { getUserWatchlistTickers } from '@/lib/watchlist'

/*
 * The account page is drawn here, over a page that holds nothing: a layout stays mounted from one
 * section to the next, while a page under `[[...rest]]` is a new one at every address and would
 * lose what the reader has open.
 *
 * No read is awaited: each is a promise the container waits for on its own, so the page's first
 * paint waits for none. `router.refresh()` runs this again, which is how they are retried.
 *
 * The route group keeps it off `/account/closing`, the page of an account that waits to be deleted.
 */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const ai = loadAccountAi()
  return (
    <>
      <Suspense fallback={null}><LeaveIfClosing /></Suspense>
      <AccountContainer plan={readPlan()} watchlist={readWatchlist()} deletion={readDeletion()} aiOpen={ai.open} aiApps={ai.apps} />
      {children}
    </>
  )
}

/** Draws nothing. Any other refusal is each read's own to say. */
async function LeaveIfClosing() {
  try {
    if (platformEnabled()) await platformSession()
  } catch (error) {
    leaveIfClosing(error)
  }
  return null
}

async function readPlan(): Promise<Read<AccountPlanModel>> {
  const answer = await loadAccountPlan()
  return answer.ok ? { status: 'ready', value: answer.plan } : { status: 'failed' }
}

async function readWatchlist(): Promise<Read<readonly string[]>> {
  try {
    return { status: 'ready', value: await getUserWatchlistTickers() }
  } catch {
    return { status: 'failed' }
  }
}
