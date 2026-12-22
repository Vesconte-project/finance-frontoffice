import { besideChoice, knownOnChoice } from '../../instruments/view-choices'
import type { CurrencyView, TabChoices } from '../../view-params'
import { FED_OVERVIEW } from './central-bank'
import { GRADE_VIEW as OIL_GRADE } from './commodity'
import { COUNTRY_CHOICES, type CountrySlug } from './country'
import { GRADE_VIEW } from './credit'
import { COIN_CURRENCIES } from './crypto'
import { READERS } from './currency'
import { INFLATION_OVERVIEW, KNOWN_DATES } from './macro'
import { MATURITY_VIEW } from './yields'

/**
 * The page-wide choices of every board, by tab. A tab lists the ones its main chart follows; the
 * band draws those and nothing on the tab follows another. What changes a single block of a tab
 * is not here: that choice stands in the block (`viewOptions` gives its options).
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

export const INFLATION_BESIDE = besideChoice(Object.entries(INFLATION_OVERVIEW.beside).map(([value, line]) => ({ value, label: line.label })))
export const INFLATION_KNOWN_ON = knownOnChoice(KNOWN_DATES)
export const FED_BESIDE = besideChoice(Object.entries(FED_OVERVIEW.others).map(([value, line]) => ({ value, label: line.label })))
const EURO_READERS: CurrencyView = { ...dollars(READERS, 'Daily rate'), exact: true }

const CHOICES: Readonly<Record<string, TabChoices>> = {
  'fund/qawld': { overview: [dollars(['EUR'])] },
  'fund/qabnd': { overview: [dollars(['EUR'])] },
  'index/sp-500': { overview: [dollars(['EUR'])] },
  'country/portugal': country('portugal'),
  'country/japan': country('japan'),
  'currency/euro': { overview: [EURO_READERS], rates: [EURO_READERS] },
  'commodity/crude-oil': { overview: [OIL_GRADE] },
  'crypto/bitcoin': { overview: [dollars(COIN_CURRENCIES)] },
  'macro/us-inflation': { overview: [INFLATION_BESIDE, INFLATION_KNOWN_ON], releases: [INFLATION_KNOWN_ON], markets: [INFLATION_KNOWN_ON] },
  'central-bank/federal-reserve': { overview: [FED_BESIDE] },
  'yields/united-states': { overview: [MATURITY_VIEW] },
  'credit/united-states': { overview: [GRADE_VIEW] },
}

/** A board's choices by tab: none for a board that offers none. */
export const choicesOf = (kind: string, slug: string): TabChoices => (Object.hasOwn(CHOICES, `${kind}/${slug}`) ? CHOICES[`${kind}/${slug}`] : {})
