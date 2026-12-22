'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import Histogram from '@/components/charts/Histogram'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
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
  const study = data.studies[grade], [own] = study.series
  const [then, setThen] = useState(data.earned[1].key)
  const [first, setFirst] = useState('1973')
  const history = data.history[grade][first]
  const now = data.earned[0], past = data.earned.find((item) => item.key === then)!
  const latest = own.points[own.points.length - 1].value

  return (
    <InstrumentPage lead={<InstrumentHero key={grade} label="Extra yield" view={study} context="over government bonds" defaultRange="10Y" />}>
      <ResearchChapter id="earned" label="Extra yield history" measure={EXTRA}>
        <PanelPair inside>
          <InstrumentPanel title="Yield breakdown" meta="Yield, percent a year">
            <ChoiceRow><ChoiceControl analyticsId="credit_then" label="Compare" listed value={then} onChange={setThen} options={data.earned.slice(1)} /></ChoiceRow>
            <Columns
              ariaLabel="Yield of new corporate bonds in two parts" unit={YIELD} series={['Government yield', 'Extra yield']} written="totals" itemName="Bonds" height="17rem" fills
              items={data.earned[0].parts.flatMap((part, index) => [now, past].map((item, order) => ({
                key: `${part.grade}-${item.key}`, label: order === 0 ? part.grade.split(' ')[0] : 'Then', name: `${part.grade}, ${formatInstrumentDate(item.date)}`, values: [item.parts[index].government, item.parts[index].spread],
              })))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="Months by extra yield" meta={own.label} measure={RISK}>
            <ChoiceRow><ChoiceControl analyticsId="credit_since" label="Start" value={first} onChange={setFirst} options={['1973', '1990', '2010'].map((key) => ({ key, label: `Since ${key}` }))} /></ChoiceRow>
            <p className={styles.stat}><strong>{history.lower}%</strong> of {history.months} months paid less than today</p>
            <Histogram ariaLabel={`Months since ${first} by extra yield of ${own.label.toLowerCase()}`} axisLabel="Extra yield, points" counted="months" unit={POINTS} bins={history.bins} marker={{ value: latest, label: `Today, ${formatInstrumentValue(latest, POINTS, true)}` }} side="below" height="14.5rem" />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <Related label="Related credit markets" name="US companies" said="US corporate bonds" line={data.lastYear[grade]} connections={data.connections[grade]} />
    </InstrumentPage>
  )
}
