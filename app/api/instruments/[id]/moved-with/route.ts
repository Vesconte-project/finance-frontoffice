import { linksThrough } from '../../../../../lib/instruments/links-source'
import { moreRows } from '../../../../../lib/instruments/more-rows'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ID = /^(?:(?:index|crypto):[a-z0-9]+(?:-[a-z0-9]+)*|[A-Z0-9][A-Z0-9.^=-]{0,19})$/, CURRENCY = /^(?:[A-Z]{3})?$/

/** The link through time and the weeks of all that a fund, an index or a coin moved with: `?currency=EUR`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, currency = new URL(request.url).searchParams.get('currency') ?? ''
  return moreRows('moved-with', ID.test(id) && CURRENCY.test(currency) ? () => linksThrough(id, currency || null) : null)
}
