'use client'

import { Fragment } from 'react'
import Columns from '@/components/charts/Columns'
import SeriesChart from '@/components/charts/SeriesChart'
import { SourceWords } from '@/components/instruments/SourceLines'
import credit from '@/components/instruments/SourceLines.module.css'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import LoadingPulse from '@/components/ui/LoadingPulse'
import Button from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import MarketLimit from '@/components/stocks/MarketLimit'
import { dataOf, limitOf, useKeyedReads } from '@/hooks/useKeyedReads'
import { flowsOf, PERCENT, STOCKS, stocksMeta, storageOf, withLines, type National, type NationalLines } from '@/lib/instruments/commodity-national'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './CommoditySupply.module.css'

/** What one country keeps, makes and uses of a commodity, by week and by month. Every word is in `lib/instruments/commodity-national.ts`; each block names the country. */

const AMOUNT: InstrumentUnit = { kind: 'index', decimals: 1 }, A_DAY: InstrumentUnit = { kind: 'index', decimals: 2 }, SHARE: InstrumentUnit = { kind: 'percent', decimals: 1 }
const unitOf = (name: string) => (name === PERCENT ? SHARE : name.endsWith(' a day') ? A_DAY : AMOUNT)
type At = { id: string; page: string; name: string; national: National }

/** The whole lines, read once the page is open, and what stands in a chart until they are here. */
function useLines({ id, page }: At, part: 'stocks' | 'flows') {
  const address = `/api/instruments/${encodeURIComponent(id)}/national?part=${part}`, { held, wanted, again } = useKeyedReads<NationalLines>({}, address, address), lines = dataOf(held[address]), limit = limitOf(held[address])
  const instead = lines ? undefined : wanted ? <LoadingPulse label="Loading the weeks and months" />
    : limit ? <MarketLimit compact wait={limit.wait} signedIn={limit.signedIn} page={page} of="instrument" />
    : <StatePrompt compact id="company.failed" params={{ ticker: 'This chart' }} actions={(copy) => <Button size="sm" onClick={() => again(address)} data-analytics-id="national_lines_retry">{copy.primary}</Button>} />
  return { lines, instead }
}

/** How much is stored, beside the usual for the time of year, and how it changed each week. */
export function StorageBlock(at: At) {
  const { name, national: { place, stocks: opening } } = at, { lines, instead } = useLines(at, 'stocks'), stocks = withLines(opening, lines)
  const views = stocks.map((one) => ({ one, view: storageOf(one, stocks.length === 1) })), by = <T,>(of: (item: (typeof views)[number]) => T) => Object.fromEntries(views.map((item) => [item.one.key, of(item)]))
  return (
    <SwitchPanel
      title={`${name} in storage`}
      lead
      choices={[{ key: 'stocks', label: 'Stocks', options: stocks.map(({ key }) => ({ key, label: STOCKS[key] })) }]}
      metas={by(({ one }) => stocksMeta(place, one))}
      notes={by(({ view }) => view.note)}
      views={by(({ one, view }) => (
        <div className={styles.stack} key={one.key}>
          <SeriesChart ariaLabel={`${name} in storage, ${place}`} headline="level" unit={AMOUNT} series={view.series} ranges={view.ranges} gaps={view.gaps} {...('points' in view.usual && view.usual.points.length ? { area: view.usual } : {})} fill="none" instead={instead} />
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
export function FlowsBlock(at: At) {
  const { lines, instead } = useLines(at, 'flows'), { name } = at, national = { ...at.national, flows: withLines(at.national.flows, lines) }
  const views = flowsOf(national), by = <T,>(of: (view: (typeof views)[number]) => T) => Object.fromEntries(views.map((view) => [view.key, of(view)]))
  return (
    <SwitchPanel
      choices={[{ key: 'every', label: 'Figures', options: views.map(({ key, label }) => ({ key, label })) }]}
      metas={by(({ meta }) => meta)}
      notes={by(({ note }) => note || undefined)}
      views={by(({ key, charts }) => (
        <div className={styles.stack} key={key}>
          {charts.map((chart) => <SeriesChart key={chart.key} ariaLabel={`${name}, supply and use, ${national.place}`} headline="level" named unit={unitOf(chart.unit)} series={chart.series} ranges={chart.ranges} gaps={chart.gaps} instead={instead} />)}
        </div>
      ))}
    />
  )
}

/** Who published them, and what of them is worked out. */
export const NationalCredit = ({ national: { sources, links, changedOn } }: { national: National }) => (
  <p className={credit.source}>
    <SourceWords sources={sources} />
    <span>Last change in these figures read on {formatInstrumentDate(changedOn)}.</span>
    {links.length ? <span>{links.map(({ label, href }, at) => <Fragment key={href}>{at ? ' · ' : null}<a href={href} target="_blank" rel="noreferrer">{label}</a></Fragment>)}</span> : null}
  </p>
)
