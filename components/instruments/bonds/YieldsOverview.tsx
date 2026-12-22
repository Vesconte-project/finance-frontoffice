'use client'

import { useState } from 'react'
import Link from 'next/link'
import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import FilterChip from '@/components/ui/FilterChip'
import { useViewValue } from '@/hooks/useViewValue'
import type { ChoiceOption } from '@/lib/choice'
import { formatDayMonth } from '@/lib/format-date'
import type { YieldsOverview as Data } from '@/lib/instruments/bonds'
import { formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'
import styles from './Bonds.module.css'

const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const POINTS: InstrumentUnit = { kind: 'points' }
const RATE = 'var(--accent)'
const GAP = 'color-mix(in oklch, var(--accent) 55%, var(--up))'

/** The overview of a government's bonds: how high, how steep, against whom, and what moved it this month. */
export default function YieldsOverview({ data, maturityView, neighbours }: { data: Data; maturityView: ViewChoice; /** Whose yield ours is set against. */ neighbours: readonly ChoiceOption[] }) {
  const term = useViewValue(maturityView)
  const own = data.maturities.find((item) => item.key === term)!
  const [against, setAgainst] = useState(neighbours[0].key)
  const [second, setSecond] = useState('none')
  const [inflation, setInflation] = useState(false)
  const [slopeKey, setSlope] = useState(data.slopes[0].key)
  const [group, setGroup] = useState(data.groups[0].key)
  const [home, setHome] = useState(data.homes[0])
  const [monthKey, setMonth] = useState(data.months[data.months.length - 1].key)

  const other = second === term ? undefined : data.maturities.find((item) => item.key === second)
  const slope = data.slopes.find((item) => item.key === slopeKey)!
  const extra = data.extra[against][term]
  const month = data.months.find((item) => item.key === monthKey)!
  const place = neighbours.find((option) => option.key === against)!.label
  const lines = [own.series, data.policy, ...(other ? [other.series] : []), ...(inflation ? [data.inflation] : [])]
  const ranges = own.ranges.map((range, index) => ({ ...range, changes: [...range.changes, ...(other?.ranges[index].changes ?? [])] }))
  // The home currency's own row has nothing to give up, so both marks stand together.
  const places = data.places[term].filter((item) => group === 'all' || item.group === group || item.group === 'us')

  return (
    <InstrumentPage
      facts={data.facts[term]}
      lead={(
        <InstrumentPanel title={`${own.label} yield`} meta="Percent a year">
          <SeriesChart key={`${term}-${second}-${inflation}`} ariaLabel={`${own.label} US government yield`} headline="level" unit={YIELD} series={lines} ranges={ranges} defaultRange="10Y" />
          <ChoiceRow>
            <ChoiceControl analyticsId="yields_second" label="Second maturity" value={other ? second : 'none'} onChange={setSecond} options={[{ key: 'none', label: 'Alone' }, ...data.maturities.filter((item) => item.key !== term)]} />
            <FilterChip label="Inflation" active={inflation} onClick={() => setInflation((shown) => !shown)} analyticsId="yields_inflation" />
          </ChoiceRow>
        </InstrumentPanel>
      )}
      rail={<ConnectedTo connections={data.connections} miniPeriod="12 months" />}
    >
      <ResearchChapter id="pay" label="What each term pays" measure={RATE}>
        <PanelPair inside>
          <InstrumentPanel title="What $1,000 earns" meta="US$ in a year, by years to repayment" note="Shorter than a year: renewed at the same yield.">
            <Columns ariaLabel="What $1,000 earns in a year, by years to repayment" unit={{ kind: 'money', currency: 'USD' }} series={['Interest']} itemName="Term" selected={term} height="13rem" fills items={data.pay.map((item) => ({ key: item.key, label: item.label, name: item.name, values: [item.earns] }))} />
          </InstrumentPanel>
          <InstrumentPanel title="How yields moved" meta="Points, by years to repayment" measure={GAP}>
            <Columns ariaLabel="Change of the yield in a week and in a month, by years to repayment" unit={POINTS} signed layout="grouped" series={['In 1 week', 'In 1 month']} itemName="Term" selected={term} height="13rem" fills items={data.pay.map((item) => ({ key: item.key, label: item.label, name: item.name, values: [item.week, item.month] }))} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="slope" label="Long minus short yields" measure={GAP} actions={<ChoiceControl analyticsId="yields_slope" label="Difference" value={slopeKey} onChange={setSlope} options={data.slopes.map(({ key, label }) => ({ key, label: label.replace('10-year minus ', 'Minus ') }))} />}>
        <InstrumentPanel title={slope.label} meta="Points">
          <SeriesChart key={slopeKey} ariaLabel={slope.label} headline="level" unit={POINTS} series={[slope.series]} ranges={slope.ranges} defaultRange="All" fill="zero" height="15rem" />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="countries" label="Yields by country" measure={RATE}>
        <PanelPair inside>
          <InstrumentPanel title={`${own.label}, by country`} meta="Percent a year">
            <ChoiceRow>
              <ChoiceControl analyticsId="yields_group" label="Countries" listed value={group} onChange={setGroup} options={data.groups} />
              <ChoiceControl analyticsId="yields_home" label="Investor's currency" value={home} onChange={setHome} options={data.homes.map((code) => ({ key: code, label: `In ${code}` }))} />
            </ChoiceRow>
            <DotRows
              ariaLabel={`${own.label} yields by country, and after currency protection in ${home}`} unit={YIELD} joined dense zero rowName="Country"
              legend={[{ look: 'measureDot', label: 'Yield' }, { look: 'ring', label: `After currency protection, in ${home}` }]}
              rows={places.map((item) => ({
                key: item.key, label: item.name, href: item.href,
                marks: [{ key: 'yield', label: 'Yield', value: item.yield, look: 'measureDot' }, { key: 'kept', label: `Protected, in ${home}`, value: item.kept[home], look: 'ring' }],
              }))}
            />
          </InstrumentPanel>
          <InstrumentPanel title={`US minus ${place}`} meta={`${own.label} yield, points`} measure={GAP}>
            <ChoiceRow><ChoiceControl analyticsId="yields_against" label="Against" value={against} onChange={setAgainst} options={neighbours} /></ChoiceRow>
            <SeriesChart key={extra.key} ariaLabel={`US ${own.label} yield minus ${place}`} headline="level" unit={POINTS} series={[extra.series]} ranges={extra.ranges} defaultRange="All" fill="zero" />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="month" label="Day by day" measure={RATE} actions={<ChoiceControl analyticsId="yields_month" label="Month" value={monthKey} onChange={setMonth} options={data.months} />}>
        <PanelPair inside wide="first">
          <InstrumentPanel title={`${own.label} yield, daily change`} meta="Points">
            <p className={styles.stat}><strong>{formatSignedInstrumentValue(month.total[term], POINTS)}</strong> in {month.label}</p>
            <Columns
              ariaLabel={`Daily change of the ${own.label} yield in ${month.label}`} unit={POINTS} signed series={['Change']} written="never" itemName="Day" eventLabel="Figures, decision or auction" height="12rem"
              items={month.days.map((day, index) => ({
                key: day, label: String(Number(day.slice(8))), name: formatDayMonth(day) ?? day, values: [month.changes[term][index]],
                event: month.events.filter((event) => event.date === day).map((event) => event.name).join(', ') || undefined,
              }))}
            />
          </InstrumentPanel>
          <InstrumentPanel title="What happened" meta="Change that day, points">
            <ul className={styles.events}>
              {month.events.map((event) => (
                <li key={event.key}>
                  <time dateTime={event.date}>{formatDayMonth(event.date)}</time>
                  {event.href ? <Link prefetch={false} href={event.href} className={styles.link}>{event.name}</Link> : <span>{event.name}</span>}
                  <strong>{formatSignedInstrumentValue(month.changes[term][month.days.indexOf(event.date)], POINTS, true)}</strong>
                </li>
              ))}
            </ul>
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>
    </InstrumentPage>
  )
}
