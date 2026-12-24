import { NextResponse } from 'next/server'
import { BackendDataError } from '@/lib/backend'
import { getTickerReadingsPayload } from '@/lib/canonical-research'
import { getHistoricalData } from '@/lib/finance'
import { companyIsWhole, rankingCompany } from '@/lib/ranking-company'
import { getTickerPageSummary } from '@/lib/ticker-data'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TICKER_PATTERN = /^[A-Z0-9][A-Z0-9.-]{0,14}$/

/**
 * One company for the card on a ranking page: what its own page says for free. Read when a
 * reader opens the card, never while suggesting. A piece that fails is shown as not
 * loaded and the answer is not kept; only the summary is required.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const ticker = ((await params).ticker || '').trim().toUpperCase()
  if (!TICKER_PATTERN.test(ticker)) {
    return NextResponse.json({ error: 'A valid ticker is required.' }, { status: 400 })
  }
  try {
    const summary = await getTickerPageSummary(ticker)
    const [readings, history] = await Promise.all([
      getTickerReadingsPayload(ticker).catch(() => null),
      getHistoricalData(ticker, 365).catch(() => null),
    ])
    const company = rankingCompany(ticker, { summary, readings, history })
    return NextResponse.json(company, {
      headers: { 'Cache-Control': companyIsWhole(company) ? 'private, max-age=300' : 'no-store' },
    })
  } catch (error) {
    const refusal = error instanceof BackendDataError && (error.status === 404 || error.status === 429) ? error : null
    return NextResponse.json({ error: 'The company is temporarily unavailable.' }, {
      status: refusal?.status ?? 502,
      headers: refusal?.retryAfter ? { 'Retry-After': refusal.retryAfter } : undefined,
    })
  }
}
