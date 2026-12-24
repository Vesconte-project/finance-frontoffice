import { getViewerUserId } from '../../../../../lib/auth'
import { BackendDataError } from '../../../../../lib/backend'
import { fundRows } from '../../../../../lib/instruments/fund-source'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SYMBOL = /^[A-Z0-9][A-Z0-9.^=-]{0,19}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
/** Far past the largest fund there is. */
const LAST_PAGE = 199

const answer = (payload: unknown, status = 200, retryAfter: string | null = null) =>
  Response.json(payload, { status, headers: { 'cache-control': 'private, no-store', ...(retryAfter ? { 'retry-after': retryAfter } : {}) } })

/** More rows of one list of a fund's holdings: `?date=2026-09-30&page=1`. The reader's own budget is spent, as on its page. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const symbol = (await params).id.toUpperCase(), asked = new URL(request.url).searchParams
  const date = asked.get('date') ?? '', page = asked.get('page') ?? ''
  if (!SYMBOL.test(symbol) || !DAY.test(date) || !/^\d{1,3}$/.test(page) || Number(page) > LAST_PAGE) return answer({ error: 'invalid_request' }, 400)
  try {
    return answer(await fundRows(symbol, date, Number(page)))
  } catch (error) {
    const status = error instanceof BackendDataError && error.status !== null && [401, 403, 404, 429, 503].includes(error.status) ? error.status : 502
    if (status === 502) console.error('[api/instruments/members]', error instanceof Error ? error.message : 'Unknown failure')
    return answer(status === 429 ? { error: 'limit_reached', signedIn: Boolean(await getViewerUserId().catch(() => null)) } : { error: 'backend_unavailable' }, status, error instanceof BackendDataError ? error.retryAfter : null)
  }
}
