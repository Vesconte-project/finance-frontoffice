import 'server-only'
import { BackendDataError, fetchBackendJson } from '../backend'
import { getViewerUserId } from '../auth'
import { marketLimitNotice, marketLimitWait } from '../market-limit'
import { retryAfterMs } from '../retry-policy'
import { ready, type Answer } from './answer'
import { AnswerError } from './contract'

/** How a page asks the backend about an instrument of any kind, and what each way of failing is to its reader. */

export const TIMEOUT_MS = 9_000
/** An answer still being prepared is asked for once more, after the time it names and never later than this. */
const PREPARED_MS = 5_000
/** The band waits this long for its figure, and is drawn without it after that. */
export const BAND_MS = 2_500

export const later = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })
export const readPath = (id: string, end: string) => `/v1/instruments/${encodeURIComponent(id)}/${end}`
export const notFound = (error: unknown) => error instanceof BackendDataError && error.status === 404

export async function ask(id: string, end: string, context: string): Promise<unknown> {
  const read = () => fetchBackendJson<unknown>(readPath(id, end), { context, timeoutMs: TIMEOUT_MS })
  try {
    return await read()
  } catch (error) {
    const wait = error instanceof BackendDataError && error.status === 503 ? retryAfterMs(error.retryAfter) : null
    if (wait === null || wait > PREPARED_MS) throw error
    await later(wait)
    return read()
  }
}

/** An error as the page can say it. What is not the contract's is told to the server's log: it is ours to mend. */
export async function failure(kind: string, error: unknown): Promise<Answer<never>> {
  if (error instanceof AnswerError) console.error(`[${kind}]`, error.message)
  if (error instanceof BackendDataError && error.status === 409) return { state: 'refused' }
  const limit = marketLimitNotice(error)
  return limit ? { state: 'limit', wait: marketLimitWait(limit), signedIn: Boolean(await getViewerUserId().catch(() => null)) } : { state: 'failed' }
}

export async function answered<T>(kind: string, read: () => Promise<T>): Promise<Answer<T>> {
  try { return ready(await read()) } catch (error) { return failure(kind, error) }
}
