'use client'

import { useOptimistic, useTransition, type ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import ScatterPath from '@/components/charts/ScatterPath'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import CountryTable from '@/components/instruments/country/CountryTable'
import styles from '@/components/instruments/country/Country.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { Answer } from '@/lib/instruments/answer'
import { countriesHref, FIGURES, FIGURE_KEYS, REAL_SETS, type CountriesAsked, type CountriesPair, type CountriesTable, type FigureKey, type RealSet } from '@/lib/instruments/countries'
import { COUNTRY_SETS, type CountrySet } from '@/lib/instruments/country'

/** The blocks of the page of all countries that have figures. What each asks for is in the address, and is asked of the server; the one drawn stays until it comes. */

type At = { page: string; first: Promise<Answer<unknown>>; waiting: ReactNode }

/** Asks for the page again with some of its address changed. What was chosen shows at once. */
function useAsked(now: CountriesAsked): [shown: CountriesAsked, busy: boolean, ask: (next: Partial<CountriesAsked>) => void] {
  const router = useRouter(), params = useSearchParams()
  const [busy, start] = useTransition(), [shown, show] = useOptimistic(now)
  return [shown, busy, (next) => start(() => {
    const whole = { ...shown, ...next }
    show(whole)
    router.replace(countriesHref(whole, params?.toString()), { scroll: false })
  })]
}

/** Which two figures the dots stand on. */
export function PairChoices({ asked }: { asked: CountriesAsked }) {
  const [{ x, y }, , ask] = useAsked(asked)
  const but = (other: FigureKey) => FIGURE_KEYS.filter((key) => key !== other).map((key) => ({ key, label: FIGURES[key].label }))
  return (
    <ChoiceRow>
      <ChoiceControl listed label="Horizontal" options={but(y)} value={x} onChange={(key) => ask({ x: key })} />
      <ChoiceControl listed label="Vertical" options={but(x)} value={y} onChange={(key) => ask({ y: key })} />
    </ChoiceRow>
  )
}

export function PairBlock({ pair, page, first, waiting }: At & { pair: Promise<Answer<CountriesPair | null>> }) {
  return (
    <Answered answer={pair} name="Measure comparison" ticker="Countries" page={page} first={first} limit="instrument" minHeight="26rem">
      {(came) => (came ? (
        <InstrumentPanel note="Each dot is the last year with both figures.">
          <ScatterPath ariaLabel={`${came.y.label} and ${came.x.label} by country`} itemName="Country" x={came.x} y={came.y} items={came.items} />
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}

/** The columns whose figures nobody answers yet. */
const WAITS = Object.fromEntries(COUNTRY_SETS.filter((set) => !(REAL_SETS as readonly CountrySet[]).includes(set)).map((set) => [set, 'Being built']))
export function TableBlock({ table, asked, page, waiting }: Omit<At, 'first'> & { table: Promise<Answer<CountriesTable | null>>; asked: CountriesAsked }) {
  const [{ set }, busy, ask] = useAsked(asked)
  return (
    <Answered answer={table} name="All countries" ticker="Countries" page={page} limit="instrument" minHeight="40rem">
      {(view) => (view ? (
        <>
          <CountryTable view={view} set={set} onSet={(next) => ask({ set: next as RealSet })} waits={WAITS} busy={busy} />
          <ul className={styles.counts} aria-label="How each is counted">{view.counts.map((said) => <li key={said}>{said}</li>)}</ul>
        </>
      ) : waiting)}
    </Answered>
  )
}
