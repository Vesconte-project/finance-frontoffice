'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { SCORECARD_AXIS_LABELS, SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '@/lib/scorecard-types'
import type { WatchlistCompany, WatchlistScoreState } from '@/lib/watchlist-workspace'
import { formatDay } from './dates'
import styles from './Personal.module.css'

type SortKey = 'list' | ScorecardAxisKey

/** What a row shows in place of its date when none of its scores arrived. */
const ROW_STATE: Record<Exclude<WatchlistScoreState, 'scored'>, string> = {
  building: 'Being built',
  not_scored: 'Not scored',
  unavailable: 'Unavailable',
}

function axisOf(company: WatchlistCompany, key: ScorecardAxisKey) {
  return company.scorecard?.axes.find((axis) => axis.key === key) ?? null
}

function axisScore(company: WatchlistCompany, key: ScorecardAxisKey): number | null {
  if (company.state !== 'scored') return null
  const axis = axisOf(company, key)
  return axis && axis.available && axis.score !== null ? axis.score : null
}

/** Highest score first; companies without that score keep your order at the end. */
function sortCompanies(companies: WatchlistCompany[], key: SortKey): WatchlistCompany[] {
  if (key === 'list') return companies
  return companies
    .map((company, index) => ({ company, index, score: axisScore(company, key) }))
    .sort((a, b) => {
      if (a.score === null || b.score === null) return a.score === b.score ? a.index - b.index : a.score === null ? 1 : -1
      return b.score - a.score || a.index - b.index
    })
    .map((item) => item.company)
}

/**
 * The watchlist as a table: each company, its five dimension scores (0–100) as
 * a number over a bar, and the day the scores are from. A dimension's header
 * sorts by it; pressing it again restores your order.
 */
export default function WatchlistTable({ companies }: { companies: WatchlistCompany[] }) {
  const [sort, setSort] = useState<SortKey>('list')
  const sorted = useMemo(() => sortCompanies(companies, sort), [companies, sort])

  return (
    <div role="table" aria-label="Watchlist" aria-rowcount={companies.length + 1} className={styles.table} data-watchlist-table="">
      <div role="rowgroup">
        <div role="row" className={styles.headRow}>
          <span role="columnheader" className={styles.colCompany}>Company</span>
          {SCORECARD_AXIS_ORDER.map((key) => (
            <span key={key} role="columnheader" aria-sort={sort === key ? 'descending' : 'none'} className={styles.colAxis}>
              <button
                type="button"
                className={styles.sortButton}
                data-sorted={sort === key ? 'true' : undefined}
                onClick={() => setSort((current) => (current === key ? 'list' : key))}
              >
                {SCORECARD_AXIS_LABELS[key]}
                <span className={styles.sortMark} aria-hidden="true">↓</span>
              </button>
            </span>
          ))}
          <span role="columnheader" className={styles.colDate}>As of</span>
        </div>
      </div>
      <div role="rowgroup">
        {sorted.map((company, index) => (
          <Row key={company.ticker} company={company} index={index} sort={sort} />
        ))}
      </div>
    </div>
  )
}

function Row({ company, index, sort }: { company: WatchlistCompany; index: number; sort: SortKey }) {
  const { ticker, name, scorecard, state } = company
  const asOf = state === 'scored' && scorecard?.asOf ? formatDay(scorecard.asOf) : null
  return (
    <div role="row" className={styles.row} style={{ '--i': index } as CSSProperties} data-watchlist-row={ticker} data-state={state}>
      <span role="rowheader" className={styles.identity}>
        <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}`} className={styles.identityLink}>
          <span className={styles.ticker}>{ticker}</span>
          {name ? <span className={styles.name} title={name}>{name}</span> : null}
        </Link>
      </span>
      {SCORECARD_AXIS_ORDER.map((key) => {
        const score = axisScore(company, key)
        const label = SCORECARD_AXIS_LABELS[key]
        const hint = score === null ? axisOf(company, key)?.hint ?? undefined : undefined
        return (
          <span
            key={key}
            role="cell"
            className={styles.axis}
            data-axis={key}
            data-sorted={sort === key ? 'true' : undefined}
            aria-label={score === null ? `${label}: no score` : undefined}
            title={hint}
          >
            {score === null ? (
              <span className={styles.missing}>—</span>
            ) : (
              <>
                <span className={styles.value}>{Math.round(score)}</span>
                <span className={styles.track} aria-hidden="true">
                  <span className={styles.fill} style={{ '--w': `${Math.max(0, Math.min(100, score))}%` } as CSSProperties} />
                </span>
              </>
            )}
          </span>
        )
      })}
      <span role="cell" className={styles.date}>
        {state === 'scored' ? (
          asOf ? <time dateTime={scorecard?.asOf ?? undefined} data-as-of="">{asOf}</time> : null
        ) : (
          <span data-row-state={state}>{ROW_STATE[state]}</span>
        )}
      </span>
    </div>
  )
}
