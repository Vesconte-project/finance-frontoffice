'use client'

import { useState, type ReactNode } from 'react'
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
const START: InstrumentUnit = { kind: 'index', decimals: 0 }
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
  const controls = (
    <>
      <ChoiceControl label="From" options={data.starts.map((item) => ({ key: item.key, label: item.key }))} value={start} onChange={setStart} />
      <ChoiceControl label="Dividends" options={[{ key: 'with', label: 'Dividends in' }, { key: 'without', label: 'Price only' }]} value={dividends} onChange={setDividends} />
    </>
  )
  return (
    <PanelPair inside>
      <Route title="Through a fund" name={name} from={from} lines={funds} domain={domain} controls={controls} />
      <Route title="Through a company" name={name} from={from} lines={companies} domain={domain} />
    </PanelPair>
  )
}

function Route({ title, name, from, lines, domain, controls }: { title: string; name: string; from: string; lines: readonly InstrumentSeries[]; domain: readonly [number, number]; controls?: ReactNode }) {
  const [shown, setShown] = useState('all')
  const [coin, ...others] = lines
  const series = shown === 'all' ? lines : [coin, ...others.filter((line) => line.key === shown)]
  return (
    <InstrumentPanel title={title} meta={`${formatInstrumentDate(from)} is 100`}>
      <SeriesChart ariaLabel={`${title}, beside ${name}`} headline="return" unit={START} fill="none" domain={domain} series={series} />
      <dl className={styles.figures}>
        {series.map((line) => <div key={line.key}><dt>{line.label}</dt><dd>{formatInstrumentValue(line.points[line.points.length - 1].value, START)}</dd></div>)}
      </dl>
      <ChoiceRow>
        <ChoiceControl listed label="Lines" options={[{ key: 'all', label: 'All' }, ...others.map((line) => ({ key: line.key, label: line.label }))]} value={shown} onChange={setShown} />
        {controls}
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
      <PanelPair wide="first" inside>
        <InstrumentPanel>
          <SeriesChart ariaLabel={`Paid for one dollar of ${name}`} headline="level" unit={DOLLARS} fill="none" reference={{ value: 1, label: '$1' }} series={members.map((company) => ({ key: company.key, label: company.name, points: company.paid[debt] }))} />
        </InstrumentPanel>
        <InstrumentPanel title="Now" meta={debt === 'with' ? 'Shares and debt' : 'Shares only'}>
          <DotRows
            ariaLabel="Paid now and a year ago"
            unit={DOLLARS}
            joined
            zero
            rowName="Company"
            reference={{ value: 1, label: '$1' }}
            legend={[{ look: 'measureDot', label: 'Now' }, { look: 'ring', label: 'A year ago' }]}
            rows={data.companies.map((company) => {
              const points = company.paid[debt], now = points[points.length - 1], before = points[points.length - 53]
              return {
                key: company.key, label: company.name, href: company.href, basis: company.business, end: formatInstrumentValue(now.value, DOLLARS),
                marks: [{ key: 'before', label: 'A year ago', value: before.value, look: 'ring' }, { key: 'now', label: 'Now', value: now.value, look: 'measureDot' }],
              }
            })}
          />
        </InstrumentPanel>
      </PanelPair>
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
          <ChoiceControl label="Share count" options={[{ key: 'basic', label: 'Basic' }, { key: 'full', label: 'Full' }]} value={count} onChange={setCount} />
        </>
      )}
    >
      <PanelPair inside>
        <InstrumentPanel title={`${name} per 100,000 shares`} meta="At each quarter's end" actions={<Link prefetch={false} href={company.href} className={styles.link}>Open company</Link>}>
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
      <InstrumentPanel title="Gap over a year" meta={`Fund less ${name.toLowerCase()}, dividends in`}>
        <RankedBars ariaLabel={`Fund return less ${name}`} unit={{ kind: 'points' }} signed="neutral" rows={data.gaps} />
      </InstrumentPanel>
      <InstrumentPanel title="Price against holdings" meta="At the close" actions={<ChoiceControl label="Period" options={[{ key: '1M', label: '1 month' }, { key: '1Y', label: '1 year' }]} value={period} onChange={setPeriod} />}>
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
      <InstrumentPanel title="Cost against price" meta="Per coin, as each miner reports it">
        <SeriesChart ariaLabel={`Cost of mining one ${name.toLowerCase()} and its price`} headline="level" unit={DOLLARS} fill="none" series={data.costs[kind]} />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
