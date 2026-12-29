/**
 * Deleting an account, or one thing of it, as finance-backend answers it (`app/removals`,
 * `app/platform_authorization.py`): the same statuses, bodies and order of refusals, for one invented
 * account held in memory. The browser QA stub serves it, and the unit tests ask it directly.
 */
import { randomUUID } from 'node:crypto'

const DAY_MS = 86_400_000
const ASKS_A_DAY = 5
const PROOF_MINUTES = 10
/** What a person can delete besides the account, once the backend has the table for it. */
export const THINGS = ['thesis', 'run', 'definition']
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const REMOVAL = /^\/v1\/removals\/([0-9a-f-]{36})\/undo$/

/** Clerk's own body for an act that needs a recent sign-in, at the top level and not under `detail`. */
export const REVERIFICATION = { clerk_error: { type: 'forbidden', reason: 'reverification-error', metadata: { reverification: 'strict' } } }

/**
 * - `off`: the table is not installed (503). `open`: nothing is asked. `waiting` and `erasing`: asked.
 * - `erased`: the account is gone. `locked`: the team suspended it. Both are refused with the same words.
 * - `team_member`, `organization`, `billing_record`: the ask is refused with that reason.
 * - `often`: asked five times in the last 24 hours, or for 200 things.
 * - `read_only`: a member of the team who only reads the Model Lab.
 */
export const REMOVAL_STATES = ['off', 'open', 'waiting', 'erasing', 'erased', 'locked', 'team_member', 'organization', 'billing_record', 'often', 'read_only']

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

/**
 * `kinds`: what this backend says it deletes; null for one that does not say, and deletes the account
 * alone. `things`: what the account holds, each `{ id, kind, title, number, thesis, refuses }`:
 * `thesis` is the id of a run's thesis, `refuses` the reason why it cannot be deleted now.
 */
export function createRemovals(initial = 'off', { kinds = null, things = [] } = {}) {
  let state = initial
  let request = null
  let asks = 0
  /** The requests for things that were not taken back and those that were, newest first. */
  let asked = []

  const file = (eraseAfter) => {
    const now = Date.now()
    request = { id: randomUUID(), kind: 'account', asked_at: new Date(now).toISOString(), erase_after: eraseAfter ?? new Date(now + 30 * DAY_MS).toISOString() }
  }
  const row = (shown) => ({ ...request, state: shown })
  const closing = () => state === 'waiting' || state === 'erasing'

  function set(next, eraseAfter) {
    state = next
    request = null
    asked = []
    asks = next === 'often' ? ASKS_A_DAY : 0
    if (closing()) file(eraseAfter)
  }
  set(initial)

  /** What `/v1/me` and `/v1/removals` refuse. A closed account is refused here only to a session in an organization. */
  function shut(authorization) {
    if (organizationOf(authorization)) return closing() ? answer(403, { detail: 'account_closing' }) : null
    return state === 'locked' || state === 'erased' ? answer(403, { detail: 'Account access is unavailable' }) : null
  }

  const standing = (kind, id) => asked.find((each) => each.kind === kind && each.target_id === id && each.state !== 'undone')
  const thingRow = ({ thesis, ...each }) => ({ ...each, parent_deleted: Boolean(thesis && standing('thesis', thesis)) })
  const accountRow = (shown) => (kinds ? { target_id: null, title: null, number: null, ...row(shown), parent_deleted: false } : row(shown))

  function askThing({ kind, id }) {
    if (!kinds?.includes(kind)) return answer(503, { detail: 'Deleting this is not available yet' })
    if (state === 'read_only') return answer(403, { detail: { reason: 'read_only_role' } })
    const already = standing(kind, id)
    if (already) return answer(200, thingRow(already))
    const thing = things.find((each) => each.kind === kind && each.id === id)
    if (!thing || (thing.thesis && standing('thesis', thing.thesis))) return answer(404, { detail: 'Not found' })
    if (thing.refuses) return answer(409, { detail: { reason: thing.refuses } })
    if (state === 'often') return answer(429, { detail: 'Too Many Requests' }, { 'retry-after': '86400' })
    const now = Date.now()
    const made = {
      id: randomUUID(), kind, target_id: id, title: thing.title, number: thing.number ?? null, asked_at: new Date(now).toISOString(),
      erase_after: new Date(now + 30 * DAY_MS).toISOString(), state: 'waiting', thesis: thing.thesis ?? null,
    }
    asked.unshift(made)
    return answer(201, thingRow(made))
  }

  function undoThing(made) {
    // Taken back and asked again since: that one is another request.
    if (made.state === 'undone' && standing(made.kind, made.target_id)) return answer(404, { detail: 'No such request' })
    if (made.state === 'erasing') return answer(409, { detail: { reason: 'erasing' } })
    if (made.state === 'waiting' && thingRow(made).parent_deleted) return answer(409, { detail: { reason: 'parent_deleted' } })
    made.state = 'undone'
    return answer(200, thingRow(made))
  }

  /** A thing leaves the list when its erase begins, and a run with its thesis. */
  const listed = () => asked.filter((each) => each.state === 'waiting' && !asked.some((up) => up.target_id === each.thesis && up.state === 'erasing')).map(thingRow)

  function ask(authorization, body) {
    const fields = Object.keys(body ?? {}).sort().join()
    if (kinds && THINGS.includes(body?.kind) && fields === 'id,kind' && UUID.test(body.id)) return closing() ? answer(403, { detail: 'account_closing' }) : askThing(body)
    if (body?.kind !== 'account' || fields !== 'kind') return answer(422, { detail: [{ type: 'literal_error' }] })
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
    return answer(201, accountRow('waiting'))
  }

  return {
    state: () => state,
    set,
    /** The erase of one thing begins. */
    erase(id) { asked = asked.map((each) => (each.id === id ? { ...each, state: 'erasing' } : each)) },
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
      if (path === '/v1/removals' && method === 'GET') return answer(200, { removals: [...(closing() ? [accountRow(state)] : []), ...listed()], ...(kinds ? { kinds } : {}) })
      if (path === '/v1/removals' && method === 'POST') return ask(authorization, body)
      if (!undo || method !== 'POST') return answer(405, { detail: 'Method Not Allowed' })
      const made = asked.find((each) => each.id === undo[1])
      if (made) return undoThing(made)
      if (request?.id !== undo[1]) return answer(404, { detail: 'No such request' })
      if (state === 'erasing') return answer(409, { detail: { reason: 'erasing' } })
      state = 'open'
      return answer(200, accountRow('undone'))
    },
  }
}
