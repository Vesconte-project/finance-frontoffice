'use client'

import { Suspense, use, useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import ScatterPath from '@/components/charts/ScatterPath'
import Answered from '@/components/instruments/Answered'
import ChangesTables, { ChangesGroup, ChangesNames } from '@/components/instruments/ChangesTables'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import CountryMap from '@/components/instruments/country/CountryMap'
import CountryTable, { SetChoice } from '@/components/instruments/country/CountryTable'
import styles from '@/components/instruments/country/Country.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { nextAddress, pageAsked } from '@/lib/address-turn'
import { everyOption } from '@/lib/choice'
import type { Answer } from '@/lib/instruments/answer'
import { countriesAsked, countriesHref, COUNTRIES_MONEY, FIGURES, FIGURE_KEYS, type CountriesAsked, type CountriesMarket, type CountriesPair, type CountriesTable, type FigureKey } from '@/lib/instruments/countries'
import type { CountrySet } from '@/lib/instruments/country'
import { placeOf, REGIONS } from '@/lib/instruments/country-places'
import { formatInstrumentDate, listed } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import { acrossNote } from '@/lib/instruments/rate-sources'

/** The blocks of the page of all countries that have figures. What each asks for is in the address, and is asked of the server; the one drawn stays until it comes. */

type At = { page: string; first: Promise<Answer<unknown>>; waiting: ReactNode }

/** Asks for the page again with some of its address changed. What was chosen shows at once. */
function useAsked(now: CountriesAsked): [shown: CountriesAsked, busy: boolean, ask: (next: Partial<CountriesAsked>) => void] {
  const router = useRouter()
  const [busy, start] = useTransition(), [shown, show] = useOptimistic(now)
  const drawn = useRef<(() => void) | null>(null)
  const settle = () => { drawn.current?.(); drawn.current = null }
  useEffect(() => { if (!busy) settle() }, [busy])
  useEffect(() => settle, [])
  return [shown, busy, (next) => start(() => {
    drawn.current ??= pageAsked()
    show({ ...shown, ...next })
    // From the address itself: another block can have asked for something else, or a country been ticked, and this one hears of it only once it is drawn.
    router.replace(nextAddress((query) => countriesHref({ ...countriesAsked(Object.fromEntries(new URLSearchParams(query))), ...next }, query)), { scroll: false })
  })]
}

/** Which two figures the dots stand on. Until it is known which the backend has, the lists keep their place closed: no option comes or goes in an open one. */
export function PairChoices({ asked, figures }: { asked: CountriesAsked; figures: Promise<readonly FigureKey[]> }) {
  return <Suspense fallback={<PairLists asked={asked} figures={FIGURE_KEYS} waits />}><KnownLists asked={asked} figures={figures} /></Suspense>
}
function KnownLists({ asked, figures }: { asked: CountriesAsked; figures: Promise<readonly FigureKey[]> }) {
  return <PairLists asked={asked} figures={use(figures)} />
}
function PairLists({ asked, figures, waits }: { asked: CountriesAsked; /** The chosen ones are always there. */ figures: readonly FigureKey[]; waits?: boolean }) {
  const [{ x, y }, , ask] = useAsked(asked)
  const but = (other: FigureKey) => FIGURE_KEYS.filter((key) => key !== other && (figures.includes(key) || key === x || key === y)).map((key) => ({ key, label: FIGURES[key].label }))
  return (
    <ChoiceRow>
      <ChoiceControl listed waits={waits} label="Horizontal" options={but(y)} value={x} onChange={(key) => ask({ x: key })} />
      <ChoiceControl listed waits={waits} label="Vertical" options={but(x)} value={y} onChange={(key) => ask({ y: key })} />
    </ChoiceRow>
  )
}

export function PairBlock({ pair, page, first, waiting }: At & { pair: Promise<Answer<CountriesPair | null>> }) {
  return (
    <Answered answer={pair} name="Measure comparison" ticker="Countries" page={page} first={first} limit="instrument" minHeight="26rem">
      {(came) => (came ? (
        <InstrumentPanel note={came.notes.join(' ')}>
          <ScatterPath ariaLabel={`${came.y.label} and ${came.x.label} by country`} itemName="Country" x={came.x} y={came.y} items={came.items} />
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}

type Market = Promise<Answer<CountriesMarket | null>>

/** The reader's money has no rate to any market's. */
function NoRate({ money, asked }: { money: string; asked: CountriesAsked }) {
  const params = useSearchParams()
  return <StatePrompt id="currency.rate.none" params={{ name: moneyWords(money) }} actions={(copy) => <Link prefetch={false} href={countriesHref({ ...asked, money: COUNTRIES_MONEY }, params?.toString())} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="countries_in_dollars">{copy.primary}</Link>} />
}

/** Every market on the map, coloured by its change. One the map has no place for is named under it. */
export function MapBlock({ market, asked, page, waiting }: Omit<At, 'first'> & { market: Market; asked: CountriesAsked }) {
  const title = 'Countries by market'
  return (
    <Answered answer={market} name={title} ticker="Countries" page={page} limit="instrument" minHeight="var(--map-height)" around={(inside) => <div className={styles.mapRoom}>{inside}</div>}>
      {(came) => (!came ? waiting : came.missing ? <InstrumentPanel title={title}><NoRate money={came.money} asked={asked} /></InstrumentPanel> : (
        <>
          <CountryMap view={came.map} title={title} opens="1Y" marks="With dividends" />
          {came.map.unplaced.length ? <p className={styles.counts}>Not on the map: {listed(came.map.unplaced.map(({ name }) => name))}</p> : null}
        </>
      ))}
    </Answered>
  )
}

const inRegion = (region: string) => ({ key }: { key: string }) => region === 'All' || placeOf(key)?.region === region
/** The same tables as the page of an index, for countries, and by name those without an index. */
function MarketTables({ view, asked, choice }: { view: CountriesMarket; asked: CountriesAsked; choice: ReactNode }) {
  const [region, setRegion] = useState('All'), here = inRegion(region)
  const groups = view.groups.map((group) => ({ ...group, rows: group.rows.filter(here) })).filter(({ rows }) => rows.length), none = view.none.filter(here)
  const across = acrossNote(groups.flatMap(({ rows }) => rows.flatMap((row) => view.periods.flatMap((period) => (row.changes[period] === null ? [] : [{ period, across: row.acrossRates?.includes(period) ?? false }])))))
  return (
    <InstrumentPanel note={view.missing ? undefined : [`Changes in ${moneyWords(view.money)}, to ${formatInstrumentDate(view.date!)}.`, across].filter(Boolean).join(' ')}>
      <ChoiceRow>
        {choice}
        {view.missing ? null : <ChoiceControl listed label="Region" options={everyOption(REGIONS)} value={region} onChange={setRegion} />}
      </ChoiceRow>
      {view.missing ? <NoRate money={view.money} asked={asked} /> : (
        <div>
          <ChangesTables title="Stock markets" item="Country" periods={view.periods} groups={groups} />
          {none.length ? <ChangesGroup title="No market figures"><ChangesNames rows={none} /></ChangesGroup> : null}
        </div>
      )}
    </InstrumentPanel>
  )
}

export function TableBlock({ table, asked, page, first, waiting }: At & { table: Promise<Answer<CountriesTable | CountriesMarket | null>>; asked: CountriesAsked }) {
  const [{ set }, busy, ask] = useAsked(asked), choose = (next: CountrySet) => ask({ set: next })
  return (
    <Answered answer={table} name="All countries" ticker="Countries" page={page} first={first} limit="instrument" minHeight="40rem">
      {(view) => {
        const choice = <SetChoice set={set} onSet={choose} />
        // The other columns stay one press away from one that nobody answers yet.
        if (!view) return asked.set === 'Market' ? <><ChoiceRow>{choice}</ChoiceRow>{waiting}</> : waiting
        if (view.set === 'Market') return <div className={styles.set} aria-busy={busy || undefined}><MarketTables view={view} asked={asked} choice={choice} /></div>
        return (
          <>
            <CountryTable view={view} set={set} onSet={choose} busy={busy} />
            <ul className={styles.counts} aria-label="Ways of counting">{view.counts.map((said) => <li key={said}>{said}</li>)}</ul>
          </>
        )
      }}
    </Answered>
  )
}
