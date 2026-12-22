'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import Columns from '@/components/charts/Columns'
import DateSlider from '@/components/charts/DateSlider'
import DotRows from '@/components/charts/DotRows'
import DotSwarm from '@/components/charts/DotSwarm'
import SeriesChart from '@/components/charts/SeriesChart'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import { BlockChoice, BlockRow, useViewChoice } from '@/components/instruments/economy/Blocks'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import type { Choices, IndicatorKnown, IndicatorOverview as Overview } from '@/lib/instruments/economy'
import { formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentSeries, InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const DOLLARS: InstrumentUnit = { kind: 'money', currency: 'USD' }
const AMOUNTS = ['100', '1000', '10000'] as const

/** Where an indicator stands, how fast it moves, what it did to money and whether it is only here. */
export default function IndicatorOverview({ data, known, besideChoice, knownChoice, own, rail }: {
  data: Overview
  /** By the `known` choice; `today` is the plain page. */
  known: Choices<IndicatorKnown>
  besideChoice: ViewChoice
  knownChoice: ViewChoice
  /** The key of the page's own country. */
  own: string
  rail: ReactNode
}) {
  const view = known[useViewChoice(knownChoice)]
  const beside = useViewChoice(besideChoice)
  return (
    <InstrumentPage facts={view.facts} lead={<Level data={data} view={view} beside={beside} />} rail={rail}>
      <BlockRow split="even">
        <Pace data={data} view={view} />
        <Next view={view} />
      </BlockRow>
      <Money data={data} view={view} />
      <Countries data={data} view={view} own={own} />
      <ResearchChapter id="companions" label="Read beside it" measure={FUNDAMENTALS_MEASURES.revenue}>
        <ul className={styles.small}>
          {data.companions.map((item) => {
            const points = item.points.filter((point) => point.date <= view.until)
            if (points.length < 2) return null
            const latest = points[points.length - 1]
            return (
              <li key={item.key} className={styles.smallItem}>
                <h3>{item.name}</h3>
                <p>{item.timing}</p>
                <MiniLine values={points.map((point) => point.value)} ariaLabel={`${item.name} since ${formatInstrumentDate(points[0].date)}`} className={styles.smallLine} />
                <span className={styles.ends}><span>{formatInstrumentDate(points[0].date)}</span><span>{formatInstrumentDate(latest.date)}</span></span>
                <p><strong>{formatInstrumentValue(latest.value, PERCENT)}</strong> {latest === item.points[item.points.length - 1] ? `${formatInstrumentChange(item.change)} ${item.change.period}` : null}</p>
              </li>
            )
          })}
        </ul>
      </ResearchChapter>
    </InstrumentPage>
  )
}

/** The long line, as published by the page's date. */
function Level({ data, view, beside }: { data: Overview; view: IndicatorKnown; beside: string }) {
  const [shown, setShown] = useState<'both' | 'headline' | 'core'>('both')
  const [form, setForm] = useState<'change' | 'index'>('change')
  const lines = data.lines[form]
  const cut = (series: InstrumentSeries): InstrumentSeries => ({ ...series, points: series.points.filter((point) => point.date <= view.until) })
  const headline: InstrumentSeries = form === 'index' ? cut(lines.headline) : { ...lines.headline, points: [...lines.headline.points.filter((point) => point.date < view.recent[0].date), ...view.recent] }
  const added = form === 'change' ? data.beside[beside] : undefined
  const series = [...(shown === 'core' ? [] : [headline]), ...(shown === 'headline' ? [] : [cut(lines.core)]), ...(added ? [cut(added)] : [])]
  const ranges = view.ranges[form].map((range) => ({
    key: range.key, from: range.from,
    changes: series.flatMap((item) => (range.changes[item.key] ? [{ ...range.changes[item.key], series: item.key }] : [])),
  }))
  return (
    <InstrumentPanel
      title={form === 'change' ? 'Change over 12 months' : 'Price index'}
      meta={view.knownOn ? `As known on ${formatInstrumentDate(view.knownOn)}` : 'Monthly, seasonally adjusted'}
    >
      <SeriesChart
        ariaLabel={form === 'change' ? 'Change over 12 months' : 'Price index'}
        unit={form === 'change' ? PERCENT : { kind: 'index' }}
        series={series}
        ranges={ranges}
        defaultRange="All"
        reference={form === 'change' ? data.target : undefined}
        band={form === 'change' && shown !== 'core' ? { ...view.usual, label: `Middle half since ${headline.points[0].date.slice(0, 4)}` } : undefined}
      />
      <div className={styles.foot}>
        <BlockChoice label="Lines" options={[{ value: 'both', label: 'Both' }, { value: 'headline', label: 'All prices' }, { value: 'core', label: 'Core' }]} value={shown} onChange={setShown} />
        <BlockChoice label="Form" options={[{ value: 'change', label: 'Rate' }, { value: 'index', label: 'Index' }]} value={form} onChange={setForm} />
      </div>
    </InstrumentPanel>
  )
}

/** Four yearly paces on one axis: the shorter ones above the longer mean it is speeding up. */
function Pace({ data, view }: { data: Overview; view: IndicatorKnown }) {
  const months = data.pace.filter((item) => item.month <= view.until)
  const [month, setMonth] = useState<string | null>(null)
  const chosen = months.find((item) => item.month === month) ?? months[months.length - 1]
  const all = months.flatMap((item) => item.pace.map((pace) => pace.value))
  const domain = [Math.min(0, ...all) * 1.05, Math.max(...all) * 1.05] as const
  if (!chosen) return null
  return (
    <InstrumentPanel title="Yearly pace" meta="Over the last months">
      <Columns
        ariaLabel={`Yearly pace in ${formatInstrumentDate(chosen.month)}`}
        unit={PERCENT}
        series={['Yearly pace']}
        items={chosen.pace.map((item) => ({ key: String(item.months), label: item.months === 1 ? '1 month' : `${item.months} months`, values: [item.value], quiet: item.months === 12 }))}
        domain={domain}
        reference={data.target}
        height="13rem"
        itemName="Over"
      />
      <DateSlider label="Up to" dates={months.map((item) => item.month)} date={chosen.month} onChange={setMonth} />
    </InstrumentPanel>
  )
}

/** The release to come: the last figure, what others expect and how far they disagree. */
function Next({ view: { next } }: { view: IndicatorKnown }) {
  return (
    <InstrumentPanel title="Next release" meta={`${formatInstrumentDate(next.period)} prices`}>
      <dl className={styles.figures}>
        <div><dt>Date</dt><dd>{formatInstrumentDate(next.date)}</dd></div>
        <div><dt>Expected</dt><dd>{formatInstrumentValue(next.expected, PERCENT)}</dd></div>
        <div><dt>Daily estimate</dt><dd>{formatInstrumentValue(next.estimate.value, PERCENT)} <small>{formatInstrumentDate(next.estimate.date)}</small></dd></div>
      </dl>
      <DotRows
        ariaLabel="The next release"
        unit={PERCENT}
        rowName="Release"
        legend={[{ look: 'band', label: `Range of ${next.forecasts.count} forecasts` }, { look: 'ring', label: 'Expected' }, { look: 'own', label: 'Daily estimate' }, { look: 'tick', label: 'Last published' }]}
        rows={[{
          key: 'next', label: formatInstrumentDate(next.period),
          span: { low: next.forecasts.low, high: next.forecasts.high, label: 'Forecasts' },
          marks: [
            { key: 'expected', label: 'Expected', value: next.expected, look: 'ring' },
            { key: 'estimate', label: 'Daily estimate', value: next.estimate.value, look: 'own' },
            { key: 'last', label: 'Last published', value: next.last, look: 'tick' },
          ],
        }]}
        domain={[Math.min(next.last, next.forecasts.low) - 0.3, Math.max(next.last, next.forecasts.high) + 0.3]}
      />
    </InstrumentPanel>
  )
}

/** What an amount of the start year costs in every year since, and what the same work pays. */
function Money({ data, view }: { data: Overview; view: IndicatorKnown }) {
  const [start, setStart] = useState('2000')
  const [amount, setAmount] = useState<(typeof AMOUNTS)[number]>('100')
  const years = data.cost[start].years.filter((item) => item.year <= Number(view.until.slice(0, 4)))
  const times = Number(amount) / 100
  const last = years[years.length - 1]
  const whole = (value: number) => formatInstrumentValue(Math.round(value * times), DOLLARS).replace(/\.00$/, '')
  return (
    <ResearchChapter
      id="money"
      label={`What ${whole(100)} became`}
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={(
        <>
          <BlockChoice list label="Since" options={Object.keys(data.cost).map((year) => ({ value: year, label: year }))} value={start} onChange={setStart} />
          <BlockChoice label="Amount" options={AMOUNTS.map((value) => ({ value, label: `$${Number(value).toLocaleString('en-US')}` }))} value={amount} onChange={setAmount} />
        </>
      )}
    >
      <InstrumentPanel>
        <dl className={styles.figures}>
          <div><dt>Costs in {last.year}</dt><dd>{whole(last.cost)}</dd></div>
          <div><dt>Pay for the same hours</dt><dd>{whole(last.pay)}</dd></div>
        </dl>
        <Columns
          ariaLabel={`What ${whole(100)} of ${start} costs in each year`}
          unit={DOLLARS}
          series={['Cost of the same things']}
          tickLabel="Pay for the same hours"
          itemName="Year"
          items={years.map((item) => ({ key: String(item.year), label: String(item.year), name: String(item.year), values: [Math.round(item.cost * times)], tick: Math.round(item.pay * times), quiet: item !== last }))}
          height="18rem"
        />
      </InstrumentPanel>
    </ResearchChapter>
  )
}

/** Every country a dot on one axis; the chosen one's line stands beside ours. */
function Countries({ data, view, own }: { data: Overview; view: IndicatorKnown; own: string }) {
  const [chosen, setChosen] = useState('jp')
  const [group, setGroup] = useState('All')
  const dates = data.countryDates.filter((date) => date <= view.until)
  const [date, setDate] = useState<string | null>(null)
  const month = date && dates.includes(date) ? date : dates[0]
  const groups = ['All', ...new Set(data.countries.map((country) => country.group))]
  const members = data.countries.filter((country) => group === 'All' || country.group === group || country.key === own)
  const other = data.countries.find((country) => country.key === chosen)!
  const ours = data.countries.find((country) => country.key === own)!
  const at = (country: (typeof data.countries)[number]) => country.points.find((point) => point.date === month)!.value
  const line = (country: typeof ours): InstrumentSeries => ({ key: country.key, label: country.name, points: country.points.filter((point) => point.date <= view.until) })
  return (
    <ResearchChapter
      id="countries"
      label="Country by country"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={<BlockChoice list label="Month" options={dates.map((value) => ({ value, label: formatInstrumentDate(value) }))} value={month} onChange={setDate} />}
    >
      <BlockRow split="wide-left" inside>
        <InstrumentPanel title={formatInstrumentDate(month)} meta="Each country counts prices its own way">
          <DotSwarm
            ariaLabel={`Inflation by country, ${formatInstrumentDate(month)}`}
            unit={PERCENT}
            itemName="Country"
            own={own}
            chosen={chosen}
            onChoose={(key) => { if (key !== own) setChosen(key) }}
            items={members.map((country) => ({ key: country.key, name: country.name, value: at(country), named: ['br', 'ch', 'de', 'uk', 'cn', 'in', 'hu', 'pt'].includes(country.key) }))}
          />
          <div className={styles.foot}><BlockChoice list label="Countries" options={groups.map((value) => ({ value, label: value }))} value={group} onChange={setGroup} /></div>
        </InstrumentPanel>
        <InstrumentPanel title={other.name} actions={<Link prefetch={false} href={other.href} className={styles.link}>Open country</Link>}>
          <SeriesChart ariaLabel={`${ours.name} and ${other.name}`} unit={PERCENT} series={[line(ours), line(other)]} height="13rem" />
        </InstrumentPanel>
      </BlockRow>
    </ResearchChapter>
  )
}
