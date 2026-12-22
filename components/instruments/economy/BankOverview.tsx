'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import HeatStrip from '@/components/charts/HeatStrip'
import OverlayChart from '@/components/charts/OverlayChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import type { BankOverview as Overview } from '@/lib/instruments/economy'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { Connection, InstrumentUnit } from '@/lib/instruments/view'

const CHANCE: InstrumentUnit = { kind: 'percent', decimals: 0 }
const MOVES = { kind: 'states', states: [{ key: 'raise', label: 'Raised', mark: 'up' }, { key: 'hold', label: 'Held', mark: 'flat' }, { key: 'cut', label: 'Cut', mark: 'down' }] } as const

/** Where the rate is, what the next meeting may do, who moves with it and how past turns went. */
export default function BankOverview({ data, connections }: { data: Overview; /** Other central banks. */ connections: readonly Connection[] }) {
  return (
    <InstrumentPage lead={<InstrumentHero label="Policy rate" view={data.study} context="middle of the target" defaultRange="10Y" />}>
      <ResearchChapter id="decisions" label="Rate decisions">
        <PanelPair inside wide="last">
          <Meeting data={data} />
          <Banks data={data} />
        </PanelPair>
      </ResearchChapter>
      <Turns data={data} />
      <Related label="Related central banks" name="Federal Reserve" said="the Fed" line={data.lastYear} connections={connections} />
    </InstrumentPage>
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
