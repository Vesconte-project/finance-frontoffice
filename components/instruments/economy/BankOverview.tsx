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
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import type { BankOverview as Overview } from '@/lib/instruments/economy'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { InstrumentFact, InstrumentUnit } from '@/lib/instruments/view'

const RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
const CHANCE: InstrumentUnit = { kind: 'percent', decimals: 0 }
const MOVES = { kind: 'states', states: [{ key: 'raise', label: 'Raised', mark: 'up' }, { key: 'hold', label: 'Held', mark: 'flat' }, { key: 'cut', label: 'Cut', mark: 'down' }] } as const

/** Where the rate is, what the next meeting may do, who moves with it and how past turns went. */
export default function BankOverview({ data, facts, rail }: { data: Overview; facts: readonly InstrumentFact[]; rail: ReactNode }) {
  return (
    <InstrumentPage facts={facts} lead={<Rate data={data} />} rail={rail}>
      <PanelPair wide="last">
        <Meeting data={data} />
        <Banks data={data} />
      </PanelPair>
      <Turns data={data} />
    </InstrumentPage>
  )
}

function Rate({ data }: { data: Overview }) {
  const [beside, setBeside] = useState('none')
  const [form, setForm] = useState<'rate' | 'real'>('rate')
  const other = data.others[beside]
  const series = form === 'real' ? [data.real] : [data.rate, data.inflation, ...(other ? [other] : [])]
  return (
    <InstrumentPanel title={form === 'rate' ? 'Policy rate' : 'Policy rate after inflation'} meta={form === 'rate' ? 'Target range since 2008' : 'Policy rate less inflation'}>
      <SeriesChart
        key={form}
        ariaLabel={form === 'rate' ? 'Policy rate and inflation' : 'Policy rate after inflation'} headline="level"
        unit={RATE}
        series={series}
        fill={form === 'real' ? 'zero' : 'none'}
        ranges={data.ranges[form].map((range) => ({ key: range.key, from: range.from, changes: series.flatMap((line) => (range.changes[line.key] ? [{ ...range.changes[line.key], series: line.key }] : [])) }))}
        defaultRange="All"
        reference={form === 'rate' ? data.target : undefined}
      />
      <ChoiceRow>
        <ChoiceControl label="Form" options={[{ key: 'rate', label: 'As set' }, { key: 'real', label: 'After inflation' }]} value={form} onChange={setForm} />
        {form === 'rate' ? <ChoiceControl listed label="Compare" options={[{ key: 'none', label: 'None' }, ...Object.entries(data.others).map(([key, line]) => ({ key, label: line.label }))]} value={beside} onChange={setBeside} /> : null}
      </ChoiceRow>
    </InstrumentPanel>
  )
}

function Meeting({ data: { meeting } }: { data: Overview }) {
  const likely = meeting.outcomes.reduce((best, item) => (item.now > best.now ? item : best))
  return (
    <InstrumentPanel title="Next meeting" meta={formatInstrumentDate(meeting.date)}>
      <Columns
        ariaLabel={`Chance of each rate on ${formatInstrumentDate(meeting.date)}`}
        unit={CHANCE}
        series={[`Chance, ${formatInstrumentDate(meeting.asOf)}`]}
        tickLabel={formatInstrumentDate(meeting.before)}
        itemName="Rate"
        height="clamp(15rem, 40vw, 25rem)"
        fills
        items={meeting.outcomes.map((item) => ({ key: item.key, label: `${item.move} ${item.label}`, values: [item.now], tick: item.before, quiet: item !== likely }))}
      />
    </InstrumentPanel>
  )
}

function Banks({ data }: { data: Overview }) {
  const [region, setRegion] = useState('All')
  const regions = ['All', ...new Set(data.banks.map((bank) => bank.region))]
  return (
    <InstrumentPanel
      title="Rate moves by bank"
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
      label="Rate cycles"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={(
        <>
          <ChoiceControl listed label="Cycle" options={[...rate].reverse().map((line) => ({ key: line.key, label: line.label }))} value={lit!} onChange={setChosen} />
          <ChoiceControl label="Turn" options={[{ key: 'cuts', label: 'Cuts' }, { key: 'rises', label: 'Rises' }]} value={turn} onChange={setTurn} />
        </>
      )}
    >
      <PanelPair inside>
        <InstrumentPanel title="Policy rate" meta={`Points since the month before the first ${what}`}>
          <OverlayChart ariaLabel={`Policy rate after the first ${what}`} unit={{ kind: 'points' }} stepName="month" startLabel={`first ${what}`} lines={rate} chosen={lit} onChoose={setChosen} />
        </InstrumentPanel>
        <InstrumentPanel title="World shares" meta={`Change since the month of the first ${what}`}>
          <OverlayChart ariaLabel={`World shares after the first ${what}`} unit={{ kind: 'percent' }} stepName="month" startLabel={`first ${what}`} lines={shares} chosen={lit} onChoose={setChosen} />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}
