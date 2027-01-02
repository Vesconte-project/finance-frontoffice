import 'server-only'
import { BackendDataError, fetchBackendResponse } from '../backend'
import { fundsOf, othersOf, type Listed } from '../instruments/listed-rows'
import { withPagesBeingBuilt } from '../instruments/without-figures'
import { searchRows, type SearchRows } from './rows'

/** The one search list, as this server holds it. */
export type SearchList = SearchRows & Listed

let held: { etag: string; list: SearchList } | null = null
/** A list being read, by its tag: those who ask meanwhile wait for the same one. */
const reading = new Map<string, Promise<SearchList>>()

async function readBody(response: Response, etag: string | null, context: string): Promise<SearchList> {
  let payload: { items?: unknown } | null
  try { payload = JSON.parse(await response.text()) } catch (error) {
    const late = error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name)
    throw new BackendDataError(context, 'The search list did not arrive whole', late ? 503 : 502)
  }
  if (!Array.isArray(payload?.items)) throw new BackendDataError(context, 'The search list has no items', 502)
  const list = { ...searchRows(withPagesBeingBuilt(payload.items)), funds: fundsOf(payload), others: othersOf(payload) }
  if (etag) held = { etag, list }
  return list
}

/**
 * The search list as it is now. The backend is asked every time, with the tag of the copy held here: that is where
 * each reader's limits are applied, before any work, and it nearly always answers that the copy is still right, with
 * no body. So a backend that refuses or does not answer is an error even while a copy is held.
 */
export async function readSearchList({ context = 'backend.instruments.index', timeoutMs = 9_000 }: { context?: string; timeoutMs?: number } = {}): Promise<SearchList> {
  const before = held
  const response = await fetchBackendResponse('/v1/instruments/index', { context, timeoutMs, init: { headers: before ? { 'If-None-Match': before.etag } : undefined } })
  if (response.status === 304 && before) return before.list
  if (!response.ok) {
    void response.body?.cancel().catch(() => undefined)
    // Cloudflare Access turned this server away: a fault of ours, and nothing the reader did.
    const ours = response.headers.has('cf-access-domain') || response.headers.has('cf-mitigated')
    throw new BackendDataError(context, `${context} failed with status ${response.status}`, ours ? 502 : response.status, response.headers.get('retry-after'))
  }
  const etag = response.headers.get('etag')
  const known = etag ? (held?.etag === etag ? held.list : reading.get(etag)) : undefined
  if (known) {
    void response.body?.cancel().catch(() => undefined)
    return known
  }
  const work = readBody(response, etag, context)
  if (!etag) return work
  reading.set(etag, work)
  try { return await work } finally { reading.delete(etag) }
}

/** For tests: a server that has just started. */
export function forgetSearchList() {
  held = null
  reading.clear()
}
