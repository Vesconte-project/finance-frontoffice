'use client'

import DateSlider from '@/components/charts/DateSlider'
import SeriesChart from '@/components/charts/SeriesChart'
import SplitBar from '@/components/charts/SplitBar'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { ReturnWindow } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentDate } from '@/lib/instruments/view'
import styles from './Country.module.css'

const PERCENT = { kind: 'percent' } as const

/**
 * What an amount put in a market became between two dates, beside another country, how far it
 * fell on the way, and which parts the return is made of. `windows` are the usual periods up
 * to the last date; the two sliders choose any other. The dates belong to the page that asks
 * for the answer: `onChange` asks for another one.
 *
 * Usage: `<ReturnStory view={window} dates={dates} windows={windows} onChange={setDates} />`
 */
export default function ReturnStory({ view, dates, windows, onChange }: {
  view: ReturnWindow
  dates: readonly InstrumentDate[]
  /** Shortest first; each `from` is one of `dates`. */
  windows: readonly { key: string; from: InstrumentDate }[]
  onChange: (from: InstrumentDate, to: InstrumentDate) => void
}) {
  const { currency, fall } = view, last = dates[dates.length - 1]
  const money = (value: number) => formatInstrumentValue(value, { kind: 'money', currency }).replace(/\.00$/, '')
  const beside = (date: InstrumentDate, by: number) => dates[dates.indexOf(date) + by]
  // Two dates the reader chose light no period, unless they are one.
  const period = view.to === last ? windows.find((item) => item.from === view.from)?.key ?? '' : ''
  const periods = <ChoiceControl label="Period" value={period} options={windows.map(({ key }) => ({ key, label: key }))} onChange={(key) => onChange(windows.find((item) => item.key === key)!.from, last)} analyticsId="country_return_period" />
  return (
    <InstrumentPanel title={`${money(view.put)} invested`} meta="Payouts reinvested">
      <ChoiceRow place="head">{periods}</ChoiceRow>
      <SeriesChart ariaLabel={`Value of ${money(view.put)} invested`} headline="return" unit={{ kind: 'money', currency }} series={view.series} ranges={[view.range]} spans={fall ? [{ from: fall.from, to: fall.low, label: 'Worst fall' }] : []} fill="none" height="clamp(14rem, 11rem + 9vw, 18rem)" />
      <ChoiceRow place="foot">{periods}</ChoiceRow>
      {fall ? (
        <dl className={styles.fall}>
          <dt>Worst fall</dt>
          <dd data-tone="down">{formatInstrumentValue(fall.depth, PERCENT)}</dd>
          <dd>{fall.words}</dd>
        </dl>
      ) : null}
      <div className={styles.dates}>
        <DateSlider dates={dates} date={view.from} notAfter={beside(view.to, -1)} label="Bought" onChange={(from) => onChange(from, view.to)} />
        <DateSlider dates={dates} date={view.to} notBefore={beside(view.from, 1)} label="Sold" onChange={(to) => onChange(view.from, to)} />
      </div>
      <div className={styles.why}>
        <p className={styles.whyHead}>
          <strong>Where it came from</strong>
          <span>{money(view.put)} became {money(view.worth)} by {formatInstrumentDate(view.to)}</span>
        </p>
        <SplitBar ariaLabel={`${view.total.name} by source`} unit={PERCENT} parts={view.parts} total={view.total} />
      </div>
    </InstrumentPanel>
  )
}
