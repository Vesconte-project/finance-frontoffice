'use client'

import { useState } from 'react'
import { HeadParts, RowParts } from '@/components/picks/ranking/RankingParts'
import board from '@/components/picks/ranking/RankingBoard.module.css'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { PICK_READING_CONTENT, PICK_READING_KEYS, type PickReadingKey } from '@/lib/picks-content'
import type { BoardRow } from '@/lib/ranking-board'
import { cn } from '@/lib/utils'
import styles from './SampleRanking.module.css'

const LABELS = Object.fromEntries(PICK_READING_KEYS.map((key) => [key, { label: PICK_READING_CONTENT[key].label }])) as Record<PickReadingKey, { label: string }>

/** The top of a ranking as the ranking pages draw it, with made-up companies. */
export default function SampleRanking({ rows }: { rows: Record<PickReadingKey, readonly BoardRow[]> }) {
  const [reading, setReading] = useState<PickReadingKey>('longTerm')
  return (
    <div className={cn(board.stage, styles.board)} data-ranking-board={reading}>
      <div className={styles.bar}>
        <SegmentedControl options={PICK_READING_KEYS} optionDetails={LABELS} value={reading} onChange={setReading} ariaLabel="Rankings" className={board.switch} />
        <p>Example, made-up companies</p>
      </div>
      <div className={board.head}>
        <HeadParts reading={reading} />
        <span className={board.headScore}>Score</span>
      </div>
      <ol className={board.list} aria-label={`${LABELS[reading].label} ranking, example`}>
        {rows[reading].map((row, index) => (
          <li key={row.symbol} className={board.item}>
            <div className={board.row}>
              <span className={board.rank}>{String(index + 1).padStart(2, '0')}</span>
              <span className={styles.name}>{row.name}</span>
              <RowParts row={row} reading={reading} />
              <span className={board.score}><span className="sr-only">Score </span>{row.score}</span>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
