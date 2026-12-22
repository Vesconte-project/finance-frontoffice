'use client'

import { useState } from 'react'
import Link from 'next/link'
import Columns from '@/components/charts/Columns'
import DateSlider from '@/components/charts/DateSlider'
import DotSwarm from '@/components/charts/DotSwarm'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MiniLine from '@/components/instruments/MiniLine'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useViewValue } from '@/hooks/useViewValue'
import type { Choices, IndicatorKnown, IndicatorOverview as Overview, IndicatorShares } from '@/lib/instruments/economy'
import { formatInstrumentChange, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { Connection, InstrumentSeries, InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const DOLLARS: InstrumentUnit = { kind: 'money', currency: 'USD' }
const AMOUNTS = ['100', '1000', '10000'] as const

/** Where an indicator stands, how fast it moves, what it did to money and whether it is only here. */
export default function IndicatorOverview({ overviews, known, shares, connections, knownChoice, own }: {
  /** By the `known` choice, like the three after it: each holds only what was out that day. `today` is the plain page. */
  overviews: Choices<Overview>
  known: Choices<IndicatorKnown>
  shares: Choices<IndicatorShares>
  connections: Choices<readonly Connection[]>
  knownChoice: ViewChoice
  /** The key of the page's own country. */
  own: string
}) {
  const day = useViewValue(knownChoice)
  const view = known[day], data = overviews[day]
  return (
    <InstrumentPage facts={view.facts} lead={<Level data={data} view={view} />} rail={<ConnectedTo connections={connections[day]} miniPeriod="12 months" />}>
      <PanelPair>
        <Pace data={data} />
        <Next view={view} shares={shares[day]} />
      </PanelPair>
      <Shares data={shares[day]} />
      <Money data={data} />
      <Countries data={data} own={own} />
      {data.companions.length ? <ResearchChapter id="companions" label="Related measures" measure={FUNDAMENTALS_MEASURES.revenue}>
        <ul className={styles.small}>
          {data.companions.map((item) => {
            const { points } = item
            const latest = points[points.length - 1]
            return (
              <li key={item.key} className={styles.smallItem}>
                <h3>{item.name}</h3>
                <p>{item.timing}</p>
                <MiniLine values={points.map((point) => point.value)} ariaLabel={`${item.name} since ${formatInstrumentDate(points[0].date)}`} className={styles.smallLine} />
                <span className={styles.ends}><span>{formatInstrumentDate(points[0].date)}</span><span>{formatInstrumentDate(latest.date)}</span></span>
                <p><strong>{formatInstrumentValue(latest.value, PERCENT)}</strong> {item.change ? `${formatInstrumentChange(item.change)} ${item.change.period}` : null}</p>
              </li>
            )
          })}
        </ul>
      </ResearchChapter> : null}
    </InstrumentPage>
  )
}

/** The long line, as published by the page's date. */
function Level({ data, view }: { data: Overview; view: IndicatorKnown }) {
  const [beside, setBeside] = useState('none')
  const [shown, setShown] = useState<'both' | 'headline' | 'core'>('both')
  const [form, setForm] = useState<'change' | 'index'>('change')
  const lines = data.lines[form]
  const { headline, core } = lines
  const added = form === 'change' ? data.beside[beside] : undefined
  const series = [...(shown === 'core' ? [] : [headline]), ...(shown === 'headline' ? [] : [core]), ...(added ? [added] : [])]
  const ranges = view.ranges[form].map((range) => ({
    key: range.key, from: range.from,
    changes: series.flatMap((item) => (range.changes[item.key] ? [{ ...range.changes[item.key], series: item.key }] : [])),
  }))
  return (
    <InstrumentPanel
      title={form === 'change' ? 'Change over 12 months' : 'Price index'}
      meta={[form === 'index' ? data.indexBase : null, view.knownOn ? `As known on ${formatInstrumentDate(view.knownOn)}` : null].filter(Boolean).join('. ') || undefined}
    >
      <SeriesChart
        ariaLabel={form === 'change' ? 'Change over 12 months' : 'Price index'}
        headline="level"
        unit={form === 'change' ? PERCENT : { kind: 'index' }}
        series={series}
        ranges={ranges}
        defaultRange="All"
        reference={form === 'change' ? data.target : undefined}
        band={form === 'change' && shown !== 'core' ? { ...view.usual, label: `Usual range since ${headline.points[0].date.slice(0, 4)}` } : undefined}
      />
      <ChoiceRow>
        <ChoiceControl label="Lines" options={[{ key: 'both', label: 'Both' }, { key: 'headline', label: 'All prices' }, { key: 'core', label: 'Core' }]} value={shown} onChange={setShown} />
        <ChoiceControl label="Form" options={[{ key: 'change', label: 'Rate' }, { key: 'index', label: 'Index' }]} value={form} onChange={setForm} />
        {form === 'change' ? <ChoiceControl listed label="Beside" options={[{ key: 'none', label: 'Nothing' }, ...Object.entries(data.beside).map(([key, line]) => ({ key, label: line.label }))]} value={beside} onChange={setBeside} /> : null}
      </ChoiceRow>
    </InstrumentPanel>
  )
}

/** Four yearly paces on one axis: the shorter ones above the longer mean it is speeding up. */
function Pace({ data }: { data: Overview }) {
  const months = data.pace
  const [month, setMonth] = useState<string | null>(null)
  const chosen = months.find((item) => item.month === month) ?? months[months.length - 1]
  if (!chosen) return null
  return (
    <InstrumentPanel title="Speed of price rises" meta="As a yearly rate">
      <Columns
        ariaLabel={`Speed of price rises in ${formatInstrumentDate(chosen.month)}`}
        unit={PERCENT}
        series={['All prices']}
        items={chosen.pace.map((item) => ({ key: String(item.months), label: item.months === 1 ? '1 month' : `${item.months} months`, values: [item.value], quiet: item.months === 12 }))}
        reference={data.target}
        height="13rem"
        fills
        itemName="Over"
      />
      <DateSlider label="Up to" dates={months.map((item) => item.month)} date={chosen.month} onChange={setMonth} />
    </InstrumentPanel>
  )
}

/** The release to come: what others expect, how far they disagree, and what shares did on the last ones. */
function Next({ view: { next }, shares }: { view: IndicatorKnown; shares: IndicatorShares }) {
  return (
    <InstrumentPanel title="Next release" meta={`${formatInstrumentDate(next.period)}, ${next.forecasts.count} forecasts`}>
      <dl className={styles.figures}>
        <div><dt>Date</dt><dd>{formatInstrumentDate(next.date)}</dd></div>
        <div><dt>Expected</dt><dd>{formatInstrumentValue(next.expected, PERCENT)}</dd></div>
        <div><dt>Daily estimate</dt><dd>{formatInstrumentValue(next.estimate.value, PERCENT)} <small>{formatInstrumentDate(next.estimate.date)}</small></dd></div>
        <div><dt>Shares that day, usually</dt><dd>{formatInstrumentValue(shares.usualMove, PERCENT)} <small>up or down</small></dd></div>
      </dl>
      <Columns
        ariaLabel="Forecasts at each value"
        unit={{ kind: 'count' }}
        series={['Forecasts']}
        itemName="Value"
        height="13rem"
        items={next.forecasts.spread.map((item) => ({ key: String(item.value), label: formatInstrumentValue(item.value, PERCENT), values: [item.count], quiet: item.value !== next.expected }))}
      />
      <table className={styles.recent}>
        <caption className="sr-only">The last releases</caption>
        <thead><tr><th scope="col">Last releases</th><th scope="col">Expected</th><th scope="col">Published</th><th scope="col">Shares that day</th></tr></thead>
        <tbody>
          {shares.recent.map((item) => (
            <tr key={item.period}><th scope="row">{formatInstrumentDate(item.period)}</th><td>{formatInstrumentValue(item.expected, PERCENT)}</td><td>{formatInstrumentValue(item.first, PERCENT)}</td><td>{formatSignedInstrumentValue(item.move, PERCENT)}</td></tr>
          ))}
        </tbody>
      </table>
    </InstrumentPanel>
  )
}

/** What the number has meant for shares: after a release, and over the year that followed. */
function Shares({ data }: { data: IndicatorShares }) {
  const { limits, levels } = data.nextYear
  const names = { low: `Below ${formatInstrumentValue(limits.low, PERCENT)}`, middle: 'Between', high: `Above ${formatInstrumentValue(limits.high, PERCENT)}` }
  return (
    <ResearchChapter id="shares" label="What shares did" measure={FUNDAMENTALS_MEASURES.revenue}>
      <PanelPair inside>
        <InstrumentPanel title="After a release" meta={`${data.name}, typical move`} actions={data.href ? <Link prefetch={false} href={data.href} className={styles.link}>Open fund</Link> : undefined}>
          <Columns
            ariaLabel={`${data.name} after a release`}
            unit={PERCENT}
            signed
            layout="grouped"
            written="each"
            series={['Higher than expected', 'Lower than expected']}
            itemName="Trading days"
            height="15rem"
            fills
            items={data.after.map((item) => ({ key: String(item.days), label: item.days === 0 ? 'That day' : `${item.days} days`, name: item.days === 0 ? 'That day' : `${item.days} trading days after`, values: [item.higher, item.lower] }))}
          />
        </InstrumentPanel>
        <InstrumentPanel title="Over the next year" meta="Shares, after inflation, typical period">
          <Columns
            ariaLabel="Return of shares by level of inflation"
            unit={PERCENT}
            signed
            series={['Return after inflation']}
            itemName="Inflation"
            height="15rem"
            fills
            items={levels.map((item) => ({ key: item.level, label: names[item.level], name: `${names[item.level]}, ${item.periods} periods`, values: [item.periods ? item.value : null], missing: item.periods ? undefined : 'No periods' }))}
          />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}

/** What an amount of the start year costs in every year since, and what the same work pays. */
function Money({ data }: { data: Overview }) {
  const [start, setStart] = useState('2000')
  const [amount, setAmount] = useState<(typeof AMOUNTS)[number]>('100')
  const { years } = data.cost[start]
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
          <ChoiceControl listed label="Since" options={Object.keys(data.cost).map((year) => ({ key: year, label: year }))} value={start} onChange={setStart} />
          <ChoiceControl label="Amount" options={AMOUNTS.map((value) => ({ key: value, label: `$${Number(value).toLocaleString('en-US')}` }))} value={amount} onChange={setAmount} />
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
function Countries({ data, own }: { data: Overview; own: string }) {
  const [chosen, setChosen] = useState('jp')
  const [group, setGroup] = useState('All')
  const dates = data.countryDates
  const [date, setDate] = useState<string | null>(null)
  const month = date && dates.includes(date) ? date : dates[0]
  const groups = ['All', ...new Set(data.countries.map((country) => country.group))]
  const members = data.countries.filter((country) => group === 'All' || country.group === group || country.key === own)
  const other = data.countries.find((country) => country.key === chosen)!
  const ours = data.countries.find((country) => country.key === own)!
  const at = (country: (typeof data.countries)[number]) => country.points.find((point) => point.date === month)!.value
  const line = (country: typeof ours): InstrumentSeries => ({ key: country.key, label: country.name, points: country.points })
  return (
    <ResearchChapter
      id="countries"
      label="Country by country"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={<ChoiceControl listed label="Month" options={dates.map((value) => ({ key: value, label: formatInstrumentDate(value) }))} value={month} onChange={setDate} />}
    >
      <PanelPair wide="first" inside>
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
          <ChoiceRow><ChoiceControl listed label="Countries" options={groups.map((value) => ({ key: value, label: value }))} value={group} onChange={setGroup} /></ChoiceRow>
        </InstrumentPanel>
        <InstrumentPanel title={other.name} actions={other.href ? <Link prefetch={false} href={other.href} className={styles.link}>Open country</Link> : undefined}>
          <SeriesChart ariaLabel={`${ours.name} and ${other.name}`} headline="level" unit={PERCENT} series={[line(ours), line(other)]} height="13rem" />
        </InstrumentPanel>
      </PanelPair>
    </ResearchChapter>
  )
}
