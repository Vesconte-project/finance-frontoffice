/**
 * Deleting an account, as finance-backend answers it (`app/removals/api.py`, `app/removals/requests.py`,
 * `app/platform_authorization.py`): the same statuses, bodies and order of refusals, for one invented
 * account held in memory. The browser QA stub serves it, and the unit tests ask it directly.
 */
import { randomUUID } from 'node:crypto'

const DAY_MS = 86_400_000
const ASKS_A_DAY = 5
const PROOF_MINUTES = 10
const REMOVAL = /^\/v1\/removals\/([0-9a-f-]{36})\/undo$/

/** Clerk's own body for an act that needs a recent sign-in, at the top level and not under `detail`. */
export const REVERIFICATION = { clerk_error: { type: 'forbidden', reason: 'reverification-error', metadata: { reverification: 'strict' } } }

/**
 * - `off`: the table is not installed (503). `open`: nothing is asked. `waiting` and `erasing`: asked.
 * - `erased`: the account is gone. `locked`: the team suspended it. Both are refused with the same words.
 * - `team_member`, `organization`, `billing_record`: the ask is refused with that reason.
 * - `often`: asked five times in the last 24 hours.
 */
export const REMOVAL_STATES = ['off', 'open', 'waiting', 'erasing', 'erased', 'locked', 'team_member', 'organization', 'billing_record', 'often']

/** The claims of the session a request carries. Its signature is Clerk's business, not the stub's. */
function claimsOf(authorization) {
  try {
    return JSON.parse(Buffer.from(String(authorization).split('.')[1], 'base64url').toString('utf8'))
  } catch {
    return {}
  }
}

/** The organization a session sits in, or null for the reader's own account. */
export function organizationOf(authorization) {
  const claims = claimsOf(authorization)
  return claims.o?.id ?? claims.org_id ?? null
}

const answer = (status, body, headers = {}) => ({ status, body, headers })

export function createRemovals(initial = 'off') {
  let state = initial
  let request = null
  let asks = 0

  const file = (eraseAfter) => {
    const now = Date.now()
    request = { id: randomUUID(), kind: 'account', asked_at: new Date(now).toISOString(), erase_after: eraseAfter ?? new Date(now + 30 * DAY_MS).toISOString() }
  }
  const row = (shown) => ({ ...request, state: shown })
  const closing = () => state === 'waiting' || state === 'erasing'

  function set(next, eraseAfter) {
    state = next
    request = null
    asks = next === 'often' ? ASKS_A_DAY : 0
    if (closing()) file(eraseAfter)
  }
  set(initial)

  /** What `/v1/me` and `/v1/removals` refuse. A closed account is refused here only to a session in an organization. */
  function shut(authorization) {
    if (organizationOf(authorization)) return closing() ? answer(403, { detail: 'account_closing' }) : null
    return state === 'locked' || state === 'erased' ? answer(403, { detail: 'Account access is unavailable' }) : null
  }

  function ask(authorization, body) {
    if (body?.kind !== 'account' || Object.keys(body).length !== 1) return answer(422, { detail: [{ type: 'literal_error' }] })
    if (closing()) return answer(403, { detail: 'account_closing' })
    if (organizationOf(authorization)) return answer(409, { detail: { reason: 'organization' } })
    if (['team_member', 'organization', 'billing_record'].includes(state)) return answer(409, { detail: { reason: state } })
    if (asks >= ASKS_A_DAY) return answer(429, { detail: 'Too Many Requests' }, { 'retry-after': '86400' })
    const claims = claimsOf(authorization)
    const [first, second] = Array.isArray(claims.fva) ? claims.fva : [Infinity, -1]
    const age = second === -1 ? first : second
    if (claims.act || !(age >= 0 && age < PROOF_MINUTES)) return answer(403, REVERIFICATION)
    asks += 1
    state = 'waiting'
    file()
    return answer(201, row('waiting'))
  }

  return {
    state: () => state,
    set,
    /** The account's status in `GET /v1/me`, for a session that `shut` does not refuse. */
    status: () => (closing() ? 'closing' : 'active'),
    shut,
    /** What every other session route answers while the account is closed or locked; null while it is open. */
    refuses: (authorization) => (closing() ? answer(403, { detail: 'account_closing' }) : shut(authorization)),
    /** One session route of `/v1/removals`, or null when it is not one. */
    answer({ method, path, authorization, body }) {
      const undo = path.match(REMOVAL)
      if (path !== '/v1/removals' && !undo) return null
      if (!authorization) return answer(401, { detail: 'Invalid Clerk session' })
      const refused = shut(authorization)
      if (refused) return refused
      if (state === 'off') return answer(503, { detail: 'Deleting an account is not available yet' })
      if (path === '/v1/removals' && method === 'GET') return answer(200, { removals: closing() ? [row(state)] : [] })
      if (path === '/v1/removals' && method === 'POST') return ask(authorization, body)
      if (!undo || method !== 'POST') return answer(405, { detail: 'Method Not Allowed' })
      if (request?.id !== undo[1]) return answer(404, { detail: 'No such request' })
      if (state === 'erasing') return answer(409, { detail: { reason: 'erasing' } })
      state = 'open'
      return answer(200, row('undone'))
    },
  }
}
