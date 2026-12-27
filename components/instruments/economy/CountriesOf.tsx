'use client'

import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import { useAddressChoice } from '@/hooks/useAddressChoice'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { EARLY, lacksOf, type IndicatorCountries, type IndicatorCountry } from '@/lib/instruments/indicator'
import { RECOUNTED_ALONE } from '@/lib/instruments/recounted'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './CountriesOf.module.css'

/** The two months of the changes, so that nobody reads one as of a newer figure: «Change, Aug to Sep 2026». */
function changed(before: InstrumentDate | null, month: InstrumentDate): string {
  const to = formatInstrumentDate(month), from = before && formatInstrumentDate(before), year = to.slice(-5)
  return from ? `Change, ${from.endsWith(year) ? from.slice(0, -year.length) : from} to ${to}` : 'Change'
}

const POINTS = { kind: 'points', decimals: 1 } as const

/**
 * The countries of an indicator, put in order in the one month they all have, with what they make up together among them; and
 * one of them beside it over the years. A country whose own figures go on says its newest too, and one whose
 * figures ended stands last, with its own last month.
 *
 * Usage: `<CountriesOf {...answer} />`, inside a chapter that names it.
 */
export default function CountriesOf({ title, label, unit, month, before, rows }: IndicatorCountries) {
  const countries = rows.filter((row) => !row.whole), whole = rows.find((row) => row.whole)!
  const highest = (countries.some((row) => !row.stopped) ? countries.filter((row) => !row.stopped) : countries).reduce((best, row) => ((row.value ?? row.newest?.value ?? -Infinity) > (best.value ?? best.newest?.value ?? -Infinity) ? row : best))
  // One without any figure has no line to choose.
  const drawn = countries.filter(({ points }) => points.length)
  const [key, choose] = useAddressChoice('country', drawn.map((row) => row.key), highest.key), beside = countries.find((row) => row.key === key)!
  const most = Math.max(...rows.map((row) => row.value ?? 0))
  const columns: SortColumn<IndicatorCountry>[] = [
    { key: 'name', label: 'Country', value: (row) => row.name, cell: (row) => (row.whole ? <strong className={styles.whole}>{row.name}</strong> : row.href ? <Link prefetch={false} href={row.href} data-analytics-id="indicator_country">{row.name}</Link> : row.name) },
    ...(month ? [
      { key: 'rate', label: `Rate, ${formatInstrumentDate(month)}`, numeric: true, value: (row: IndicatorCountry) => row.value, cell: (row: IndicatorCountry) => (row.value === null ? <MissingValue variant="label" reason={lacksOf(row, month)} /> : <span className={styles.rate}>{formatInstrumentValue(row.value, unit)}{row.early ? <small>{EARLY}</small> : null}</span>), drawing: (row: IndicatorCountry) => (row.value === null ? null : <span data-bar="" aria-hidden="true"><i style={{ width: `${most > 0 ? (Math.max(0, row.value) / most) * 100 : 0}%` }} /></span>) },
      { key: 'change', label: changed(before, month), numeric: true, value: (row: IndicatorCountry) => row.change?.value ?? null, cell: (row: IndicatorCountry) => (row.change ? formatSignedInstrumentValue(row.change.value, POINTS) : <MissingValue reason={lacksOf(row, month)} />) },
    ] : []),
    ...(!month || rows.some(({ newest }) => newest && (newest.of !== month || newest.early)) ? [
      { key: 'newest', label: 'Newest figure', numeric: true, cell: ({ newest }: IndicatorCountry) => (!newest ? <MissingValue variant="label" reason={RECOUNTED_ALONE} /> : <span className={styles.newest}>{formatInstrumentValue(newest.value, unit)} <small>{formatInstrumentDate(newest.of)}</small>{newest.early ? <small> {EARLY}</small> : null}</span>) },
    ] : []),
  ]
  return (
    <div className={styles.root}>
      <InstrumentPanel>
        <SortTable ariaLabel={title} columns={columns} rows={rows} rowKey={(row) => row.key} first={month ? 'rate' : 'name'} wide={rows.length} keep={(row) => row.whole} />
      </InstrumentPanel>
      <InstrumentPanel title={`${label} over time`}>
        <ChoiceRow><ChoiceControl listed analyticsId="indicator_country_line" label="Country" value={key} onChange={choose} options={drawn.map((row) => ({ key: row.key, label: row.name })).sort((a, b) => a.label.localeCompare(b.label))} /></ChoiceRow>
        <SeriesChart ariaLabel={`${label}, ${beside.name} and ${whole.name}`} unit={unit} headline="level" named series={[beside, whole].filter(({ points }) => points.length).map((row) => ({ key: row.key, label: row.name, points: row.points, breaks: row.breaks }))} gaps={[...beside.gaps, ...whole.gaps]} />
      </InstrumentPanel>
    </div>
  )
}
