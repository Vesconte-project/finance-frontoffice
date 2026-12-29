'use client'

import Columns from '@/components/charts/Columns'
import CurveChart from '@/components/charts/CurveChart'
import CurveField from '@/components/charts/CurveField'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import { useAddressChoice } from '@/hooks/useAddressChoice'
import type { BondRisk, ByChoice, CurveFieldData, CurveFieldMeasure, CurveKind, ImpliedDay, ImpliedRates, TermRow } from '@/lib/instruments/bonds'
import type { CurveTerm } from '@/lib/instruments/charts-time'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { LateTerms } from '@/lib/instruments/rates'
import TermTable from './TermTable'
import { YIELD } from './looks'
import styles from './Bonds.module.css'

/** The blocks of a government's Curve, for its real page and for the drawn one. Each stands in the place its page gives it. */

/** Terms so close to their neighbours that their names give way first. */
const MINOR = ['1m', '2m', '3m', '4m', '6m', '1y', '3y']
const AXIS = 'Years to repayment'

/** The curve today beside a past one, and on any date the slider stands on. `of` is whose yields they are: "US government yields". */
export function YieldCurve({ kinds, of, note }: { kinds: readonly CurveKind[]; of: string; note?: string }) {
  const [kindKey, setKind] = useAddressChoice('yield', kinds.map(({ key }) => key), kinds[0].key), kind = kinds.find(({ key }) => key === kindKey)!
  const dates = kinds[0].history.map((item) => item.date), today = dates[dates.length - 1]
  const [date, setDate] = useAddressChoice('date', dates, today, { rests: true })
  const past = kinds[0].past.map(({ key }) => key), [pastKey, setPast] = useAddressChoice('compare', past, past[1] ?? past[0] ?? '')
  // Bonds that follow prices are younger: before them the curve stands at its first date.
  const shown = kind.history.reduce((found, item) => (item.date <= date ? item.date : found), kind.history[0].date), moved = shown !== kind.history[kind.history.length - 1].date
  const last = { key: 'now', label: 'Last close', ...kind.history[kind.history.length - 1] }, before = kind.past.find((item) => item.key === pastKey) ?? kind.past[0], beside = before ? [before] : []
  return (
    <InstrumentPanel title="Yield curve" meta="Percent a year, by years to repayment" note={note}>
      <CurveChart
        ariaLabel={`${of} by maturity`} unit={YIELD} axisLabel={AXIS} terms={kind.terms} minorKeys={MINOR} missing="Not published"
        lines={moved ? [last, { ...last, key: 'today' }, ...beside] : [last, ...beside]} history={kind.history} historyLabel="Date" date={shown} onDateChange={setDate} close
      />
      <ChoiceRow>
        <ChoiceControl analyticsId="yields_curve_kind" label="Yield" value={kindKey} onChange={setKind} options={kinds} />
        <ChoiceControl analyticsId="yields_curve_past" label="Compare" listed value={pastKey} onChange={setPast} options={kinds[0].past.filter(({ key }) => kind.past.some((item) => item.key === key)).map(({ key, label }) => ({ key, label }))} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}

const useShade = (measures: readonly CurveFieldMeasure[]) => useAddressChoice('shade', measures.map(({ key }) => key), measures[0].key)

export function ShadeChoice({ measures }: { measures: readonly CurveFieldMeasure[] }) {
  const [key, choose] = useShade(measures)
  return <ChoiceControl analyticsId="yields_field" label="Shade" value={key} onChange={choose} options={measures} />
}

/** Every date and maturity as shade, with the curve of the one pressed. `terms` are in the order of the axis. */
export function YieldField({ field, terms }: { field: CurveFieldData; terms: readonly CurveTerm[] }) {
  const [key] = useShade(field.measures), measure = field.measures.find((item) => item.key === key)!
  const [date, setDate] = useAddressChoice('at', field.dates, field.opens)
  const pressed = field.curves.find((item) => item.date === date)!, close = field.curves[field.curves.length - 1]
  return (
    <InstrumentPanel title={measure.label} meta="Press a date to see its curve">
      <div className={styles.field}>
        <CurveField ariaLabel={`${measure.label} by maturity since ${field.dates[0].slice(0, 4)}`} terms={field.terms} dates={field.dates} measure={measure} date={date} onChoose={setDate} />
        <CurveChart ariaLabel="Curve of the pressed date and of the last close" unit={YIELD} axisLabel={AXIS} terms={terms} minorKeys={MINOR} missing="Not published" lines={[{ key: 'pressed', label: 'Pressed date', ...pressed }, { key: 'now', label: 'Last close', ...close }]} />
      </div>
    </InstrumentPanel>
  )
}

const itemsOf = (list: readonly BondRisk[]) => list.map((item) => ({ key: item.term, label: item.term, values: [item.value] }))

export function BreakEven({ cushion }: { cushion: ByChoice<readonly BondRisk[]> }) {
  const [held, setHeld] = useAddressChoice('held', ['1', '3'], '1')
  return (
    <InstrumentPanel title="Break-even yield rise" meta="Points, before a loss">
      <ChoiceRow><ChoiceControl analyticsId="yields_held" label="Holding period" value={held} onChange={setHeld} options={[{ key: '1', label: 'Held 1 year' }, { key: '3', label: 'Held 3 years' }]} /></ChoiceRow>
      <Columns ariaLabel={`Rise in yield that takes ${held === '1' ? "one year's" : "three years'"} income away, by maturity`} unit={{ kind: 'points' }} series={['Rise in yield']} itemName="Maturity" items={itemsOf(cushion[held])} />
    </InstrumentPanel>
  )
}

const SIZES = ['0.5', '1', '2']
export function PriceChange({ fall }: { fall: ByChoice<readonly BondRisk[]> }) {
  const [size, setSize] = useAddressChoice('rise', SIZES, '1')
  return (
    <InstrumentPanel title="Bond price change" meta="Percent, by rise in yields">
      <ChoiceRow><ChoiceControl analyticsId="yields_rise" label="Rise in yields" value={size} onChange={setSize} options={SIZES.map((key) => ({ key, label: `+${formatInstrumentValue(Number(key), { kind: 'points', decimals: key === '0.5' ? 1 : 0 })}` }))} /></ChoiceRow>
      <Columns ariaLabel={`Change of a bond's price if yields rise ${size} points, by maturity`} unit={{ kind: 'percent' }} signed tone="price" series={['Bond price']} itemName="Maturity" items={itemsOf(fall[size])} />
    </InstrumentPanel>
  )
}

const anyOf = ({ values }: ImpliedDay) => Object.values(values).some((value) => value !== null)
/** What a day lacks, and why. */
const lackOf = (day: ImpliedDay) => (day.why ? `No rates ${anyOf(day) ? 'for the later years ' : ''}on ${formatInstrumentDate(day.date)}: ${day.why}. ` : '')

/** The one-year rate of each stretch of years to come, as the curve of a day implies it, beside that of the past day the curve is compared with. */
export function Implied({ terms, now, past }: ImpliedRates) {
  const keys = past.map(({ key }) => key), [pastKey, setPast] = useAddressChoice('compare', keys, keys[1] ?? keys[0] ?? ''), before = past.find(({ key }) => key === pastKey), title = 'Implied 1-year rates'
  return (
    <InstrumentPanel meta="Percent a year, paid in two halves" note={<>{lackOf(now)}{before && anyOf(now) ? lackOf(before) : null}The rate that the yields of a day imply for those years, not a forecast.</>}>
      {anyOf(now) ? (
        <>
          <CurveChart ariaLabel={title} unit={YIELD} axisLabel="Years from now" stepped missing="No rate" terms={terms} lines={before && anyOf(before) ? [now, before] : [now]} />
          {past.length ? <ChoiceRow><ChoiceControl analyticsId="yields_implied_past" label="Compare" listed value={pastKey} onChange={setPast} options={past} /></ChoiceRow> : null}
        </>
      ) : <MissingValue variant="label" subject={title} reason="No rates" />}
    </InstrumentPanel>
  )
}

export function Maturities({ rows, late, of, date }: { rows: readonly TermRow[]; late?: LateTerms; of: string; /** The day of the yields. */ date?: string }) {
  return (
    <InstrumentPanel title="Yield and change" meta={date ? `${formatInstrumentDate(date)}, changes in points` : 'Changes in points'}>
      <TermTable ariaLabel={`${of} by maturity`} rows={rows} late={late} />
    </InstrumentPanel>
  )
}
