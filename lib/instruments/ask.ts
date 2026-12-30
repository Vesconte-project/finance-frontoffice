import 'server-only'
import { BackendDataError, fetchBackendJson } from '../backend'
import { getViewerUserId } from '../auth'
import { marketLimitNotice, marketLimitWait } from '../market-limit'
import { retryAfterMs } from '../retry-policy'
import { ready, type Answer } from './answer'
import { AnswerError, isPending } from './contract'
import { listedInstrument } from './listed-funds'
import { bestOf } from './pending'

/** How a page asks the backend about an instrument of any kind, and what each way of failing is to its reader. */

export const TIMEOUT_MS = 9_000
/** An answer still being prepared is asked for once more, after the time it names and never later than this. */
const PREPARED_MS = 5_000
/** What an answer says is still being worked out is asked for once more after this. */
export const PENDING_MS = 3_000
/** The band waits this long for its figure, and is drawn without it after that. */
export const BAND_MS = 2_500

export const later = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })
export const readPath = (id: string, end: string) => `/v1/instruments/${encodeURIComponent(id)}/${end}`
/** Prices that are not right, which the backend works nothing out from. */
export const refused = (error: unknown) => error instanceof BackendDataError && error.status === 409
export const notFound = (error: unknown) => error instanceof BackendDataError && error.status === 404
/** The backend does not count in the money that was asked for, or does not know the figure. */
export const unsupportedMoney = (error: unknown) => error instanceof BackendDataError && error.status === 422

export const ask = (id: string, end: string, context: string): Promise<unknown> => askAt(readPath(id, end), context)

/** The same of an address that is not one instrument's. */
export async function askAt(path: string, context: string): Promise<unknown> {
  const read = () => fetchBackendJson<unknown>(path, { context, timeoutMs: TIMEOUT_MS })
  try {
    return await read()
  } catch (error) {
    const wait = error instanceof BackendDataError && error.status === 503 ? retryAfterMs(error.retryAfter) : null
    if (wait === null || wait > PREPARED_MS) throw error
    await later(wait)
    return read()
  }
}

/** An answer with what was still being worked out, when a second one has it; the first one otherwise. Nothing that the first one had is lost (`pending.ts`). `part`: the only one that is waited for. */
export async function withPending(sent: unknown, again: () => Promise<unknown>, part?: string): Promise<unknown> {
  if (!isPending(sent, part)) return sent
  await later(PENDING_MS)
  const second = await again().catch(() => sent)
  return bestOf(sent, second)
}

/** Null where the backend does not know the question, which is no failure: the site can be live before it. */
export const unlessUnknown = (error: unknown): null => { if (notFound(error) || unsupportedMoney(error)) return null; throw error }

/** An error as the page can say it. What is not the contract's is told to the server's log: it is ours to mend. */
export async function failure(kind: string, error: unknown): Promise<Answer<never>> {
  if (error instanceof AnswerError) console.error(`[${kind}]`, error.message)
  if (refused(error)) return { state: 'refused' }
  const limit = marketLimitNotice(error)
  return limit ? { state: 'limit', wait: marketLimitWait(limit), signedIn: Boolean(await getViewerUserId().catch(() => null)) } : { state: 'failed' }
}

export async function answered<T>(kind: string, read: () => Promise<T>): Promise<Answer<T>> {
  try { return ready(await read()) } catch (error) { return failure(kind, error) }
}

/** One answer on an instrument, read. Null for an id the backend does not know, which is no error: it has no page. `none` is one more way of having nothing, and `asks` how it is asked for. */
export const reading = <T,>(kind: string, id: string, end: string, read: (payload: unknown, id: string) => T | null, { none = () => false, asks = ask }: { none?: (error: unknown) => boolean; asks?: typeof ask } = {}): Promise<Answer<T | null>> => answered(kind, async () => {
  let payload: unknown
  try {
    payload = await asks(id, end, `backend.${kind}.${end.split('?')[0]}`)
  } catch (error) {
    if (notFound(error) || none(error)) return null
    throw error
  }
  return read(payload, id)
})

/** Any instrument of an address: what the band says of it, or null without it. `late` when that is still on its way, and not when it failed. */
export type Found<T> = { id: string; name: string; study: T | null; late: boolean }

/**
 * The instrument of an address, or null when the backend has none of it. The band waits a little for its figures; without
 * them the page is there all the same when something else knows its name. `named` says what another answer knows of it.
 */
export async function foundBy<T extends { name: string }>(id: string, asked: Promise<Answer<T | null>>, first: Answer<T | null> | null, named?: string): Promise<Found<T> | null> {
  if (first?.state === 'ready') return first.data && { id, name: first.data.name, study: first.data, late: false }
  const name = named ?? (await listedInstrument(id))?.name
  if (name) return { id, name, study: null, late: first === null }
  const late = await asked
  if (late.state === 'ready') return late.data && { id, name: late.data.name, study: late.data, late: false }
  // Nobody can say whether there is such a page: it is not one that does not exist.
  throw new Error(`${id} could not be read`)
}
/** The answer when it comes within the band's wait, else null. */
export const inTime = <T,>(answer: Promise<T>): Promise<T | null> => Promise.race([answer, later(BAND_MS).then(() => null)])
