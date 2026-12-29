import type { ReactNode } from 'react'
import Link from 'next/link'
import VesconteMark from '@/components/brand/VesconteMark'
import { BRAND_NAME } from '@/components/marketing/site-config'
import { Hourglass } from 'lucide-react'
import LoadingPulse from '@/components/ui/LoadingPulse'
import type { AssetMetadataParts } from '@/lib/asset-metadata'
import { formatMoney, formatQuotedPrice, formatSignedMoney } from '@/lib/currency'
import { formatDay } from '@/lib/format-date'
import { listingWords, type ListingMark } from '@/lib/listing-lifecycle'
import { cn } from '@/lib/utils'
import styles from './StockTickerIdentity.module.css'

function isFiniteNumber(value: number | null): value is number {
  return value !== null && Number.isFinite(value)
}

function formatCompactPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
}

function deltaClass(value: number): string {
  if (value > 0) return styles.deltaPositive
  if (value < 0) return styles.deltaNegative
  return styles.deltaNeutral
}

export type ConvertedPrice = {
  /** "$54.11". */
  text: string
  /** The rate's date, for the tooltip and screen readers ("Sep 29, 2026"); null when unknown. */
  rateDate: string | null
  currency: string
}

type StockTickerIdentityProps = {
  ticker: string
  displayName: string
  /** The label of the listing's prices, letter for letter; null when they have none. */
  currency: string | null
  price: number | null
  dailyMoveAmount: number | null
  dailyMovePercent: number | null
  identityColor: string
  nameAsHeading?: boolean
  loading?: boolean
  /** Asset type, exchange and currency. */
  metadata?: AssetMetadataParts
  /** Export and watchlist controls. */
  actions?: ReactNode
  /**
   * The latest price in the display currency the URL asks for, as the backend
   * converted it; shown beside the reported price ("₩75,000 ≈ $54.11"), never
   * in its place.
   */
  converted?: ConvertedPrice | null
  /** The listings-and-currency control, shown in place of the currency label. */
  currencyControl?: ReactNode
  /**
   * A suspended listing (the UTC day its figures were paused) or one not tracked
   * any more. Named where the price would be, so the price line is never blank.
   */
  listingMark?: ListingMark | null
}

/**
 * The ticker hero's identity block. Its layout follows the width the block is
 * given, not the device: the name keeps priority, the ticker and price move as
 * one unit, and the name is shortened only when it alone cannot fit its line.
 */
export default function StockTickerIdentity({
  ticker,
  displayName,
  currency,
  price,
  dailyMoveAmount,
  dailyMovePercent,
  identityColor,
  nameAsHeading = false,
  loading = false,
  metadata,
  actions,
  converted = null,
  currencyControl = null,
  listingMark = null,
}: StockTickerIdentityProps) {
  const name = nameAsHeading
    ? <h1 className={styles.name} title={displayName} data-ticker-name="">{displayName}</h1>
    : <p className={styles.name} title={displayName} data-ticker-name="">{displayName}</p>
  const quoted = formatQuotedPrice(price, currency)

  return (
    <div className={styles.frame}>
      <div className={styles.identity}>
        <span
          className={styles.nodeRail}
          data-selected-ticker-node=""
          style={{ ['--selected-node-tone' as never]: identityColor }}
        >
          <span className={styles.node} data-selected-ticker-anchor="">
            <Link prefetch={false} href="/" className={styles.brand} aria-label={`${BRAND_NAME} home`} data-ticker-brand="">
              <VesconteMark />
            </Link>
          </span>
        </span>
        <div className={styles.body} data-arrival-part="identity">
          <div className={styles.main} data-ticker-identity="">
            {name}
            {/* The quote and the rail travel as one line beneath the name. */}
            <div className={styles.line}>
              {loading ? (
                <span className={styles.quote}>
                  <LoadingPulse label={`Loading ${ticker}`} size="compact" />
                </span>
              ) : (
                <span className={styles.quote} data-ticker-quote="">
                  <span className={styles.quoteLead}>
                    <span className={styles.tickerBadge} data-ticker-symbol="">{ticker}</span>
                    {isFiniteNumber(price) ? (
                      <strong className={styles.price} data-ticker-price="">{formatMoney(price, currency)}</strong>
                    ) : listingMark?.kind === 'paused' ? (
                      <span className={styles.paused} data-ticker-paused="" title={listingWords(listingMark).full ?? undefined}>
                        <Hourglass className={styles.pausedGlyph} strokeWidth={1.75} aria-hidden="true" />
                        <span>Paused<span className={styles.pausedSince}> since <time dateTime={listingMark.since}>{formatDay(listingMark.since)}</time></span></span>
                      </span>
                    ) : listingMark?.kind === 'ended' ? (
                      // Not tracked: no date or reason in the contract; the last session dates it.
                      <span className={styles.paused} data-ticker-ended="" title={listingWords(listingMark).full ?? undefined}>
                        <Hourglass className={styles.pausedGlyph} strokeWidth={1.75} aria-hidden="true" />
                        <span>{listingWords(listingMark).state}</span>
                      </span>
                    ) : null}
                  </span>
                  {quoted ? (
                    <span className={styles.quoted} data-ticker-price-quoted="" title="The same price as the exchange quotes it.">
                      <span className="sr-only">, quoted as </span>{quoted}
                    </span>
                  ) : null}
                  {isFiniteNumber(price) && converted ? (
                    <span
                      className={styles.converted}
                      data-ticker-price-converted={converted.currency}
                      title={`Converted to ${converted.currency}${converted.rateDate ? ` at the exchange rate of ${converted.rateDate}` : ''}. Not a price traded in ${converted.currency}.`}
                    >
                      <span aria-hidden="true">≈ {converted.text}</span>
                      <span className="sr-only">
                        {`, about ${converted.text} converted to ${converted.currency}${converted.rateDate ? ` at the exchange rate of ${converted.rateDate}` : ''}`}
                      </span>
                    </span>
                  ) : null}
                  {isFiniteNumber(price) && isFiniteNumber(dailyMoveAmount) && isFiniteNumber(dailyMovePercent) ? (
                    <span className={cn(styles.delta, deltaClass(dailyMoveAmount))}>
                      <span data-delta-amount="">{formatSignedMoney(dailyMoveAmount, currency)} </span>
                      <span data-delta-paren="">(</span>{formatCompactPercent(dailyMovePercent)}<span data-delta-paren="">)</span>
                    </span>
                  ) : null}
                </span>
              )}
              {metadata || actions ? (
                <div className={styles.rail} data-ticker-rail="">
                  {metadata ? (
                    <span
                      className={styles.metadata}
                      title={[metadata.kind, metadata.exchange, metadata.currency].filter(Boolean).join(' · ')}
                      data-ticker-metadata=""
                    >
                      <span className={styles.metaKind}>{metadata.kind}</span>
                      {metadata.exchange ? <span className={styles.metaExchange}>{metadata.exchange}</span> : null}
                      {currencyControl
                        ? <span className={styles.metaCurrency}>{currencyControl}</span>
                        : metadata.currency ? <span className={styles.metaCurrency}>{metadata.currency}</span> : null}
                    </span>
                  ) : null}
                  {actions ? <div className={styles.actions} data-ticker-actions="">{actions}</div> : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
