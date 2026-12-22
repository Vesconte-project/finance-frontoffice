'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import { everyOption } from '@/lib/choice'
import { COUNTRY_SETS, type CountriesView, type CountryMeasure, type CountryRow, type CountrySet } from '@/lib/instruments/country'
import { changeTone, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './Country.module.css'

/** As many as stay readable side by side; past it no other box can be ticked. */
const MOST = 4
const written = (value: number, measure: CountryMeasure) => (measure.signed ? formatSignedInstrumentValue(value, measure.unit) : formatInstrumentValue(value, measure.unit))

/**
 * Every country on one set of measures at a time, sorted by any of them, with 2 to 4 of them
 * set side by side on shared scales. Missing values always end the list.
 *
 * Usage: `<CountryTable view={view} />`
 */
export default function CountryTable({ view }: { view: CountriesView }) {
  const [set, setSet] = useState<CountrySet>('Market')
  const [region, setRegion] = useState('All')
  const [ticked, setTicked] = useState<readonly string[]>([])
  const measures = view.measures.filter((measure) => measure.set === set)
  const rows = view.rows.filter((row) => region === 'All' || row.region === region)
  const chosen = ticked.flatMap((key) => view.rows.filter((row) => row.key === key))
  const tick = (key: string) => setTicked(ticked.includes(key) ? ticked.filter((item) => item !== key) : ticked.length < MOST ? [...ticked, key] : ticked)
  const columns: SortColumn<CountryRow>[] = [
    {
      key: 'name', label: 'Country', value: (row) => row.name,
      cell: (row) => (
        <span className={styles.nameCell}>
          <label className={styles.tickBox}><input type="checkbox" className={styles.tick2} checked={ticked.includes(row.key)} disabled={ticked.length >= MOST && !ticked.includes(row.key)} onChange={() => tick(row.key)} aria-label={`Compare ${row.name}`} /></label>
          {row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name}
        </span>
      ),
    },
    ...measures.map((measure): SortColumn<CountryRow> => {
      const seen = rows.flatMap((row) => row.history[measure.key].slice(-10).filter((value): value is number => value !== null))
      const domain = [Math.min(...seen), Math.max(...seen)] as const
      return {
        key: measure.key, label: measure.short, numeric: true, value: (row) => row.values[measure.key],
        cell: (row) => {
          const value = row.values[measure.key]
          return value === null ? <MissingValue reason={row.missing ?? 'Not known'} /> : <span data-tone={measure.signed === 'price' ? changeTone(value, 'price') : undefined}>{written(value, measure)}</span>
        },
        // Ten years beside the figure, every country on one scale. An amount is a bar: one country's line would flatten all the others.
        drawing: (row) => measure.unit.kind === 'money-compact' ? <span data-bar="" aria-hidden="true"><i style={{ width: `${((row.values[measure.key] ?? 0) / domain[1]) * 100}%` }} /></span> : <MiniLine values={row.history[measure.key].slice(-10)} domain={domain} />,
      }
    }),
  ]
  return (
    <InstrumentPanel>
      <ChoiceRow>
        <ChoiceControl label="Columns" options={COUNTRY_SETS.map((name) => ({ key: name, label: name }))} value={set} onChange={setSet} />
        <ChoiceControl listed label="Region" options={everyOption(view.regions)} value={region} onChange={setRegion} />
      </ChoiceRow>
      {chosen.length > 1 ? <Compared rows={chosen} measures={measures} years={view.years.length} /> : null}
      <SortTable ariaLabel={`Countries, ${set.toLowerCase()}`} columns={columns} rows={rows} rowKey={(row) => row.key} first="value" />
    </InstrumentPanel>
  )
}

/** The chosen countries, one small chart a measure and country, each measure on one scale. */
function Compared({ rows, measures, years }: { rows: readonly CountryRow[]; measures: readonly CountryMeasure[]; years: number }) {
  return (
    <div className={styles.compare} data-count={measures.length} role="group" aria-label={`Compared, ${years} years`}>
      {measures.map((measure) => {
        const values = rows.flatMap((row) => row.history[measure.key].filter((value): value is number => value !== null))
        const domain = [Math.min(...values), Math.max(...values)] as const
        return (
          <section key={measure.key}>
            <h3>{measure.short}</h3>
            {rows.map((row) => (
              <p key={row.key}>
                <span>{row.name}</span>
                <MiniLine values={row.history[measure.key]} domain={domain} ariaLabel={`${row.name}, ${measure.label}, since 2000`} />
                <strong>{row.values[measure.key] === null ? <MissingValue reason={row.missing ?? 'Not known'} /> : written(row.values[measure.key]!, measure)}</strong>
              </p>
            ))}
          </section>
        )
      })}
    </div>
  )
}
