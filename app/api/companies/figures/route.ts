import { NextResponse } from 'next/server'
import { proxyCompanyFigures } from '@/lib/company-figures-proxy'
import { surfaceAccess } from '@/lib/surface-access'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'private, no-store' }

export async function GET() {
  // Outside its feature this route does not exist, as the page: to a visitor too.
  const access = await surfaceAccess('/api/companies/figures')
  if (access.state === 'open') return proxyCompanyFigures()
  if (access.state === 'closed') return new NextResponse(null, { status: 404, headers: HEADERS })
  if (access.signedOut) return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: HEADERS })
  return NextResponse.json({ error: 'unavailable' }, {
    status: 503,
    headers: { ...HEADERS, ...(access.retryAfter ? { 'Retry-After': String(access.retryAfter) } : {}) },
  })
}
