'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import CurveChart from '@/components/charts/CurveChart'
import CurveField from '@/components/charts/CurveField'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { YieldsCurve as Data } from '@/lib/instruments/bonds'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import TermTable from './TermTable'
import styles from './Bonds.module.css'

const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const POINTS: InstrumentUnit = { kind: 'points' }
const RATE = 'var(--accent)'
const TIME = 'color-mix(in oklch, var(--accent) 55%, var(--up))'
const MINOR = ['3m', '6m', '1y', '3y']
const SIZES = ['0.5', '1', '2']

/** The curve: its shape today and before, how much an owner can take, and the rates it already holds. */
export default function YieldsCurve({ data }: { data: Data }) {
  const [kindKey, setKind] = useState(data.kinds[0].key)
  const kind = data.kinds.find((item) => item.key === kindKey)!
  const today = kind.history[kind.history.length - 1].date
  const [date, setDate] = useState(today)
  const [fieldDate, setFieldDate] = useState(data.field.opens)
  const [pastKey, setPast] = useState(data.kinds[0].past[1].key)
  const [measureKey, setMeasure] = useState(data.field.measures[0].key)
  const [held, setHeld] = useState('1')
  const [size, setSize] = useState('1')
  const [forwardPast, setForwardPast] = useState(data.forwards.past[1].key)
  // Bonds that follow prices are younger: before them the curve stands at its first date.
  const shown = kind.history.reduce((found, item) => (item.date <= date ? item.date : found), kind.history[0].date)
  const last = { key: 'now', label: 'Last close', ...kind.history[kind.history.length - 1] }
  const past = kind.past.find((item) => item.key === pastKey)!
  const measure = data.field.measures.find((item) => item.key === measureKey)!
  const compared = data.forwards.past.find((item) => item.key === forwardPast)!
  const pressed = data.field.curves.find((item) => item.date === fieldDate)!, close = data.field.curves[data.field.curves.length - 1]
  const nominal = data.kinds[0]
  const steepest = nominal.past.map(({ key, label }) => ({ key, label }))

  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Yield curve" meta="Percent a year, by years to repayment">
          <CurveChart
            ariaLabel="US government yields by maturity" unit={YIELD} axisLabel="Years to repayment" terms={kind.terms} minorKeys={MINOR}
            lines={shown === today ? [last, past] : [last, { ...last, key: 'today' }, past]} history={kind.history} historyLabel="Date" date={shown} onDateChange={setDate} close
          />
          <ChoiceRow>
            <ChoiceControl analyticsId="yields_curve_kind" label="Yield" value={kindKey} onChange={setKind} options={data.kinds} />
            <ChoiceControl analyticsId="yields_curve_past" label="Compare" listed value={pastKey} onChange={setPast} options={steepest} />
          </ChoiceRow>
        </InstrumentPanel>
      )}
    >
      <ResearchChapter id="field" label="Yields since 1990" measure={RATE} actions={<ChoiceControl analyticsId="yields_field" label="Shade" value={measureKey} onChange={setMeasure} options={data.field.measures} />}>
        <InstrumentPanel title={measure.label} meta="Press a date to see its curve">
          <div className={styles.field}>
            <CurveField ariaLabel={`${measure.label} by maturity since 1990`} terms={data.field.terms} dates={data.field.dates} measure={measure} date={fieldDate} onChoose={setFieldDate} />
            <CurveChart ariaLabel="Curve of the pressed date and of the last close" unit={YIELD} axisLabel="Years to repayment" terms={nominal.terms} minorKeys={MINOR} lines={[{ key: 'pressed', label: 'Pressed date', ...pressed }, { key: 'now', label: 'Last close', ...close }]} />
          </div>
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="risk" label="Yield sensitivity" measure={TIME}>
        <PanelPair inside>
          <InstrumentPanel title="Break-even yield rise" meta="Points, before a loss">
            <ChoiceRow><ChoiceControl analyticsId="yields_held" label="Holding period" value={held} onChange={setHeld} options={[{ key: '1', label: 'Held 1 year' }, { key: '3', label: 'Held 3 years' }]} /></ChoiceRow>
            <Columns ariaLabel={`Rise in yield that takes ${held === '1' ? "one year's" : "three years'"} income away, by maturity`} unit={POINTS} series={['Rise in yield']} itemName="Maturity" items={data.cushion[held].map((item) => ({ key: item.term, label: item.term, values: [item.value] }))} />
          </InstrumentPanel>
          <InstrumentPanel title="Bond price change" meta="Percent, by rise in yields">
            <ChoiceRow><ChoiceControl analyticsId="yields_rise" label="Rise in yields" value={size} onChange={setSize} options={SIZES.map((key) => ({ key, label: `+${formatInstrumentValue(Number(key), { kind: 'points', decimals: key === '0.5' ? 1 : 0 })}` }))} /></ChoiceRow>
            <Columns ariaLabel={`Change of a bond's price if yields rise ${size} points, by maturity`} unit={{ kind: 'percent' }} signed tone="price" series={['Bond price']} itemName="Maturity" items={data.fall[size].map((item) => ({ key: item.term, label: item.term, values: [item.value] }))} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="ahead" label="Expected future rates" measure={RATE} actions={<ChoiceControl analyticsId="yields_forward_past" label="Compare" listed value={forwardPast} onChange={setForwardPast} options={data.forwards.past} />}>
        <InstrumentPanel title="1-year rate by year" meta="Percent">
          <CurveChart ariaLabel="One-year rate implied for each coming year" unit={YIELD} axisLabel="Years from now" stepped terms={data.forwards.terms} lines={[data.forwards.now, compared]} reference={{ value: data.forwards.today, label: `1-year today, ${formatInstrumentValue(data.forwards.today, YIELD)}` }} />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="maturities" label="All maturities" measure={RATE}>
        <InstrumentPanel title="Yield and change" meta="Changes in points">
          <TermTable ariaLabel="US government yields by maturity" rows={data.terms} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}
