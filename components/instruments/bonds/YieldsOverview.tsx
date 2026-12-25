'use client'

import { useState } from 'react'
import Link from 'next/link'
import DotRows from '@/components/charts/DotRows'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { useViewValue } from '@/hooks/useViewValue'
import type { ChoiceOption } from '@/lib/choice'
import { formatDayMonth } from '@/lib/format-date'
import type { YieldsOverview as Data } from '@/lib/instruments/bonds'
import { formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { ViewChoice } from '@/lib/view-params'
import { DailyChanges, Interest, MonthChoice, useMonth, YieldChanges, YieldGap } from './YieldBlocks'
import { POINTS, RATE, YIELD } from './looks'
import styles from './Bonds.module.css'

/** The overview of a government's bonds: how high, against whom, and what moved it this month. */
export default function YieldsOverview({ data, maturityView, neighbours }: { data: Data; maturityView: ViewChoice; /** Whose yield ours is set against. */ neighbours: readonly ChoiceOption[] }) {
  const term = useViewValue(maturityView)
  const own = maturityView.options.find((option) => option.value === term)!
  const [against, setAgainst] = useState(neighbours[0].key)
  const [group, setGroup] = useState(data.groups[0].key)
  const [home, setHome] = useState(data.homes[0])

  const extra = data.extra[against][term]
  const { month } = useMonth(data.months)
  const place = neighbours.find((option) => option.key === against)!.label
  // The home currency's own row has nothing to give up, so both marks stand together.
  const places = data.places[term].filter((item) => group === 'all' || item.group === group || item.group === 'us')

  return (
    <InstrumentPage lead={<InstrumentHero key={term} label={`${own.label} yield`} view={data.studies[term]} context="US government bonds" defaultRange="10Y" />}>
      <ResearchChapter id="pay" label="Yields by maturity" measure={RATE}>
        <PanelPair inside>
          <Interest pay={data.pay} selected={term} />
          <YieldChanges pay={data.pay} selected={term} />
        </PanelPair>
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
          <YieldGap key={extra.key} title={`US minus ${place}`} term={own.label} ariaLabel={`US ${own.label} yield minus ${place}`} line={extra}>
            <ChoiceRow><ChoiceControl analyticsId="yields_against" label="Country" value={against} onChange={setAgainst} options={neighbours} /></ChoiceRow>
          </YieldGap>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="month" label="Daily changes" measure={RATE} actions={<MonthChoice months={data.months} />}>
        <PanelPair inside wide="first">
          <DailyChanges months={data.months} line={term} term={own.label} events="Figures, decision or auction" />
          <InstrumentPanel title="Events" meta="Change that day, points">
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

      <Related label="Related government bonds" name={`US ${own.label}`} said={`the US ${own.label}`} line={data.lastYear[term]} connections={data.connections[term]} />
    </InstrumentPage>
  )
}
