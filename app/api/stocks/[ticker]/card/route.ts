import { NextResponse } from 'next/server'
import { BackendDataError } from '@/lib/backend'
import { getTickerReadingsPayload } from '@/lib/canonical-research'
import { getHistoricalData, getTickerFundamentals } from '@/lib/finance'
import { rankingCompany } from '@/lib/ranking-company'
import { getTickerPageSummary } from '@/lib/ticker-data'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TICKER_PATTERN = /^[A-Z0-9][A-Z0-9.-]{0,14}$/

/**
 * One company for the card on a ranking page: what its own page says for free. Read when a
 * reader opens the card, never while suggesting. A piece that fails is left out and shown as
 * missing; only the summary is required.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const ticker = ((await params).ticker || '').trim().toUpperCase()
  if (!TICKER_PATTERN.test(ticker)) {
    return NextResponse.json({ error: 'A valid ticker is required.' }, { status: 400 })
  }
  try {
    const summary = await getTickerPageSummary(ticker)
    const [readings, history, fundamentals] = await Promise.all([
      getTickerReadingsPayload(ticker).catch(() => null),
      getHistoricalData(ticker, 365).catch(() => []),
      getTickerFundamentals(ticker).catch(() => null),
    ])
    return NextResponse.json(
      rankingCompany(ticker, { summary, readings, history, dividendYield: fundamentals?.dividendYield ?? null }),
      { headers: { 'Cache-Control': 'private, max-age=300' } },
    )
  } catch (error) {
    const status = error instanceof BackendDataError && (error.status === 404 || error.status === 429) ? error.status : 502
    return NextResponse.json({ error: 'The company is temporarily unavailable.' }, { status })
  }
}
