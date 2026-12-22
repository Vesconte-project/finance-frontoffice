'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import Histogram from '@/components/charts/Histogram'
import SeriesChart from '@/components/charts/SeriesChart'
import SharedPlot from '@/components/charts/SharedPlot'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import FilterChip from '@/components/ui/FilterChip'
import { useViewValue } from '@/hooks/useViewValue'
import type { CreditOverview as Data } from '@/lib/instruments/bonds'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'
import styles from './Bonds.module.css'

const POINTS: InstrumentUnit = { kind: 'points' }
const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const EXTRA = 'var(--accent)'
const RISK = 'color-mix(in oklch, var(--accent) 55%, var(--up))'

/** The overview of corporate bonds: what lending to companies pays above the government, and whether that is much. */
export default function CreditOverview({ data, gradeView }: { data: Data; gradeView: ViewChoice }) {
  const grade = useViewValue(gradeView)
  const own = data.spreads[grade], other = Object.values(data.spreads).find((item) => item.key !== grade)!
  const [both, setBoth] = useState(true)
  const [shares, setShares] = useState(false)
  const [range, setRange] = useState('All')
  const [then, setThen] = useState(data.earned[1].key)
  const [first, setFirst] = useState('1973')
  const history = data.history[grade][first]
  const now = data.earned[0], past = data.earned.find((item) => item.key === then)!
  const latest = own.series.points[own.series.points.length - 1].value

  return (
    <InstrumentPage
      facts={data.facts}
      lead={(
        <InstrumentPanel title="Spread" meta="Points above government">
          <SharedPlot>
            <SeriesChart
              key={`${grade}-${both}`} ariaLabel="Yield of corporate bonds above government bonds" headline="level" unit={POINTS} series={both ? [own.series, other.series] : [own.series]} ranges={shares ? own.besideShares : own.ranges}
              range={range} onRangeChange={setRange} reference={{ value: own.middle, label: `${own.label}, middle since 1973` }} spans={data.recessions} fill="none"
            />
            {shares ? <SeriesChart key={range} ariaLabel="Price of a fund of large US shares" headline="return" unit={{ kind: 'money', currency: 'USD' }} series={[data.shares]} ranges={data.sharesRanges.filter((item) => item.key === range)} spans={data.recessions} height="11rem" /> : null}
          </SharedPlot>
          <ChoiceRow>
            <FilterChip label={other.label} active={both} onClick={() => setBoth((shown) => !shown)} analyticsId="credit_both" />
            <FilterChip label="US shares" active={shares} onClick={() => setShares((shown) => !shown)} analyticsId="credit_shares" />
          </ChoiceRow>
        </InstrumentPanel>
      )}
      rail={<ConnectedTo connections={data.connections} miniPeriod="12 months" />}
    >
      <ResearchChapter id="earned" label="How much is that" measure={EXTRA}>
        <PanelPair inside>
          <InstrumentPanel title="What a holder earns" meta="Yield, percent a year">
            <ChoiceRow><ChoiceControl analyticsId="credit_then" label="Compared with" listed value={then} onChange={setThen} options={data.earned.slice(1)} /></ChoiceRow>
            <Columns
              ariaLabel="Yield of new corporate bonds in two parts" unit={YIELD} series={['Government yield', 'Spread']} written="totals" itemName="Bonds" height="17rem"
              items={data.earned[0].parts.flatMap((part, index) => [now, past].map((item, order) => ({
                key: `${part.grade}-${item.key}`, label: order === 0 ? (index === 0 ? 'Inv. grade' : 'High yield') : 'Then', name: `${part.grade}, ${formatInstrumentDate(item.date)}`, values: [item.parts[index].government, item.parts[index].spread],
              })))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Every month's spread" meta={`${own.label}, points`} measure={RISK}>
            <ChoiceRow><ChoiceControl analyticsId="credit_since" label="Since" value={first} onChange={setFirst} options={['1973', '1990', '2010'].map((key) => ({ key, label: `Since ${key}` }))} /></ChoiceRow>
            <p className={styles.stat}><strong>{history.lower}%</strong> of {history.months} months paid less than today</p>
            <Histogram ariaLabel={`Months since ${first} by ${own.label.toLowerCase()} spread`} axisLabel="Points above government" counted="months" unit={POINTS} bins={history.bins} marker={{ value: latest, label: `Today, ${formatInstrumentValue(latest, POINTS, true)}` }} side="below" height="14.5rem" />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="mood" label="Risk or mood" measure={RISK}>
        <PanelPair inside wide="first">
          <InstrumentPanel title="Spread and default risk" meta="All companies, points" note="Explained part: a model of defaults, by month.">
            <SeriesChart ariaLabel="Spread paid, and the part default risk explains" headline="level" unit={POINTS} series={[data.mood.total, data.mood.explained]} ranges={data.mood.ranges} defaultRange="All" area={{ label: 'The rest', between: ['total', 'explained'] }} />
          </InstrumentPanel>
          <InstrumentPanel title="Market strain" meta="0 calm, 1 distress" measure={EXTRA}>
            <SeriesChart ariaLabel="Strain in trading corporate bonds" headline="level" unit={{ kind: 'index', decimals: 2 }} series={data.strain.series} ranges={data.strain.ranges} defaultRange="All" domain={[0, 1]} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>
    </InstrumentPage>
  )
}
