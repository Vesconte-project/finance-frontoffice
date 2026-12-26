import { marketLimitNotice, marketLimitWait } from '../market-limit'

/** How a page reads the next rows of a list from the site's own address (`more-rows.ts`), and what it says while it does. */

class RowsError extends Error {
  constructor(readonly status: number, readonly retryAfter: string | null, readonly signedIn: boolean) { super('Rows not read') }
}
export type RowsState = 'idle' | 'busy' | 'failed' | { wait: string; signedIn: boolean }

export async function readMoreRows<T>(address: string): Promise<T> {
  const response = await fetch(address, { cache: 'no-store', credentials: 'same-origin' })
  if (response.ok) return await response.json() as T
  const said = await response.json().catch(() => null) as { signedIn?: unknown } | null
  throw new RowsError(response.status, response.headers.get('retry-after'), said?.signedIn === true)
}

/** What a read that failed is to the reader: a limit has a time, anything else can be tried again. */
export function stateAfter(error: unknown): RowsState {
  const limit = marketLimitNotice(error)
  return limit ? { wait: marketLimitWait(limit), signedIn: error instanceof RowsError && error.signedIn } : 'failed'
}
