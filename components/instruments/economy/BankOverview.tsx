'use client'

import { useState, type ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import HeatStrip from '@/components/charts/HeatStrip'
import OverlayChart from '@/components/charts/OverlayChart'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useViewValue } from '@/hooks/useViewValue'
import type { BankOverview as Overview } from '@/lib/instruments/economy'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentFact, InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'

const RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
const CHANCE: InstrumentUnit = { kind: 'percent', decimals: 0 }
const MOVES = { kind: 'states', states: [{ key: 'raise', label: 'Raised', mark: 'up' }, { key: 'hold', label: 'Held', mark: 'flat' }, { key: 'cut', label: 'Cut', mark: 'down' }] } as const

/** Where the rate is, what the next meeting may do, who moves with it and how past turns went. */
export default function BankOverview({ data, facts, besideChoice, rail }: { data: Overview; facts: readonly InstrumentFact[]; besideChoice: ViewChoice; rail: ReactNode }) {
  return (
    <InstrumentPage facts={facts} lead={<Rate data={data} beside={useViewValue(besideChoice)} />} rail={rail}>
      <PanelPair wide="last">
        <Meeting data={data} />
        <Banks data={data} />
      </PanelPair>
      <Turns data={data} />
    </InstrumentPage>
  )
}

function Rate({ data, beside }: { data: Overview; beside: string }) {
  const [form, setForm] = useState<'rate' | 'real'>('rate')
  const other = data.others[beside]
  const series = form === 'real' ? [data.real] : [data.rate, data.inflation, ...(other ? [other] : [])]
  return (
    <InstrumentPanel title={form === 'rate' ? 'Policy rate' : 'After inflation'} meta={form === 'rate' ? 'Target range since 2008' : 'Policy rate less inflation'}>
      <SeriesChart
        key={form}
        ariaLabel={form === 'rate' ? 'Policy rate and inflation' : 'Policy rate after inflation'} headline="level"
        unit={RATE}
        series={series}
        fill={form === 'real' ? 'zero' : 'none'}
        ranges={data.ranges[form].map((range) => ({ key: range.key, from: range.from, changes: series.flatMap((line) => (range.changes[line.key] ? [{ ...range.changes[line.key], series: line.key }] : [])) }))}
        defaultRange="All"
        rangesBelow
        reference={form === 'rate' ? data.target : undefined}
      />
      <ChoiceRow>
        <ChoiceControl label="Form" options={[{ key: 'rate', label: 'As set' }, { key: 'real', label: 'After inflation' }]} value={form} onChange={setForm} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}

function Meeting({ data: { meeting } }: { data: Overview }) {
  const likely = meeting.outcomes.reduce((best, item) => (item.now > best.now ? item : best))
  return (
    <InstrumentPanel title="Next meeting" meta={formatInstrumentDate(meeting.date)}>
      <dl className={styles.figures}>
        {meeting.outcomes.map((item) => <div key={item.key}><dt>{item.move}</dt><dd>{formatInstrumentValue(item.now, CHANCE)}</dd></div>)}
      </dl>
      <Columns
        ariaLabel={`Chance of each rate on ${formatInstrumentDate(meeting.date)}`}
        unit={CHANCE}
        series={[`Chance, ${formatInstrumentDate(meeting.asOf)}`]}
        tickLabel={formatInstrumentDate(meeting.before)}
        itemName="Rate"
        height="clamp(15rem, 40vw, 25rem)"
        written="never"
        items={meeting.outcomes.map((item) => ({ key: item.key, label: item.label, values: [item.now], tick: item.before, quiet: item !== likely }))}
      />
    </InstrumentPanel>
  )
}

function Banks({ data }: { data: Overview }) {
  const [region, setRegion] = useState('All')
  const regions = ['All', ...new Set(data.banks.map((bank) => bank.region))]
  return (
    <InstrumentPanel
      title="Bank by bank"
      meta="Larger moves stronger"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={<ChoiceControl listed label="Region" options={regions.map((value) => ({ key: value, label: value }))} value={region} onChange={setRegion} />}
    >
      <HeatStrip ariaLabel="Rate moves by bank" columns={data.months} rows={data.banks.filter((bank) => region === 'All' || bank.region === region)} scale={MOVES} endLabel="Rate now" />
    </InstrumentPanel>
  )
}

/** The rate and shares over the same months, counted from each first cut or rise. */
function Turns({ data }: { data: Overview }) {
  const [turn, setTurn] = useState<'cuts' | 'rises'>('cuts')
  const [chosen, setChosen] = useState<string | null>(null)
  const { rate, shares } = data.cycles[turn]
  const lit = rate.some((line) => line.key === chosen) ? chosen : rate[rate.length - 1].key
  const what = turn === 'cuts' ? 'cut' : 'rise'
  return (
    <ResearchChapter
      id="turns"
      label={`After the first ${what}`}
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={(
        <>
          <ChoiceControl listed label="Cycle" options={[...rate].reverse().map((line) => ({ key: line.key, label: line.label }))} value={lit!} onChange={setChosen} />
          <ChoiceControl label="Turn" options={[{ key: 'cuts', label: 'Cuts' }, { key: 'rises', label: 'Rises' }]} value={turn} onChange={setTurn} />
        </>
      )}
    >
      <PanelPair inside>
        <InstrumentPanel title="Policy rate" meta="Change in points">
          <OverlayChart ariaLabel={`Policy rate after the first ${what}`} unit={{ kind: 'points' }} stepName="month" startLabel={`first ${what}`} lines={rate} chosen={lit} onChoose={setChosen} />
        </InstrumentPanel>
        <InstrumentPanel title="World shares" meta="Change in percent">
          <OverlayChart ariaLabel={`World shares after the first ${what}`} unit={{ kind: 'percent' }} stepName="month" startLabel={`first ${what}`} lines={shares} chosen={lit} onChoose={setChosen} />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}
