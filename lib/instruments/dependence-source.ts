import 'server-only'
import { cache } from 'react'
import { ready, type Answer } from './answer'
import { reading } from './ask'
import { isShown, type CompanyDependencies, type ForeignCompanies } from './dependence'
import { readDependencies, readForeignCompanies } from './dependence-reader'

/** Reads what companies say they depend on: the foreign companies of a country, and what one company names. */

const COUNTRY = /^country:[a-z0-9]+(-[a-z0-9]+)*$/, SYMBOL = /^[A-Z0-9][A-Z0-9.^=-]*$/, DAY = /^\d{4}-\d{2}-\d{2}$/
const asked = cache((id: string, on: string | null) => reading('dependence', id, `companies?home=elsewhere${on ? `&known_on=${on}` : ''}`, readForeignCompanies))

/**
 * The foreign companies of a country, on the past day `on` when there is one. Null where there is no block for them: too few say they sell
 * there today, or the backend does not know the question, as the site can be live before it. A past day never decides that.
 */
export const foreignCompanies = cache(async (id: string, on: string | null): Promise<Answer<ForeignCompanies | null>> => {
  if (!COUNTRY.test(id) || (on !== null && !DAY.test(on))) return ready(null)
  const [now, then] = await Promise.all([asked(id, null), on ? asked(id, on) : null])
  if (now.state !== 'ready') return now
  if (!isShown(now.data)) return ready(null)
  return then?.state === 'ready' && then.data === null ? { state: 'unkept', day: on! } : then ?? now
})

/** What a company says it depends on, by any of its listings. Null from a backend that does not know the question. */
export const companyDependencies = cache(async (symbol: string): Promise<Answer<CompanyDependencies | null>> => (
  SYMBOL.test(symbol) ? reading('dependence', symbol, 'dependencies', readDependencies) : ready(null)
))
