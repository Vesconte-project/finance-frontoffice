'use client'

import { useState } from 'react'
import RegionMap from '@/components/charts/RegionMap'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import PanelPair from '@/components/instruments/PanelPair'
import RankedBars from '@/components/instruments/RankedBars'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { CountryMeasure, RegionsView } from '@/lib/instruments/regions'
import styles from './Regions.module.css'

/**
 * The one place for what a country has by region. The kind of figure is chosen beside the title and its measure over the
 * map; the map, the list and the line under them follow both, and the chosen region stays from one to the next.
 */
export function Regions({ view: { regions, whole, groups, shapes } }: { view: RegionsView }) {
  const [groupKey, setGroup] = useState(groups[0].key), group = groups.find(({ key }) => key === groupKey) ?? groups[0]
  const [measureKey, setMeasure] = useState(''), measure = group.measures.find(({ key }) => key === measureKey) ?? group.measures[0]
  const [chosen, setChosen] = useState(regions[0].key), region = regions.find(({ key }) => key === chosen) ?? regions[0]
  const last = (key: string) => measure.points[key]?.at(-1) ?? null, of = last('whole')
  const rows = regions.map(({ key, name }) => ({ key, name, value: last(key)?.value ?? null })), sorted = [...rows].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
  const line = (key: string, label: string) => ({ key, label, points: measure.points[key], ...(measure.breaks ? { breaks: measure.breaks } : {}) })
  return (
    <ResearchChapter id="regions" label="Regions" actions={<ChoiceControl label="Figures" value={group.key} onChange={setGroup} options={groups} />}>
      <div className={styles.regions}>
        <ChoiceRow><ChoiceControl label="Measure" value={measure.key} onChange={setMeasure} options={group.measures} listed={false} /></ChoiceRow>
        <PanelPair inside>
          <InstrumentPanel note={shapes.credit}>
            <RegionMap shapes={shapes} regions={rows} unit={measure.unit} signed={measure.signed} valueLabel={measure.label} selected={region.key} onSelect={setChosen} />
          </InstrumentPanel>
          <InstrumentPanel title={measure.label} meta={`${measure.counts}, ${formatInstrumentDate(of!.date)}`}>
            <RankedBars ariaLabel={`${measure.label} by region`} unit={measure.unit} rows={sorted} signed={measure.signed && 'neutral'} selected={region.key} onSelect={setChosen} reference={{ value: of!.value, label: whole }} wide={10} />
          </InstrumentPanel>
        </PanelPair>
        <InstrumentPanel title={region.name} meta={`${measure.label} · ${measure.counts}`} note={<>{measure.note ? <span className={styles.foot}>{measure.note}</span> : null}<SourceWords sources={measure.sources} /></>}>
          <SeriesChart key={measure.key} ariaLabel={`${measure.label}, ${region.name}`} unit={measure.unit} headline="level" fill="none" gaps={measure.gaps} series={[line(region.key, region.name), line('whole', whole)]} />
        </InstrumentPanel>
      </div>
    </ResearchChapter>
  )
}

/** The country against others, one measure at a time; every bar is held against the line of the page's own country. */
export function OtherCountries({ name, measures }: { name: string; measures: readonly CountryMeasure[] }) {
  // Names too long to stand side by side on a phone fold into a list.
  const long = measures.reduce((sum, { label }) => sum + label.length, 0) > 48
  const [key, setKey] = useState(measures[0].key), measure = measures.find((one) => one.key === key) ?? measures[0]
  return (
    <ResearchChapter id="others" label="Other countries" actions={<ChoiceControl label="Measure" value={measure.key} onChange={setKey} options={measures} listed={long} />}>
      <InstrumentPanel meta={measure.counts} note={<><span className={styles.foot}>{measure.note}</span><SourceWords sources={measure.sources} /></>}>
        <RankedBars key={measure.key} ariaLabel={`${measure.label} by country`} unit={measure.unit} rows={measure.rows} signed={measure.signed && 'neutral'} reference={{ value: measure.own, label: name }} flows wide={16} />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
