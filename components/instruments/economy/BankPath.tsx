'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import ExpectedPath from '@/components/charts/ExpectedPath'
import HeatStrip from '@/components/charts/HeatStrip'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import type { BankPath as Path } from '@/lib/instruments/economy'
import { formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'

const RATE: InstrumentUnit = { kind: 'percent', decimals: 2 }
const CHANCE: InstrumentUnit = { kind: 'percent', decimals: 0 }

/** Where the market, the officials and economists put the rate, and how close such paths came. */
export default function BankPath({ data }: { data: Path }) {
  const [before, setBefore] = useState<'now' | 'earlier'>('now')
  const { actual } = data
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="The path ahead" meta="Policy rate, middle of the range">
          <ExpectedPath
            ariaLabel="Policy rate and where it is expected"
            unit={RATE}
            data={{ actual: { ...actual, points: actual.points.filter((point) => point.date >= '2021-01') }, expected: [data.market, data.officials, data.survey], rangeLabels: [data.rangeLabel], earlier: before === 'earlier' ? data.lastYear : undefined }}
            editionLabel="Market on"
            stepped
            legendBelow
            eachNamed={false}
            defaultEdition={data.lastYear[0].key}
          />
          <ChoiceRow><ChoiceControl label="Market paths" options={[{ key: 'now', label: 'Latest path' }, { key: 'earlier', label: 'With earlier' }]} value={before} onChange={setBefore} /></ChoiceRow>
        </InstrumentPanel>
      )}
    >
      <Meetings data={data} />
      <Past data={data} />
      <Quarters data={data} />
    </InstrumentPage>
  )
}

function Meetings({ data }: { data: Path }) {
  const [key, setKey] = useState(data.meetings[data.meetings.length - 1].key)
  const meeting = data.meetings.find((item) => item.key === key)!
  const { points } = meeting
  const low = Math.min(...data.meetings.flatMap((item) => item.points.map((point) => point.value))), high = Math.max(...data.meetings.flatMap((item) => item.points.map((point) => point.value)))
  const rate = data.actual.points.filter((point) => point.date >= points[0].date.slice(0, 7))
  return (
    <InstrumentPanel
      title="How expectations changed"
      meta="Rate the market expects after one meeting, each close"
      actions={<ChoiceControl listed label="Meeting" options={data.meetings.map((item) => ({ key: item.key, label: formatInstrumentDate(item.date) }))} value={key} onChange={setKey} />}
    >
      <dl className={styles.figures}>
        <div><dt>Market expects now</dt><dd>{formatInstrumentValue(points[points.length - 1].value, RATE)}</dd></div>
        <div><dt>Change since {formatInstrumentDate(points[0].date)}</dt><dd>{formatInstrumentChange(meeting.change)}</dd></div>
      </dl>
      <SeriesChart
        ariaLabel={`Rate expected after ${formatInstrumentDate(meeting.date)}`}
        headline="none"
        unit={RATE}
        fill="none"
        domain={[low, high]}
        series={[{ key: 'priced', label: `Expected after ${formatInstrumentDate(meeting.date)}`, points }, { key: 'rate', label: 'Policy rate', points: rate.map((point) => ({ ...point, date: point.date === rate[0].date ? points[0].date : point.date === rate[rate.length - 1].date ? points[points.length - 1].date : `${point.date}-15` })), draw: 'steps' }]}
      />
    </InstrumentPanel>
  )
}

function Past({ data }: { data: Path }) {
  const [source, setSource] = useState(data.past[0].key)
  const shown = data.past.find((item) => item.key === source)!
  return (
    <ResearchChapter
      id="past"
      label="Were past paths right?"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={<ChoiceControl label="Source" options={data.past.map((item) => ({ key: item.key, label: item.label }))} value={source} onChange={setSource} />}
    >
      <PanelPair wide="first" inside>
        <InstrumentPanel title="Paths and what followed" meta={`${shown.editions.length} paths`}>
          <ExpectedPath
            key={source}
            ariaLabel={`Past paths, ${shown.label}`}
            unit={RATE}
            data={{ actual: { ...data.actual, points: data.actual.points.filter((point) => point.date >= '2014-06') }, expected: [], earlier: shown.editions }}
            editionLabel="Path of"
            defaultEdition={shown.editions.find((item) => item.asOf.startsWith('2021-12'))?.key}
          />
        </InstrumentPanel>
        <InstrumentPanel title="Average error" meta="In points, too high or too low">
          <Columns ariaLabel="Average error by time ahead" unit={{ kind: 'points' }} layout="grouped" written="each" fills series={['Market', 'Fed officials']} itemName="Time ahead" height="clamp(14rem, 40vw, 21rem)" items={data.misses} />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}

function Quarters({ data: { outcomes } }: { data: Path }) {
  return (
    <ResearchChapter id="outcomes" label="Chance of each rate" measure={FUNDAMENTALS_MEASURES.dividends}>
      <InstrumentPanel title="Quarter by quarter" meta="Darker is likelier">
        <HeatStrip ariaLabel="Chance of each rate by quarter" columns={outcomes.quarters} rows={outcomes.rows} scale={{ kind: 'amount', unit: CHANCE, min: 0, max: 45 }} valueLabel="Chance" endLabel="Today" />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
