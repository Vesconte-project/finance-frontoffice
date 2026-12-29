import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { reading } from './ask'
import { isShown, type CompanyDependencies, type NamingCompanies } from './dependence'
import { namedKind, readCompanies, readDependencies } from './dependence-reader'

/** Reads what companies say they depend on: the companies that name a country, a commodity or a currency, and what one company names. */

const NAMEABLE = /^[a-z]+:[a-z0-9]+(-[a-z0-9]+)*$/, SYMBOL = /^[A-Z0-9][A-Z0-9.^=-]*$/, DAY = /^\d{4}-\d{2}-\d{2}$/
const asked = cache((id: string, on: string | null) => {
  // Those of the country itself would fill its list before the first foreign one.
  const query = [...(namedKind(id) === 'country' ? ['home=elsewhere'] : []), ...(on ? [`known_on=${on}`] : [])].join('&')
  return reading('dependence', id, query ? `companies?${query}` : 'companies', readCompanies)
})

/**
 * The foreign companies of a country, or the companies that sell a commodity or owe in a currency, on the past day `on` when there is one.
 * Null where there is no block for them: too few say so today, or the backend does not know the question, as the site can be live before it. A past day never decides that.
 */
export const companiesOf = cache(async (id: string, on: string | null = null): Promise<Answer<NamingCompanies | null>> => {
  if (!NAMEABLE.test(id) || !namedKind(id) || (on !== null && !DAY.test(on))) return ready(null)
  const [now, then] = await Promise.all([asked(id, null), on ? asked(id, on) : null])
  if (now.state !== 'ready') return now
  if (!isShown(now.data)) return ready(null)
  return then?.state === 'ready' && then.data === null ? { state: 'unkept', day: on! } : then ?? now
})

/** What a company says it depends on, by any of its listings. Null from a backend that does not know the question. */
export const companyDependencies = cache(async (symbol: string): Promise<Answer<CompanyDependencies | null>> => (
  SYMBOL.test(symbol) ? reading('dependence', symbol, 'dependencies', readDependencies) : ready(null)
))
