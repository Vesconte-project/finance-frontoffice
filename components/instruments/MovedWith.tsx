'use client'

import { lazy, Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import RankedBars from '@/components/instruments/RankedBars'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import LoadingPulse from '@/components/ui/LoadingPulse'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { Factor, Link as Tie, Links } from '@/lib/instruments/links'
import styles from './MovedWith.module.css'

/** Fetched when a reader first asks for the weeks. The other chart is one that these pages already draw. */
const ScatterPath = lazy(() => import('@/components/charts/ScatterPath'))
const LINK = { kind: 'index', decimals: 2 } as const
const VIEWS = [{ key: 'time', label: 'Over time' }, { key: 'weeks', label: 'By week' }] as const
type View = (typeof VIEWS)[number]['key']
const unclear = ({ low, high }: Tie) => low !== undefined && high !== undefined && low <= 0 && high >= 0

/**
 * What a fund or a coin moved with: a short list at rest. Choosing a name opens, under the list,
 * whether the link held through the years, with the range it could lie in, or its weeks as dots.
 * A link whose range holds zero is said to be unclear, where the backend gives the range.
 */
export default function MovedWith({ ownAxis, windows, factors }: Links) {
  const [span, setSpan] = useState((windows[1] ?? windows[0]).key)
  const [key, setKey] = useState<string | null>(null)
  const [view, setView] = useState<View>('time')
  const window = windows.find((item) => item.key === span)!
  // Not every one goes back as far as the window.
  const rows = factors.flatMap((item) => (item.link[span] ? [{ ...item, held: item.link[span] }] : [])).sort((a, b) => Math.abs(b.held.tie) - Math.abs(a.held.tie))
  const chosen = rows.find((item) => item.key === key)
  return (
    <div className={styles.root} data-spread-path="">
      <ChoiceRow><ChoiceControl options={windows} value={span} onChange={setSpan} label="Window" analyticsId="fund_link_window" /></ChoiceRow>
      <p className={styles.scale}>1 is always together, −1 always opposite</p>
      <RankedBars ariaLabel="Correlation" unit={LINK} signed="neutral" max={1} selected={key ?? undefined} onSelect={(next) => setKey(next === key ? null : next)} rows={rows.map((item) => ({ key: item.key, name: item.name, basis: unclear(item.held) ? `${item.code}, no clear link` : item.code, value: item.held.tie }))} />
      {chosen ? (
        <section className={styles.chosen} aria-label={chosen.name} aria-live="polite">
          <div className={styles.head}>
            <h3><Link prefetch={false} href={chosen.href}>{chosen.name}</Link></h3>
            <ChoiceControl options={VIEWS} value={view} onChange={setView} label="View" analyticsId="fund_link_view" />
          </div>
          <p className={styles.figure}>
            <span><strong>{formatSignedInstrumentValue(chosen.held.tie, LINK)}</strong> over {window.label}</span>
            {chosen.held.low !== undefined && chosen.held.high !== undefined ? <span>Between {formatSignedInstrumentValue(chosen.held.low, LINK)} and {formatSignedInstrumentValue(chosen.held.high, LINK)}, with about 95% confidence</span> : null}
            {span !== '1Y' && chosen.through.series.points.length ? <span>{formatSignedInstrumentValue(chosen.through.series.points.at(-1)!.value, LINK)} over the last 12 months</span> : null}
          </p>
          {view === 'time' ? <p className={styles.scale}>Each date counts the year before it</p> : null}
          {view === 'time' ? (
            <SeriesChart
              key={chosen.key}
              ariaLabel={`Correlation with ${chosen.name} over the year before each date`}
              headline="none"
              unit={LINK}
              series={[chosen.through.series]}
              ranges={[]}
              area={{ label: 'Margin of error', points: chosen.through.range }}
              reference={{ value: 0, label: 'No link' }}
              height="15rem"
            />
          ) : <Weeks factor={chosen} ownAxis={ownAxis} count={chosen.held.weeks} />}
        </section>
      ) : null}
    </div>
  )
}

function Weeks({ factor: { name, axis, weeks }, ownAxis, count }: Pick<Links, 'ownAxis'> & { factor: Factor; count: number }) {
  const dots = useMemo(() => {
    // Ten years of weeks are one ink blot: every third is drawn.
    const step = count > 200 ? 3 : 1
    const first = weeks.dates.length - count
    return weeks.dates.slice(-count).flatMap((date, index) => ((count - 1 - index) % step ? [] : [{ key: date, name: `Week to ${formatInstrumentDate(date)}`, x: weeks.other[first + index], y: weeks.own[first + index] }]))
  }, [weeks, count])
  return (
    <Suspense fallback={<div className={styles.coming}><LoadingPulse label="Loading weeks" /></div>}>
      <ScatterPath ariaLabel={`Weeks of ${ownAxis.label} and of ${name}`} itemName="Week" x={axis} y={ownAxis} items={dots} />
    </Suspense>
  )
}
