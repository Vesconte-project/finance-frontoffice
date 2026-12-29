'use client'

import { lazy, Suspense, useMemo, useState } from 'react'
import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import RankedBars from '@/components/instruments/RankedBars'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import LoadingPulse from '@/components/ui/LoadingPulse'
import LinkFigures from '@/components/instruments/LinkFigures'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { doubtWords, LINK, linkValue, SCALE, type Factor, type Links } from '@/lib/instruments/links'
import styles from './MovedWith.module.css'

/** Fetched when a reader first asks for the weeks. The other chart is one that these pages already draw. */
const ScatterPath = lazy(() => import('@/components/charts/ScatterPath'))
const VIEWS = [{ key: 'time', label: 'Over time' }, { key: 'weeks', label: 'By week' }] as const
type View = (typeof VIEWS)[number]['key']

/**
 * What a fund or a coin moved with, the closest first: each with its link, the range it lies in and how often luck does as much.
 * Choosing a name opens, under the list, the link through the years with its range, or its weeks as dots.
 */
export default function MovedWith({ ownAxis, windows, factors }: Links) {
  const [span, setSpan] = useState((windows[1] ?? windows[0]).key)
  const [key, setKey] = useState<string | null>(null)
  const [view, setView] = useState<View>('time')
  const window = windows.find((item) => item.key === span)!
  // Not every one goes back as far as the window.
  const rows = factors.flatMap((item) => (item.link[span] ? [{ ...item, held: item.link[span] }] : [])).sort((a, b) => Math.abs(b.held.value) - Math.abs(a.held.value))
  const chosen = rows.find((item) => item.key === key)
  return (
    <div className={styles.root} data-spread-path="">
      <ChoiceRow><ChoiceControl options={windows} value={span} onChange={setSpan} label="Window" analyticsId="fund_link_window" /></ChoiceRow>
      <p className={styles.scale}>{SCALE}</p>
      <RankedBars ariaLabel="Correlation" unit={LINK} signed="neutral" max={1} selected={key ?? undefined} onSelect={(next) => setKey(next === key ? null : next)} rows={rows.map((item) => ({ key: item.key, name: item.name, basis: item.code, value: item.held.value, under: doubtWords(item.held) }))} />
      <LinkFigures caption={`Links of ${ownAxis.label}, ${window.label}`} each="Weeks" rows={rows.map(({ key: id, name, held }) => ({ key: id, name, link: held }))} />
      {chosen ? (
        <section className={styles.chosen} aria-label={chosen.name} aria-live="polite">
          <div className={styles.head}>
            <h3><Link prefetch={false} href={chosen.href}>{chosen.name}</Link></h3>
            <ChoiceControl options={VIEWS} value={view} onChange={setView} label="View" analyticsId="fund_link_view" />
          </div>
          <p className={styles.figure}>
            <span><strong>{linkValue(chosen.held.value)}</strong> over {window.label}</span>
            {span !== '1Y' && chosen.through.series.points.length ? <span>{linkValue(chosen.through.series.points.at(-1)!.value)} over the last 12 months</span> : null}
          </p>
          {view === 'time' ? <p className={styles.scale}>Each date counts the year before it{chosen.through.right === null ? '' : `. Of 100 dates picked at random, the shaded range holds the link in ${chosen.through.right}`}</p> : null}
          {view === 'time' ? (
            <SeriesChart
              key={chosen.key}
              ariaLabel={`Correlation with ${chosen.name} over the year before each date`}
              headline="none"
              unit={LINK}
              series={[chosen.through.series]}
              ranges={[]}
              area={{ label: 'Range', points: chosen.through.range }}
              reference={{ value: 0, label: 'No link' }}
              height="15rem"
            />
          ) : <Weeks factor={chosen} ownAxis={ownAxis} count={chosen.held.rows} />}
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
