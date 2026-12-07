import 'server-only'
import { BackendDataError } from './backend'
import { getTickerEvents } from './canonical-research'
import { buildEventMarkers } from './event-markers'

/** Optional chart layer. No reads run until the expanded chart requests it. */
export async function chartEventsResponse(ticker: string): Promise<Response> {
  if (!/^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(ticker)) return Response.json({ error: 'Invalid ticker' }, { status: 400 })
  try {
    const today = new Date().toISOString().slice(0, 10)
    const events = await getTickerEvents(ticker, { startDate: '0001-01-01', endDate: today, latestOnly: true, limit: 200 })
    if (!events.available || !Array.isArray(events.rows)) throw new Error('Events unavailable')
    return Response.json(buildEventMarkers(events.rows, today), { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    const status = error instanceof BackendDataError && [429, 503].includes(error.status ?? 0) ? error.status! : 502
    return Response.json({ error: 'Chart events are temporarily unavailable.' }, { status,
      headers: { 'Cache-Control': 'private, no-store', ...([429, 503].includes(status) ? {
        'Retry-After': error instanceof BackendDataError && error.retryAfter ? error.retryAfter : '60',
      } : {}) } })
  }
}
