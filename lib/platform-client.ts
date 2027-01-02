import { ACCOUNT_CLOSING, goToClosingPage, saysAccountClosing } from './account/closing'
import { TOOL_NAMES } from './assistant/tool-names'
import { retryAfterMs } from './retry-policy'
/** Native user API. Commercial decisions belong to FastAPI, never Clerk metadata. */
type GetToken = (options?: { skipCache?: boolean }) => Promise<string | null>
type Options = { baseUrl: string; getToken: GetToken; fetcher?: typeof fetch; originHeaders?: (url: URL, method: string) => Promise<Record<string, string>> }
type RequestOptions = { method?: string; body?: unknown; idempotencyKey?: string }

const messages: Record<number, string> = {
  401: 'Sign in again to continue.', 403: 'Your account does not have access to this operation.',
  404: 'The requested resource is unavailable.', 409: 'The operation conflicts with the current account state.',
  422: 'Check the submitted options.', 429: 'An account limit has been reached. Try again later.',
  503: 'This service is temporarily unavailable.',
}
export class PlatformError extends Error {
  /**
   * The JSON `detail` of a refusal, when the platform sent one (`{reason}`, a keep's `{reason, guards}`,
   * an AI tool's `{code, reference}`); never shown as is. For Clerk's request to prove who is asking,
   * the body as Clerk's window reads it.
   */
  constructor(readonly status: number, readonly retryAfter: number | null = null, readonly detail: unknown = null, readonly asOf: number | null = null) {
    super(messages[status] || 'The service could not complete this request.')
  }
}

/** What time an answer of the local route is true of, by the server's clock: a reading when it began, a change when it was answered. */
export const AS_OF = 'X-As-Of'
export function asOf(headers: Headers): number | null {
  const at = Number(headers.get(AS_OF))
  return Number.isSafeInteger(at) && at > 0 ? at : null
}

/** Clerk's own answer to an act that needs a recent sign-in: `useReverification` opens its window for this body alone. */
export type ReverificationHint = Readonly<{ clerk_error: Readonly<{ type: 'forbidden'; reason: 'reverification-error' }> }>

export function isReverificationHint(body: unknown): body is ReverificationHint {
  const clerk = (body as { clerk_error?: { type?: unknown; reason?: unknown } | null } | null | undefined)?.clerk_error
  return clerk?.type === 'forbidden' && clerk.reason === 'reverification-error'
}

/**
 * The reader asked to delete the account, and it is closed until then. Their personal session is
 * told by `/me` (`platformSession` throws this same refusal); one in an organization by the
 * backend's own 403, on every route.
 */
export function isAccountClosing(error: unknown): boolean {
  return error instanceof PlatformError && error.status === 403 && error.detail === ACCOUNT_CLOSING
}

/** The statuses whose body can say why: what ran out (402), who may (403), what is in the way (409, 422). */
const REFUSALS: ReadonlySet<number> = new Set([402, 403, 409, 422])

// The closed allowlist: a path outside its method's list is refused here as a 404 and never sent.
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const reads = new RegExp(`^/(?:me|accounts/${uuid}/access|research/jobs(?:/${uuid}(?:/(?:results|events|artifacts))?)?|artifacts/${uuid}/content|rankings|watchlist|removals|ai-research/runs(?:/${uuid})?|ai/(?:tools|connections)|model-lab/(?:viewer|settings|capabilities|features/(?:used-by|evidence)|alerts|compare|theses(?:/${uuid}(?:/evidence)?)?|tests/${uuid}/(?:results|draft|holdout|variants/v[0-9]{3}(?:/(?:predictions|view))?)|runs(?:/${uuid})?|panels/who-can-join|models(?:/${uuid}-v[0-9]{3})?|consents/propose|admin/(?:shared|candidates(?:/${uuid})?)|ask|answers/compare|measures|counts/${uuid}|questions(?:/${uuid})?|tests/${uuid}/(?:answer|drawing|cases|things-not-used|files(?:/(?:question|answer)\\.json|/(?:cases|series|things)\\.ndjson)?|final-test)))$`)
const writes = new RegExp(`^/(?:billing/(?:checkout|portal)|research/jobs(?:/${uuid}/cancel)?|watchlist|removals(?:/${uuid}/undo)?|ai/(?:tools/(?:${TOOL_NAMES.join('|')})|connections/${uuid}/(?:block|allow))|model-lab/(?:quotes|drafts/open|runs|alerts/read|universes/resolve|models/${uuid}-v[0-9]{3}/(?:propose|withdraw)|runs/${uuid}/cancel|tests/${uuid}/variants/v[0-9]{3}/(?:keep|holdout/open)|theses/${uuid}/share|ask|data-asked-for|questions/${uuid}/share|tests/${uuid}/(?:keep|final-test)))$`)
const patches = new RegExp(`^/model-lab/questions/${uuid}$`)
/** What answers with a file, in pieces: it may take longer than any other answer. */
const file = new RegExp(`^/(?:artifacts/${uuid}/content|model-lab/tests/${uuid}/files/.+)$`)
const finalTest = new RegExp(`^/model-lab/tests/${uuid}/final-test$`)

/** What a local route says of a file that it passes on: what the backend said, and never a length that the bytes do not have. */
export function fileHeaders(from: Headers): Record<string, string> {
  const said = from.get('Content-Disposition')
  if (!said) return {}
  const length = from.get('Content-Encoding') ? null : from.get('Content-Length'), hash = from.get('X-Content-SHA256')
  return { 'Content-Disposition': said, 'X-Content-Type-Options': 'nosniff', ...(length ? { 'Content-Length': length } : {}), ...(hash ? { 'X-Content-SHA256': hash } : {}) }
}

export function createPlatformClient({ baseUrl, getToken, fetcher = fetch, originHeaders }: Options) {
  let base: string
  const prefix = baseUrl === 'same-origin' ? '/api/platform' : '/v1'
  try {
    if (baseUrl === 'same-origin') base = ''
    else {
    const url = new URL(baseUrl)
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      !(url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) throw Error()
    base = url.origin
    }
  } catch { throw new PlatformError(503) }

  return async (path: string, options: RequestOptions = {}): Promise<Response> => {
    const method = options.method || 'GET'
    const route = path.split('?')[0]
    if (path.includes('#') || route.includes('%') || !path.startsWith('/') ||
      !(method === 'GET' ? reads.test(route) : method === 'POST'
        ? writes.test(route) : method === 'PATCH' ? patches.test(route) : method === 'DELETE' && route === '/watchlist')) throw new PlatformError(404)
    if (method === 'GET' && options.body !== undefined) throw new PlatformError(422)
    const requiresKey = method === 'POST' && ['/billing/checkout', '/billing/portal', '/research/jobs', '/model-lab/runs'].includes(route) || (method === 'POST' && finalTest.test(route))
    if ((requiresKey && !options.idempotencyKey) || (options.idempotencyKey &&
      !/^[A-Za-z0-9_.:-]{8,128}$/.test(options.idempotencyKey))) throw new PlatformError(422)

    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await getToken(attempt ? { skipCache: true } : undefined)
      if (!token) throw new PlatformError(401)
      const headers: Record<string, string> = { ...(originHeaders ? await originHeaders(new URL(`${base}/v1${path}`), method) : {}), Authorization: `Bearer ${token}` }
      if (options.body !== undefined) headers['Content-Type'] = 'application/json'
      if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey
      let response: Response
      // Of a file the limit is on the time until it begins: what goes out after that can take as long as it needs.
      const late = file.test(route) ? new AbortController() : null
      const limit = late && setTimeout(() => late.abort(), 35000)
      try {
        response = await fetcher(`${base}${prefix}${path}`, {
          method, headers, credentials: 'omit', cache: 'no-store', redirect: 'error',
          signal: late ? late.signal : AbortSignal.timeout(35000),
          ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
        })
      } catch { throw new PlatformError(502) } finally { if (limit) clearTimeout(limit) }
      if (response.status === 401 && attempt === 0) continue
      if (!response.ok) {
        const raw = response.headers.get('Retry-After')
        const milliseconds = retryAfterMs(raw)
        const retryAfter = milliseconds === null ? null : Math.ceil(milliseconds / 1000)
        let detail: unknown = null
        if (REFUSALS.has(response.status) || route.startsWith('/ai/')) {
          try {
            const body = (await response.json()) as { detail?: unknown }
            detail = isReverificationHint(body) ? { clerk_error: body.clerk_error } : body?.detail ?? null
          } catch { /* the status alone decides */ }
        }
        // Asked by a page that was open before the account closed: it leaves, as after any press there.
        if (baseUrl === 'same-origin' && saysAccountClosing(response.status, { detail })) return goToClosingPage()
        throw new PlatformError(response.status, retryAfter, detail, asOf(response.headers))
      }
      return response
    }
    throw new PlatformError(401)
  }
}
