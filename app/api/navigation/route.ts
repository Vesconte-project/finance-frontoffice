import { NextResponse } from 'next/server'
import { openFeatureLinks } from '@/lib/navigation'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'private, no-store' }

/**
 * The menu destinations behind a feature that are open to this account. The header asks when a
 * signed-in reader opens the menu, never on page load, and keeps the list. So only an answer
 * about an account is a 200: a session that lapsed for a moment is a 401 and a failed read a
 * 503, and the next opening asks again.
 */
export async function GET() {
  const links = await openFeatureLinks()
  if (links === 'signed-out') return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: HEADERS })
  if (links === 'unavailable') return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: HEADERS })
  return NextResponse.json({ links }, { headers: HEADERS })
}
