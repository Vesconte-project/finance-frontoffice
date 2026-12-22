'use client'

import { useState } from 'react'
import Link from 'next/link'
import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import type { CoinFunds as Funds } from '@/lib/instruments/crypto'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentSeries, InstrumentUnit } from '@/lib/instruments/view'

const DOLLARS: InstrumentUnit = { kind: 'money', currency: 'USD' }
/** What $100 became, in whole dollars. */
const became = (value: number) => formatInstrumentValue(Math.round(value), DOLLARS).replace(/\.00$/, '')
const COINS: InstrumentUnit = { kind: 'index' }

/** What each way of owning a coin gave: the funds, the companies that hold it and those that mine it. */
export default function CoinFunds({ data, name }: { data: Funds; name: string }) {
  return (
    <InstrumentPage lead={<Routes data={data} name={name} />}>
      <Paid data={data} name={name} />
      <Behind data={data} name={name} />
      <FundRows data={data} name={name} />
      <Miners data={data} name={name} />
    </InstrumentPage>
  )
}

function Routes({ data, name }: { data: Funds; name: string }) {
  const [start, setStart] = useState(data.starts[0].key)
  const [dividends, setDividends] = useState<'with' | 'without'>('with')
  const { funds, companies, domain } = data.routes[`${start}:${dividends}`]
  const from = data.starts.find((item) => item.key === start)!.date
  return (
    <div className={styles.lead}>
      <ChoiceRow>
        <ChoiceControl listed label="From" options={data.starts.map((item) => ({ key: item.key, label: item.key }))} value={start} onChange={setStart} />
        <ChoiceControl label="Dividends" options={[{ key: 'with', label: 'Dividends in' }, { key: 'without', label: 'Price only' }]} value={dividends} onChange={setDividends} />
      </ChoiceRow>
      <PanelPair inside>
        <Route title="Through a fund" name={name} from={from} lines={funds} domain={domain} />
        <Route title="Through a company" name={name} from={from} lines={companies} domain={domain} />
      </PanelPair>
    </div>
  )
}

function Route({ title, name, from, lines, domain }: { title: string; name: string; from: string; lines: readonly InstrumentSeries[]; domain: readonly [number, number] }) {
  const [shown, setShown] = useState('all')
  const [coin, ...others] = lines
  const series = shown === 'all' ? lines : [coin, ...others.filter((line) => line.key === shown)]
  return (
    <InstrumentPanel title={title} meta={`$100 on ${formatInstrumentDate(from)}, in US dollars`}>
      <SeriesChart ariaLabel={`${title}, beside ${name}`} headline="none" unit={DOLLARS} fill="none" domain={domain} series={series} />
      <dl className={styles.figures}>
        {series.map((line) => <div key={line.key}><dt>{line.label}</dt><dd>{became(line.points[line.points.length - 1].value)}</dd></div>)}
      </dl>
      <ChoiceRow>
        <ChoiceControl listed label="Lines" options={[{ key: 'all', label: 'All' }, ...others.map((line) => ({ key: line.key, label: line.label }))]} value={shown} onChange={setShown} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}

/** The market price of a company against the coins it holds: above $1 its shares cost more than they hold. */
function Paid({ data, name }: { data: Funds; name: string }) {
  const [debt, setDebt] = useState<'with' | 'without'>('with')
  const [shown, setShown] = useState('all')
  const members = data.companies.filter((company) => shown === 'all' || company.key === shown)
  return (
    <ResearchChapter
      id="paid"
      label={`Paid for $1 of ${name.toLowerCase()}`}
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={(
        <>
          <ChoiceControl listed label="Company" options={[{ key: 'all', label: 'All' }, ...data.companies.map((company) => ({ key: company.key, label: company.name }))]} value={shown} onChange={setShown} />
          <ChoiceControl label="Debt" options={[{ key: 'with', label: 'With debt' }, { key: 'without', label: 'Shares only' }]} value={debt} onChange={setDebt} />
        </>
      )}
    >
      <InstrumentPanel title={debt === 'with' ? 'Shares and debt' : 'Shares only'} meta="At each week's close">
        <SeriesChart ariaLabel={`Paid for one dollar of ${name}`} headline="level" unit={DOLLARS} fill="none" reference={{ value: 1, label: '$1' }} series={members.map((company) => ({ key: company.key, label: company.name, points: company.paid[debt] }))} />
      </InstrumentPanel>
    </ResearchChapter>
  )
}

function Behind({ data, name }: { data: Funds; name: string }) {
  const [key, setKey] = useState(data.companies[0].key)
  const [count, setCount] = useState<'basic' | 'full'>('basic')
  const company = data.companies.find((item) => item.key === key)!
  const { quarters, changes, now, yearAgo } = company.behind[count]
  return (
    <ResearchChapter
      id="behind"
      label="Coins behind a share"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={(
        <>
          <ChoiceControl listed label="Company" options={data.companies.map((item) => ({ key: item.key, label: item.name }))} value={key} onChange={setKey} />
          <ChoiceControl label="Share count" options={[{ key: 'basic', label: 'Shares today' }, { key: 'full', label: 'With possible new' }]} value={count} onChange={setCount} />
        </>
      )}
    >
      <PanelPair inside>
        <InstrumentPanel title={`${name} per 100,000 shares`} meta={company.business} actions={<Link prefetch={false} href={company.href} className={styles.link}>Open company</Link>}>
          <dl className={styles.figures}>
            <div><dt>Now</dt><dd>{formatInstrumentValue(now, COINS)}</dd></div>
            <div><dt>A year before</dt><dd>{formatInstrumentValue(yearAgo, COINS)}</dd></div>
          </dl>
          <Columns ariaLabel={`Coins per 100,000 shares, ${company.name}`} unit={COINS} series={['Coins']} itemName="Quarter" items={quarters} />
        </InstrumentPanel>
        <InstrumentPanel title="What moved it" meta="Each quarter, in coins">
          <Columns ariaLabel={`Change in coins per 100,000 shares, ${company.name}`} unit={COINS} signed series={['Coins added', 'New shares']} itemName="Quarter" height="17.5rem" items={changes} />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}

function FundRows({ data, name }: { data: Funds; name: string }) {
  const [period, setPeriod] = useState<'1M' | '1Y'>('1Y')
  return (
    <PanelPair>
      <InstrumentPanel title={`Fund return minus ${name.toLowerCase()}`} meta="Over 1 year, dividends in">
        <RankedBars ariaLabel={`Fund return less ${name}`} unit={{ kind: 'points' }} signed="neutral" rows={data.gaps} />
      </InstrumentPanel>
      <InstrumentPanel title="Above or below its coins" meta="Price at the close" actions={<ChoiceControl label="Period" options={[{ key: '1M', label: '1 month' }, { key: '1Y', label: '1 year' }]} value={period} onChange={setPeriod} />}>
        <DotRows
          ariaLabel="Gap between a fund's close and its holdings"
          unit={{ kind: 'percent', decimals: 2 }}
          signed
          zero
          rowName="Fund"
          legend={[{ look: 'band', label: 'Usual range' }, { look: 'measureDot', label: 'Last close' }]}
          rows={data.premiums[period]}
        />
      </InstrumentPanel>
    </PanelPair>
  )
}

function Miners({ data, name }: { data: Funds; name: string }) {
  const [kind, setKind] = useState<'cash' | 'all'>('all')
  return (
    <ResearchChapter
      id="miners"
      label="Cost to make one"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={<ChoiceControl label="Cost" options={[{ key: 'cash', label: 'Cash cost' }, { key: 'all', label: 'All costs' }]} value={kind} onChange={setKind} />}
    >
      <InstrumentPanel title="Cost against price" meta="In US dollars, each miner's last quarter">
        <SeriesChart ariaLabel={`Cost of mining one ${name.toLowerCase()} and its price`} headline="level" unit={DOLLARS} fill="none" series={data.costs[kind]} />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
