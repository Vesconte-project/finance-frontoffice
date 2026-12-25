'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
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
import { BankMoves, CycleChoice, RateCycles, useCycle, type Cycles } from './BankBlocks'

const CHANCE: InstrumentUnit = { kind: 'percent', decimals: 0 }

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
    <BankMoves
      months={data.months}
      banks={data.banks.filter((bank) => region === 'All' || bank.region === region)}
      actions={<ChoiceControl listed label="Region" options={regions.map((value) => ({ key: value, label: value }))} value={region} onChange={setRegion} />}
    />
  )
}

/** The rate and shares over the same months, counted from each first cut or rise. */
function Turns({ data: { cycles: { cuts, rises } } }: { data: Overview }) {
  const cycles: Cycles = { lines: { cuts: cuts.rate, rises: rises.rate }, opens: 'cuts' }, { turn, lit, setLit, what } = useCycle(cycles)
  return (
    <ResearchChapter id="turns" label="Rate cycles" measure={FUNDAMENTALS_MEASURES.revenue} actions={<CycleChoice cycles={cycles} />}>
      <PanelPair inside>
        <RateCycles cycles={cycles} />
        <InstrumentPanel title="World shares" meta={`Change since the month of the first ${what}`}>
          <OverlayChart ariaLabel={`World shares after the first ${what}`} unit={{ kind: 'percent' }} stepName="month" startLabel={`first ${what}`} lines={{ cuts, rises }[turn].shares} chosen={lit} onChoose={(key) => { if (key) setLit(key) }} />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}
