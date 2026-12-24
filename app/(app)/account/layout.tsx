import AccountContainer from '@/components/account/AccountContainer'
import { loadAccountPlan } from '@/lib/account-plan'
import type { AccountPlanModel, Read } from '@/lib/account/model'
import { getUserWatchlistTickers } from '@/lib/watchlist'

/*
 * The account page is drawn here, over a page that holds nothing: a layout stays mounted from one
 * section to the next, while a page under `[[...rest]]` is a new one at every address and would
 * lose what the reader has open.
 *
 * Neither read is awaited: each is a promise the container waits for on its own, so the page's
 * first paint waits for neither. `router.refresh()` runs this again, which is how both are retried.
 */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AccountContainer plan={readPlan()} watchlist={readWatchlist()} />
      {children}
    </>
  )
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
