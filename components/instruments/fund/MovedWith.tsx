'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import ScatterPath from '@/components/charts/ScatterPath'
import SeriesChart from '@/components/charts/SeriesChart'
import RankedBars from '@/components/instruments/RankedBars'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { Factor, FundExposure } from '@/lib/instruments/fund'
import styles from './MovedWith.module.css'

const LINK = { kind: 'index', decimals: 2 } as const
const VIEWS = [{ key: 'time', label: 'Over time' }, { key: 'weeks', label: 'Week by week' }] as const
type View = (typeof VIEWS)[number]['key']

/**
 * What the fund moved with: a short list at rest. Choosing a name opens, under the list,
 * whether the link held through the years, with the range it could lie in, or its weeks as dots.
 */
export default function MovedWith({ weeks, own, ownAxis, windows, factors }: FundExposure['link']) {
  const [span, setSpan] = useState(windows[1].key)
  const [key, setKey] = useState<string | null>(null)
  const [view, setView] = useState<View>('time')
  const chosen = factors.find((item) => item.key === key)
  return (
    <div className={styles.root} data-spread-path="">
      <ChoiceRow><ChoiceControl options={windows} value={span} onChange={setSpan} label="Window" analyticsId="fund_link_window" /></ChoiceRow>
      <p className={styles.scale}>1 is always together, −1 always opposite</p>
      <RankedBars ariaLabel="Moved with" unit={LINK} signed="neutral" max={1} selected={key ?? undefined} onSelect={(next) => setKey(next === key ? null : next)} rows={[...factors].sort((a, b) => Math.abs(b.link[span]) - Math.abs(a.link[span])).map((item) => ({ key: item.key, name: item.name, value: item.link[span] }))} />
      {chosen ? (
        <section className={styles.chosen} aria-label={chosen.name} aria-live="polite">
          <div className={styles.head}>
            <h3>{chosen.href ? <Link prefetch={false} href={chosen.href}>{chosen.name}</Link> : chosen.name}</h3>
            <ChoiceControl options={VIEWS} value={view} onChange={setView} label="View" analyticsId="fund_link_view" />
          </div>
          {view === 'time' ? <p className={styles.scale}>Each date counts the year before it</p> : null}
          {view === 'time' ? (
            <SeriesChart
              key={chosen.key}
              ariaLabel={`Link with ${chosen.name} over the year before each date`}
              headline="level"
              unit={LINK}
              series={[chosen.through.series]}
              ranges={[]}
              area={{ label: 'Where it could lie', points: chosen.through.range }}
              reference={{ value: 0, label: 'No link' }}
              height="15rem"
            />
          ) : <Weeks factor={chosen} weeks={weeks} own={own} ownAxis={ownAxis} count={windows.find((item) => item.key === span)!.weeks} />}
        </section>
      ) : null}
    </div>
  )
}

function Weeks({ factor, weeks, own, ownAxis, count }: Pick<FundExposure['link'], 'weeks' | 'own' | 'ownAxis'> & { factor: Factor; count: number }) {
  const dots = useMemo(() => {
    // Ten years of weeks are one ink blot: every third is drawn.
    const step = count > 200 ? 3 : 1
    const first = weeks.length - count
    return weeks.slice(-count).flatMap((date, index) => ((count - 1 - index) % step ? [] : [{ key: date, name: `Week to ${formatInstrumentDate(date)}`, x: factor.moves[first + index], y: own[first + index] }]))
  }, [weeks, own, factor, count])
  return <ScatterPath ariaLabel={`Weeks of the fund and of ${factor.name}`} itemName="Week" x={factor.axis} y={ownAxis} items={dots} />
}
