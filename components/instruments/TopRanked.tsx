'use client'

import Link from 'next/link'
import { useState, type CSSProperties } from 'react'
import CompanyCard, { type CompanyRead } from '@/components/picks/ranking/CompanyCard'
import board from '@/components/picks/ranking/RankingBoard.module.css'
import { HeadParts, RowParts } from '@/components/picks/ranking/RankingParts'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { RANKED_ROWS } from '@/lib/instruments/ranked'
import { PICK_READING_CONTENT, PICK_READING_KEYS, PICK_READING_TO_SLUG, type PickReadingKey } from '@/lib/picks-content'
import type { BoardRow } from '@/lib/ranking-board'
import styles from './TopRanked.module.css'

const LABELS = Object.fromEntries(PICK_READING_KEYS.map((key) => [key, { label: PICK_READING_CONTENT[key].label }])) as Record<PickReadingKey, { label: string }>

/**
 * A page's companies in the site's three rankings, drawn as the Rankings page draws them: its
 * rows, its measures and the card of the one being read. The card opens on the ranking's `first`,
 * one of the rows, never the top of the list, which would read as "buy this one" (FV-96).
 *
 * Usage: `<TopRanked label="Company rankings" rows={rows} read={cards} first={opens} hrefOf={pageOf} />`
 */
export default function TopRanked({ label, rows, read, first, hrefOf, onRetry }: {
  label: string
  rows: Record<PickReadingKey, readonly BoardRow[]>
  read: (symbol: string) => CompanyRead
  first: Readonly<Record<PickReadingKey, string>>
  /** The page of a company, or undefined for one that has none. */
  hrefOf: (symbol: string) => string | undefined
  onRetry?: (symbol: string) => void
}) {
  const [reading, setReading] = useState<PickReadingKey>('longTerm')
  const [pressed, setPressed] = useState<string | null>(null)
  const shown = rows[reading].slice(0, RANKED_ROWS)
  // A company pressed in one ranking stays only while the other one shows it too.
  const { symbol: chosen, name } = shown.find((row) => row.symbol === pressed) ?? shown.find((row) => row.symbol === first[reading]) ?? shown[0]
  return (
    <ResearchChapter
      id="rankings"
      label={label}
      actions={<SegmentedControl options={PICK_READING_KEYS} optionDetails={LABELS} value={reading} onChange={setReading} ariaLabel="Ranking" analyticsId="instrument_ranking" />}
      aside={<div className={`${board.card} ${styles.card}`}><CompanyCard symbol={chosen} name={name} read={read(chosen)} reading={reading} href={hrefOf(chosen) ?? null} onRetry={() => onRetry?.(chosen)} /></div>}
    >
      <div className={styles.board}>
        <div className={board.head}><HeadParts reading={reading} /><span className={board.headScore}>Score</span></div>
        <ol className={board.list} aria-label={`${PICK_READING_CONTENT[reading].label} ranking`}>
          {shown.map((row, index) => (
            <li key={row.symbol} className={board.item} data-selected={row.symbol === chosen ? '' : undefined} style={{ '--i': index } as CSSProperties}>
              <div className={board.row}>
                <span className={board.rank}>{String(index + 1).padStart(2, '0')}</span>
                <button type="button" className={board.identity} aria-pressed={row.symbol === chosen} onClick={() => setPressed(row.symbol)} data-analytics-id="instrument_ranking_row">
                  <span className={board.ticker}>{row.symbol}</span>
                  <span className={board.name}>{row.name}</span>
                </button>
                <RowParts row={row} reading={reading} />
                <span className={board.score}><span className="sr-only">Score </span>{row.score}</span>
              </div>
            </li>
          ))}
        </ol>
        <p className={styles.all}><Link prefetch={false} href={`/picks/${PICK_READING_TO_SLUG[reading]}`}>All rankings</Link></p>
      </div>
    </ResearchChapter>
  )
}
