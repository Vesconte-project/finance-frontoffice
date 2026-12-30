'use client'

import type { ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import type { IndicatorSources } from '@/lib/instruments/indicator'
import { averageName, averageWords, besideCountry, fallWords, loanColumns, LOANS_NOTE, NOT_PUBLISHED_HERE, PERCENT, RATE, RATES_NOTE, type HomePrices, type HomesAndIncomes, type LoanRates, type LoansAgreed, type PricesByCountry } from '@/lib/instruments/property'
import type { SeriesRange } from '@/lib/instruments/view'
import styles from './CountryProperty.module.css'

/**
 * The blocks of the Property tab that have figures. Each waits for its own answer and names its own source under it. One
 * that nobody publishes for the country says so: it is not on its way, so it is never announced as being built.
 * Every word about the figures is in `lib/instruments/property.ts`.
 */
type At = {
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
}
type Came<T> = Answer<T | null> | Promise<Answer<T | null>>

const Foot = ({ note, sources }: { note?: string; sources: IndicatorSources }) => <>{note ? <span className={styles.foot}>{note}</span> : null}<SourceWords sources={sources} /></>

/** `answer` is here, or on its way: then the block keeps the room it was given, whatever comes. */
function Block<T>({ answer, title, room, around, children, name, ...at }: At & { answer: Came<T>; title: string; room: string; around?: (inside: ReactNode) => ReactNode; children: (data: T) => ReactNode }) {
  const wrap = around ?? ((inside: ReactNode) => inside)
  return (
    <Answered answer={answer} name={title} ticker={name} limit="instrument" minHeight={room} around={around} {...at}>
      {(came) => (came ? children(came) : wrap(
        <InstrumentPanel minHeight={'then' in answer ? room : undefined}>
          <MissingValue variant="label" subject={title} reason="Not published" />
          <p className={styles.none}>{NOT_PUBLISHED_HERE}</p>
        </InstrumentPanel>,
      ))}
    </Answered>
  )
}

export function HomePricesChapter({ prices, ...at }: At & { prices: Came<HomePrices> }) {
  const title = 'House prices'
  return (
    <Block answer={prices} title={title} room="clamp(29.5rem, 27.2rem + 9.6vw, 33.25rem)" around={(inside) => <ResearchChapter id="prices" label={title}>{inside}</ResearchChapter>} {...at}>
      {({ view, counts, falls, sources }) => {
        const fall = falls && fallWords(falls)
        return (
          <InstrumentHero
            id="prices" label={title} view={view} context={counts ?? undefined} defaultRange="20Y" note={<SourceWords sources={sources} />}
            about={fall ? <span className={styles.fall}>{fall.before}{fall.size ? <strong>{fall.size}</strong> : null}{fall.after}</span> : undefined}
          />
        )
      }}
    </Block>
  )
}

/** Ten years, or all of a shorter line. */
const opensOn = (ranges: readonly SeriesRange[]) => (ranges.find(({ key }) => key === '10Y') ?? ranges[ranges.length - 1])?.key

/** Plain lines: a filled one that does not stand on zero looks like more than it is. */
export const LoanRatesBlock = ({ rates, ...at }: At & { rates: Came<LoanRates> }) => (
  <Block answer={rates} title="Loan rates" room="clamp(28rem, 25.6rem + 9.6vw, 32.25rem)" {...at}>
    {({ series, ranges, gaps, sources }) => (
      <InstrumentPanel note={<Foot note={RATES_NOTE} sources={sources} />}>
        <SeriesChart ariaLabel="Interest rates of home loans" unit={RATE} headline="level" fill="none" series={series} ranges={ranges} defaultRange={opensOn(ranges)} gaps={gaps} />
      </InstrumentPanel>
    )}
  </Block>
)

export const HomesAndIncomesBlock = ({ incomes, ...at }: At & { incomes: Came<HomesAndIncomes> }) => (
  <Block answer={incomes} title="Prices and incomes" room="clamp(22rem, 17.5rem + 18vw, 29.25rem)" {...at}>
    {(came) => {
      const { size, rest } = averageWords(came)
      return (
        <InstrumentPanel note={<Foot note="House prices over income per person." sources={came.sources} />}>
          <p className={styles.said}>{size ? <strong>{size}</strong> : null}{rest}</p>
          <SeriesChart ariaLabel="House prices over incomes, distance from the average" unit={PERCENT} headline="none" fill="none" series={[{ key: 'incomes', label: 'Prices over incomes', points: came.points, breaks: came.breaks }]} gaps={came.gaps} reference={{ value: 0, label: averageName(came) }} />
        </InstrumentPanel>
      )
    }}
  </Block>
)

export const LoansAgreedBlock = ({ loans, ...at }: At & { loans: Came<LoansAgreed> }) => (
  <Block answer={loans} title="New home loans" room="22.5rem" {...at}>
    {(came) => (
      <InstrumentPanel meta="By quarter" note={<Foot note={LOANS_NOTE} sources={came.sources} />}>
        <Columns ariaLabel="New home loans" itemName="Quarter" unit={came.unit} series={['New home loans']} items={loanColumns(came)} history written="never" />
      </InstrumentPanel>
    )}
  </Block>
)

export const OtherCountriesBlock = ({ id, countries, ...at }: At & { /** The country of the page. */ id: string; countries: Came<PricesByCountry> }) => (
  <Block answer={countries} title="Other countries" room="34rem" {...at}>
    {(came) => {
      const { own, rows, note } = besideCountry(came, id)
      return (
        <InstrumentPanel meta="House prices in 10 years, after inflation" note={<Foot note={note} sources={came.sources} />}>
          <RankedBars ariaLabel="House prices by country, change in 10 years" unit={{ kind: 'percent', decimals: 0 }} rows={rows} signed="neutral" reference={own ? { value: own.value, label: own.name } : undefined} flows wide={16} />
        </InstrumentPanel>
      )
    }}
  </Block>
)
