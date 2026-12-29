import { NextResponse } from 'next/server'
import { BackendDataError } from '@/lib/backend'
import { getHistoricalData } from '@/lib/finance'
import { companyYear } from '@/lib/ranking-company'
import { getTickerPageSummary } from '@/lib/ticker-data'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TICKER_PATTERN = /^[A-Z0-9][A-Z0-9.-]{0,14}$/

/**
 * The price and the past year of one company, for its row on the watchlist: the card's own
 * (`../card`), without what the card says besides. Two reads of the backend for each company, so
 * the page asks only for the rows near the screen, a few at a time.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const ticker = ((await params).ticker || '').trim().toUpperCase()
  if (!TICKER_PATTERN.test(ticker)) {
    return NextResponse.json({ error: 'A valid ticker is required.' }, { status: 400 })
  }
  try {
    const [summary, history] = await Promise.all([
      getTickerPageSummary(ticker),
      getHistoricalData(ticker, 365).catch(() => null),
    ])
    const year = companyYear(ticker, { summary, history })
    return NextResponse.json(year, { headers: { 'Cache-Control': year.line ? 'private, max-age=300' : 'no-store' } })
  } catch (error) {
    const refusal = error instanceof BackendDataError && (error.status === 404 || error.status === 429) ? error : null
    return NextResponse.json({ error: 'The price is temporarily unavailable.' }, {
      status: refusal?.status ?? 502,
      headers: refusal?.retryAfter ? { 'Retry-After': refusal.retryAfter } : undefined,
    })
  }
}
