'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Since from '@/components/instruments/Since'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import { BankMoves, CycleChoice, CycleShares, None, RateCycles, type Cycles } from '@/components/instruments/economy/BankBlocks'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { BankMoves as Moves, BankRate, BankRates, BankStudy } from '@/lib/instruments/rates'
import styles from './bank-tabs.module.css'

/** The blocks of a central bank that have figures, one for each place of `being-built.ts`, as in `yield-tabs.tsx`. */
type At = { name: string; page: string; first: Promise<Answer<unknown>> }

export function StudyChapter({ name, page, study, label, waiting }: Omit<At, 'first'> & { study: Promise<Answer<BankStudy>>; /** What its rate is called, once that is known. */ label: string; /** The place of its readings, which few banks have. */ waiting: ReactNode }) {
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight="30rem" around={(inside) => <ResearchChapter id="study" label={label}>{inside}</ResearchChapter>}>
      {(data) => <InstrumentHero label={data.label} view={data.view} level="The rate" context={data.note ?? undefined} defaultRange="10Y" readings={waiting} />}
    </Answered>
  )
}

export function MovesBlock({ moves, ...at }: At & { moves: Promise<Answer<Moves>> }) {
  return <Answered answer={moves} ticker={at.name} {...at} name="Rate moves by bank" limit="instrument" minHeight="40rem">{({ months, banks }) => <BankMoves months={months} banks={banks} />}</Answered>
}

/** Its rounds, for a bank that has had one. */
const cyclesOf = ({ cycles, rounds, roundNotes, newest }: BankStudy): Cycles | null => (newest ? { lines: cycles, opens: newest, rounds, notes: roundNotes } : null)

export function CycleActions({ study, ...at }: At & { study: Promise<Answer<BankStudy>> }) {
  return <Answered answer={study} ticker={at.name} {...at} first={study} limit="instrument" around={() => null}>{(data) => { const cycles = cyclesOf(data); return cycles ? <CycleChoice cycles={cycles} /> : null }}</Answered>
}

export function CyclesBlock({ study, ...at }: At & { study: Promise<Answer<BankStudy>> }) {
  return (
    <Answered answer={study} ticker={at.name} {...at} name="Rate cycles" limit="instrument" minHeight="24rem">
      {(data) => {
        const cycles = cyclesOf(data)
        if (cycles) return <RateCycles cycles={cycles} />
        return <InstrumentPanel title="Policy rate"><None>The rate has not gone a point one way and then a point the other{data.from ? ` since ${formatInstrumentDate(data.from.slice(0, 7))}` : ''}, so there are no rounds to compare.</None></InstrumentPanel>
      }}
    </Answered>
  )
}

export function SharesBlock({ study, waiting, ...at }: At & { study: Promise<Answer<BankStudy>>; waiting: ReactNode }) {
  const said = { ...at, ticker: at.name, name: 'World shares', limit: 'instrument', minHeight: '24rem' } as const
  return (
    <Answered answer={study} {...said}>
      {(data) => { const cycles = cyclesOf(data); return cycles ? <Answered answer={data.shares} {...said}>{(shares) => (shares ? <CycleShares cycles={cycles} shares={shares} /> : waiting)}</Answered> : waiting }}
    </Answered>
  )
}

const COLUMNS: readonly SortColumn<BankRate>[] = [
  { key: 'name', label: 'Central bank', value: ({ name }) => name, cell: ({ name, href }) => <Link prefetch={false} href={href} className={styles.link}>{name}</Link> },
  { key: 'rate', label: 'Policy rate', numeric: true, value: ({ rate }) => rate, cell: ({ rate, of }) => <>{of ? <small className={styles.of}>{formatInstrumentDate(of)}</small> : null}{formatInstrumentValue(rate, { kind: 'percent', decimals: 2, most: 4 })}</> },
  { key: 'year', label: 'In 1 year', numeric: true, value: ({ year }) => year, cell: ({ year, late }) => (year === null ? <MissingValue reason="Not published" /> : <>{formatSignedInstrumentValue(year, { kind: 'points', most: 4 }, true)}<Since late={late} /></>) },
]

export function RatesBlock({ rates, own, ...at }: At & { rates: Promise<Answer<BankRates>>; /** The bank of the page, which is not beside itself. */ own: string }) {
  return (
    <Answered answer={rates} ticker={at.name} {...at} name="Other central banks" limit="instrument" minHeight="34rem">
      {({ rows }) => (
        <InstrumentPanel title="Rate and change" meta="Change in points">
          <SortTable ariaLabel="Policy rates of other central banks" columns={COLUMNS} rows={rows.filter(({ key }) => key !== own)} rowKey={({ key }) => key} first="name" />
        </InstrumentPanel>
      )}
    </Answered>
  )
}
