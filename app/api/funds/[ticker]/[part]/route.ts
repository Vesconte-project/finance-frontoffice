import { fundPart, isFundPart } from '../../../../../lib/instruments/fund-parts'
import { moreRows } from '../../../../../lib/instruments/more-rows'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TICKER = /^[A-Z0-9][A-Z0-9.^=-]{0,14}$/

/** What a fund's page asks for only when the reader comes to it: `bars`, `multiple`, `atlas` or `events`. `?currency=EUR` counts the bars in it too. */
export async function GET(request: Request, { params }: { params: Promise<{ ticker: string; part: string }> }) {
  const { ticker: asked, part } = await params, ticker = asked.trim().toUpperCase()
  return moreRows(`funds/${part}`, TICKER.test(ticker) && isFundPart(part) ? () => fundPart(part, ticker, new URL(request.url).searchParams.get('currency')) : null)
}
