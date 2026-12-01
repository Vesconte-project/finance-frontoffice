'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { SCORECARD_AXIS_LABELS, SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '@/lib/scorecard-types'
import type { WatchlistCompany } from '@/lib/watchlist-workspace'
import WatchlistSort from './WatchlistSort'
import { formatDay } from './dates'
import {
  axisHint,
  axisScore,
  ordinal,
  rankOf,
  sortCompanies,
  summarizeDimension,
  type DimensionSummary,
  type SortKey,
} from './watchlist-view'
import styles from './WatchlistMatrix.module.css'

// From this score the number sits just under the fill's top edge instead of above it.
const CAP_INSIDE = 66

const ROW_STATE: Record<Exclude<WatchlistCompany['state'], 'scored'>, string> = {
  building: 'Being built',
  not_scored: 'Not scored',
  unavailable: 'Unavailable',
}

type Hot = { ticker: string; key: ScorecardAxisKey | null }

/**
 * The watchlist as a matrix: one tile per company and dimension, its score as
 * a number over a fill as tall as the score, and a median row for the whole
 * list. Sorting by a dimension also widens its column into ranked bars with
 * the list's median through them. Pointing at a tile lights its row and column.
 */
export default function WatchlistMatrix({ companies }: { companies: WatchlistCompany[] }) {
  const [sort, setSort] = useState<SortKey>('list')
  const [hot, setHot] = useState<Hot | null>(null)
  const sorted = useMemo(() => sortCompanies(companies, sort), [companies, sort])
  const summaries = useMemo(
    () => Object.fromEntries(SCORECARD_AXIS_ORDER.map((key) => [key, summarizeDimension(companies, key)])) as Record<ScorecardAxisKey, DimensionSummary>,
    [companies],
  )
  const focus = sort === 'list' ? null : sort
  const columns = [
    'minmax(9rem, 1.45fr)',
    ...SCORECARD_AXIS_ORDER.map((key) => (key === focus ? 'minmax(0, 2.6fr)' : 'minmax(0, 1fr)')),
    '3.75rem',
  ].join(' ')

  return (
    <div className={styles.matrixView} data-watchlist-view="matrix">
      <WatchlistSort value={sort} onChange={setSort} />
      <div className={styles.matrixFrame}>
        <div
          role="table"
          aria-label="Watchlist"
          aria-rowcount={companies.length + 2}
          className={styles.matrix}
          style={{ '--matrix-columns': columns } as CSSProperties}
          data-watchlist-table=""
          data-focus={focus ?? undefined}
          data-hot-axis={hot?.key ?? undefined}
          onPointerLeave={() => setHot(null)}
        >
          <div role="rowgroup" className={styles.mGroup}>
            <div role="row" className={styles.mHead}>
              <span role="columnheader" className={styles.mCorner}>Company</span>
              {SCORECARD_AXIS_ORDER.map((key) => {
                const summary = summaries[key]
                return (
                  <span
                    key={key}
                    role="columnheader"
                    aria-sort={sort === key ? 'descending' : 'none'}
                    className={styles.mHeadAxis}
                    data-axis-head={key}
                    data-focus={focus === key ? 'true' : undefined}
                    data-hot={hot?.key === key ? 'true' : undefined}
                  >
                    <span className={styles.mHeadName}>{SCORECARD_AXIS_LABELS[key]}</span>
                    <span className={styles.mHeadCount} data-strip-count="">{summary.points.length}/{summary.total}</span>
                  </span>
                )
              })}
              <span role="columnheader" className={styles.mHeadDate}>As of</span>
            </div>
          </div>
          <div role="rowgroup" className={styles.mGroup}>
            {sorted.map((company, index) => (
              <MatrixRow
                key={company.ticker}
                company={company}
                index={index}
                focus={focus}
                summaries={summaries}
                hot={hot?.ticker === company.ticker ? hot : null}
                onHot={setHot}
              />
            ))}
          </div>
          <div role="rowgroup" className={styles.mGroup}>
            <div role="row" className={styles.mRow} data-matrix-summary="">
              <span role="rowheader" className={styles.mSummaryLabel}>Median</span>
              {SCORECARD_AXIS_ORDER.map((key) => (
                <SummaryTile key={key} summary={summaries[key]} focus={focus === key} />
              ))}
              <span role="cell" className={styles.mDate} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function MatrixRow({
  company,
  index,
  focus,
  summaries,
  hot,
  onHot,
}: {
  company: WatchlistCompany
  index: number
  focus: ScorecardAxisKey | null
  summaries: Record<ScorecardAxisKey, DimensionSummary>
  hot: Hot | null
  onHot: (hot: Hot | null) => void
}) {
  const { ticker, name, scorecard, state } = company
  const asOf = state === 'scored' && scorecard?.asOf ? formatDay(scorecard.asOf) : null
  const when = state === 'scored' ? asOf : ROW_STATE[state]
  return (
    <div
      role="row"
      className={styles.mRow}
      style={{ '--i': index } as CSSProperties}
      data-watchlist-row={ticker}
      data-state={state}
      data-active={hot ? 'true' : undefined}
      onPointerEnter={() => onHot({ ticker, key: null })}
      onFocus={() => onHot({ ticker, key: null })}
      onBlur={() => onHot(null)}
    >
      <span role="rowheader" className={styles.mIdentity}>
        <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}`} className={styles.mLink}>
          <span className={styles.mTicker}>{ticker}</span>
          {name ? <span className={styles.mName} title={name}>{name}</span> : null}
          {when ? <span className={styles.mWhen} aria-hidden="true">{when}</span> : null}
        </Link>
      </span>
      {SCORECARD_AXIS_ORDER.map((key) => {
        const score = axisScore(company, key)
        const label = SCORECARD_AXIS_LABELS[key]
        const summary = summaries[key]
        const rank = score === null ? null : rankOf(summary, ticker)
        return (
          <span
            key={key}
            role="cell"
            className={styles.tile}
            data-axis={key}
            data-focus={focus === key ? 'true' : undefined}
            data-hot={hot?.key === key ? 'true' : undefined}
            data-missing={score === null ? 'true' : undefined}
            data-cap={score !== null && score >= CAP_INSIDE ? 'inside' : undefined}
            style={score === null ? undefined : ({ '--s': `${score}%` } as CSSProperties)}
            data-rank={rank ? ordinal(rank) : undefined}
            data-count={rank ? summary.points.length : undefined}
            aria-label={score === null ? `${label}: no score` : undefined}
            title={score === null ? axisHint(company, key) ?? undefined : undefined}
            onPointerEnter={() => onHot({ ticker, key })}
          >
            {score === null ? (
              <span className={styles.mMissing}>—</span>
            ) : (
              <>
                <span className={styles.tileFill} aria-hidden="true" />
                <span className={styles.tileValue}>{Math.round(score)}</span>
                <span className={styles.tileTrack} aria-hidden="true">
                  <span className={styles.tileBar} />
                  {summary.median !== null ? (
                    <span className={styles.tileMedian} style={{ '--m': `${summary.median}%` } as CSSProperties} />
                  ) : null}
                </span>
              </>
            )}
          </span>
        )
      })}
      <span role="cell" className={styles.mDate}>
        {state === 'scored' ? (
          asOf ? <time dateTime={scorecard?.asOf ?? undefined} data-as-of="">{asOf}</time> : null
        ) : (
          <span data-row-state={state}>{ROW_STATE[state]}</span>
        )}
      </span>
    </div>
  )
}

/** The list's middle score on a dimension, over the same fill, with its lowest–highest range. */
function SummaryTile({ summary, focus }: { summary: DimensionSummary; focus: boolean }) {
  const label = SCORECARD_AXIS_LABELS[summary.key]
  const { median, low, high } = summary
  if (median === null || !low || !high) {
    return (
      <span role="cell" className={styles.tile} data-summary="" data-missing="true" aria-label={`${label}: no score`}>
        <span className={styles.mMissing}>—</span>
      </span>
    )
  }
  return (
    <span
      role="cell"
      className={styles.tile}
      data-summary=""
      data-axis={summary.key}
      data-focus={focus ? 'true' : undefined}
      data-cap={median >= CAP_INSIDE ? 'inside' : undefined}
      style={{ '--s': `${median}%` } as CSSProperties}
      aria-label={`${label}: median ${Math.round(median)}, from ${Math.round(low.score)} to ${Math.round(high.score)}`}
    >
      <span className={styles.tileFill} aria-hidden="true" />
      <span className={styles.tileValue} aria-hidden="true">{Math.round(median)}</span>
      <span className={styles.tileRange} aria-hidden="true">
        {Math.round(low.score)}–{Math.round(high.score)}
      </span>
      <span className={styles.tileTrack} aria-hidden="true">
        <span className={styles.tileSpan} style={{ '--from': `${low.score}%`, '--to': `${high.score}%` } as CSSProperties} />
        <span className={styles.tileMedian} style={{ '--m': `${median}%` } as CSSProperties} />
      </span>
    </span>
  )
}
