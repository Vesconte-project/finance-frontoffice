'use client'

import { useMemo, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { SCORECARD_AXIS_LABELS, SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '@/lib/scorecard-types'
import type { WatchlistCompany } from '@/lib/watchlist-workspace'
import ScoreRose from './ScoreRose'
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
import styles from './Watchlist.module.css'

/** What a row shows in place of its date when none of its scores arrived. */
const ROW_STATE: Record<Exclude<WatchlistCompany['state'], 'scored'>, string> = {
  building: 'Being built',
  not_scored: 'Not scored',
  unavailable: 'Unavailable',
}

function scoresOf(company: WatchlistCompany): Record<ScorecardAxisKey, number | null> | null {
  if (company.state !== 'scored') return null
  return Object.fromEntries(SCORECARD_AXIS_ORDER.map((key) => [key, axisScore(company, key)])) as Record<ScorecardAxisKey, number | null>
}

/**
 * The watchlist as profiles: each company's five scores as a rose beside the
 * numbers, and beside the list, where your companies sit on each dimension.
 * Pointing at or focusing a company lights it in both; pressing its rose keeps
 * it lit. With nothing picked, the first company of the current order is lit.
 */
export default function WatchlistProfiles({ companies }: { companies: WatchlistCompany[] }) {
  const [sort, setSort] = useState<SortKey>('list')
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const sorted = useMemo(() => sortCompanies(companies, sort), [companies, sort])
  const summaries = useMemo(() => SCORECARD_AXIS_ORDER.map((key) => summarizeDimension(companies, key)), [companies])
  const lead = sorted.find((company) => company.state === 'scored')?.ticker ?? null
  const active = hovered ?? pinned ?? lead
  const emphasis = sort === 'list' ? null : sort

  return (
    <div className={styles.profiles} data-watchlist-view="profiles">
      <WatchlistSort value={sort} onChange={setSort} />
      <div className={styles.profilesBody}>
        <div className={styles.listFrame}>
          <div
            role="table"
            aria-label="Watchlist"
            aria-rowcount={companies.length + 1}
            className={styles.list}
            data-watchlist-table=""
            onPointerLeave={() => setHovered(null)}
          >
            <div role="rowgroup">
              <div role="row" className={styles.listHead}>
                <span role="columnheader" className={styles.srOnly}>Profile</span>
                <span role="columnheader" className={styles.headCompany}>Company</span>
                {SCORECARD_AXIS_ORDER.map((key) => (
                  <span
                    key={key}
                    role="columnheader"
                    aria-sort={sort === key ? 'descending' : 'none'}
                    className={styles.headAxis}
                    data-sorted={sort === key ? 'true' : undefined}
                  >
                    {SCORECARD_AXIS_LABELS[key]}
                  </span>
                ))}
                <span role="columnheader" className={styles.headDate}>As of</span>
              </div>
            </div>
            <div role="rowgroup">
              {sorted.map((company, index) => (
                <ProfileRow
                  key={company.ticker}
                  company={company}
                  index={index}
                  emphasis={emphasis}
                  active={active === company.ticker}
                  pinned={pinned === company.ticker}
                  onHover={setHovered}
                  onPin={(ticker) => setPinned((current) => (current === ticker ? null : ticker))}
                />
              ))}
            </div>
          </div>
        </div>
        <ListStrips summaries={summaries} active={active} sort={sort} onActive={setHovered} />
      </div>
    </div>
  )
}

function ProfileRow({
  company,
  index,
  emphasis,
  active,
  pinned,
  onHover,
  onPin,
}: {
  company: WatchlistCompany
  index: number
  emphasis: ScorecardAxisKey | null
  active: boolean
  pinned: boolean
  onHover: (ticker: string | null) => void
  onPin: (ticker: string) => void
}) {
  const { ticker, name, scorecard, state } = company
  const scores = scoresOf(company)
  const asOf = state === 'scored' && scorecard?.asOf ? formatDay(scorecard.asOf) : null
  return (
    <div
      role="row"
      className={styles.row}
      style={{ '--i': index } as CSSProperties}
      data-watchlist-row={ticker}
      data-state={state}
      data-active={active ? 'true' : undefined}
      data-pinned={pinned ? 'true' : undefined}
      onPointerEnter={() => onHover(ticker)}
      onFocus={() => onHover(ticker)}
      onBlur={() => onHover(null)}
    >
      <span role="cell" className={styles.roseCell}>
        {scores ? (
          <button
            type="button"
            className={styles.roseButton}
            aria-pressed={pinned}
            aria-label={`Highlight ${ticker}`}
            onClick={() => onPin(ticker)}
          >
            <ScoreRose scores={scores} emphasis={emphasis} size={50} />
          </button>
        ) : (
          <ScoreRose scores={null} size={50} />
        )}
      </span>
      <span role="rowheader" className={styles.identity}>
        <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}`} className={styles.identityLink}>
          <span className={styles.ticker}>{ticker}</span>
          {name ? <span className={styles.name} title={name}>{name}</span> : null}
        </Link>
      </span>
      {SCORECARD_AXIS_ORDER.map((key) => {
        const score = axisScore(company, key)
        const label = SCORECARD_AXIS_LABELS[key]
        return (
          <span
            key={key}
            role="cell"
            className={styles.axis}
            data-axis={key}
            data-label={label}
            data-sorted={emphasis === key ? 'true' : undefined}
            aria-label={score === null ? `${label}: no score` : undefined}
            title={score === null ? axisHint(company, key) ?? undefined : undefined}
          >
            {score === null ? <span className={styles.missing}>—</span> : <span className={styles.value}>{Math.round(score)}</span>}
            {score === null ? null : (
              <span className={styles.cellBar} aria-hidden="true" style={{ '--w': `${score}%` } as CSSProperties} />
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

/** Each dimension across the list: its range, every company as a tick, the lowest and highest named at the ends. */
function ListStrips({
  summaries,
  active,
  sort,
  onActive,
}: {
  summaries: DimensionSummary[]
  active: string | null
  sort: SortKey
  onActive: (ticker: string | null) => void
}) {
  return (
    <aside className={styles.panel} aria-labelledby="watchlist-strips" data-watchlist-strips="" onPointerLeave={() => onActive(null)}>
      <div className={styles.panelHead}>
        <h2 id="watchlist-strips" className={styles.panelTitle}>Your list</h2>
        <p className={styles.legend} aria-hidden="true">
          {active ? (
            <span className={styles.legendItem} data-legend-active="">
              <span className={styles.keyDot} />
              {active}
            </span>
          ) : null}
          <span className={styles.legendItem}>
            <span className={styles.keyBand} />
            Range
          </span>
          <span className={styles.legendItem}>
            <span className={styles.keyTick} />
            Each company
          </span>
        </p>
      </div>
      <ul className={styles.strips}>
        {summaries.map((summary) => (
          <Strip key={summary.key} summary={summary} active={active} sorted={sort === summary.key} onActive={onActive} />
        ))}
      </ul>
      <div className={styles.stripScale} aria-hidden="true">
        <span />
        <span className={styles.scaleMarks}>
          <span>0</span>
          <span>50</span>
          <span>100</span>
        </span>
        <span />
      </div>
    </aside>
  )
}

function Strip({
  summary,
  active,
  sorted,
  onActive,
}: {
  summary: DimensionSummary
  active: string | null
  sorted: boolean
  onActive: (ticker: string | null) => void
}) {
  const label = SCORECARD_AXIS_LABELS[summary.key]
  const { low, high, points, total } = summary
  const current = active ? points.find((point) => point.ticker === active) ?? null : null
  const rank = active && current ? rankOf(summary, active) : null
  const description = high && low
    ? [
        `${label}, ${points.length} of ${total} scored`,
        `lowest ${low.ticker} ${Math.round(low.score)}`,
        `highest ${high.ticker} ${Math.round(high.score)}`,
        current && rank ? `${current.ticker} ${Math.round(current.score)}, ${ordinal(rank)}` : null,
      ].filter(Boolean).join(', ')
    : `${label}, none of ${total} scored`
  const showLow = low && high && low.ticker !== high.ticker
  return (
    <li className={styles.strip} data-strip={summary.key} data-sorted={sorted ? 'true' : undefined}>
      <div className={styles.stripHead}>
        <span className={styles.stripName}>{label}</span>
        <span className={styles.stripCount} data-strip-count="">{points.length}/{total}</span>
      </div>
      <div className={styles.stripBody}>
        <span className={styles.stripEnd} data-end="low" data-active={showLow && low.ticker === active ? 'true' : undefined}>
          {showLow ? (
            <>
              {low.ticker} <b>{Math.round(low.score)}</b>
            </>
          ) : null}
        </span>
        <div className={styles.plot} role="img" aria-label={description}>
          <span className={styles.track} />
          {high && low ? (
            <span className={styles.band} style={{ '--from': `${low.score}%`, '--to': `${high.score}%` } as CSSProperties} />
          ) : null}
          {points.map((point) => (
            <span
              key={point.ticker}
              className={styles.tick}
              data-tick={point.ticker}
              data-active={point.ticker === active ? 'true' : undefined}
              style={{ '--p': `${point.score}%` } as CSSProperties}
              onPointerEnter={() => onActive(point.ticker)}
            />
          ))}
          {current ? (
            <span className={styles.marker} style={{ '--p': `${current.score}%` } as CSSProperties} data-marker={current.ticker}>
              <span className={styles.markerLabel}>{Math.round(current.score)}</span>
            </span>
          ) : active && points.length ? (
            <span className={styles.markerMissing} data-marker-missing="">
              <span className={styles.markerLabel}>—</span>
            </span>
          ) : null}
        </div>
        <span className={styles.stripEnd} data-end="high" data-active={high && high.ticker === active ? 'true' : undefined}>
          {high ? (
            <>
              {high.ticker} <b>{Math.round(high.score)}</b>
            </>
          ) : null}
        </span>
      </div>
    </li>
  )
}
