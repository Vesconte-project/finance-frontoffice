'use client'

import Link from 'next/link'
import { useState } from 'react'
import { HeadParts, RowParts } from '@/components/picks/ranking/RankingParts'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { formatFullDay } from '@/lib/format-date'
import { PICK_READING_CONTENT, PICK_READING_KEYS, type PickReadingKey } from '@/lib/picks-content'
import Ties from './Ties'
import { WEEK, rankingOf } from './week-sample'
import styles from './Week.module.css'

const LABELS = PICK_READING_KEYS.map((key) => PICK_READING_CONTENT[key].label)

/** The first places of this week's rankings, in the rows of the rankings board, and beside them who the chosen company moves with. */
export default function Week() {
  const [reading, setReading] = useState<PickReadingKey>('longTerm')
  const rows = rankingOf(reading)
  const [chosen, setChosen] = useState(rows[0].symbol)
  const { label, slug } = PICK_READING_CONTENT[reading]
  const rank = (next: string) => {
    const key = PICK_READING_KEYS[LABELS.indexOf(next)]!
    setReading(key)
    setChosen(rankingOf(key)[0].symbol)
  }

  return (
    <>
      <section className={styles.block} aria-labelledby="week-title">
        <header className={styles.head}>
          <h2 id="week-title" className={styles.title}>This week’s ranking</h2>
          <SegmentedControl options={LABELS} value={label} onChange={rank} ariaLabel="Ranking" analyticsId="home_week_ranking" />
          <p className={styles.meta}>{formatFullDay(WEEK)}<span className={styles.sample}>Sample</span></p>
        </header>
        <div className={styles.plate} contentEditable={false}>
          <div className={styles.columns} aria-hidden="true">
            <span /><span>Company</span><HeadParts reading={reading} /><span className={styles.end}>Score</span>
          </div>
          <ol className={styles.rows}>
            {rows.map((row, index) => (
              // Keyed by place: a new ranking moves the bars of the same row.
              <li key={index} className={styles.row} data-chosen={row.symbol === chosen ? '' : undefined}>
                <span className={styles.rank}>{String(index + 1).padStart(2, '0')}</span>
                <button type="button" className={styles.company} aria-pressed={row.symbol === chosen} onClick={() => setChosen(row.symbol)}>
                  <b>{row.symbol}</b><span>{row.name}</span>
                </button>
                <RowParts row={row} reading={reading} />
                <span className={styles.score}>{row.score}</span>
              </li>
            ))}
          </ol>
          <Link prefetch={false} href={`/picks/${slug}`} className={styles.link}>Open the ranking <span aria-hidden="true">→</span></Link>
        </div>
      </section>
      <Ties symbol={chosen} count={rows.length} onChoose={setChosen} />
    </>
  )
}
