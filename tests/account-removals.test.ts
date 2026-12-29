import assert from 'node:assert/strict'
import test from 'node:test'
import { CONTACT_EMAIL } from '../components/marketing/site-config'
import { ACCOUNT_COPY, fillCopy } from '../lib/account/copy'
import { accountCloses } from '../lib/account/closing'
import { askToDelete, keepAccount, standingRemoval, type Fetcher } from '../lib/account/removals'
import { readRepoFile } from './copy-scan'

/*
 * The account is deleted by the backend, and the page says only what the backend answered
 * (`lib/account/removals.ts`). The answers come from the same stand-in the browser QA backend uses
 * (`e2e/fixtures/removals.mjs`); what the site's own route passes on is held in personal-routes.
 */

type StubAnswer = { status: number; body: unknown; headers: Record<string, string> }
type Removals = {
  state(): string
  set(state: string, eraseAfter?: string): void
  status(): string
  shut(authorization: string): StubAnswer | null
  refuses(authorization: string): StubAnswer | null
  answer(request: { method: string; path: string; authorization?: string; body?: unknown }): StubAnswer | null
}
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createRemovals, REVERIFICATION } = require('../../e2e/fixtures/removals.mjs') as { createRemovals(state: string): Removals; REVERIFICATION: object }

const words = ACCOUNT_COPY.deletion
const FAILED = { ok: false, reason: 'failed' }
const said = (text: string) => ({ ok: false, reason: 'refused', message: fillCopy(text, { email: CONTACT_EMAIL }) })
const bearer = (claims: object) => `Bearer x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`
const PROVEN = [0, -1], OLD = [90, -1]

/** A reader whose last proof is `fva` minutes old, and Clerk's window over it. */
function reader(state: string, options: { fva?: readonly number[]; claims?: object; onWindow?: 'pass' | 'close' | 'useless'; lose?: (method: string) => boolean | 'before' } = {}) {
  const removals = createRemovals(state)
  const log: string[] = []
  let fva = options.fva ?? PROVEN
  // The browser holds a token for up to a minute, so the proof is not in it until a new one is asked for.
  let token = bearer({ fva, ...options.claims })
  const fetcher: Fetcher = async (path, init = {}) => {
    const method = init.method ?? 'GET'
    log.push(`${method} ${path}`)
    const lose = options.lose?.(method)
    if (lose === 'before') throw new TypeError('fetch failed')
    const answer = path === '/api/platform/me'
      ? removals.shut(token) ?? { status: 200, body: { accounts: [{ type: 'personal', status: removals.status() }] }, headers: {} }
      : removals.answer({ method, path: path.replace('/api/platform', '/v1'), authorization: token, body: init.body ? JSON.parse(String(init.body)) : undefined })
    if (lose || !answer) throw new TypeError('fetch failed')
    return Response.json(answer.body, { status: answer.status, headers: answer.headers })
  }
  const recheck = async <Result,>(change: () => Promise<Result>): Promise<Result> => {
    const answer = await change()
    // Clerk's own test of the returned value (`@clerk/shared`, `isReverificationHint`).
    if ((answer as { clerk_error?: { reason?: string } }).clerk_error?.reason !== 'reverification-error') return answer
    log.push('window')
    if (options.onWindow === 'close') throw Object.assign(new Error('closed'), { code: 'reverification_cancelled' })
    if (options.onWindow !== 'useless') fva = PROVEN
    return change()
  }
  const freshToken = async () => { log.push('token'); token = bearer({ fva, ...options.claims }) }
  return { removals, log, fetcher, ask: () => askToDelete({ fetcher, recheck, freshToken }) }
}

test('an account whose reader just proved who they are closes with one ask', async () => {
  const { ask, log, removals } = reader('open')
  assert.deepEqual(await ask(), { ok: true })
  assert.deepEqual(log, ['POST /api/platform/removals'])
  assert.equal(removals.status(), 'closing')
})

test('an older sign-in is asked who they are, and the repeat carries a token with the new proof', async () => {
  const { ask, log, removals } = reader('open', { fva: OLD })
  assert.deepEqual(await ask(), { ok: true })
  assert.deepEqual(log, ['POST /api/platform/removals', 'window', 'token', 'POST /api/platform/removals'])
  assert.equal(removals.status(), 'closing')
})

test('closing that window is a change of mind: nothing is said and nothing is asked again', async () => {
  const { ask, log, removals } = reader('open', { fva: OLD, onWindow: 'close' })
  assert.deepEqual(await ask(), { ok: false, reason: 'cancelled' })
  assert.deepEqual(log, ['POST /api/platform/removals', 'window'])
  assert.equal(removals.status(), 'active')
})

test('a proof the backend still does not see is a fault, not a second window', async () => {
  const { ask, log } = reader('open', { fva: OLD, onWindow: 'useless' })
  assert.deepEqual(await ask(), FAILED)
  assert.equal(log.filter((line) => line === 'window').length, 1)
})

test('each refusal of the backend gives its own sentence, and the account stays open', async () => {
  for (const [state, message] of [
    ['team_member', words.refusals.team_member], ['organization', words.refusals.organization], ['billing_record', words.refusals.billing_record],
    ['often', words.tooOften], ['locked', words.locked],
  ] as const) {
    const { ask, removals } = reader(state)
    assert.deepEqual(await ask(), said(message), state)
    assert.notEqual(removals.status(), 'closing', state)
  }
})

test('a limit of seconds is the usual one; only a wait of a day is "five times today"', async () => {
  const limited = (wait?: string) => askToDelete({
    fetcher: async () => new Response(null, { status: 429, headers: wait ? { 'Retry-After': wait } : {} }),
    recheck: (change) => change(), freshToken: async () => {},
  })
  assert.deepEqual(await limited('86400'), said(words.tooOften))
  for (const wait of ['17', undefined]) assert.deepEqual(await limited(wait), { ok: false, reason: 'limited' })
})

test('an account closed meanwhile, in another tab, is what the reader asked for', async () => {
  for (const state of ['waiting', 'erasing']) assert.deepEqual(await reader(state).ask(), { ok: true }, state)
})

test('a reason nobody named here is a fault, never another reason’s sentence', async () => {
  for (const body of [{ detail: { reason: 'a_new_one' } }, { detail: 'text' }, { error: 'Platform request refused or unavailable' }, null]) {
    const result = await askToDelete({ fetcher: async () => Response.json(body, { status: 409 }), recheck: (change) => change(), freshToken: async () => {} })
    assert.deepEqual(result, FAILED, JSON.stringify(body))
  }
})

/** `GET /v1/me`, as the reader's own session gets it. */
const me = (status: string) => Response.json({ user: { id: 'u' }, accounts: [{ id: 'a', type: 'personal', status }] })
const SHUT = () => Response.json({ detail: 'account_closing' }, { status: 403 })

test('whether the account is closed is what /v1/me says, and an answer nobody can read is neither', async () => {
  const reads: Array<[() => Response, boolean | null]> = [
    [() => me('closing'), true], [SHUT, true], [() => me('active'), false],
    // In an organization the backend answers with that account alone, and only while the reader's own is open.
    [() => Response.json({ accounts: [{ type: 'organization', status: 'active' }] }), false],
    [() => Response.json({ detail: 'Account access is unavailable' }, { status: 403 }), null],
    [() => new Response(null, { status: 503 }), null], [() => Response.json({}), null], [() => new Response('<html>'), null],
    [() => { throw new TypeError('fetch failed') }, null],
  ]
  for (const [index, [read, expected]] of reads.entries()) {
    const asked: string[] = []
    assert.equal(await accountCloses(async (path) => { asked.push(path); return read() }), expected, `${index}`)
    assert.deepEqual(asked, ['/api/platform/me'])
  }
})

test('when the answer to the ask is lost, the account says what happened, and nothing is said that nobody knows', async () => {
  const post = (method: string) => method === 'POST'
  // Asked and closed, and only the answer was lost.
  assert.deepEqual(await reader('open', { lose: post }).ask(), { ok: true })
  // Never arrived: the account is open, so nothing changed.
  assert.deepEqual(await reader('open', { lose: (method) => (post(method) ? 'before' : false) }).ask(), FAILED)
  // The account cannot be read either.
  assert.deepEqual(await reader('open', { lose: () => true }).ask(), said(words.unknown))
  // A backend that has no such table yet, and one that fails twice, are not told apart by the ask alone.
  assert.deepEqual(await reader('off').ask(), FAILED)
  // A request can still stand in the list of an account the team opened by hand, so the list is not asked.
  const list = Response.json({ removals: [{ id: 'r', kind: 'account', erase_after: '2027-01-23T08:00:00Z', state: 'waiting' }] })
  for (const [read, expected] of [[me('active'), FAILED], [me('closing'), { ok: true }], [new Response(null, { status: 503 }), said(words.unknown)]] as const) {
    const fetcher: Fetcher = async (path, init) => (init?.method === 'POST' ? new Response(null, { status: 503 }) : path.endsWith('/me') ? read : list)
    assert.deepEqual(await askToDelete({ fetcher, recheck: (change) => change(), freshToken: async () => {} }), expected)
  }
})

test('the standing request is read as it is written; an unknown shape is never "none"', () => {
  const row = { id: 'r1', kind: 'account', asked_at: '2026-12-24T08:00:00Z', erase_after: '2027-01-23T08:00:00Z', state: 'waiting' }
  assert.deepEqual(standingRemoval({ removals: [row] }), { id: 'r1', eraseAfter: row.erase_after, state: 'waiting' })
  assert.equal(standingRemoval({ removals: [{ ...row, state: 'erasing' }] })?.state, 'erasing')
  assert.equal(standingRemoval({ removals: [] }), null)
  assert.equal(standingRemoval({ removals: [{ ...row, state: 'undone' }] }), null)
  for (const body of [null, {}, { removals: null }, { removals: [{ ...row, state: 'paused' }] }, { removals: [{ ...row, erase_after: 'soon' }] }, { removals: [{ ...row, id: 7 }] }]) {
    assert.equal(standingRemoval(body), undefined, JSON.stringify(body))
  }
})

test('keeping the account says what the backend answered', async () => {
  const open = reader('waiting')
  const listed = await open.fetcher('/api/platform/removals')
  const standing = standingRemoval(await listed.json())
  assert.ok(standing)
  assert.equal(await keepAccount(standing.id, open.fetcher), 'kept')
  assert.equal(open.removals.status(), 'active')
  // Pressed again in another tab: still kept.
  assert.equal(await keepAccount(standing.id, open.fetcher), 'kept')

  const late = reader('erasing')
  const last = standingRemoval(await (await late.fetcher('/api/platform/removals')).json())
  assert.equal(await keepAccount(last?.id ?? '', late.fetcher), 'erasing')

  assert.equal(await keepAccount('00000000-0000-4000-8000-000000000009', reader('waiting').fetcher), 'stale')
  assert.equal(await keepAccount('00000000-0000-4000-8000-000000000009', reader('waiting', { claims: { o: { id: 'org_1' } } }).fetcher), 'stale')
  assert.equal(await keepAccount('00000000-0000-4000-8000-000000000009', reader('locked').fetcher), 'locked')
  for (const [status, body, kept] of [[200, { state: 'waiting' }, 'stale'], [409, { detail: { reason: 'other' } }, 'failed'], [429, null, 'failed']] as const) {
    assert.equal(await keepAccount('r', async () => Response.json(body, { status })), kept, `${status}`)
  }
})

test('when the answer to keeping it is lost, the account says whether it was kept', async () => {
  const lost = (undo: () => Response, read: () => Response) => keepAccount('r', async (_path, init) => (init?.method === 'POST' ? undo() : read()))
  const dropped = () => { throw new TypeError('fetch failed') }
  for (const undo of [dropped, () => new Response(null, { status: 502 })]) {
    assert.equal(await lost(undo, () => me('active')), 'kept')
    assert.equal(await lost(undo, () => me('closing')), 'failed')
    assert.equal(await lost(undo, dropped), 'unknown')
  }
})

test('Clerk’s hint reaches Clerk whole: its window opens for that shape alone', async () => {
  let returned: unknown
  await askToDelete({
    fetcher: async () => Response.json(REVERIFICATION, { status: 403 }),
    recheck: async (change) => { const answer = await change(); returned = answer; return answer },
    freshToken: async () => {},
  })
  assert.deepEqual(returned, REVERIFICATION)
})

/* ---------- Words ---------- */

test('the words fit their budgets, and the dialog names no date', () => {
  const count = (text: string) => text.split(/\s+/).filter(Boolean).length
  const { deletion, closing } = ACCOUNT_COPY
  const { waiting, kept, erasing, locked } = closing
  for (const title of [deletion.title, deletion.keeps, waiting.title, kept.title, erasing.title, locked.title]) assert.ok(count(title) <= 4, title)
  for (const button of [deletion.open, deletion.go, deletion.going, deletion.stay, deletion.close, closing.keep, kept.open]) assert.ok(count(button) <= 3, button)
  const lines = [
    deletion.line, deletion.lineLab, ...deletion.kept.map(({ line }) => line), ...Object.values(deletion.refusals), deletion.locked, deletion.tooOften, deletion.unknown,
    `${waiting.after} Jan 23, 2027, 14:30 UTC. ${waiting.still}`, waiting.due, erasing.line, locked.line,
  ].map((line) => fillCopy(line, { email: CONTACT_EMAIL }))
  for (const line of lines) {
    for (const sentence of line.split(/[.!?](?:\s|$)/)) assert.ok(count(sentence) <= 20, sentence)
    assert.doesNotMatch(line, /[—–']/, line)
  }
  // No date exists before the reader asks, and later only the backend's counts.
  for (const line of [deletion.line, deletion.lineLab]) assert.match(line, /\b30 days\b/)
  assert.doesNotMatch(readRepoFile('components/account/parts/DeleteAccount.tsx'), /new Date|Date\.|formatMoment|format-date/)
  assert.doesNotMatch(readRepoFile('components/account/closing/ClosingPage.tsx'), /new Date|Date\.now/)
})

test('an account the Model Lab is not open to reads nothing of it', () => {
  assert.doesNotMatch(words.line, /model|alert|run/i)
  assert.deepEqual(words.kept.filter(({ lab }) => lab).map(({ key }) => key), ['usage', 'models'])
  for (const { lab, line } of words.kept) if (!lab) assert.doesNotMatch(line, /model|\brun/i)
})

test('what stays with us is named, the count of kept models and the backups included', () => {
  const kept = Object.fromEntries(words.kept.map(({ key, line }) => [key, line]))
  assert.match(kept.models, /How many you kept, without your name/)
  // No page shows that count, so it is ours and not "public".
  assert.doesNotMatch(kept.models, /public/)
  // The Privacy policy says the same: a few copies stay longer than a year.
  assert.match(kept.backups, /about 12 months, and a few recovery copies stay longer/)
  assert.match(kept.backups, /old backup is ever restored, your account is deleted again/)
  // A backup can bring a deleted account back for a moment, so no sentence says it never does.
  assert.doesNotMatch(JSON.stringify(ACCOUNT_COPY.deletion), /never use|nobody can|cannot be brought back/i)
})
