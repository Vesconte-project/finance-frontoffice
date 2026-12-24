import { withExamplePages } from '../../../../lib/instruments/examples/search'
import { proxyTickerIndex } from '../../../../lib/ticker-index-proxy'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return withExamplePages(request, (asked) => proxyTickerIndex(asked))
}
