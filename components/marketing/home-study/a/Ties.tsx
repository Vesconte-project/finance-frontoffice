'use client'

import Link from 'next/link'
import MiniLine from '@/components/instruments/MiniLine'
import { formatFullDay } from '@/lib/format-date'
import { useTween } from './useTween'
import { WEEK, nameOf, tiesOf, yearOf } from './week-sample'
import styles from './Week.module.css'

const MOVE_MS = 320

/** Who a company moves with, strongest first: each one's twelve months over its own, as the instrument pages draw two that are compared. */
export default function Ties({ symbol, count, onChoose }: { symbol: string; count: number; onChoose: (symbol: string) => void }) {
  const ties = tiesOf(symbol, count)
  const years = [symbol, ...ties].map(yearOf)
  const points = years[0].length
  const shown = useTween(years.flat(), MOVE_MS)
  const line = (index: number) => shown.slice(index * points, (index + 1) * points)

  return (
    <section className={styles.block} aria-labelledby="ties-title">
      <header className={styles.head}>
        <h2 id="ties-title" className={styles.title}>Moves together</h2>
        <p className={styles.meta}>{formatFullDay(WEEK)}<span className={styles.sample}>Sample</span></p>
      </header>
      <div className={styles.plate} contentEditable={false}>
        <p className={styles.columns} data-list="ties" aria-live="polite"><span className={styles.subject}><i aria-hidden="true" />{nameOf(symbol)}</span><span className={styles.end}>12 months</span></p>
        <ol className={styles.rows} aria-label={`Moves with ${nameOf(symbol)}, strongest first`}>
          {ties.map((tie, index) => (
            // Keyed by place, as the ranking is: another company redraws the same lines.
            <li key={index} className={styles.row} data-list="ties">
              <button type="button" className={styles.company} onClick={() => onChoose(tie)}><b>{tie}</b><span>{nameOf(tie)}</span></button>
              <MiniLine values={line(index + 1)} behind={line(0)} className={styles.pair} />
            </li>
          ))}
        </ol>
        <Link prefetch={false} href="/markets/network" className={styles.link}>Open the atlas <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  )
}
