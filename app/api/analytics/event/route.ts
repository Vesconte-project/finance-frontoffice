/** Usage events from the browser. Logged in the frontend only, and never tied to an account. */
import { NextResponse } from 'next/server'
import { ACCOUNT_CLOSING_PATH } from '@/lib/account/closing'
import { readEvents, toInsertRow } from '@/lib/analytics-ingest'
import { BROWSER_MEASUREMENT } from '@/lib/measurement'
import { logTelemetryEvent } from '@/lib/observability/vercel-log'

export async function POST(request: Request) {
  // A page loaded before measurement went off may still send: its events are dropped unread.
  if (!BROWSER_MEASUREMENT) return new NextResponse(null, { status: 410, headers: { 'Cache-Control': 'no-store' } })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }

  const events = readEvents(body)
  if (events.length === 0) {
    return NextResponse.json({ ok: false, error: 'no_events' }, { status: 400 })
  }

  const userAgent = request.headers.get('user-agent')
  // The page of a closed account is not recorded: the log would tell which browser's reader is deleting theirs.
  const rows = events.map((event) => toInsertRow(event, userAgent)).filter(({ pathname }) => pathname !== ACCOUNT_CLOSING_PATH)

  for (const row of rows) {
    logTelemetryEvent({
      eventName: row.event_name,
      payload: row.payload,
      occurredAt: row.occurred_at,
      pathname: row.pathname,
      referrer: row.referrer,
      sessionId: row.session_id,
      anonymousId: row.anonymous_id,
      userAgent: row.user_agent,
      level: row.event_name === 'client_error' ? 'warn' : 'info',
    })
  }

  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } })
}
