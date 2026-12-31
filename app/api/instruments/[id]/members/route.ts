import { fundRows } from '../../../../../lib/instruments/fund-source'
import { moreRows } from '../../../../../lib/instruments/more-rows'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const SYMBOL = /^[A-Z0-9][A-Z0-9.^=-]{0,19}$/
const INDEX = /^index:[a-z0-9]+(-[a-z0-9]+)*$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
/** Far past the largest fund there is. */
const LAST_PAGE = 199

/** More rows of one list of a fund's holdings, by the fund or by the index that is seen through it: `?date=2026-09-30&page=1`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, symbol = INDEX.test(id) ? id : id.toUpperCase(), asked = new URL(request.url).searchParams
  const date = asked.get('date') ?? '', page = asked.get('page') ?? ''
  const known = (symbol === id && INDEX.test(id) || SYMBOL.test(symbol)) && DAY.test(date) && /^\d{1,3}$/.test(page) && Number(page) <= LAST_PAGE
  return moreRows('members', known ? () => fundRows(symbol, date, Number(page)) : null)
}
