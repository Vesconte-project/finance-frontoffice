'use client'

import { useState } from 'react'
import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useReaderCurrency } from '@/hooks/useViewValue'
import type { CoinOverview as Overview, SliceData } from '@/lib/instruments/crypto'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { Choices } from '@/lib/instruments/economy'
import type { Connection, InstrumentUnit } from '@/lib/instruments/view'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const MONEY: Choices<string> = { USD: 'dollars', EUR: 'euros', GBP: 'pounds' }

/** What a coin has done, what it cost to hold and what a slice of it did to a world fund. */
export default function CoinOverview({ data, name, own, connections }: { data: Overview; name: string; /** The currency it is quoted in. */ own: string; /** By the reader's currency. */ connections: Choices<readonly Connection[]> }) {
  const currency = useReaderCurrency(own, Object.keys(data.currencies))
  const view = data.currencies[currency]
  return (
    <InstrumentPage lead={<InstrumentHero label="Price" view={view.study} context={`in ${MONEY[currency] ?? currency}`} defaultRange="5Y" />}>
      <Slice data={data.slice} name={name} />
      <ResearchChapter id="entry" label="Returns by holding period" measure={FUNDAMENTALS_MEASURES.revenue}>
        <InstrumentPanel title="Return per year" meta={`In ${currency}`}>
          <EntryExitGrid key={currency} ariaLabel={`${name}, return per year by year bought and sold`} data={view.entry} ownYear={2021} full={100} />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="others" label={`${name} and other assets`}>
        <PanelPair inside wide="first">
          <Links data={data} name={name} />
          <Swings data={data} />
        </PanelPair>
      </ResearchChapter>
      <Related label="Related coins" name={name} said={name.toLowerCase()} line={view.lastYear} connections={connections[currency]} />
    </InstrumentPage>
  )
}

/** Three small charts, one question each, the cost first. Both ways of keeping the slice always stand. */
function Slice({ data, name }: { data: SliceData; name: string }) {
  const [slice, setSlice] = useState('1')
  const [start, setStart] = useState('2018')
  const alone = data.alone[start], reset = data.withSlice[`${start}:${slice}:rebalanced`], left = data.withSlice[`${start}:${slice}:left`]
  // One scale for every slice of the start year, so that the bars can be compared as the slice changes.
  const all = Object.entries(data.withSlice).flatMap(([key, item]) => (key.startsWith(`${start}:`) ? [item] : []))
  const pairs = ([['worst', 'Worst fall', PERCENT], ['wait', 'Longest recovery, months', { kind: 'count' }], ['yearly', 'Return per year', PERCENT]] as const).map(([key, title, unit]) => ({
    key, title, unit, values: [alone[key], reset[key], left[key]], range: all.map((item) => item[key]),
  }))
  return (
    <ResearchChapter
      id="slice"
      label={`Portfolio with ${name.toLowerCase()}`}
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={(
        <ChoiceControl listed label="Start" options={data.starts.map((year) => ({ key: String(year), label: String(year) }))} value={start} onChange={setStart} />
      )}
    >
      <InstrumentPanel title="World fund" meta="In US dollars, past months">
        <ChoiceRow>
          <ChoiceControl label={`Share in ${name}`} options={data.slices.map((value) => ({ key: String(value), label: `${value}%` }))} value={slice} onChange={setSlice} />
          <dl className={styles.figures}>
            {([['Reset monthly', reset], ['Never reset', left]] as const).map(([label, record]) => (
              <div key={label}><dt>Swings from {name.toLowerCase()}, {label.toLowerCase()}</dt><dd>{formatInstrumentValue(record.swings, { kind: 'percent', decimals: 0 })}</dd></div>
            ))}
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
                items={[{ key: 'alone', label: 'Fund alone', values: [pair.values[0]], quiet: true }, { key: 'reset', label: 'Reset monthly', name: `With ${slice}%, reset monthly`, values: [pair.values[1]] }, { key: 'left', label: 'Never reset', name: `With ${slice}%, never reset`, values: [pair.values[2]] }]}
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
      title="Correlation"
      meta={`${name}, by week: 1 always, 0 no link`}
      actions={<ChoiceControl label="Window" options={[{ key: '1', label: '1 year' }, { key: '2', label: '2 years' }]} value={years} onChange={setYears} />}
    >
      <SeriesChart ariaLabel={`Correlation of ${name} with other assets`} headline="level" unit={{ kind: 'index', decimals: 2 }} fill="none" domain={[-1, 1]} series={data.links[years]} />
    </InstrumentPanel>
  )
}

function Swings({ data }: { data: Overview }) {
  const [period, setPeriod] = useState<'1M' | '1Y' | '3Y'>('1Y')
  return (
    <InstrumentPanel title="Usual daily move" meta="In US dollars" measure={FUNDAMENTALS_MEASURES.dividends}>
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
