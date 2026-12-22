'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import ScatterPath from '@/components/charts/ScatterPath'
import SeriesChart from '@/components/charts/SeriesChart'
import RankedBars from '@/components/instruments/RankedBars'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { FundExposure } from '@/lib/instruments/fund'
import styles from './MovedWith.module.css'

const LINK = { kind: 'index', decimals: 2 } as const

/**
 * What the fund moved with: a list of links to choose from, the chosen one's weeks as dots,
 * and whether the link held, year by year, with the range it could lie in.
 */
export default function MovedWith({ weeks, own, ownAxis, windows, factors }: FundExposure['link']) {
  const [span, setSpan] = useState(windows[1].key)
  const [key, setKey] = useState(factors[0].key)
  const chosen = factors.find((item) => item.key === key)!
  const count = windows.find((item) => item.key === span)!.weeks
  const dots = useMemo(() => {
    // Ten years of weeks are one ink blot: every third is drawn.
    const step = count > 200 ? 3 : 1
    const first = weeks.length - count
    return weeks.slice(-count).flatMap((date, index) => ((count - 1 - index) % step ? [] : [{ key: date, name: `Week to ${formatInstrumentDate(date)}`, x: chosen.moves[first + index], y: own[first + index] }]))
  }, [weeks, own, chosen, count])
  return (
    <div className={styles.root}>
      <ChoiceRow><ChoiceControl options={windows} value={span} onChange={setSpan} label="Window" analyticsId="fund_link_window" /></ChoiceRow>
      <div className={styles.grid}>
        <div className={styles.list}>
          <p className={styles.scale}>1 is always together, −1 always opposite</p>
          <RankedBars ariaLabel="Moved with" unit={LINK} signed="neutral" max={1} selected={key} onSelect={setKey} rows={[...factors].sort((a, b) => Math.abs(b.link[span]) - Math.abs(a.link[span])).map((item) => ({ key: item.key, name: item.name, value: item.link[span] }))} />
        </div>
        <div className={styles.through}>
          <h3>The link over the year before</h3>
          <SeriesChart
            key={chosen.key}
            ariaLabel={`Link with ${chosen.name} over time`}
            headline="level"
            unit={LINK}
            series={[chosen.through.series]}
            ranges={[]}
            area={{ label: 'Where it could lie', points: chosen.through.range }}
            reference={{ value: 0, label: 'No link' }}
            height="15rem"
          />
        </div>
        <div className={styles.dots}>
          <h3>{chosen.href ? <Link prefetch={false} href={chosen.href}>{chosen.name}</Link> : chosen.name}, week by week</h3>
          <ScatterPath ariaLabel={`Weeks of the fund and of ${chosen.name}`} itemName="Week" x={chosen.axis} y={ownAxis} items={dots} />
        </div>
      </div>
    </div>
  )
}
