'use client'

import { Fragment } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import { SourceWords } from '@/components/instruments/SourceLines'
import credit from '@/components/instruments/SourceLines.module.css'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import { flowsOf, metaOf, STOCKS, storageOf, type National } from '@/lib/instruments/commodity-national'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './CommoditySupply.module.css'

/** What one country keeps, makes and uses of a commodity, by week and by month. Every word is in `lib/instruments/commodity-national.ts`; each block names the country. */

const AMOUNT: InstrumentUnit = { kind: 'index', decimals: 1 }, CHANGE: InstrumentUnit = { kind: 'index', decimals: 2 }
type At = { name: string; national: National }

/** How much is stored, beside the usual for the time of year, and how it changed each week. */
export function StorageBlock({ name, national: { place, stocks } }: At) {
  const views = stocks.map((one) => ({ one, view: storageOf(one) })), by = <T,>(of: (item: (typeof views)[number]) => T) => Object.fromEntries(views.map((item) => [item.one.key, of(item)]))
  return (
    <SwitchPanel
      title={`${name} in storage`}
      lead
      choices={[{ key: 'stocks', label: 'Stocks', options: stocks.map(({ key }) => ({ key, label: STOCKS[key] })) }]}
      metas={by(({ one }) => metaOf(place, one))}
      notes={by(({ view }) => view.note)}
      views={by(({ one, view }) => (
        <div className={styles.stack} key={one.key}>
          <SeriesChart ariaLabel={`${name} in storage, ${place}`} headline="level" unit={AMOUNT} series={view.series} ranges={view.ranges} gaps={view.gaps} {...('points' in view.usual && view.usual.points.length ? { area: view.usual } : {})} fill="none" />
          {view.weeks.length ? (
            <section className={styles.apart} aria-label="Weekly change">
              <h3>Weekly change</h3>
              <Columns ariaLabel={`${name} in storage, ${place}, change by week`} itemName="Week" unit={AMOUNT} signed series={['Change']} {...(view.weeks.some(({ tick }) => tick !== undefined) ? { tickLabel: 'Usual for the week' } : {})} items={view.weeks} height="10rem" history written="never" />
            </section>
          ) : null}
        </div>
      ))}
    />
  )
}

/** Plain lines on one scale, and never added up: what is between them is no surplus and no shortage. */
export function FlowsBlock({ name, national }: At) {
  const views = flowsOf(national), by = <T,>(of: (view: (typeof views)[number]) => T) => Object.fromEntries(views.map((view) => [view.key, of(view)]))
  return (
    <SwitchPanel
      choices={[{ key: 'every', label: 'Period', options: views.map(({ key, label }) => ({ key, label })) }]}
      metas={by(({ meta }) => meta)}
      views={by(({ key, charts }) => (
        <div className={styles.stack} key={key}>
          {charts.map((chart) => <SeriesChart key={chart.key} ariaLabel={`${name}, supply and use, ${national.place}`} headline="level" named unit={chart.unit.startsWith('million') ? CHANGE : AMOUNT} series={chart.series} ranges={chart.ranges} gaps={chart.gaps} />)}
        </div>
      ))}
    />
  )
}

/** Who published them, and what of them is worked out. */
export const NationalCredit = ({ national: { sources, links } }: { national: National }) => (
  <p className={credit.source}>
    <SourceWords sources={sources} />
    {links.length ? <span>{links.map(({ label, href }, at) => <Fragment key={href}>{at ? ' · ' : null}<a href={href} target="_blank" rel="noreferrer">{label}</a></Fragment>)}</span> : null}
  </p>
)
