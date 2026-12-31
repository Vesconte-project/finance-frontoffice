import { DEBT_SORTS } from '../../../../../lib/instruments/company-debt'
import { debtPage } from '../../../../../lib/instruments/company-debt-source'
import { moreRows } from '../../../../../lib/instruments/more-rows'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CREDIT = /^credit:[a-z0-9]+(-[a-z0-9]+)*$/
/** Far past the companies of any country. */
const LAST_PAGE = 199

/** A page of the companies of a credit market with their debt: `?sort=interestCover&page=1`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, asked = new URL(request.url).searchParams, page = asked.get('page') ?? '', sort = DEBT_SORTS.find((one) => one === asked.get('sort'))
  return moreRows('debt', CREDIT.test(id) && sort && /^\d{1,3}$/.test(page) && Number(page) <= LAST_PAGE ? () => debtPage(id, { sort, page: Number(page) }) : null)
}
