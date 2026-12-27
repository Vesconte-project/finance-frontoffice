'use client'

import type { ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import LateBlock, { type Coming } from '@/components/instruments/LateBlock'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import { changeWords, holderName, ownerColumns, ownerRanges, ownerRows, ownersMeta, ownersNote, type Owners, type OwnersRange } from '@/lib/instruments/owners'
import styles from './StudyLines.module.css'

/** Who holds the listed shares of a country's companies: the newest year as a list, which is also the key of the years under it. Every word is in `lib/instruments/owners.ts`. */

const PERCENT = { kind: 'percent' } as const

function Holding({ name, owners, range }: { name: string; owners: Owners; range: OwnersRange }) {
  const why = changeWords(owners, range)
  return (
    <div className={styles.stack}>
      <RankedBars ariaLabel={`Holders of listed shares in ${name}, ${owners.year}`} unit={PERCENT} rows={ownerRows(owners, range)} even />
      {why ? <p className={styles.line}>{why}</p> : null}
      <Columns ariaLabel={`Holders of listed shares in ${name}, by year`} itemName="Year" unit={PERCENT} series={owners.holders.map(({ key }) => holderName(key))} items={ownerColumns(owners, range)} named={false} written="never" height="15rem" />
    </div>
  )
}

function Holders({ name, owners }: { name: string; owners: Owners }) {
  const ranges = ownerRanges(owners), by = <T,>(of: (range: OwnersRange) => T) => Object.fromEntries(ranges.map((range) => [range.key, of(range)]))
  return (
    <SwitchPanel
      meta={ownersMeta(owners)}
      choices={[{ key: 'range', label: 'Range', options: ranges.map(({ key }) => ({ key, label: key })), defaultValue: ranges[ranges.length - 1].key }]}
      views={by((range) => <Holding name={name} owners={owners} range={range} />)}
      notes={by((range) => ownersNote(owners, range))}
    />
  )
}

/** Figures that are nobody's, for the room they take: with all that can be said of them, so that no real one is taller. */
const YEARS = Array.from({ length: 31 }, (_, at) => `${1970 + at}`), LAST = YEARS[YEARS.length - 1]
const KEYS = ['abroad', 'companies', 'financial', 'households', 'state']
const ROOM: Owners = {
  whole: { value: 1.23e12, unit: { kind: 'money-compact', currency: 'EUR' } }, year: LAST, holders: KEYS.map((key) => ({ key, amount: 1e12, share: 20 })),
  years: YEARS.map((year) => ({ year, provisional: year === '1997' || year >= '1999', recounted: year === '1990', shares: KEYS.map(() => 20) })), incomplete: ['2001'],
  ranges: ['5Y', '10Y', '20Y', 'All'].map((key) => ({ key, from: YEARS[0], changes: [] })), sources: [],
}

/** Late, it keeps the room of a full one. */
export const OwnersBlock = ({ name, owners, waiting }: { name: string; owners: Coming<Owners>; waiting: ReactNode }) => (
  <LateBlock came={owners} room={<Holders name="nothing" owners={ROOM} />} waiting={waiting}>{(data) => <Holders name={name} owners={data} />}</LateBlock>
)
