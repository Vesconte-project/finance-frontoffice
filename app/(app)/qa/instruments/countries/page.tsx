import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import Countries from '@/components/instruments/country/Countries'
import ExampleMark from '@/components/instruments/examples/ExampleMark'
import { displayCurrencyCode } from '@/lib/display-currency'
import { COUNTRY_CURRENCIES, countriesView } from '@/lib/instruments/examples/countries'
import { dollarYears, OWN_MARKETS } from '@/lib/instruments/examples/country'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Countries', robots: { index: false, follow: false } }

/** The drawn Countries page, on invented figures in the reader's currency. */
export default async function CountriesExample({ searchParams }: { searchParams: Promise<{ currency?: string | string[] }> }) {
  if (!stateGalleryEnabled()) notFound()
  const asked = displayCurrencyCode((await searchParams).currency), currency = COUNTRY_CURRENCIES.find((code) => code === asked) ?? 'USD'
  return <div className={layout.content}><Countries view={countriesView(currency, OWN_MARKETS, dollarYears(currency))} currency={currency} currencies={COUNTRY_CURRENCIES} mark={<ExampleMark />} /></div>
}
