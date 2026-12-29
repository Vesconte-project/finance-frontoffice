import 'server-only'
import { getViewerUserId } from '../auth'
import { BackendDataError } from '../backend'

/** The site's own address for the next rows of a list, which a page asks for after it is drawn. The reader's own budget is spent, as on the page. */

const answer = (payload: unknown, status = 200, retryAfter: string | null = null) =>
  Response.json(payload, { status, headers: { 'cache-control': 'private, no-store', ...(retryAfter ? { 'retry-after': retryAfter } : {}) } })

/** `read` is null for an address that asks for no list. `name` is that of the address, for the server's log. */
export async function moreRows(name: string, read: (() => Promise<unknown>) | null): Promise<Response> {
  if (!read) return answer({ error: 'invalid_request' }, 400)
  try {
    return answer(await read())
  } catch (error) {
    const status = error instanceof BackendDataError && error.status !== null && [401, 403, 404, 429, 503].includes(error.status) ? error.status : 502
    if (status === 502) console.error(`[api/instruments/${name}]`, error instanceof Error ? error.message : 'Unknown failure')
    return answer(status === 429 ? { error: 'limit_reached', signedIn: Boolean(await getViewerUserId().catch(() => null)) } : { error: 'backend_unavailable' }, status, error instanceof BackendDataError ? error.retryAfter : null)
  }
}
