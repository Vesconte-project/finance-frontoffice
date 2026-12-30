'use client'

import type { ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { Block, Foot, None, type At, type Came } from '@/components/instruments/pages/country-figures'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { anewWords, averageName, averageWords, commercialMeta, commercialNote, fallWords, loanColumns, INCOMES_NOTE, LOANS_NOTE, NO_QUARTER, NO_QUARTER_WHY, PERCENT, RATE, ratesNote, type CommercialPrices, type HomePrices, type HomesAndIncomes, type LoanRates, type LoansAgreed } from '@/lib/instruments/property'
import type { SeriesRange } from '@/lib/instruments/view'
import styles from './CountryProperty.module.css'

/**
 * The blocks of the Property tab that have figures. Each waits for its own answer and names its own source under it. One
 * that none of the sources has for the country says so: it is not on its way, so it is never announced as being built.
 * Every word about the figures is in `lib/instruments/property.ts`.
 */
export function HomePricesChapter({ prices, ...at }: At & { prices: Came<HomePrices> }) {
  const title = 'House prices'
  return (
    <Block answer={prices} title={title} room="clamp(29.5rem, 27.2rem + 9.6vw, 33.25rem)" around={(inside) => <ResearchChapter id="prices" label={title}>{inside}</ResearchChapter>} {...at}>
      {({ view, counts, anew, falls, sources }) => {
        const fall = falls && fallWords(falls), said = [counts && `${counts}.`, anewWords({ anew })].filter(Boolean).join(' ')
        return (
          <InstrumentHero
            id="prices" label={title} view={view} defaultRange="20Y" note={<SourceWords sources={sources} />}
            about={fall || said ? <>{fall ? <span className={styles.fall}>{fall.before}{fall.size ? <strong>{fall.size}</strong> : null}{fall.after}</span> : null}{said ? <span className={styles.fall}>{said}</span> : null}</> : undefined}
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
      <InstrumentPanel note={<Foot note={ratesNote({ series })} sources={sources} />}>
        <SeriesChart ariaLabel="Interest rates of home loans" unit={RATE} headline="level" fill="none" series={series} ranges={ranges} defaultRange={opensOn(ranges)} gaps={gaps} />
      </InstrumentPanel>
    )}
  </Block>
)

export const HomesAndIncomesBlock = ({ incomes, ...at }: At & { incomes: Came<HomesAndIncomes> }) => (
  <Block answer={incomes} title="Prices and incomes" room="clamp(22rem, 17.5rem + 18vw, 29.25rem)" {...at}>
    {(came) => {
      const { compared, points, breaks, gaps, sources } = came, { size, rest } = averageWords(came)
      return (
        <InstrumentPanel note={<Foot note={compared ? `${INCOMES_NOTE}.` : `${INCOMES_NOTE}, as an index.`} sources={sources} />}>
          {compared ? <p className={styles.said}>{size ? <strong>{size}</strong> : null}{rest}</p> : null}
          <SeriesChart ariaLabel={compared ? 'House prices over incomes, distance from the average' : 'House prices over incomes, index'} unit={compared ? PERCENT : { kind: 'index' }} headline="none" fill="none" series={[{ key: 'incomes', label: 'Prices over incomes', points, breaks }]} gaps={gaps} reference={compared ? { value: 0, label: averageName(came) } : undefined} />
        </InstrumentPanel>
      )
    }}
  </Block>
)

export const LoansAgreedBlock = ({ loans, ...at }: At & { loans: Came<LoansAgreed> }) => (
  <Block answer={loans} title="New home loans" room="22.5rem" {...at}>
    {(came) => (!came.quarters.length ? <None subject="New home loans" reason={NO_QUARTER} why={NO_QUARTER_WHY} room={'then' in loans ? '22.5rem' : undefined} /> : (
      <InstrumentPanel meta="By quarter" note={<Foot note={LOANS_NOTE} sources={came.sources} />}>
        <Columns ariaLabel="New home loans" itemName="Quarter" unit={came.unit} series={['New home loans']} items={loanColumns(came)} history written="never" />
      </InstrumentPanel>
    ))}
  </Block>
)

const COMMERCIAL_ROOM = 'clamp(27.5rem, 21.1rem + 12vw, 29.1rem)'
export const CommercialPricesBlock = ({ prices, waiting, ...at }: At & { prices: Came<CommercialPrices>; waiting: ReactNode }) => (
  <Block answer={prices} title="Offices, shops and industry" waiting={waiting} room={COMMERCIAL_ROOM} {...at}>
    {(came) => (
      <InstrumentPanel meta={commercialMeta(came)} note={<Foot note={commercialNote(came)} sources={came.sources} />}>
        <SeriesChart ariaLabel={came.series.length > 1 ? 'Prices of commercial property and of homes' : 'Prices of commercial property'} unit={came.unit} headline={came.ranges.length ? 'return' : 'level'} named fill="none" series={came.series} ranges={came.ranges} gaps={came.gaps} />
      </InstrumentPanel>
    )}
  </Block>
)
