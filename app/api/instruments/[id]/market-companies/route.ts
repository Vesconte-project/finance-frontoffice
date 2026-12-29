import { LIST_SETS, LIST_SORTS } from '../../../../../lib/instruments/country-companies'
import { companyPage } from '../../../../../lib/instruments/country-source'
import { moreRows } from '../../../../../lib/instruments/more-rows'
import { MATURITY } from '../../../../../lib/instruments/rates'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COUNTRY = /^country:[a-z0-9]+(-[a-z0-9]+)*$/, BONDS = /^yields:[a-z0-9]+(-[a-z0-9]+)*$/
/** Far past the companies of any country, and longer than the name of any sector. */
const LAST_PAGE = 199, LONGEST = 80

/** A page of the companies of a country: `?set=based&sort=value&page=1&sector=Energy&currency=EUR`. An empty `sector` is the companies without one. Of a government's bonds, those above the yield of one maturity: `&over=10y`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, asked = new URL(request.url).searchParams, page = asked.get('page') ?? '', sector = asked.get('sector'), currency = asked.get('currency'), over = asked.get('over')
  const set = LIST_SETS.find((one) => one === asked.get('set')), sort = LIST_SORTS.find((one) => one === asked.get('sort'))
  const whose = over === null ? COUNTRY.test(id) : BONDS.test(id) && MATURITY.options.some(({ value }) => value === over) && set === 'based'
  const known = whose && set && sort && /^\d{1,3}$/.test(page) && Number(page) <= LAST_PAGE && (sector ?? '').length <= LONGEST && /^([A-Z]{3})?$/.test(currency ?? '')
  return moreRows('market-companies', known ? () => companyPage(id, { set, sort, sector, page: Number(page), currency: currency || null, ...(over === null ? {} : { over }) }) : null)
}
