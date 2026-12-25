import type { Metadata } from 'next'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import { PairBlock, PairChoices, TableBlock } from '@/components/instruments/country/CountriesBlocks'
import styles from '@/components/instruments/country/Country.module.css'
import SourceLines from '@/components/instruments/SourceLines'
import { FUNDAMENTALS_MEASURES as COLOURS } from '@/components/stocks/fundamentals/measures'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { COUNTRIES_BEING_BUILT } from '@/lib/instruments/being-built'
import { countriesAsked, countriesHref, type CountriesAsked } from '@/lib/instruments/countries'
import { countriesPair, countriesTable, hasCountries } from '@/lib/instruments/country-source'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const real = await hasCountries(countriesAsked(await searchParams).set)
  return { title: 'Countries', ...(real ? { description: 'Output, growth, inflation, rates and debt of every country, side by side.' } : { robots: { index: false, follow: false } }) }
}

/**
 * Every country at once. The drawn page is `components/instruments/country/Countries.tsx`, which the gallery shows; its
 * blocks without figures say what they will show, and all of them do while the backend has no countries.
 */
export default async function CountriesPage({ searchParams }: Props) {
  const asked = countriesAsked(await searchParams), real = await hasCountries(asked.set)
  return (
    <div className={layout.content}>
      <header className={styles.top}>
        <div className={styles.title}><h1>Countries</h1>{real ? null : <BeingBuiltBadge />}</div>
      </header>
      {real ? <WithFigures asked={asked} /> : <BeingBuiltTab tab={COUNTRIES_BEING_BUILT} name="Countries" />}
    </div>
  )
}

function WithFigures({ asked }: { asked: CountriesAsked }) {
  const { set, x, y } = asked, page = countriesHref(asked), table = countriesTable(set), pair = countriesPair(x, y)
  return (
    <BeingBuiltTab
      tab={COUNTRIES_BEING_BUILT}
      name="Countries"
      real={{
        'two-measures': { measure: COLOURS.revenue, actions: <PairChoices asked={asked} />, blocks: { 'Measure comparison': (waiting) => <PairBlock pair={pair} page={page} first={table} waiting={waiting} /> } },
        table: { measure: COLOURS.revenue, blocks: { 'All countries': (waiting) => <TableBlock table={table} asked={asked} page={page} waiting={waiting} /> } },
      }}
      foot={<SourceLines answers={[table, pair]} />}
    />
  )
}
