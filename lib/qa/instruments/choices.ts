import { besideChoice, knownOnChoice } from '../../instruments/view-choices'
import type { CurrencyView, TabChoices } from '../../view-params'
import { GRADE_VIEW as OIL_GRADE } from './commodity'
import { COUNTRY_CHOICES, type CountrySlug } from './country'
import { GRADE_VIEW } from './credit'
import { COIN_CURRENCIES } from './crypto'
import { READERS } from './currency'
import { KNOWN_DATES } from './macro'
import { MATURITY_VIEW } from './yields'

/**
 * On which tabs the band draws the control of each page-wide choice: where the main chart follows
 * it. The list says nothing else. A choice held in the address is followed by the band and by the
 * blocks of every tab, and the band names it (`heldIn`); a block that cannot follow says what it
 * stays in. A control inside a block (`viewOptions` gives its options) starts from the held one.
 */

const dollars = (codes: readonly string[], note = 'Traded price'): CurrencyView => ({ param: 'currency', own: 'USD', note, codes })

export const countryViews = (slug: CountrySlug) => ({
  currency: { param: 'currency' as const, own: COUNTRY_CHOICES[slug].own, note: 'Traded price', codes: COUNTRY_CHOICES[slug].codes },
  beside: besideChoice(COUNTRY_CHOICES[slug].beside),
  known: knownOnChoice(COUNTRY_CHOICES[slug].known),
})
const country = (slug: CountrySlug): TabChoices => {
  const { currency, beside, known } = countryViews(slug)
  return { overview: [currency, beside, known], companies: [currency, known], calendar: [known] }
}

export const INFLATION_KNOWN_ON = knownOnChoice(KNOWN_DATES)
const EURO_READERS: CurrencyView = { ...dollars(READERS, 'Daily rate'), exact: true }

const CHOICES: Readonly<Record<string, TabChoices>> = {
  'fund/qawld': { overview: [dollars(['EUR'])], income: [dollars(['EUR'])] },
  'fund/qabnd': { overview: [dollars(['EUR'])] },
  'index/sp-500': { overview: [dollars(['EUR'])] },
  'country/portugal': country('portugal'),
  'country/japan': country('japan'),
  'currency/euro': { overview: [EURO_READERS], rates: [EURO_READERS] },
  'commodity/crude-oil': { overview: [OIL_GRADE] },
  'crypto/bitcoin': { overview: [dollars(COIN_CURRENCIES)] },
  'macro/us-inflation': { overview: [INFLATION_KNOWN_ON], releases: [INFLATION_KNOWN_ON], markets: [INFLATION_KNOWN_ON] },
  'yields/united-states': { overview: [MATURITY_VIEW] },
  'credit/united-states': { overview: [GRADE_VIEW] },
}

/** A board's choices by tab: none for a board that offers none. */
export const choicesOf = (kind: string, slug: string): TabChoices => (Object.hasOwn(CHOICES, `${kind}/${slug}`) ? CHOICES[`${kind}/${slug}`] : {})
