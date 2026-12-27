'use client'

import type { ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { useAddressChoice } from '@/hooks/useAddressChoice'
import { formatDayMonth } from '@/lib/format-date'
import type { YieldMonth } from '@/lib/instruments/bonds'
import type { YieldsByCountry } from '@/lib/instruments/countries'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { CurveNow, InterestByTerm } from '@/lib/instruments/rates'
import type { InstrumentSeries, SeriesGap, SeriesRange } from '@/lib/instruments/view'
import { GAP, POINTS } from './looks'
import styles from './Bonds.module.css'

/** The blocks of a government's Overview, for its real page and for the drawn one. Each stands in the place its page gives it. */

type Pay = CurveNow['pay']

/** What the same money earns a year, by maturity, in the money of the bonds. `selected` is the page's maturity. */
export function Interest({ currency, items, selected }: InterestByTerm & { selected: string }) {
  const title = `Interest on ${formatInstrumentValue(1000, { kind: 'money', currency, decimals: 0 })}`
  return (
    <InstrumentPanel title={title} meta="In a year, by years to repayment" note={items.some(({ key }) => key.endsWith('m')) ? 'A yearly rate at every maturity, also under a year.' : undefined}>
      <Columns ariaLabel={`${title} in a year, by years to repayment`} unit={{ kind: 'money', currency }} series={['Interest']} itemName="Term" selected={selected} height="13rem" fills items={items.map(({ value, ...item }) => ({ ...item, values: [value] }))} />
    </InstrumentPanel>
  )
}

export function YieldChanges({ pay, late, selected }: { pay: Pay; late?: CurveNow['late']; selected: string }) {
  return (
    <InstrumentPanel title="Change in yields" meta="Points, by years to repayment" measure={GAP}>
      <Columns ariaLabel="Change of the yield in a week and in a month, by years to repayment" unit={POINTS} signed layout="grouped" series={[['In 1 week', late?.week], ['In 1 month', late?.month]].map((said) => said.filter(Boolean).join(', '))} itemName="Term" selected={selected} height="13rem" fills items={pay.map((item) => ({ key: item.key, label: item.label, name: item.name, values: [item.week, item.month] }))} />
    </InstrumentPanel>
  )
}

/** What each government pays for ten years in one month, the highest first. The country of the page is marked, and one with an older month stands after the others with its own. */
export function YieldRanking({ date, rows, own, unit, twice }: Omit<YieldsByCountry, 'sources'> & { /** The page's own yields count interest twice a year. */ twice: boolean }) {
  return (
    <InstrumentPanel title="10-year, by country" meta={formatInstrumentDate(date)} note={`Average of the month, with interest counted once a year in every country.${twice ? ' The page’s other yields count it twice a year, which gives a slightly lower figure for the same bond.' : ''}`}>
      <RankedBars ariaLabel="10-year yield by country" unit={unit} rows={rows} selected={own ?? undefined} flows bothEnds opens={7} />
    </InstrumentPanel>
  )
}

/** One yield less another, over the years. */
export function YieldGap({ title, term, ariaLabel, line, of, gaps, note, instead, busy, children }: { title: string; /** "10-year". */ term: string; ariaLabel: string; line: { series: InstrumentSeries; ranges: readonly SeriesRange[] }; /** What the chosen range belongs to: with another the line opens anew. */ of?: string; gaps?: readonly SeriesGap[]; /** Whose yield is taken away. */ note?: string; /** Said in the room of the line, which is then laid out unseen. */ instead?: ReactNode; /** The line of another is on its way, and this one stays until it comes. */ busy?: boolean; /** The choice of the other one. */ children?: ReactNode }) {
  const chart = <SeriesChart key={of} ariaLabel={ariaLabel} headline="level" unit={POINTS} series={[line.series]} ranges={line.ranges} defaultRange="All" fill="zero" gaps={gaps} />
  return (
    <InstrumentPanel title={title} meta={`${term} yield, points`} measure={GAP} note={note}>
      {children}
      <div className={styles.line} aria-busy={busy || undefined}>{instead ? <InPlaceOf place={chart}><div className={styles.instead}>{instead}</div></InPlaceOf> : chart}</div>
    </InstrumentPanel>
  )
}

/** The month the reader looks at: the last one, until another is chosen. */
export function useMonth(months: readonly YieldMonth[]) {
  const [key, choose] = useAddressChoice('month', months.map((month) => month.key), months[months.length - 1].key)
  return { month: months.find((month) => month.key === key)!, choose }
}

export function MonthChoice({ months }: { months: readonly YieldMonth[] }) {
  const { month, choose } = useMonth(months)
  return <ChoiceControl analyticsId="yields_month" label="Month" value={month.key} onChange={choose} options={months} />
}

/** `events` names the mark over a day on which something happened. */
export function DailyChanges({ months, line, term, events, more }: { months: readonly YieldMonth[]; line: string; term: string; events: string; /** What else happened on a day, from another answer. */ more?: (day: string) => readonly string[] }) {
  const { month } = useMonth(months)
  return (
    <InstrumentPanel title={`${term} yield, daily change`} meta="Points">
      <p className={styles.stat}><strong>{formatSignedInstrumentValue(month.total[line], POINTS)}</strong> in {month.label}</p>
      <Columns
        ariaLabel={`Daily change of the ${term} yield in ${month.label}`} unit={POINTS} signed series={['Change']} written="never" itemName="Day" eventLabel={events} height="12rem"
        items={month.days.map((day, index) => ({
          key: day, label: String(Number(day.slice(8))), name: formatDayMonth(day) ?? day, values: [month.changes[line][index]],
          event: [...month.events.filter((event) => event.date === day).map((event) => event.name), ...(more?.(day) ?? [])].join('; ') || undefined,
        }))}
      />
    </InstrumentPanel>
  )
}
