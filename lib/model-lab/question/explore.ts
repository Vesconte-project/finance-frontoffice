import type { InstrumentKind } from '../../instruments/kinds'

/**
 * Which measure of the Lab a page of the site is about, for "Explore this". Only names that the contract of the
 * Lab shows are here: a kind of page with no name in it has no button. What the Lab does not hold of these it
 * says itself (404 or 422), and then nothing is drawn.
 */
export type ExplorePair = Readonly<{ concept: string; thing: string; detail: Readonly<Record<string, string>> }>

/** The page of a country, by the two letters that the Lab names it with. */
export const COUNTRY_CODES: Readonly<Record<string, string>> = {
  austria: 'at', belgium: 'be', cyprus: 'cy', czechia: 'cz', denmark: 'dk', finland: 'fi', france: 'fr', germany: 'de', greece: 'gr', hungary: 'hu', iceland: 'is', ireland: 'ie', italy: 'it', luxembourg: 'lu', monaco: 'mc',
  netherlands: 'nl', norway: 'no', poland: 'pl', portugal: 'pt', romania: 'ro', russia: 'ru', spain: 'es', sweden: 'se', switzerland: 'ch', turkey: 'tr', 'united-kingdom': 'gb',
  argentina: 'ar', bahamas: 'bs', bermuda: 'bm', brazil: 'br', canada: 'ca', 'cayman-islands': 'ky', chile: 'cl', colombia: 'co', mexico: 'mx', peru: 'pe', 'puerto-rico': 'pr', 'united-states': 'us', uruguay: 'uy',
  australia: 'au', china: 'cn', 'hong-kong': 'hk', india: 'in', indonesia: 'id', japan: 'jp', kazakhstan: 'kz', malaysia: 'my', 'marshall-islands': 'mh', 'new-zealand': 'nz', philippines: 'ph', singapore: 'sg', 'south-korea': 'kr', taiwan: 'tw', thailand: 'th', vietnam: 'vn',
  egypt: 'eg', israel: 'il', nigeria: 'ng', 'saudi-arabia': 'sa', 'south-africa': 'za', 'united-arab-emirates': 'ae',
}
/** Pages whose name in the Lab is not their own. */
const NAMED: Readonly<Record<string, ExplorePair>> = {
  'commodity:gold': { concept: 'futures_price_close', thing: 'market:gold', detail: {} },
  'crypto:bitcoin': { concept: 'coin_price', thing: 'coin:bit', detail: {} },
  'macro:us-inflation': { concept: 'consumer_price_index', thing: 'country:us', detail: {} },
  'macro:us-unemployment': { concept: 'unemployment_rate', thing: 'country:us', detail: {} },
}

/** The measure that a page is about, or null. `slug` is the page's own, and the ticker of a company. */
export function exploreOf({ kind, slug, code = null }: Readonly<{ kind: InstrumentKind; slug: string; code?: string | null }>): ExplorePair | null {
  const named = NAMED[`${kind}:${slug}`]
  if (named) return named
  if (kind === 'company') return { concept: 'share_price_close', thing: `share:${slug.toUpperCase()}`, detail: {} }
  if (kind === 'currency') return code && /^[A-Z]{3}$/.test(code) ? { concept: 'exchange_rate', thing: `currency:${code.toLowerCase()}`, detail: {} } : null
  if (kind === 'commodity') return { concept: 'commodity_price_month', thing: `commodity:${slug}`, detail: {} }
  const country = Object.hasOwn(COUNTRY_CODES, slug) ? `country:${COUNTRY_CODES[slug]}` : null
  if (kind === 'yields' && country) return { concept: 'government_bond_yield', thing: country, detail: { tenor: '10y' } }
  if (kind === 'country' && country) return { concept: 'consumer_price_index', thing: country, detail: {} }
  return null
}
export const detailText = (detail: ExplorePair['detail']): string | null => Object.entries(detail).map(([key, value]) => `${key}=${value}`).join(',') || null
