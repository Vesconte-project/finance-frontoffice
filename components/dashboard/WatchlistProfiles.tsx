'use client'

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { SCORECARD_AXIS_LABELS, SCORECARD_AXIS_ORDER, type ScorecardAxisKey } from '@/lib/scorecard-types'
import type { WatchlistCompany } from '@/lib/watchlist-workspace'
import ScoreRose, { RoseKey } from './ScoreRose'
import WatchlistSort from './WatchlistSort'
import { formatDay } from '@/lib/format-date'
import {
  axisHint,
  axisScore,
  placeText,
  sortCompanies,
  summarizeDimension,
  type DimensionSummary,
  type SortKey,
} from './watchlist-view'
import styles from './Watchlist.module.css'
import MissingValue from '@/components/ui/MissingValue'

/** What a row shows in place of its date when none of its scores arrived. */
const ROW_STATE: Record<Exclude<WatchlistCompany['state'], 'scored'>, string> = {
  building: 'Being built',
  not_scored: 'Not scored',
  unavailable: 'Unavailable',
}

/** Why a cell has no score: the row's state, or the dimension's own reason when the row is scored. */
const MISSING_REASON: Record<WatchlistCompany['state'], string> = {
  scored: 'Not scored',
  building: 'Not scored',
  not_scored: 'Not scored',
  unavailable: 'Unavailable',
}

/** A company's research tabs, beside its overview. */
const RESEARCH_TABS = [
  { slug: 'fundamentals', label: 'Fundamentals' },
  { slug: 'financials', label: 'Financials' },
  { slug: 'valuation', label: 'Valuation' },
] as const

const ROSE_ORDER = `${SCORECARD_AXIS_ORDER.map((key) => SCORECARD_AXIS_LABELS[key]).join(', ')}, clockwise from the top`

function stockHref(ticker: string, slug?: string) {
  const base = `/stocks/${encodeURIComponent(ticker)}`
  return slug ? `${base}/${slug}` : base
}

function scoresOf(company: WatchlistCompany): Record<ScorecardAxisKey, number | null> | null {
  if (company.state !== 'scored') return null
  return Object.fromEntries(SCORECARD_AXIS_ORDER.map((key) => [key, axisScore(company, key)])) as Record<ScorecardAxisKey, number | null>
}

/**
 * The watchlist as profiles: each company's five scores as a rose beside the
 * numbers, and with the list, where your companies sit on each dimension.
 * Pointing at or focusing a company lights it in both; pressing its rose keeps
 * it lit. With nothing picked, nothing is lit and each strip shows its median.
 * Pointing at a dimension (a column or a strip) lights its petal in every rose
 * and in the key.
 *
 * On one column the strips sit above the rows and, while a company is pinned,
 * stay on screen just under the site header (which still hides on scroll down
 * and returns on scroll up, as on every page), unless they would take more
 * than STICK_SHARE of the screen: then they stay in place and the rows keep
 * the screen. Pinning a row sticking strips would cover scrolls it to just
 * below them; the legend names the pinned company with a chip that unpins it.
 *
 * Keyboard: the rows are the path. Each row's link and rose button light the
 * company in the strips; the strip ticks are pointer shortcuts only, hidden
 * from assistive technology, and each strip's accessible name carries its
 * range, median and the lit company's place. The unpin chip is the panel's one
 * focus stop and hands focus back to the company's rose; pressing the rose
 * again also unpins.
 */
/** Space kept between the strips and a row revealed under them. */
const REVEAL_GAP = 8
/** The most of the screen's height the strips may hold while they stick. */
const STICK_SHARE = 0.45

function siteHeaderHeight() {
  return document.querySelector<HTMLElement>('.site-header')?.getBoundingClientRect().height ?? 0
}

export default function WatchlistProfiles({ companies }: { companies: WatchlistCompany[] }) {
  const [sort, setSort] = useState<SortKey>('list')
  const [hovered, setHovered] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const [axis, setAxis] = useState<ScorecardAxisKey | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const reveal = useRef<string | null>(null)
  const refocus = useRef<string | null>(null)
  const sorted = useMemo(() => sortCompanies(companies, sort), [companies, sort])
  const summaries = useMemo(() => SCORECARD_AXIS_ORDER.map((key) => summarizeDimension(companies, key)), [companies])
  const active = hovered ?? pinned
  const emphasis = sort === 'list' ? null : sort
  const strong = axis ?? emphasis

  const pin = useCallback((ticker: string) => {
    const next = pinned === ticker ? null : ticker
    reveal.current = next
    setPinned(next)
  }, [pinned])

  // The chip hands focus back to the company's rose, so the next Tab carries on from its row.
  const unpin = useCallback(() => {
    refocus.current = pinned
    setPinned(null)
  }, [pinned])

  useLayoutEffect(() => {
    const ticker = refocus.current
    refocus.current = null
    if (!ticker || pinned) return
    bodyRef.current?.querySelector<HTMLElement>(`[data-watchlist-row="${CSS.escape(ticker)}"] [data-rose-button]`)?.focus()
  }, [pinned])

  // While pinned on one column the strips stick under the site header when
  // they leave the rows enough of the screen. Keep that offset and choice
  // current, and bring a just-pinned row out from under them.
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body || !pinned) return
    const panel = body.querySelector<HTMLElement>('[data-watchlist-strips]')
    const measure = () => {
      body.style.setProperty('--pin-top', `${siteHeaderHeight()}px`)
      body.dataset.stick = panel && panel.offsetHeight <= window.innerHeight * STICK_SHARE ? 'true' : 'false'
    }
    measure()
    const ticker = reveal.current
    reveal.current = null
    const row = ticker ? body.querySelector<HTMLElement>(`[data-watchlist-row="${CSS.escape(ticker)}"]`) : null
    if (panel && row && body.dataset.stick === 'true') {
      const panelBox = panel.getBoundingClientRect()
      const rowBox = row.getBoundingClientRect()
      const stacked = panelBox.left < rowBox.right && panelBox.right > rowBox.left
      // Scrolling up brings the header back, so the strips settle under it.
      const clear = siteHeaderHeight() + panelBox.height + REVEAL_GAP
      if (stacked && rowBox.top < clear) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollBy({ top: rowBox.top - clear, behavior: reduce ? 'auto' : 'smooth' })
      }
    }
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      delete body.dataset.stick
    }
  }, [pinned])

  return (
    <div className={styles.profiles} data-watchlist-view="profiles">
      <WatchlistSort value={sort} onChange={setSort} />
      <div ref={bodyRef} className={styles.profilesBody} data-pinned={pinned ? 'true' : undefined}>
        <div className={styles.listFrame}>
          <div
            role="table"
            aria-label="Watchlist"
            aria-rowcount={companies.length + 1}
            className={styles.list}
            data-watchlist-table=""
            onPointerLeave={() => {
              setHovered(null)
              setAxis(null)
            }}
          >
            <div role="rowgroup">
              <div role="row" className={styles.listHead}>
                <span role="columnheader" className={styles.headProfile} aria-label={`Profile: ${ROSE_ORDER}`}>
                  <RoseKey lit={axis} emphasis={emphasis} />
                </span>
                <span role="columnheader" className={styles.headCompany}>Company</span>
                {SCORECARD_AXIS_ORDER.map((key) => (
                  <span
                    key={key}
                    role="columnheader"
                    aria-sort={sort === key ? 'descending' : 'none'}
                    className={styles.headAxis}
                    data-sorted={sort === key ? 'true' : undefined}
                    data-lit={axis === key ? 'true' : undefined}
                    onPointerEnter={() => setAxis(key)}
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
                  strong={strong}
                  lit={axis}
                  active={active === company.ticker}
                  pinned={pinned === company.ticker}
                  onHover={setHovered}
                  onAxis={setAxis}
                  onPin={pin}
                />
              ))}
            </div>
          </div>
        </div>
        <ListStrips
          summaries={summaries}
          active={active}
          pinned={pinned}
          sort={sort}
          lit={axis}
          emphasis={emphasis}
          onActive={setHovered}
          onAxis={setAxis}
          onUnpin={unpin}
        />
      </div>
    </div>
  )
}

function ProfileRow({
  company,
  index,
  emphasis,
  strong,
  lit,
  active,
  pinned,
  onHover,
  onAxis,
  onPin,
}: {
  company: WatchlistCompany
  index: number
  emphasis: ScorecardAxisKey | null
  strong: ScorecardAxisKey | null
  lit: ScorecardAxisKey | null
  active: boolean
  pinned: boolean
  onHover: (ticker: string | null) => void
  onAxis: (key: ScorecardAxisKey | null) => void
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
      <span role="cell" className={styles.roseCell} onPointerEnter={() => onAxis(null)}>
        {scores ? (
          <button
            type="button"
            className={styles.roseButton}
            data-rose-button=""
            aria-pressed={pinned}
            aria-label={`Highlight ${ticker}`}
            onClick={() => onPin(ticker)}
          >
            <ScoreRose scores={scores} emphasis={strong} lit={lit} size={50} />
          </button>
        ) : (
          <ScoreRose scores={null} size={50} />
        )}
      </span>
      <span role="rowheader" className={styles.identity} onPointerEnter={() => onAxis(null)}>
        <Link prefetch={false} href={stockHref(ticker)} className={styles.identityLink}>
          <span className={styles.ticker}>{ticker}</span>
          {name ? <span className={styles.name} title={name}>{name}</span> : null}
        </Link>
        <span className={styles.tabs} data-research-links="">
          {RESEARCH_TABS.map((tab) => (
            <Link
              key={tab.slug}
              prefetch={false}
              href={stockHref(ticker, tab.slug)}
              className={styles.tabLink}
              aria-label={`${ticker} ${tab.label}`}
            >
              {tab.label}
            </Link>
          ))}
        </span>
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
            data-lit={lit === key ? 'true' : undefined}
            onPointerEnter={() => onAxis(key)}
          >
            {score === null ? (
              <MissingValue className={styles.missing} reason={MISSING_REASON[state]} subject={label} detail={axisHint(company, key)} />
            ) : (
              <span className={styles.value}>{Math.round(score)}</span>
            )}
            {score === null ? null : (
              <span className={styles.cellBar} aria-hidden="true" style={{ '--w': `${score}%` } as CSSProperties} />
            )}
          </span>
        )
      })}
      <span role="cell" className={styles.date} onPointerEnter={() => onAxis(null)}>
        {state === 'scored' ? (
          asOf ? <time dateTime={scorecard?.asOf ?? undefined} data-as-of="">{asOf}</time> : null
        ) : (
          <span data-row-state={state}>{ROW_STATE[state]}</span>
        )}
      </span>
    </div>
  )
}

/**
 * Each dimension across the list: its range, every company as a tick, the
 * median, and the lowest and highest named at the ends. A lit company is an
 * accent dot with its score and place; without a score there it is named in
 * the strip head with "—" and kept off the scale.
 */
function ListStrips({
  summaries,
  active,
  pinned,
  sort,
  lit,
  emphasis,
  onActive,
  onAxis,
  onUnpin,
}: {
  summaries: DimensionSummary[]
  active: string | null
  pinned: string | null
  sort: SortKey
  lit: ScorecardAxisKey | null
  emphasis: ScorecardAxisKey | null
  onActive: (ticker: string | null) => void
  onAxis: (key: ScorecardAxisKey | null) => void
  onUnpin: () => void
}) {
  const passing = active && active !== pinned ? active : null
  return (
    <aside
      className={styles.panel}
      aria-labelledby="watchlist-strips"
      data-watchlist-strips=""
      onPointerLeave={() => {
        onActive(null)
        onAxis(null)
      }}
    >
      <div className={styles.panelHead}>
        <span className={styles.panelKey}>
          <RoseKey lit={lit} emphasis={emphasis} size={48} />
        </span>
        <h2 id="watchlist-strips" className={styles.panelTitle}>Your list</h2>
        <div className={styles.pick} data-legend-pick="">
          {passing ? (
            <span className={styles.legendItem} data-legend-active="" aria-hidden="true">
              <span className={styles.keyDot} />
              {passing}
            </span>
          ) : null}
          {pinned ? (
            <button
              type="button"
              className={styles.unpin}
              data-unpin={pinned}
              aria-label={`Unpin ${pinned}`}
              onClick={onUnpin}
            >
              <span className={styles.keyDot} data-dim={passing ? 'true' : undefined} />
              {pinned}
              <span className={styles.unpinMark} aria-hidden="true">✕</span>
            </button>
          ) : null}
          {!active ? (
            <span className={styles.pickHint} data-pick-hint="" aria-hidden="true">Tap a rose</span>
          ) : null}
        </div>
        <p className={styles.legend} aria-hidden="true">
          <span className={styles.legendItem}>
            <span className={styles.keyMedian} />
            Median
          </span>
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
          <Strip
            key={summary.key}
            summary={summary}
            active={active}
            sorted={sort === summary.key}
            lit={lit === summary.key}
            onActive={onActive}
            onAxis={onAxis}
          />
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

/** Where a label beside a mark at this position should hang so it stays inside the strip. */
function edgeOf(score: number): 'start' | 'end' | undefined {
  if (score < 20) return 'start'
  if (score > 80) return 'end'
  return undefined
}

function Strip({
  summary,
  active,
  sorted,
  lit,
  onActive,
  onAxis,
}: {
  summary: DimensionSummary
  active: string | null
  sorted: boolean
  lit: boolean
  onActive: (ticker: string | null) => void
  onAxis: (key: ScorecardAxisKey | null) => void
}) {
  const label = SCORECARD_AXIS_LABELS[summary.key]
  const { low, high, points, total, median } = summary
  const current = active ? points.find((point) => point.ticker === active) ?? null : null
  const place = current ? placeText(summary, current.ticker) : null
  const missing = active !== null && current === null
  const description = high && low
    ? [
        `${label}, ${points.length} of ${total} scored`,
        median !== null ? `median ${Math.round(median)}` : null,
        `lowest ${low.ticker} ${Math.round(low.score)}`,
        `highest ${high.ticker} ${Math.round(high.score)}`,
        current ? `${current.ticker} ${Math.round(current.score)}, ${place}` : null,
        missing ? `${active} no score` : null,
      ].filter(Boolean).join(', ')
    : `${label}, none of ${total} scored`
  const showLow = low && high && low.ticker !== high.ticker
  return (
    <li
      className={styles.strip}
      data-strip={summary.key}
      data-sorted={sorted ? 'true' : undefined}
      data-lit={lit ? 'true' : undefined}
      onPointerEnter={() => onAxis(summary.key)}
    >
      <div className={styles.stripHead}>
        <span className={styles.stripName}>{label}</span>
        {missing ? (
          <span className={styles.stripMissing} data-strip-missing="">
            {active} <MissingValue reason="Not scored" subject={`${active} ${label}`} />
          </span>
        ) : null}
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
        <div className={styles.plot} role="img" aria-label={description} data-has-marker={current ? 'true' : undefined}>
          <span className={styles.track} />
          {high && low ? (
            <span className={styles.band} style={{ '--from': `${low.score}%`, '--to': `${high.score}%` } as CSSProperties} />
          ) : null}
          {points.map((point) => (
            <span
              key={point.ticker}
              className={styles.tick}
              aria-hidden="true"
              data-tick={point.ticker}
              data-active={point.ticker === active ? 'true' : undefined}
              style={{ '--p': `${point.score}%` } as CSSProperties}
              onPointerEnter={() => onActive(point.ticker)}
            />
          ))}
          {median !== null ? (
            <span
              className={styles.median}
              aria-hidden="true"
              data-median={Math.round(median)}
              data-edge={edgeOf(median)}
              style={{ '--p': `${median}%` } as CSSProperties}
            >
              <span className={styles.medianLabel}>{Math.round(median)}</span>
            </span>
          ) : null}
          {current ? (
            <span
              className={styles.marker}
              aria-hidden="true"
              data-marker={current.ticker}
              data-edge={edgeOf(current.score)}
              style={{ '--p': `${current.score}%` } as CSSProperties}
            >
              <span className={styles.markerLabel}>
                <b>{Math.round(current.score)}</b>
                <span className={styles.markerPlace} data-place="">{place}</span>
              </span>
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
