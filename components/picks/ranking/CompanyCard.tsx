'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useId } from 'react'
import OwnFigure from '@/components/companies/OwnFigure'
import StoppedPrice from '@/components/companies/StoppedPrice'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import RetryButton from '@/components/ui/RetryButton'
import Skeleton from '@/components/ui/Skeleton'
import StatePrompt from '@/components/ui/StatePrompt'
import { MISSING_REASON } from '@/lib/missing-value'
import { PICK_READING_CONTENT, PICK_READING_KEYS, type PickReadingKey } from '@/lib/picks-content'
import type { RankingCompany } from '@/lib/ranking-company'
import styles from './RankingBoard.module.css'
import { companyHref } from '@/lib/instruments/href'

export type CompanyRead = { status: 'loading' } | { status: 'failed' } | { status: 'ok'; company: RankingCompany }

const LINE = { width: 320, height: 80, pad: 9, end: 12 }

/** A year of closes: the line, the level it started at, and where it is now. */
function YearLine({ line, span }: { line: readonly number[] | null; span: string | null }) {
  const id = useId()
  if (!line || line.length < 2) return <div className={styles.line} data-empty=""><MissingValue reason={line ? MISSING_REASON.notAvailableNow : MISSING_REASON.notLoaded} subject="Price history" variant="label" /></div>
  const low = Math.min(...line)
  const range = Math.max(...line) - low || 1
  const reach = LINE.width - LINE.end
  const x = (index: number) => ((index / (line.length - 1)) * reach).toFixed(1)
  const y = (value: number) => (LINE.height - LINE.pad - ((value - low) / range) * (LINE.height - LINE.pad * 2)).toFixed(1)
  const path = line.map((value, index) => `${x(index)} ${y(value)}`).join('L')
  const last = line.at(-1)!
  return (
    <div className={styles.line}>
      <svg viewBox={`0 0 ${LINE.width} ${LINE.height}`} preserveAspectRatio="none" role="img" aria-label={span === '1Y' || !span ? 'Price over one year' : `Price ${span}`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity=".3" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path fill={`url(#${id})`} d={`M${path}L${reach} ${LINE.height}L0 ${LINE.height}Z`} />
        <path className={styles.lineStart} d={`M0 ${y(line[0]!)}H${LINE.width}`} vectorEffect="non-scaling-stroke" />
        <path className={styles.linePath} d={`M${path}`} vectorEffect="non-scaling-stroke" />
      </svg>
      <span className={styles.lineEnd} style={{ left: `${(reach / LINE.width) * 100}%`, top: `${(Number(y(last)) / LINE.height) * 100}%` }} aria-hidden="true" />
    </div>
  )
}

function signed(percent: number): string {
  return `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${Math.abs(percent)}%`
}

/**
 * One company, beside the list or open under its row: price and its year, the place it takes
 * in each ranking (first on the left, last on the right), three facts and the way to its page.
 */
export default function CompanyCard({
  symbol,
  name,
  read,
  reading,
  href = companyHref(symbol),
  inline = false,
  onRetry,
}: {
  symbol: string
  /** Known from the row before the card has loaded. */
  name: string | null
  read: CompanyRead
  reading: PickReadingKey
  /** The company's page. Null when it has none: the card then has no way to open it. */
  href?: string | null
  inline?: boolean
  onRetry: () => void
}) {
  const company = read.status === 'ok' ? read.company : null

  if (read.status === 'failed') {
    return (
      <div className={styles.cardState}>
        <StatePrompt
          id="company.failed"
          params={{ ticker: symbol }}
          actions={(copy) => (
            <>
              <RetryButton feedback={false} variant="primary" size="sm" onRetry={onRetry} analyticsId="picks_card_retry">
                {copy.primary}
              </RetryButton>
              {href ? (
                <Link href={href} prefetch={false} className={buttonClass({ variant: 'ghost', size: 'sm' })} data-analytics-id="picks_card_open">
                  Open {symbol}
                </Link>
              ) : null}
            </>
          )}
        />
      </div>
    )
  }

  const change = company?.change ?? null
  return (
    <div className={styles.company} data-inline={inline ? '' : undefined} data-tone={change && change.percent < 0 ? 'down' : 'up'} aria-busy={company ? undefined : true} data-ranking-company={symbol}>
      {inline ? null : (
        <div className={styles.who}>
          <strong>{symbol}</strong>
          <span>{company?.name ?? name ?? '\u00a0'}</span>
        </div>
      )}
      {company ? (
        <>
          <div className={styles.chart}>
            <p className={styles.price}>
              {company.listingMark ? <StoppedPrice mark={company.listingMark} /> : <strong>{company.price ?? <MissingValue reason={MISSING_REASON.notAvailableNow} subject={`${symbol} price`} />}</strong>}
              {change ? <span className={styles.change}>{signed(change.percent)}<span>{change.span}</span></span> : null}
            </p>
            {company.listingMark ? null : <YearLine line={company.line} span={change?.span ?? null} />}
          </div>
          <dl className={styles.places}>
            {PICK_READING_KEYS.map((key) => {
              const standing = company.standings?.[key]
              const label = PICK_READING_CONTENT[key].label
              const ranked = standing?.status === 'ranked' ? standing : null
              const along = ranked ? ((ranked.position - 1) / Math.max(1, ranked.universeSize - 1)) * 100 : 0
              return (
                <div key={key} data-current={key === reading ? '' : undefined}>
                  <dt>{label}</dt>
                  <dd className={styles.placeTrack} aria-hidden="true">{ranked ? <span style={{ left: `${along.toFixed(1)}%` }} /> : null}</dd>
                  <dd>
                    {ranked
                      ? <>#{ranked.position}<span className="sr-only"> of {ranked.universeSize}</span></>
                      : <MissingValue reason={standing?.status === 'absent' ? standing.reason : MISSING_REASON.notLoaded} subject={label} />}
                  </dd>
                </div>
              )
            })}
          </dl>
          <dl className={styles.facts}>
            <div>
              <dt>Market cap</dt>
              <dd>{company.marketCap ?? <MissingValue reason={MISSING_REASON.notReported} subject="Market cap" />}</dd>
            </div>
            <div>
              <dt>P/E</dt>
              <dd>{company.trailingPe ?? <MissingValue reason={MISSING_REASON.notReported} subject="P/E" />}</dd>
            </div>
            <div>
              <dt>Dividend</dt>
              <dd>
                {company.dividend === null
                  ? <MissingValue reason={company.standings ? MISSING_REASON.notReported : MISSING_REASON.notLoaded} subject="Dividend" />
                  : <OwnFigure written={company.dividend} />}
              </dd>
            </div>
          </dl>
        </>
      ) : (
        <div className={styles.cardLoading}>
          <span className="sr-only">Loading {symbol}…</span>
          <Skeleton className={styles.cardLoadingChart} />
          <Skeleton className={styles.cardLoadingLine} />
          <Skeleton className={styles.cardLoadingLine} />
        </div>
      )}
      {href ? (
        <Link href={href} prefetch={false} className={`${buttonClass({ variant: 'primary', size: 'md' })} ${styles.open}`} data-analytics-id="picks_card_open">
          Open {inline ? 'company page' : symbol}
          <ArrowRight className={styles.openArrow} strokeWidth={1.9} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  )
}
