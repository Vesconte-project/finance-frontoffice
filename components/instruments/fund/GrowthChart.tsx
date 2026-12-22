'use client'

import { Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import { useReaderCurrency } from '@/hooks/useViewValue'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import type { ChoiceOption } from '@/lib/choice'
import { formatInstrumentValue } from '@/lib/instruments/format'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { HistoryView, HistoryViews } from '@/lib/instruments/fund'
import type { SeriesArea, SeriesSpan } from '@/lib/instruments/view'
import { usePeriodFollow } from './PeriodFollow'
import styles from './GrowthChart.module.css'

const written = (value: number, currency: string) => formatInstrumentValue(value, { kind: 'money', currency }).replace(/\.00$/, '')

/** The same lines for another amount put in: they only stretch. */
const forAmount = (view: HistoryView, times: number): HistoryView => (times === 1 ? view : {
  series: view.series,
  ranges: view.ranges.map((range) => ({ ...range, series: range.series?.map((line) => ({ ...line, points: line.points.map((point) => ({ date: point.date, value: point.value * times })) })) })),
})

type Props = {
  views: HistoryViews
  /** What `views` were worked out for. */
  amount: number
  /** Other amounts the reader can put in. */
  amounts?: readonly number[]
  bases: readonly ChoiceOption[]
  basisLabel: string
  /** Named beside the title: the fund the lines are of. */
  of?: { name: string; href: string }
  area?: SeriesArea
  spans?: readonly SeriesSpan[]
}

/**
 * What an amount put in grew to, in the reader's currency, before or after inflation or tax.
 * The range is shared with "What moved it" through `PeriodFollow`.
 */
export default function GrowthChart(props: Props) {
  return <Suspense fallback={<div className={styles.waiting} />}><Growth {...props} /></Suspense>
}

function Growth({ views, amount, amounts = [amount], bases, basisLabel, of, area, spans }: Props) {
  const currency = useReaderCurrency('USD', Object.keys(views))
  const { range, setRange } = usePeriodFollow()
  const [basis, setBasis] = useState(bases[0].key)
  const [put, setPut] = useState(amount)
  const plain = views[currency][bases[0].key], own = views[currency][basis]
  // Prices of consumers come once a month: a week has no figure after inflation. The range stays, the choice waits.
  const without = bases.filter((item) => !views[currency][item.key].ranges.some((one) => one.key === range))
  const based = without.some((item) => item.key === basis) ? bases[0].key : basis
  const view = useMemo(() => ({ series: own.series, ranges: plain.ranges.map((item) => own.ranges.find((one) => one.key === item.key) ?? item) }), [plain, own])
  const shown = useMemo(() => forAmount(view, put / amount), [view, put, amount])
  return (
    <InstrumentPanel title="Growth" meta={<>{written(put, currency)}{of ? <> in <Link prefetch={false} href={of.href} className={styles.of}>{of.name}</Link></> : ' put in'}{based === 'real' ? ', today’s money' : ''}</>}>
      <SeriesChart ariaLabel="Growth" headline="return" unit={{ kind: 'money', currency }} series={shown.series} ranges={shown.ranges} range={range} onRangeChange={setRange} area={area} spans={spans} />
      <ChoiceRow>
        <ChoiceControl options={bases} value={based} onChange={setBasis} disabled={Object.fromEntries(without.map((item) => [item.key, 'From 1 year on']))} label={basisLabel} analyticsId="instrument_growth_basis" />
        <ChoiceControl options={amounts.map((value) => ({ key: String(value), label: written(value, currency) }))} value={String(put)} onChange={(key) => setPut(Number(key))} label="Amount" analyticsId="instrument_growth_amount" />
      </ChoiceRow>
    </InstrumentPanel>
  )
}
