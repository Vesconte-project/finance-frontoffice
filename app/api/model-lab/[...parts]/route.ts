import { NextRequest, NextResponse } from 'next/server'
import { ACCOUNT_CLOSING } from '@/lib/account/closing'
import { handleModelLabRequest, type BffMethod } from '@/lib/model-lab/bff'
import { ModelLabError, MODEL_LAB_ERROR_MESSAGES, statusFromError } from '@/lib/model-lab/contract'
import { modelLabMode } from '@/lib/model-lab/mode'
import { openModelLab } from '@/lib/model-lab/server'
import type { Method } from '@/lib/model-lab/question/api'
import { bodyLimit, passQuestion } from '@/lib/model-lab/question/passage'
import { questionSend } from '@/lib/model-lab/question/server'
import type { PlatformSession } from '@/lib/platform-server'
import { fromElsewhere } from '@/lib/own-page'
import { fileAnswer, fileRefusal } from '@/lib/file-answer'
import { isFile, PlatformError } from '@/lib/platform-client'
import { openFeatures, surfaceAccess } from '@/lib/surface-access'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
/** A file is sent through this function until its last byte. */
export const maxDuration = 300

const MAX_BODY_BYTES = 65536
/** A question has its own passage: nothing in it is renamed, and it carries a whole question. */
const QUESTION = 'question'
const HEADERS = { 'Cache-Control': 'private, no-store' }

function failure(error: ModelLabError) {
  return NextResponse.json({ error: error.code, message: MODEL_LAB_ERROR_MESSAGES[error.code] }, {
    status: statusFromError(error),
    headers: { ...HEADERS, ...(error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : {}) },
  })
}

async function readBody(request: NextRequest, limit: number): Promise<unknown> {
  if (request.method === 'GET') return undefined
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  if (reader) {
    for (;;) {
      const item = await reader.read()
      if (item.done) break
      size += item.value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw new ModelLabError('invalid')
      }
      chunks.push(item.value)
    }
  }
  if (!size) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new ModelLabError('invalid')
  }
}

async function answer(request: NextRequest, parts: string[], body: unknown, session: PlatformSession | null) {
  try {
    const { source } = await openModelLab(session)
    const result = await handleModelLabRequest(source, {
      method: request.method as BffMethod,
      parts,
      body,
      idempotencyKey: request.headers.get('idempotency-key'),
      query: request.nextUrl.searchParams,
    })
    return NextResponse.json(result.body, {
      status: result.status,
      headers: { ...HEADERS, ...(result.retryAfter ? { 'Retry-After': String(result.retryAfter) } : {}) },
    })
  } catch (error) {
    return failure(error instanceof ModelLabError ? error : new ModelLabError('upstream'))
  }
}

/** One file of a question, for the account of the session. Every answer is a file or a sentence: a link opens it. */
async function questionFile(path: string): Promise<Response> {
  try {
    const access = await surfaceAccess('/api/model-lab/[...parts]')
    if (access.state !== 'open') {
      if (access.signedOut) throw new PlatformError(401)
      if (access.state === 'closed') throw access.closing ? new PlatformError(403, null, ACCOUNT_CLOSING) : new PlatformError(404)
      throw new PlatformError(503, access.retryAfter)
    }
    // On made-up data the Lab has no session: its own world answers.
    if (!access.session && modelLabMode() === 'fixtures') return fileAnswer((await import('@/lib/model-lab/fixtures/question-source')).exampleFile(path.split('/').at(-1)!))
    if (!access.session) throw new PlatformError(503)
    return fileAnswer(await access.session.request(`${path}?account_id=${access.session.account.id}`))
  } catch (error) {
    return fileRefusal(error)
  }
}

async function route(request: NextRequest, context: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await context.params, file = `/model-lab/${parts.slice(1).join('/')}`
  // A step is a name and nothing more: one that hides a query of its own could name another account.
  if (request.method === 'GET' && parts[0] === QUESTION && isFile(file)) return parts.every((part) => /^[\w.-]+$/.test(part)) ? questionFile(file) : fileRefusal(new PlatformError(404))
  try {
    // Before the body is read: outside the feature this route does not exist.
    const access = await surfaceAccess('/api/model-lab/[...parts]')
    if (access.state !== 'open') {
      // A session that ended or lapsed keeps its own answer, so an open Lab page can ask to sign in again.
      if (access.signedOut) return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: HEADERS })
      // An open Lab page of an account closed since goes where it can still be kept.
      if (access.state === 'closed' && access.closing) return NextResponse.json({ detail: ACCOUNT_CLOSING }, { status: 403, headers: HEADERS })
      if (access.state === 'closed') return new NextResponse(null, { status: 404, headers: HEADERS })
      return failure(new ModelLabError('unavailable', access.retryAfter))
    }
    if (fromElsewhere(request)) return NextResponse.json({ error: 'Request refused.' }, { status: 403, headers: HEADERS })
    const forQuestion = parts[0] === QUESTION
    const body = await readBody(request, forQuestion ? bodyLimit(parts) : MAX_BODY_BYTES)
    if (forQuestion) {
      const passed = await passQuestion(await questionSend(access.session), { method: request.method as Method, parts, query: request.nextUrl.searchParams, body, key: request.headers.get('idempotency-key') })
      return NextResponse.json(passed.body, { status: passed.status, headers: { ...HEADERS, ...(passed.retryAfter ? { 'Retry-After': String(passed.retryAfter) } : {}) } })
    }
    if (request.method === 'PATCH') throw new ModelLabError('not-found')
    const response = await answer(request, parts, body, access.session)
    // While prepared tests are closed to the reader, this address does not exist. A body that cannot be read has one answer at every address.
    if (response.status === 422 && parts.join('/') === 'drafts/open' && !(await openFeatures(['model_lab.prepared_tests'])).has('model_lab.prepared_tests'))
      return failure(new ModelLabError('not-found'))
    return response
  } catch (error) {
    return failure(error instanceof ModelLabError ? error : new ModelLabError('upstream'))
  }
}

export { route as GET, route as POST, route as PATCH }
