import type { CountryChoice, CountrySlug } from '@/lib/qa/instruments/country'
import { countryViews } from '@/lib/qa/instruments/choices'
import { viewValue } from '@/lib/view-params'

/** How the tabs of a country's board read its page-wide choices. */
export function readCountryChoice(slug: CountrySlug, asked: { get(name: string): string | null } | null): CountryChoice {
  const { currency, beside, known } = countryViews(slug)
  const money = asked?.get('currency') ?? currency.own, other = viewValue(beside, asked?.get('beside')), day = viewValue(known, asked?.get('known'))
  return { currency: (currency.codes as readonly string[]).includes(money) ? money : currency.own, beside: other === 'none' ? null : other, known: day === 'today' ? null : day }
}
