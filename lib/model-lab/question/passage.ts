import { ModelLabError, statusFromError } from '../contract'
import { isUuid } from '../validate'
import { QuestionError, type Method, type Send } from './api'

/** The one address of a question that answers with a file, `question/tests/{id}/files/{name}`, by an id and a name that hold nothing else: a `?` in one would bring an account before the session's. */
export const asksForFile = (method: string, parts: readonly string[]): boolean => method === 'GET' && parts.length === 5 && parts[1] === 'tests' && isUuid(parts[2]) && parts[3] === 'files' && /^(?:(?:question|answer)\.json|(?:cases|series|things)\.ndjson)$/.test(parts[4])

export type Passed = Readonly<{ status: number; body: unknown; retryAfter: number | null }>

/** What one call may carry: a whole question on `ask` and `runs`, 16 KB on the others. */
export const bodyLimit = (parts: readonly string[]): number => (parts.length === 2 && (parts[1] === 'ask' || parts[1] === 'runs') ? 278_528 : 16_384)

const ACCEPTED = /^\/(?:runs|tests\/[^/]+\/final-test)$/

/**
 * The local route of a question (`/api/model-lab/question/...`): the call goes on as it is and the answer
 * comes back as it was sent. Which addresses exist is the closed list of `lib/platform-client.ts`.
 */
export async function passQuestion(send: Send, call: Readonly<{ method: Method; parts: readonly string[]; query: URLSearchParams; body: unknown; key: string | null }>): Promise<Passed> {
  const path = `/${call.parts.slice(1).join('/')}`
  // The account is the session's: one that the browser names is never sent on.
  const query = Object.fromEntries([...call.query].filter(([name]) => name !== 'account_id'))
  try {
    // A step of the address is a name or an id. One that brings a `?` with it would write its own account before the session's.
    if (!call.parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))) throw new ModelLabError('not-found')
    if (call.method !== 'GET' && (!call.body || typeof call.body !== 'object' || Array.isArray(call.body) || 'account_id' in call.body)) throw new ModelLabError('invalid')
    const body = await send(call.method, path, { query, ...(call.method === 'GET' ? {} : { body: call.body as Record<string, unknown> }), ...(call.key ? { key: call.key } : {}) })
    return { status: call.method === 'POST' && ACCEPTED.test(path) ? 202 : 200, body, retryAfter: null }
  } catch (error) {
    const failure = error instanceof ModelLabError ? error : new ModelLabError('upstream')
    return { status: statusFromError(failure), body: { error: failure.code, message: failure.message, detail: failure instanceof QuestionError ? failure.detail : null }, retryAfter: failure.retryAfter }
  }
}
