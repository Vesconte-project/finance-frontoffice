import type { Metadata } from 'next'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import Countries from '@/components/instruments/country/Countries'
import { displayCurrencyCode } from '@/lib/display-currency'
import { COUNTRY_CURRENCIES, countriesView } from '@/lib/instruments/examples/countries'
import { dollarYears, OWN_MARKETS } from '@/lib/instruments/examples/country'

export const metadata: Metadata = { title: 'Countries', robots: { index: false, follow: false } }

/** The figures of every country, in the reader's currency. Real ones are read here, and `example` goes with the invented ones. */
export default async function CountriesPage({ searchParams }: { searchParams: Promise<{ currency?: string | string[] }> }) {
  const asked = displayCurrencyCode((await searchParams).currency), currency = COUNTRY_CURRENCIES.find((code) => code === asked) ?? 'USD'
  return <div className={layout.content}><Countries view={countriesView(currency, OWN_MARKETS, dollarYears(currency))} currency={currency} currencies={COUNTRY_CURRENCIES} example /></div>
}
