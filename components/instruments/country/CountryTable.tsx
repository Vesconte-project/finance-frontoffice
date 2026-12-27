'use client'

import { useRef, useState } from 'react'
import { X } from 'lucide-react'
import Link from 'next/link'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { RecountNotes } from '@/components/charts/Recounted'
import MiniLine from '@/components/instruments/MiniLine'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import { useAddressList } from '@/hooks/useAddressList'
import { everyOption } from '@/lib/choice'
import { COUNTRY_SETS, type CountriesView, type CountryMeasure, type CountryRow, type CountrySet } from '@/lib/instruments/country'
import { changeTone, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { RECOUNTED, RECOUNTED_ALONE, sinceWords } from '@/lib/instruments/recounted'
import styles from './Country.module.css'

/** As many as stay readable side by side; past it no other box can be ticked. */
const MOST = 4
/** Where the last `count` years of a figure begin to be counted in another way, by their place. */
const cutsOf = (row: CountryRow, { key }: CountryMeasure, years: readonly string[], count = years.length) => {
  const shown = years.slice(0, row.history[key].length).slice(-count)
  return (row.recounted?.[key] ?? []).map((date) => shown.indexOf(date.slice(0, 4))).filter((place) => place > 0)
}
const written = (value: number, measure: CountryMeasure) => (measure.signed ? formatSignedInstrumentValue(value, measure.unit) : formatInstrumentValue(value, measure.unit))

/**
 * Every country on one set of measures at a time, sorted by any of them, with 2 to 4 of them
 * set side by side on shared scales. Missing values always end the list. The ones compared are in the address (`with`).
 *
 * Usage: `<CountryTable view={view} />` for a view with every set; `<CountryTable view={view} set={set} onSet={ask} />` for
 * one that is asked for set by set.
 */
export default function CountryTable({ view, sets = COUNTRY_SETS, set: asked, onSet, busy }: {
  view: Pick<CountriesView, 'measures' | 'rows' | 'years'> & { regions?: CountriesView['regions'] }
  sets?: readonly CountrySet[]
  /** The set of `view`, when it holds one; with `onSet`. */
  set?: CountrySet
  onSet?: (set: CountrySet) => void
  /** Another set was asked for and has not come. */
  busy?: boolean
}) {
  const [own, setOwn] = useState<CountrySet>(sets[0])
  const set = asked ?? own, setSet = onSet ?? setOwn
  const [region, setRegion] = useState('All')
  const [ticked, setTicked] = useAddressList('with', view.rows.map((row) => row.key), MOST)
  // While another set is on its way, the one that is here stays.
  const measures = view.measures.filter((measure) => (onSet ? true : measure.set === set))
  const rows = view.rows.filter((row) => region === 'All' || row.region === region)
  const chosen = ticked.flatMap((key) => view.rows.filter((row) => row.key === key))
  const tick = (key: string) => setTicked(ticked.includes(key) ? ticked.filter((item) => item !== key) : ticked.length < MOST ? [...ticked, key] : ticked)
  const compared = useRef<HTMLDivElement>(null)
  /** Takes one out of the comparison, wherever its row is. The focus goes to the next one's button, or to what is left. */
  const remove = (key: string) => {
    const buttons = [...compared.current?.querySelectorAll<HTMLElement>('[data-remove]') ?? []], at = buttons.findIndex((button) => button.dataset.remove === key)
    ;(chosen.length > 2 ? buttons[at + 1] ?? buttons[at - 1] : compared.current)?.focus()
    tick(key)
  }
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
        key: measure.key, label: measure.head ?? measure.short, numeric: true, value: (row) => row.values[measure.key],
        cell: (row) => <Figure row={row} measure={measure} />,
        // Ten years beside the figure, every country on one scale. An amount is a bar: one country's line would flatten all the others.
        drawing: (row) => measure.unit.kind === 'money-compact' ? <span data-bar="" aria-hidden="true"><i style={{ width: `${((row.values[measure.key] ?? 0) / domain[1]) * 100}%` }} /></span> : <MiniLine values={row.history[measure.key].slice(-10)} domain={domain} cuts={cutsOf(row, measure, view.years, 10)} />,
      }
    }),
  ]
  return (
    <InstrumentPanel>
      <ChoiceRow>
        <SetChoice sets={sets} set={set} onSet={setSet} />
        <ChoiceControl listed label="Region" options={everyOption(view.regions ?? [])} value={region} onChange={setRegion} />
      </ChoiceRow>
      <div ref={compared} className={styles.set} aria-busy={busy || undefined} tabIndex={-1}>
        {chosen.length > 1 ? <Compared rows={chosen} measures={measures} years={view.years} onRemove={remove} /> : null}
        <SortTable ariaLabel={`Countries, ${(measures[0]?.set ?? set).toLowerCase()}`} columns={columns} rows={rows} rowKey={(row) => row.key} first={measures.some(({ key }) => key === 'value') ? 'value' : measures[0]?.key} />
      </div>
    </InstrumentPanel>
  )
}

/** Which figures the columns are. */
export function SetChoice({ sets = COUNTRY_SETS, set, onSet }: { sets?: readonly CountrySet[]; set: CountrySet; onSet: (set: CountrySet) => void }) {
  return <div className={styles.columns}><ChoiceControl label="Columns" options={sets.map((name) => ({ key: name, label: name }))} value={set} onChange={onSet} /></div>
}

/** A figure, with its own period when it is not of its column's. */
function Figure({ row, measure }: { row: CountryRow; measure: CountryMeasure }) {
  const value = row.values[measure.key], date = row.dates?.[measure.key]
  const anew = row.recounted?.[measure.key]
  if (value === null) return <MissingValue reason={anew ? RECOUNTED_ALONE : row.missing ?? 'Not known'} />
  return <span data-tone={measure.signed === 'price' ? changeTone(written(value, measure), 'price') : undefined}>{written(value, measure)}{date ? <small className={styles.of}>{formatInstrumentDate(date)}</small> : null}{anew ? <span className="sr-only">, {RECOUNTED} {sinceWords(anew)}</span> : null}</span>
}

/** The chosen countries, one small chart a measure and country, each measure on one scale. */
function Compared({ rows, measures, years, onRemove }: { rows: readonly CountryRow[]; measures: readonly CountryMeasure[]; years: readonly string[]; onRemove: (key: string) => void }) {
  return (
    <div className={styles.compare} data-count={measures.length} role="group" aria-label={`Compared, ${years.length} years`}>
      <ul className={styles.chosen} aria-label="Compared countries">
        {rows.map(({ key, name }) => <li key={key}>{name}<button type="button" data-remove={key} aria-label={`Remove ${name}`} title={`Remove ${name}`} onClick={() => onRemove(key)} data-analytics-id="country_compare_remove"><X size={14} aria-hidden="true" /></button></li>)}
      </ul>
      {measures.map((measure) => {
        const values = rows.flatMap((row) => row.history[measure.key].filter((value): value is number => value !== null))
        const domain = [Math.min(...values), Math.max(...values)] as const
        return (
          <section key={measure.key}>
            <h3>{measure.head ?? measure.short}</h3>
            {rows.map((row) => (
              <p key={row.key}>
                <span>{row.name}</span>
                <MiniLine values={row.history[measure.key]} domain={domain} cuts={cutsOf(row, measure, years)} ariaLabel={`${row.name}, ${measure.label}, since 2000`} />
                <strong><Figure row={row} measure={measure} /></strong>
              </p>
            ))}
            <RecountNotes lines={rows.map((row) => ({ key: row.key, of: row.name, from: row.recounted?.[measure.key] ?? [] }))} />
          </section>
        )
      })}
    </div>
  )
}
