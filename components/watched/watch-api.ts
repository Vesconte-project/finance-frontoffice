import { goToClosingPage, saysAccountClosing } from '@/lib/account/closing'
import type { CompanyYear } from '@/lib/ranking-company'
import { retryAfterMs } from '@/lib/retry-policy'
import type { YearAnswer } from '@/lib/watched/years'

/** After a refusal that does not say for how long. */
const WAIT_MS = 60_000

/** Adds a company to the reader's list or takes it out, as the star on its page does. */
export async function changeWatchlist(act: 'save' | 'remove', ticker: string): Promise<boolean> {
  try {
    const response = await fetch('/api/watchlist', {
      method: act === 'save' ? 'POST' : 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticker }),
    })
    if (response.ok) return true
    if (saysAccountClosing(response.status, await response.json().catch(() => null))) await goToClosingPage()
    return false
  } catch {
    return false
  }
}

export async function askYear(ticker: string): Promise<YearAnswer> {
  try {
    const response = await fetch(`/api/stocks/${encodeURIComponent(ticker)}/year`)
    if (response.status === 429) return { status: 'refused', waitMs: retryAfterMs(response.headers.get('retry-after')) ?? WAIT_MS }
    return response.ok ? { status: 'ready', year: (await response.json()) as CompanyYear } : { status: 'failed' }
  } catch {
    return { status: 'failed' }
  }
}
