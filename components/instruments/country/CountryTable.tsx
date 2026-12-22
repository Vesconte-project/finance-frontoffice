'use client'

import { useState } from 'react'
import Link from 'next/link'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import { COUNTRY_SETS, type CountriesView, type CountryMeasure, type CountryRow, type CountrySet } from '@/lib/instruments/country'
import { changeTone, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './Country.module.css'

const written = (value: number, measure: CountryMeasure) => (measure.signed ? formatSignedInstrumentValue(value, measure.unit) : formatInstrumentValue(value, measure.unit))
const FIRST = 15

/**
 * Every country on one set of measures at a time, sorted by any of them, with 2 to 4 of them
 * set side by side on shared scales. Missing values always end the list.
 *
 * Usage: `<CountryTable view={view} />`
 */
export default function CountryTable({ view }: { view: CountriesView }) {
  const [set, setSet] = useState<CountrySet>('Market')
  const [sort, setSort] = useState('value')
  const [up, setUp] = useState(false)
  const [region, setRegion] = useState('All')
  const [all, setAll] = useState(false)
  const [ticked, setTicked] = useState<readonly string[]>(['portugal', 'japan'])
  const measures = view.measures.filter((measure) => measure.set === set)
  const by = measures.find((measure) => measure.key === sort) ?? measures[0]
  const rows = view.rows.filter((row) => region === 'All' || row.region === region).sort((a, b) => {
    const one = a.values[by.key], two = b.values[by.key]
    if (one === null || two === null) return one === two ? 0 : one === null ? 1 : -1
    return up ? one - two : two - one
  })
  const shown = all ? rows : rows.slice(0, FIRST)
  const chosen = ticked.flatMap((key) => view.rows.filter((row) => row.key === key))
  const tick = (key: string) => setTicked(ticked.includes(key) ? ticked.filter((item) => item !== key) : [...ticked, key].slice(-4))
  return (
    <InstrumentPanel>
      <div className={styles.controls}>
        <SegmentedControl ariaLabel="Columns" options={COUNTRY_SETS} value={set} onChange={setSet} />
        <label className={styles.pick}>
          Region
          <Select value={region} onChange={(event) => setRegion(event.target.value)}>
            {['All', ...view.regions].map((name) => <option key={name}>{name}</option>)}
          </Select>
        </label>
      </div>
      {chosen.length > 1 ? <Compared rows={chosen} measures={measures} years={view.years.length} /> : null}
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Country</th>
            {measures.map((measure) => (
              <th key={measure.key} scope="col" className={styles.number} aria-sort={by.key === measure.key ? (up ? 'ascending' : 'descending') : undefined}>
                <button type="button" className={styles.sort} aria-pressed={by.key === measure.key} onClick={() => { setUp(by.key === measure.key ? !up : false); setSort(measure.key) }}>{measure.short}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.key}>
              <th scope="row">
                <span className={styles.nameCell}>
                  <label className={styles.tickBox}><input type="checkbox" className={styles.tick2} checked={ticked.includes(row.key)} onChange={() => tick(row.key)} aria-label={`Compare ${row.name}`} /></label>
                  {row.href ? <Link prefetch={false} href={row.href} className={styles.rowName}>{row.name}</Link> : <span className={styles.rowName}>{row.name}</span>}
                </span>
              </th>
              {measures.map((measure) => {
                const value = row.values[measure.key]
                return (
                  <td key={measure.key} className={styles.number}>
                    <span className={styles.label}>{measure.short}</span>
                    <span className={styles.cell}>
                      <MiniLine values={row.history[measure.key].slice(-10)} className={styles.mini} />
                      {value === null ? <MissingValue reason={row.missing ?? 'Not known'} /> : <span data-tone={measure.signed === 'price' ? changeTone(value, 'price') : undefined}>{written(value, measure)}</span>}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > FIRST ? <button type="button" className={styles.more} aria-expanded={all} onClick={() => setAll(!all)}>{all ? `Show ${FIRST}` : `Show all ${rows.length}`}</button> : null}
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
