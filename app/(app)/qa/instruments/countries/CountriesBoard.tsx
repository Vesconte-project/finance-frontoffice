'use client'

import { useState } from 'react'
import ScatterPath from '@/components/charts/ScatterPath'
import ViewControls from '@/components/charts/ViewControls'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import CountryMap from '@/components/instruments/country/CountryMap'
import CountryTable from '@/components/instruments/country/CountryTable'
import styles from '@/components/instruments/country/Country.module.css'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { FUNDAMENTALS_MEASURES as COLOURS } from '@/components/stocks/fundamentals/measures'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { everyOption } from '@/lib/choice'
import { useReaderCurrency } from '@/hooks/useViewValue'
import type { CountryMeasure } from '@/lib/instruments/country'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { COUNTRY_CURRENCIES, countriesView } from '@/lib/qa/instruments/countries'
import { dollarYears, OWN_MARKETS } from '@/lib/qa/instruments/country'

const NAMED = ['united-states', 'china', 'japan', 'india', 'turkey', 'argentina', 'portugal', 'brazil', 'switzerland']

/** The Countries page on made-up data: every market at once, any two measures, one table. */
export default function CountriesBoard() {
  const currency = useReaderCurrency('USD', COUNTRY_CURRENCIES)
  const view = countriesView(currency, OWN_MARKETS, dollarYears(currency))
  const [x, setX] = useState('priced')
  const [y, setY] = useState('growth')
  const [region, setRegion] = useState('All')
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
  const measuresBut = (other: string) => view.measures.filter((measure) => measure.key !== other).map((measure) => ({ key: measure.key, label: measure.short }))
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
            <ChoiceRow>
              <ChoiceControl listed label="Across" options={measuresBut(y)} value={x} onChange={setX} />
              <ChoiceControl listed label="Up" options={measuresBut(x)} value={y} onChange={setY} />
              <ChoiceControl listed label="Region" options={everyOption(view.regions)} value={region} onChange={setRegion} />
            </ChoiceRow>
          )}
        >
          <InstrumentPanel>
            <ScatterPath ariaLabel={`${up.label} and ${across.label} by country`} itemName="Country" x={axis(across)} y={axis(up)} items={items} />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="table" label="Every country" measure={COLOURS.revenue}>
          <CountryTable view={view} />
        </ResearchChapter>
      </InstrumentPage>
    </>
  )
}
