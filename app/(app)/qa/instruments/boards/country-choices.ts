import { COUNTRY_CHOICES, type CountryChoice, type CountrySlug } from '@/lib/qa/instruments/country'
import { besideChoice, knownOnChoice } from '@/lib/instruments/view-choices'
import { viewValue } from '@/lib/view-params'

/** The three page-wide choices of a country's board, and how its tabs read them. */
export const countryViews = (slug: CountrySlug) => ({
  currency: { param: 'currency' as const, own: COUNTRY_CHOICES[slug].own, note: 'Traded price', codes: COUNTRY_CHOICES[slug].codes },
  beside: besideChoice(COUNTRY_CHOICES[slug].beside),
  known: knownOnChoice(COUNTRY_CHOICES[slug].known),
})

export function readCountryChoice(slug: CountrySlug, asked: { get(name: string): string | null } | null): CountryChoice {
  const { currency, beside, known } = countryViews(slug)
  const money = asked?.get('currency') ?? currency.own, other = viewValue(beside, asked?.get('beside')), day = viewValue(known, asked?.get('known'))
  return { currency: (currency.codes as readonly string[]).includes(money) ? money : currency.own, beside: other === 'none' ? null : other, known: day === 'today' ? null : day }
}
