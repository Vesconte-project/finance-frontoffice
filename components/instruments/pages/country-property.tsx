'use client'

import type { ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { Block, Foot, inPlaceOf, None, type At, type Came } from '@/components/instruments/pages/country-figures'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { NO_FIGURES, NO_FIGURES_HERE, NOT_YET } from '@/lib/instruments/country-figures'
import { ROOM_COMMERCIAL, ROOM_INCOMES, ROOM_LOANS, ROOM_PRICES, ROOM_RATES, roomAverage, roomTypes } from '@/lib/instruments/country-rooms'
import { anewWords, averageName, averagePriceMeta, averagePriceNote, averageWords, commercialMeta, commercialNote, fallWords, loanColumns, INCOMES_NOTE, LOAN_TYPES, LOANS_NOTE, loanTypesNote, NO_QUARTER, NO_QUARTER_WHY, PERCENT, RATE, ratesNote, type AveragePrice, type CommercialPrices, type HomePrices, type HomesAndIncomes, type LoanRates, type LoansAgreed, type LoanTypes } from '@/lib/instruments/property'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { SeriesRange } from '@/lib/instruments/view'
import styles from './CountryProperty.module.css'

/**
 * The blocks of the Property tab that have figures. Each waits for its own answer and names its own source under it. One
 * that none of the sources has for the country says so: it is not on its way, so it is never announced as being built.
 * Every word about the figures is in `lib/instruments/property.ts`.
 */
export function HomePricesChapter({ prices, name, ...at }: At & { prices: Came<HomePrices> }) {
  // Late, it is the chapter itself, unseen, that keeps the place of what is said while there is nothing to draw.
  const around = (inside: ReactNode) => ('then' in prices ? <Prices {...ROOM_PRICES} instead={inside} /> : <ResearchChapter id="prices" label={PRICES}>{inside}</ResearchChapter>)
  return (
    <Answered answer={prices} name={PRICES} ticker={name} limit="instrument" around={around} {...at}>
      {(came) => (came === null ? around(<None subject={PRICES} reason={NO_FIGURES} why={NO_FIGURES_HERE} />) : came === NOT_YET ? null : inPlaceOf(prices, <Prices {...ROOM_PRICES} id="prices-place" />, <Prices {...came} />))}
    </Answered>
  )
}
const PRICES = 'House prices'
function Prices({ id = 'prices', view, counts, anew, falls, sources, instead }: HomePrices & { id?: string; instead?: ReactNode }) {
  const fall = falls && fallWords(falls), said = [counts && `${counts}.`, anewWords({ anew })].filter(Boolean).join(' ')
  return (
    <InstrumentHero
      id={id} label={PRICES} view={view} defaultRange="20Y" note={<SourceWords sources={sources} />} instead={instead}
      about={fall || said ? <>{fall ? <span className={styles.fall}>{fall.before}{fall.size ? <strong>{fall.size}</strong> : null}{fall.after}</span> : null}{said ? <span className={styles.fall}>{said}</span> : null}</> : undefined}
    />
  )
}

/** Ten years, or all of a shorter line. */
const opensOn = (ranges: readonly SeriesRange[]) => (ranges.find(({ key }) => key === '10Y') ?? ranges[ranges.length - 1])?.key

/** Plain lines: a filled one that does not stand on zero looks like more than it is. */
const Rates = ({ id, series, ranges, gaps, sources, withCommissions }: LoanRates) => (
  <InstrumentPanel note={<Foot note={ratesNote({ id, series, withCommissions })} sources={sources} />}>
    <SeriesChart ariaLabel="Interest rates of home loans" unit={RATE} headline="level" fill="none" series={series} ranges={ranges} defaultRange={opensOn(ranges)} gaps={gaps} />
  </InstrumentPanel>
)
export const LoanRatesBlock = ({ rates, ...at }: At & { rates: Came<LoanRates> }) => <Block answer={rates} title="Loan rates" room={<Rates {...ROOM_RATES} />} {...at}>{(came) => <Rates {...came} />}</Block>

const Average = (came: AveragePrice) => (
  <InstrumentPanel meta={averagePriceMeta(came)} note={<Foot note={averagePriceNote(came)} sources={came.sources} />}>
    <SeriesChart ariaLabel="Average price of homes" unit={came.unit} headline="level" named fill="none" series={came.series} ranges={came.ranges} defaultRange={opensOn(came.ranges)} gaps={came.gaps} />
  </InstrumentPanel>
)
export const AveragePriceBlock = ({ average, id, ...at }: At & { /** The country. */ id: string; average: Came<AveragePrice>; waiting: ReactNode }) => <Block answer={average} title="Average price" room={<Average {...roomAverage(id)} />} {...at}>{(came) => <Average {...came} />}</Block>

const Part = ({ words, value, name, month }: Pick<LoanTypes, 'name' | 'month'> & { words: string; value: number }) => <p className={styles.said}>{words}, {name}: <strong>{formatInstrumentValue(value, PERCENT)}</strong> in {formatInstrumentDate(month)}</p>
/** The chart is of the first part alone, as the two always make a whole. The second is said with its month, and so is the first where that month is the only one. */
const Types = (came: LoanTypes) => (
  <InstrumentPanel meta={came.series.length ? LOAN_TYPES.short : undefined} note={<Foot note={loanTypesNote(came)} sources={came.sources} />}>
    {came.series.length ? <SeriesChart ariaLabel={`New home loans: ${LOAN_TYPES.short.toLowerCase()}`} unit={PERCENT} headline="level" named fill="none" series={came.series} ranges={came.ranges} defaultRange={opensOn(came.ranges)} gaps={came.gaps} />
      : <Part {...came} words={LOAN_TYPES.short} value={came.share} />}
    <Part {...came} words={LOAN_TYPES.long} value={came.rest} />
  </InstrumentPanel>
)
export const LoanTypesBlock = ({ types, id, ...at }: At & { /** The country. */ id: string; types: Came<LoanTypes>; waiting: ReactNode }) => <Block answer={types} title="Loan types" room={<Types {...roomTypes(id, at.name)} />} {...at}>{(came) => <Types {...came} />}</Block>

function Incomes(came: HomesAndIncomes) {
  const { compared, points, breaks, gaps, sources } = came, { size, rest } = averageWords(came)
  return (
    <InstrumentPanel note={<Foot note={compared ? `${INCOMES_NOTE}.` : `${INCOMES_NOTE}, as an index.`} sources={sources} />}>
      {compared ? <p className={styles.said}>{size ? <strong>{size}</strong> : null}{rest}</p> : null}
      <SeriesChart ariaLabel={compared ? 'House prices over incomes, distance from the average' : 'House prices over incomes, index'} unit={compared ? PERCENT : { kind: 'index' }} headline="none" fill="none" series={[{ key: 'incomes', label: 'Prices over incomes', points, breaks }]} gaps={gaps} reference={compared ? { value: 0, label: averageName(came) } : undefined} />
    </InstrumentPanel>
  )
}
export const HomesAndIncomesBlock = ({ incomes, ...at }: At & { incomes: Came<HomesAndIncomes> }) => <Block answer={incomes} title="Prices and incomes" room={<Incomes {...ROOM_INCOMES} />} {...at}>{(came) => <Incomes {...came} />}</Block>

const Loans = (came: LoansAgreed) => (!came.quarters.length ? <None subject="New home loans" reason={NO_QUARTER} why={NO_QUARTER_WHY} /> : (
  <InstrumentPanel meta="By quarter" note={<Foot note={LOANS_NOTE} sources={came.sources} />}>
    <Columns ariaLabel="New home loans" itemName="Quarter" unit={came.unit} series={['New home loans']} items={loanColumns(came)} history written="never" />
  </InstrumentPanel>
))
export const LoansAgreedBlock = ({ loans, ...at }: At & { loans: Came<LoansAgreed> }) => <Block answer={loans} title="New home loans" room={<Loans {...ROOM_LOANS} />} {...at}>{(came) => <Loans {...came} />}</Block>

const Commercial = (came: CommercialPrices) => (
  <InstrumentPanel meta={commercialMeta(came)} note={<Foot note={commercialNote(came)} sources={came.sources} />}>
    <SeriesChart ariaLabel={came.series.length > 1 ? 'Prices of commercial property and of homes' : 'Prices of commercial property'} unit={came.unit} headline={came.ranges.length ? 'return' : 'level'} named fill="none" series={came.series} ranges={came.ranges} gaps={came.gaps} />
  </InstrumentPanel>
)
export const CommercialPricesBlock = ({ prices, ...at }: At & { prices: Came<CommercialPrices>; waiting: ReactNode }) => <Block answer={prices} title="Offices, shops and industry" room={<Commercial {...ROOM_COMMERCIAL} />} {...at}>{(came) => <Commercial {...came} />}</Block>
