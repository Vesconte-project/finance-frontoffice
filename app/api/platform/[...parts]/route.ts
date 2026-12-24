import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { isLockedDetail } from '@/lib/account/closing'
import { createPlatformClient, isAccountClosing, isReverificationHint, PlatformError } from '@/lib/platform-client'
import { backendOriginHeaders } from '@/lib/backend-origin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Why the backend refuses to delete an account (`app/removals/requests.py`), and to undo it once the erase began. */
const REMOVAL_REASONS: readonly unknown[] = ['team_member', 'organization', 'billing_record', 'erasing']

/**
 * The refusals a page acts on, passed on as the backend wrote them; null for every other, which
 * stays one plain sentence. Clerk's window opens for its own body only, at the top level.
 */
function passedOn(error: PlatformError, resource: string): object | null {
  if (isAccountClosing(error)) return { detail: error.detail }
  if (resource !== 'removals') return null
  const { status, detail } = error
  if (status === 403 && isReverificationHint(detail)) return detail
  if (status === 403 && isLockedDetail(detail)) return { detail }
  const reason = (detail as { reason?: unknown } | null)?.reason
  return status === 409 && REMOVAL_REASONS.includes(reason) ? { detail: { reason } } : null
}

/**
 * A page on another host of our domain can send a request with the reader's cookies. Only the site's
 * own pages may change something; a browser too old to say where a request comes from is let through.
 */
const fromElsewhere = ({ method, headers }: NextRequest) => method !== 'GET' && !['same-origin', null].includes(headers.get('sec-fetch-site'))

async function proxy(request: NextRequest, context: { params: Promise<{ parts: string[] }> }) {
  const session = await auth()
  if (!session.userId) return NextResponse.json({ error: 'Authentication required' }, { status: 401,
    headers: { 'Cache-Control': 'private, no-store' } })
  const { parts } = await context.params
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
    const client = createPlatformClient({ baseUrl: process.env.BACKEND_BASE_URL || '',
      getToken: options => session.getToken(options?.skipCache ? { expiresInSeconds: 60 } : undefined),
      originHeaders: backendOriginHeaders })
    const upstream = await client(path, { method: request.method as 'GET' | 'POST' | 'PATCH' | 'DELETE', body,
      idempotencyKey: request.headers.get('idempotency-key') || undefined })
    return new NextResponse(upstream.body, { status: upstream.status, headers: {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'Cache-Control': 'private, no-store' } })
  } catch (error) {
    const status = error instanceof PlatformError ? error.status : error instanceof SyntaxError ? 422 : 502
    const body = error instanceof PlatformError ? passedOn(error, parts[0]) : null
    return NextResponse.json(body ?? { error: 'Platform request refused or unavailable' }, { status,
      headers: { 'Cache-Control': 'private, no-store', ...(error instanceof PlatformError && error.retryAfter
        ? { 'Retry-After': String(error.retryAfter) } : {}) } })
  }
}

export { proxy as GET, proxy as POST, proxy as PATCH, proxy as DELETE }
