import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { isLockedDetail } from '@/lib/account/closing'
import { modelLabMode } from '@/lib/model-lab/mode'
import { AS_OF, createPlatformClient, isAccountClosing, isFile, isReverificationHint, PlatformError } from '@/lib/platform-client'
import { backendOriginHeaders } from '@/lib/backend-origin'
import { parseToolRefusal } from '@/lib/assistant/tools-client'
import { fromElsewhere } from '@/lib/own-page'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
/** A file is sent through this function until its last byte. Every plan of Vercel allows this many seconds. */
export const maxDuration = 300

/** What a file says of itself, as the backend wrote it. */
const OF_FILE = ['Content-Type', 'Content-Length', 'Content-Disposition', 'X-Content-SHA256']

/** A link opens the answer itself, so a file that does not come says why in words, and when to ask again. */
function refusalWords({ status, retryAfter }: { status: number; retryAfter: number | null }): string {
  const again = `Try again ${retryAfter ? `in ${retryAfter} ${retryAfter === 1 ? 'second' : 'seconds'}` : 'in a minute'}.`
  if (status === 429) return `You have too many files on their way. ${again}`
  if (status === 401) return 'Sign in again to get this file.'
  if (status === 403) return 'Your account does not have access to this file.'
  if (status === 404) return 'This file does not exist.'
  if (status === 410) return 'This file is no longer kept. Run the comparison again to make a new one.'
  if (status === 409) return 'This file is not ready yet. Try again when the run has ended.'
  return `This file cannot be sent now. ${again}`
}

function fileRefusal(status: number, retryAfter: number | null = null): NextResponse {
  return new NextResponse(refusalWords({ status, retryAfter }), { status, headers: {
    'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}) } })
}

/** Why the backend refuses to delete the account or something of the Lab, and to bring it back (finance-backend `app/removals`), by status. */
const REMOVAL_REASONS: Readonly<Record<number, readonly unknown[]>> = {
  403: ['read_only_role'],
  409: ['team_member', 'organization', 'billing_record', 'run_active', 'thesis_run_active', 'run_model_proposed', 'thesis_model_proposed', 'erasing', 'parent_deleted'],
}

/**
 * The refusals a page acts on, passed on as the backend wrote them, and an AI tool's by its closed
 * code, wait and reference; null for every other, which stays one plain sentence. Clerk's window
 * opens for its own body only, at the top level.
 */
function passedOn(error: PlatformError, resource: string): object | null {
  if (isAccountClosing(error)) return { detail: error.detail }
  if (resource === 'ai') {
    const detail = parseToolRefusal(error.detail)
    return detail && { detail }
  }
  if (resource !== 'removals') return null
  const { status, detail } = error
  if (status === 403 && isReverificationHint(detail)) return detail
  if (status === 403 && isLockedDetail(detail)) return { detail }
  const reason = (detail as { reason?: unknown } | null)?.reason
  return REMOVAL_REASONS[status]?.includes(reason) ? { detail: { reason } } : null
}

async function proxy(request: NextRequest, context: { params: Promise<{ parts: string[] }> }) {
  const began = request.method === 'GET' ? Date.now() : null
  const session = await auth()
  const { parts } = await context.params
  // On made-up data the Lab has no session and no backend: its own world answers for what it holds.
  const onFixtures = parts[0] === 'removals' && modelLabMode() === 'fixtures'
  if (!session.userId && isFile(`/${parts.join('/')}`)) return fileRefusal(401)
  if (!session.userId && !onFixtures) return NextResponse.json({ error: 'Authentication required' }, { status: 401,
    headers: { 'Cache-Control': 'private, no-store' } })
  try {
    if (fromElsewhere(request)) throw new PlatformError(403)
    // The Model Lab has its own route, which follows its feature; this one is not a way around it.
    if (parts[0] === 'model-lab') throw new PlatformError(404)
    // The shared native client admits only the closed native contract below.
    const path = '/' + parts.map(encodeURIComponent).join('/') + request.nextUrl.search
    let body: unknown
    if (request.method !== 'GET') {
      const reader = request.body?.getReader()
      let size = 0
      const chunks: Uint8Array[] = []
      if (reader) {
        while (true) {
          const item = await reader.read()
          if (item.done) break
          size += item.value.byteLength
          if (size > 65536) { await reader.cancel(); throw new PlatformError(413) }
          chunks.push(item.value)
        }
      }
      if (size) body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    }
    const madeUp = onFixtures ? await (await import('@/lib/model-lab/server')).answerFixtureRemoval(parts.slice(1), body) : null
    const client = createPlatformClient(madeUp ? { baseUrl: 'http://localhost', getToken: async () => 'fixtures', fetcher: async () => madeUp } : {
      baseUrl: process.env.BACKEND_BASE_URL || '',
      getToken: options => session.getToken(options?.skipCache ? { expiresInSeconds: 60 } : undefined),
      originHeaders: backendOriginHeaders })
    const upstream = await client(path, { method: request.method, body,
      idempotencyKey: request.headers.get('idempotency-key') || undefined })
    // The body goes on as it comes: cut on the way, it ends here as an error too, and the browser keeps no half file as a whole one.
    if (isFile(path)) return new NextResponse(upstream.body, { status: upstream.status, headers: {
      ...Object.fromEntries(OF_FILE.flatMap((name) => { const value = upstream.headers.get(name); return value ? [[name, value]] : [] })), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
    return new NextResponse(upstream.body, { status: upstream.status, headers: {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'Cache-Control': 'private, no-store', [AS_OF]: String(began ?? Date.now()) } })
  } catch (error) {
    const status = error instanceof PlatformError ? error.status : error instanceof SyntaxError ? 422 : 502
    const body = error instanceof PlatformError ? passedOn(error, parts[0]) : null
    if (isFile(`/${parts.join('/')}`)) return fileRefusal(status, error instanceof PlatformError ? error.retryAfter : null)
    return NextResponse.json(body ?? { error: 'Platform request refused or unavailable' }, { status,
      headers: { 'Cache-Control': 'private, no-store', [AS_OF]: String(began ?? Date.now()), ...(error instanceof PlatformError && error.retryAfter
        ? { 'Retry-After': String(error.retryAfter) } : {}) } })
  }
}

export { proxy as GET, proxy as POST, proxy as DELETE }
