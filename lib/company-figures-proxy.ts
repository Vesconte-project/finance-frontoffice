import { BackendDataError, fetchBackendResponse } from './backend'

const CONTEXT = 'backend.screener.figures'
const HEADERS = { 'content-type': 'application/json', 'cache-control': 'private, no-store' }
/** The reader's own browser keeps an answer until the backend prepares the next; no server in between does. */
const KEPT_BY_THE_BROWSER = { ...HEADERS, 'cache-control': 'private, max-age=600' }

/** Refusals the page can act on keep their status; anything else is a failure of the source. */
const PASSED_ON = [401, 403, 404, 429, 503]

function refusal(status: number | null, retryAfter: string | null): Response {
  console.error('[api/companies/figures] upstream unavailable', { status })
  return new Response(JSON.stringify({ error: 'backend_unavailable' }), {
    status: status !== null && PASSED_ON.includes(status) ? status : 502,
    headers: { ...HEADERS, ...(retryAfter ? { 'retry-after': retryAfter } : {}) },
  })
}

/** Every company with its figures, as the backend answers it. What the reader chooses is never sent. */
export async function proxyCompanyFigures(timeoutMs = 9000): Promise<Response> {
  try {
    const upstream = await fetchBackendResponse('/v1/screener/figures', { context: CONTEXT, timeoutMs })
    if (!upstream.ok) return refusal(upstream.status, upstream.headers.get('retry-after'))
    return new Response(await upstream.text(), { headers: KEPT_BY_THE_BROWSER })
  } catch (error) {
    return error instanceof BackendDataError ? refusal(error.status, error.retryAfter) : refusal(null, null)
  }
}
