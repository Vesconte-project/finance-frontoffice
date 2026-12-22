import { proxyTickerIndex } from '../../../../lib/ticker-index-proxy'
import { searchBoardEnabled } from '../../../../lib/qa/state-gallery'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const response = await proxyTickerIndex(request)
  if (!searchBoardEnabled()) return response
  const { withSearchBoard } = await import('../../../../lib/qa/instruments/search')
  return withSearchBoard(response)
}
