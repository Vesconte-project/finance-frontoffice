'use client'

import { lazy, Suspense, useMemo, useState } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import MarketLimit from '@/components/stocks/MarketLimit'
import Button from '@/components/ui/Button'
import LoadingPulse from '@/components/ui/LoadingPulse'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { dataOf, limitOf, useKeyedReads } from '@/hooks/useKeyedReads'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { LINK, linkValue, weeksDrawn, type Factor, type Links, type LinksThrough, type LinkThrough } from '@/lib/instruments/links'
import styles from './Correlation.module.css'

/** Fetched when a reader first asks for the weeks. */
const ScatterPath = lazy(() => import('@/components/charts/ScatterPath'))
const VIEWS = [{ key: 'time', label: 'Over time' }, { key: 'weeks', label: 'By week' }] as const
type View = (typeof VIEWS)[number]['key']
const WEEKLY = { kind: 'percent' } as const
const Coming = ({ label }: { label: string }) => <div className={styles.coming}><LoadingPulse label={label} /></div>

/**
 * One of the rows of `Correlation` through time: its link over the year before each date, with its range, or its weeks as dots, in the
 * period chosen over the rows. What it draws is read when it is first opened, once for all the rows.
 *
 * Usage: `<CorrelationThrough {...links} span="3Y" page={page} />`
 */
export default function CorrelationThrough({ own, windows, factors, address, span, page, limit: counted = 'instrument' }: Pick<Links, 'own' | 'windows' | 'factors' | 'address'> & { span: string; page: string; /** What the reader's limit counts. */ limit?: 'company' | 'instrument' }) {
  const [key, setKey] = useState(factors[0].key), [view, setView] = useState<View>('time')
  const { held, wanted, again } = useKeyedReads<LinksThrough>({}, address, address)
  const factor = factors.find((one) => one.key === key) ?? factors[0], read = held[address], came = dataOf(read), limit = limitOf(read), line = came?.[factor.key]
  const period = windows.find((one) => one.key === span)!.label, link = factor.windows[span]?.link, year = factor.windows['1Y']?.link
  return (
    <div className={styles.through}>
      <ChoiceRow>
        <ChoiceControl listed options={factors.map((one) => ({ key: one.key, label: one.name }))} value={factor.key} onChange={setKey} label="With" analyticsId="fund_link_row" />
        <ChoiceControl options={VIEWS} value={view} onChange={setView} label="View" analyticsId="fund_link_view" />
      </ChoiceRow>
      {wanted ? <Coming label="Loading the link through time" />
        : limit ? <MarketLimit wait={limit.wait} signedIn={limit.signedIn} page={page} of={counted} />
        : !came ? <StatePrompt id="company.failed" params={{ ticker: 'The link through time' }} actions={(copy) => <Button size="sm" onClick={() => again(address)} data-analytics-id="fund_link_retry">{copy.primary}</Button>} />
        : (
          <section className={styles.chosen} aria-label={factor.name}>
            <p className={styles.figure} role="status">
              <span className="sr-only">{factor.name}: </span>
              {link ? <span><strong>{linkValue(link.value)}</strong> over {period}</span> : null}
              {span !== '1Y' && year ? <span>{linkValue(year.value)} over the last 12 months</span> : null}
            </p>
            {view === 'weeks' ? <Weeks own={own} factor={factor} line={line} count={link?.rows ?? 0} period={period} /> : line?.points.length ? (
              <>
                <p className={styles.counted}>Each date counts the year before it.{line.right === null ? '' : ` The range holds the link in ${line.right}% of dates.`}</p>
                <SeriesChart
                  key={factor.key} ariaLabel={`Correlation of ${own} with ${factor.name} over the year before each date`} headline="none" unit={LINK} ranges={[]} height="15rem"
                  series={[{ key: factor.key, label: 'Correlation', points: line.points }]} area={{ label: 'Range', points: line.range }} reference={{ value: 0, label: 'No link' }}
                />
              </>
            ) : <MissingValue variant="label" subject={`${factor.name} over time`} reason="Not measured" />}
          </section>
        )}
    </div>
  )
}

function Weeks({ own, factor: { name }, line, count, period }: { own: string; factor: Factor; line: LinkThrough | undefined; count: number; period: string }) {
  const { items, every } = useMemo(() => weeksDrawn(line, count), [line, count])
  if (!items.length) return <MissingValue variant="label" subject={`Weeks of ${name} over ${period}`} reason="Not measured" />
  return (
    <>
      {every > 1 ? <p className={styles.counted}>One week in {every} is drawn.</p> : null}
      <Suspense fallback={<Coming label="Loading weeks" />}>
        <ScatterPath ariaLabel={`Weeks of ${own} and of ${name}`} itemName="Week" x={{ label: name, unit: WEEKLY, signed: true }} y={{ label: own, unit: WEEKLY, signed: true }} items={items.map(({ date, own: y, other: x }) => ({ key: date, name: `Week to ${formatInstrumentDate(date)}`, x, y }))} />
      </Suspense>
    </>
  )
}
