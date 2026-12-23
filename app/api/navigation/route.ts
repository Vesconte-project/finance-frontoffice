import { NextResponse } from 'next/server'
import { openFeatureLinks } from '@/lib/navigation'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'private, no-store' }

/**
 * The menu destinations behind a feature that this reader can reach: open to the account, or
 * released when there is no session. The header asks when the menu that shows them opens, never
 * on page load, and keeps the list. So only an answer about this reader is a 200: a session that
 * lapsed for a moment is a 401 and a failed read, of the access or of the released features, a
 * 503, and the next opening asks again.
 */
export async function GET() {
  const links = await openFeatureLinks()
  if (links === 'signed-out') return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: HEADERS })
  if (links === 'unavailable') return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: HEADERS })
  return NextResponse.json({ links }, { headers: HEADERS })
}
