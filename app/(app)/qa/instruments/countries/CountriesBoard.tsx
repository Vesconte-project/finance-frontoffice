'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import ScatterPath from '@/components/charts/ScatterPath'
import ViewControls from '@/components/charts/ViewControls'
import CountryMap from '@/components/instruments/country/CountryMap'
import CountryTable from '@/components/instruments/country/CountryTable'
import styles from '@/components/instruments/country/Country.module.css'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { FUNDAMENTALS_MEASURES as COLOURS } from '@/components/stocks/fundamentals/measures'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import Select from '@/components/ui/Select'
import type { CountryMeasure } from '@/lib/instruments/country'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { COUNTRY_CURRENCIES, countriesView } from '@/lib/qa/instruments/countries'
import { OWN_MARKETS } from '@/lib/qa/instruments/country'

const NAMED = ['united-states', 'china', 'japan', 'india', 'turkey', 'argentina', 'portugal', 'brazil', 'switzerland']

/** The Countries page on made-up data: every market at once, any two measures, one table. */
export default function CountriesBoard() {
  const asked = useSearchParams()?.get('currency') ?? 'USD'
  const currency = (COUNTRY_CURRENCIES as readonly string[]).includes(asked) ? asked : 'USD'
  const view = countriesView(currency, OWN_MARKETS)
  const [x, setX] = useState('priced')
  const [y, setY] = useState('growth')
  const [region, setRegion] = useState('All')
  const [picked, setPicked] = useState('')
  const by = (key: string) => view.measures.find((measure) => measure.key === key)!
  const axis = (measure: CountryMeasure) => ({ label: measure.label, unit: measure.unit, middle: { value: view.middles[measure.key], label: `Middle ${formatInstrumentValue(view.middles[measure.key], measure.unit)}` } })
  const [across, up] = [by(x), by(y)]
  const inRegion = view.rows.filter((row) => region === 'All' || row.region === region)
  const items = inRegion.map((row) => ({
    key: row.key, name: row.name, href: row.href, x: row.values[x], y: row.values[y], missing: row.missing, standsOut: NAMED.includes(row.key),
    // Five years back, one step a year.
    trail: view.years.slice(-6, -1).flatMap((date, index) => {
      const at = view.years.length - 6 + index, from = row.history[x][at], to = row.history[y][at]
      return from === null || to === null ? [] : [{ date: date.slice(0, 4), x: from, y: to }]
    }),
  }))
  const pick = (label: string, value: string, other: string, onChange: (key: string) => void) => (
    <label className={styles.pick}>
      {label}
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        {view.measures.filter((measure) => measure.key !== other).map((measure) => <option key={measure.key} value={measure.key}>{measure.short}</option>)}
      </Select>
    </label>
  )
  return (
    <>
      <header className={styles.top}>
        <h1>Countries</h1>
        <ViewControls views={[{ param: 'currency', own: 'USD', codes: COUNTRY_CURRENCIES }]} />
      </header>
      <InstrumentPage lead={<CountryMap view={view} currency={currency} />}>
        <ResearchChapter
          id="two-measures"
          label="Any two measures"
          measure={COLOURS.revenue}
          actions={(
            <div className={styles.controls}>
              {pick('Across', x, y, setX)}
              {pick('Up', y, x, setY)}
              <label className={styles.pick}>
                Region
                <Select value={region} onChange={(event) => { setRegion(event.target.value); setPicked('') }}>
                  {['All', ...view.regions].map((name) => <option key={name}>{name}</option>)}
                </Select>
              </label>
              <label className={styles.pick}>
                Path
                <Select value={picked} onChange={(event) => setPicked(event.target.value)}>
                  <option value="">None</option>
                  {[...inRegion].sort((a, b) => a.name.localeCompare(b.name)).map((row) => <option key={row.key} value={row.key}>{row.name}</option>)}
                </Select>
              </label>
            </div>
          )}
        >
          <InstrumentPanel>
            <ScatterPath ariaLabel={`${up.label} and ${across.label} by country`} itemName="Country" x={axis(across)} y={axis(up)} items={items} chosen={picked || null} />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="table" label="Every country" measure={COLOURS.revenue}>
          <CountryTable view={view} />
        </ResearchChapter>
      </InstrumentPage>
    </>
  )
}
