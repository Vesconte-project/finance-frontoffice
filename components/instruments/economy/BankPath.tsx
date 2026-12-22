'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import ExpectedPath from '@/components/charts/ExpectedPath'
import HeatStrip from '@/components/charts/HeatStrip'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl } from '@/components/instruments/Choice'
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
  const { actual } = data
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="The path ahead" meta="Policy rate, middle of the range">
          <ExpectedPath
            ariaLabel="Policy rate and where it is expected"
            unit={RATE}
            data={{ actual: { ...actual, points: actual.points.filter((point) => point.date >= '2021-01') }, expected: [data.market, data.officials, data.survey], rangeLabels: [data.rangeLabel], earlier: data.lastYear }}
            editionLabel="Market on"
            stepped
            legendBelow
            defaultEdition={data.lastYear[0].key}
          />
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
    <PanelPair wide="first">
      <InstrumentPanel
        title="How pricing moved"
        meta="Rate priced for one meeting, each close"
        actions={<ChoiceControl listed label="Meeting" options={data.meetings.map((item) => ({ key: item.key, label: formatInstrumentDate(item.date) }))} value={key} onChange={setKey} />}
      >
        <dl className={styles.figures}>
          <div><dt>Priced now</dt><dd>{formatInstrumentValue(points[points.length - 1].value, RATE)}</dd></div>
          <div><dt>Since {formatInstrumentDate(points[0].date)}</dt><dd>{formatInstrumentChange(meeting.change)}</dd></div>
        </dl>
        <SeriesChart
          ariaLabel={`Rate priced for ${formatInstrumentDate(meeting.date)}`}
          headline="none"
          unit={RATE}
          fill="none"
          domain={[low, high]}
          series={[{ key: 'priced', label: `Priced for ${formatInstrumentDate(meeting.date)}`, points }, { key: 'rate', label: 'Policy rate', points: rate.map((point) => ({ ...point, date: point.date === rate[0].date ? points[0].date : point.date === rate[rate.length - 1].date ? points[points.length - 1].date : `${point.date}-15` })), draw: 'steps' }]}
        />
      </InstrumentPanel>
      <InstrumentPanel title="Every meeting" meta="Rate priced now">
        <DotRows
          ariaLabel="Rate priced for each meeting"
          unit={RATE}
          rowName="Meeting"
          joined
          legend={[{ look: 'measureDot', label: 'Now' }, { look: 'ring', label: 'A year ago' }]}
          rows={data.meetings.map((item) => ({
            key: item.key, label: formatInstrumentDate(item.date),
            marks: [{ key: 'before', label: 'A year ago', value: item.points[0].value, look: 'ring' }, { key: 'now', label: 'Now', value: item.points[item.points.length - 1].value, look: 'measureDot' }],
          }))}
        />
      </InstrumentPanel>
    </PanelPair>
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
        <InstrumentPanel title="Usual miss" meta="In points, either way">
          <Columns ariaLabel="Usual miss by time ahead" unit={{ kind: 'points' }} series={['Market']} tickLabel="Officials" itemName="Time ahead" height="clamp(14rem, 40vw, 21rem)" items={data.misses} />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}

function Quarters({ data: { outcomes } }: { data: Path }) {
  const [quarter, setQuarter] = useState(outcomes.quarters[3].key)
  return (
    <ResearchChapter
      id="outcomes"
      label="How unsure it is"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={<ChoiceControl listed label="Quarter to" options={outcomes.quarters.map((item) => ({ key: item.key, label: formatInstrumentDate(item.key) }))} value={quarter} onChange={setQuarter} />}
    >
      <PanelPair inside>
        <InstrumentPanel title={formatInstrumentDate(quarter)} meta="Lower end of each rate, today's strong">
          <Columns ariaLabel={`Chance of each rate, ${formatInstrumentDate(quarter)}`} unit={CHANCE} series={['Chance']} itemName="Rate" height="clamp(15rem, 40vw, 24rem)" items={outcomes.byQuarter[quarter]} />
        </InstrumentPanel>
        <InstrumentPanel title="Quarter by quarter" meta="Chance of each rate">
          <HeatStrip ariaLabel="Chance of each rate by quarter" columns={outcomes.quarters} rows={outcomes.rows} scale={{ kind: 'amount', unit: CHANCE, min: 0, max: 45 }} valueLabel="Chance" />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}
