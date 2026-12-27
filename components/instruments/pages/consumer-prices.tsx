'use client'

import { useState, type ReactNode } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import SharedPlot from '@/components/charts/SharedPlot'
import NoneRecounted from '@/components/instruments/NoneRecounted'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import LateBlock, { type Coming } from '@/components/instruments/LateBlock'
import { goodsWords, marketName, marketNote, partNote, shopsName, type ConsumerPrices, type InflationPart, type NoFigures } from '@/lib/instruments/consumer-prices'
import type { InstrumentDate, SeriesRange } from '@/lib/instruments/view'
import styles from './StudyLines.module.css'

/** What a group of goods costs in the shops and what it adds to inflation. Every word is in `lib/instruments/consumer-prices.ts`. */

const PERCENT = { kind: 'percent' } as const, POINTS = { kind: 'points' } as const
/** The range a chart opens on: ten years, or all of a shorter history. */
const opensOn = (ranges: readonly SeriesRange[]) => (ranges.find(({ key }) => key === '10Y') ?? ranges[ranges.length - 1])?.key ?? ''

/** What the goods added, over the inflation of the same months: the two are often a hundred times apart, so each has its own scale. */
function Parts({ name, came: part }: { name: string; came: InflationPart }) {
  const { part: own, inflation, ranges, gaps, month, goods } = part, [range, setRange] = useState(opensOn(ranges)), [cursor, setCursor] = useState<InstrumentDate | null>(null)
  // A line can end because it is counted in another way since: the charts go on to there.
  const until = [own, ...(inflation ? [inflation.series] : [])].flatMap(({ breaks }) => breaks ?? []).reduce((late, date) => (date > late ? date : late), month), dates = { from: own.points[0].date, to: until }, together = { range, cursor, onCursor: setCursor, dates }
  const of = (key: string) => gaps.filter(({ series }) => series === key)
  return (
    <InstrumentPanel meta={goodsWords(goods)} note={partNote(part)}>
      <SharedPlot>
        <div className={styles.stack}>
          <SeriesChart ariaLabel={`Points that ${name} added to inflation`} unit={POINTS} headline="level" named series={[own]} ranges={ranges} onRangeChange={setRange} gaps={of(own.key)} fill="zero" height="11rem" {...together} />
          {inflation ? (
            <div className={styles.under}>
              <SeriesChart ariaLabel={inflation.series.label} unit={PERCENT} headline="level" named series={[inflation.series]} ranges={ranges.filter(({ key }) => key === range)} gaps={of(inflation.series.key)} fill="none" height="9rem" {...together} />
            </div>
          ) : null}
        </div>
      </SharedPlot>
    </InstrumentPanel>
  )
}

/** The shops beside the market, both over 12 months, on one scale. Nothing says that one moved the other. */
function Prices({ title, name, came: { series, market, ranges, gaps } }: { title: string; name: string; came: ConsumerPrices }) {
  return (
    <InstrumentPanel title={title} meta="Change over 12 months, euro area" note={marketNote(market) || undefined}>
      <SeriesChart ariaLabel={`${name}, prices in shops and on the market, change over 12 months`} unit={PERCENT} headline="level" named series={series} ranges={ranges} defaultRange={opensOn(ranges)} gaps={gaps} />
    </InstrumentPanel>
  )
}

/** Figures that are nobody's, for the room they take: under long names, so that no real one is taller. */
const MONTHS = ['2000-01-01', '2001-01-01', '2002-01-01'], LAST = MONTHS[2], LINE = MONTHS.map((date, at) => ({ date, value: at - 1 }))
const GOODS = { name: 'Goods of a long name and all the others beside those', weight: { year: '2000', value: 10 } }
const RANGES = ['1Y', '5Y', '10Y', 'All'].map((key) => ({ key, from: MONTHS[0], changes: [] })), NOTHING = { goods: GOODS, ranges: RANGES, gaps: [], sources: [] }
const PART: InflationPart = { ...NOTHING, month: LAST, part: { key: 'own', label: 'Contribution', points: LINE }, inflation: { series: { key: 'all', label: 'Inflation of the area', points: LINE }, known: true, early: true } }
const PRICES: ConsumerPrices = { ...NOTHING, series: [{ key: 'shops', label: shopsName(GOODS), points: LINE }, { key: 'market', label: marketName('The price of goods of a long name, somewhere, by the average of the month'), points: LINE }], market: { title: 'A price', basis: 'front_contract', currency: 'USD', countedIn: 'EUR', missing: null } }

type Block<T> = { name: string; came: Coming<T>; waiting: ReactNode }
export const InflationPartBlock = ({ name, came, waiting }: Block<InflationPart | NoFigures>) => (
  <LateBlock came={came} room={<Parts name="nothing" came={PART} />} waiting={waiting}>{(data) => ('recounted' in data ? <NoneRecounted subject="Contribution to inflation" recounted={data.recounted} /> : <Parts name={name} came={data} />)}</LateBlock>
)
export const ConsumerPricesBlock = ({ title, name, came, waiting }: Block<ConsumerPrices | NoFigures> & { title: string }) => (
  <LateBlock came={came} room={<Prices title={title} name="nothing" came={PRICES} />} waiting={waiting}>{(data) => ('recounted' in data ? <NoneRecounted title={title} subject={title} recounted={data.recounted} /> : <Prices title={title} name={name} came={data} />)}</LateBlock>
)
