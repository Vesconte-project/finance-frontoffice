'use client'

import { useState, type ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import PriceWithFalls from '@/components/charts/PriceWithFalls'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useReaderCurrency } from '@/hooks/useViewValue'
import type { CoinOverview as Overview, SliceData } from '@/lib/instruments/crypto'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'

const PERCENT: InstrumentUnit = { kind: 'percent' }

/** What a coin has done, what it cost to hold and what a slice of it did to a world fund. */
export default function CoinOverview({ data, name, own, rail }: { data: Overview; name: string; /** The currency it is quoted in. */ own: string; rail: ReactNode }) {
  const currency = useReaderCurrency(own, Object.keys(data.currencies))
  const view = data.currencies[currency]
  return (
    <InstrumentPage
      facts={view.facts}
      lead={(
        <InstrumentPanel title="Price and falls" meta={`${currency}, close at 00:00 UTC`}>
          <PriceWithFalls ariaLabel={`${name} in ${currency}, with its falls`} headline="return" unit={{ kind: 'money', currency }} data={view.price} defaultRange="All" />
        </InstrumentPanel>
      )}
      rail={rail}
    >
      <Slice data={data.slice} name={name} />
      <ResearchChapter id="entry" label="Year in, year out" measure={FUNDAMENTALS_MEASURES.revenue}>
        <InstrumentPanel title="Return per year" meta={`In ${currency}`}>
          <EntryExitGrid key={currency} ariaLabel={`${name}, return per year by year bought and sold`} data={view.entry} ownYear={2021} full={100} />
        </InstrumentPanel>
      </ResearchChapter>
      <PanelPair wide="first">
        <Links data={data} name={name} />
        <Swings data={data} />
      </PanelPair>
    </InstrumentPage>
  )
}

/** Three pairs of bars, one question each: what a slice added, and what it cost. */
function Slice({ data, name }: { data: SliceData; name: string }) {
  const [slice, setSlice] = useState('5')
  const [start, setStart] = useState('2018')
  const [kept, setKept] = useState<'rebalanced' | 'left'>('rebalanced')
  const alone = data.alone[start], mixed = data.withSlice[`${start}:${slice}:${kept}`]
  // One scale for every slice of the start year, so that the bars can be compared as the slice changes.
  const all = Object.entries(data.withSlice).flatMap(([key, item]) => (key.startsWith(`${start}:`) ? [item] : []))
  const pairs = ([['yearly', 'Return per year', PERCENT], ['worst', 'Worst fall', PERCENT], ['wait', 'Longest wait, months', { kind: 'count' }]] as const).map(([key, title, unit]) => ({
    key, title, unit, values: [alone[key], mixed[key]], range: all.map((item) => item[key]),
  }))
  return (
    <ResearchChapter
      id="slice"
      label="A slice of it"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={(
        <>
          <ChoiceControl listed label="Since" options={data.starts.map((year) => ({ key: String(year), label: String(year) }))} value={start} onChange={setStart} />
          <ChoiceControl label="Rest" options={[{ key: 'rebalanced', label: 'Rebalanced' }, { key: 'left', label: 'Left alone' }]} value={kept} onChange={setKept} />
        </>
      )}
    >
      <InstrumentPanel title="World fund with a slice" meta="Past months only">
        <ChoiceRow>
          <ChoiceControl label={`Share in ${name}`} options={data.slices.map((value) => ({ key: String(value), label: `${value}%` }))} value={slice} onChange={setSlice} />
          <dl className={styles.figures}>
            <div><dt>Share of all swings</dt><dd>{formatInstrumentValue(mixed.swings, { kind: 'percent', decimals: 0 })}</dd></div>
          </dl>
        </ChoiceRow>
        <div className={styles.thirds}>
          {pairs.map((pair) => (
            <section key={pair.key} aria-label={pair.title}>
              <h3 className={styles.subhead}>{pair.title}</h3>
              <Columns
                ariaLabel={pair.title}
                unit={pair.unit}
                series={[pair.title]}
                height="clamp(10rem, 20vw, 13rem)"
                itemName="Holding"
                domain={pair.key === 'worst' ? [Math.min(...pair.range) * 1.04, 0] : [0, Math.max(...pair.range) * 1.04]}
                items={[{ key: 'alone', label: 'Fund alone', values: [pair.values[0]], quiet: true }, { key: 'mixed', label: `With ${slice}%`, values: [pair.values[1]] }]}
              />
            </section>
          ))}
        </div>
      </InstrumentPanel>
    </ResearchChapter>
  )
}

function Links({ data, name }: { data: Overview; name: string }) {
  const [years, setYears] = useState<'1' | '2'>('1')
  return (
    <InstrumentPanel
      title="Moves with"
      meta={`${name}, weekly returns, 1 is in step`}
      actions={<ChoiceControl label="Years counted" options={[{ key: '1', label: '1 year' }, { key: '2', label: '2 years' }]} value={years} onChange={setYears} />}
    >
      <SeriesChart ariaLabel={`How ${name} moves with other assets`} headline="level" unit={{ kind: 'index', decimals: 2 }} fill="none" domain={[-1, 1]} series={data.links[years]} />
    </InstrumentPanel>
  )
}

function Swings({ data }: { data: Overview }) {
  const [period, setPeriod] = useState<'1M' | '1Y' | '3Y'>('1Y')
  return (
    <InstrumentPanel title="Usual daily move" meta="Up or down" measure={FUNDAMENTALS_MEASURES.dividends}>
      <DotRows
        ariaLabel="Usual daily move"
        unit={PERCENT}
        zero
        joined
        rowName="Asset"
        endName="Now, written"
        legend={[{ look: 'measureDot', label: 'Now' }, { look: 'dot', label: 'Five years ago' }]}
        rows={data.swings[period]}
      />
      <ChoiceRow>
        <ChoiceControl label="Period" options={[{ key: '1M', label: '1 month' }, { key: '1Y', label: '1 year' }, { key: '3Y', label: '3 years' }]} value={period} onChange={setPeriod} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}
