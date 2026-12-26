import { Suspense } from 'react'
import type { Metadata } from 'next'
import layout from '@/app/(app)/stocks/[ticker]/StockTickerLayout.module.css'
import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import ViewControls from '@/components/charts/ViewControls'
import { MapBlock, PairBlock, PairChoices, TableBlock } from '@/components/instruments/country/CountriesBlocks'
import styles from '@/components/instruments/country/Country.module.css'
import SourceLines from '@/components/instruments/SourceLines'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { COUNTRIES_BEING_BUILT } from '@/lib/instruments/being-built'
import { inTime } from '@/lib/instruments/ask'
import { countriesAsked, countriesHref, COUNTRIES_MONEY, FIGURE_KEYS, type CountriesAsked, type FigureKey } from '@/lib/instruments/countries'
import { coinMoney } from '@/lib/instruments/market-source'
import { comparedFigures, countriesMarket, countriesPair, countriesTable, hasCountries } from '@/lib/instruments/country-source'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata(): Promise<Metadata> {
  const real = await hasCountries()
  return { title: 'Countries', ...(real ? { description: 'Stock markets, output, growth, inflation, rates and debt of every country, side by side.' } : { robots: { index: false, follow: false } }) }
}

/**
 * Every country at once. The drawn page is `components/instruments/country/Countries.tsx`, which the gallery shows; its
 * blocks without figures say what they will show, and all of them do while the backend has no countries.
 */
export default async function CountriesPage({ searchParams }: Props) {
  const asked = countriesAsked(await searchParams), real = await hasCountries()
  // Whether there are markets at all is known before anything is drawn: their map and the place that waits for it are not of one height.
  const [codes, came, figures] = real ? await Promise.all([coinMoney(), inTime(countriesMarket(asked.money)), comparedFigures()]) : [null, null, FIGURE_KEYS], without = came?.state === 'ready' && !came.data
  const money = <ViewControls views={[{ param: 'currency', own: COUNTRIES_MONEY, ...(codes ? { codes } : {}) }]} />
  return (
    <div className={layout.content}>
      <header className={styles.top}>
        <div className={styles.title}><h1>Countries</h1>{real ? null : <BeingBuiltBadge />}</div>
        {real && !without ? <Suspense fallback={money}><WithMarkets asked={asked}>{money}</WithMarkets></Suspense> : null}
      </header>
      {real ? <WithFigures asked={asked} without={without} figures={figures} /> : <BeingBuiltTab tab={COUNTRIES_BEING_BUILT} name="Countries" />}
    </div>
  )
}

/** The money changes the stock markets alone, so it is no choice while the backend has none. */
async function WithMarkets({ asked, children }: { asked: CountriesAsked; children: React.ReactNode }) {
  const came = await countriesMarket(asked.money)
  return came.state === 'ready' && !came.data ? null : children
}

/** `without`: the backend has no markets, and the place of their map says what it will show. */
function WithFigures({ asked, without, figures }: { asked: CountriesAsked; without: boolean; figures: readonly FigureKey[] }) {
  const { set, x, y, money } = asked, page = countriesHref(asked), market = countriesMarket(money), table = set === 'Market' ? market : countriesTable(set), pair = countriesPair(x, y)
  return (
    <BeingBuiltTab
      tab={COUNTRIES_BEING_BUILT}
      name="Countries"
      real={{
        // The one card over the chapters.
        ...(without ? {} : { lead: { blocks: { 'Countries by market': (waiting: React.ReactNode) => <MapBlock market={market} asked={asked} page={page} waiting={waiting} /> } } }),
        'two-measures': { actions: <PairChoices asked={asked} figures={figures} />, blocks: { 'Measure comparison': (waiting) => <PairBlock pair={pair} page={page} first={market} waiting={waiting} /> } },
        table: { blocks: { 'All countries': (waiting) => <TableBlock table={table} asked={asked} page={page} first={market} waiting={waiting} /> } },
      }}
      foot={<SourceLines answers={[market, pair, ...(set === 'Market' ? [] : [table])]} />}
    />
  )
}
