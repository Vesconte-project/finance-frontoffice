'use client'

import { use, useEffect, useState, type ReactNode } from 'react'
import { setJumpState } from '@/components/arrival/jump-trail'
import DisplayCurrencySelect from '@/components/stocks/DisplayCurrencySelect'
import StockResearchNav from '@/components/stocks/StockResearchNav'
import StockTickerIdentity, { type ConvertedPrice } from '@/components/stocks/StockTickerIdentity'
import WatchlistButton from '@/components/WatchlistButton'
import StockDataExportButton from '@/components/stocks/StockDataExportButton'
import TickerMobileControls from '@/components/stocks/TickerMobileControls'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { formatMoney } from '@/lib/currency'
import { isoCurrency } from '@/lib/display-currency'
import type { StockTickerChromeData } from '@/lib/stock-ticker-chrome'
import { tickerIdentityColor } from '@/lib/ticker-identity-color'
import styles from './StockTickerChrome.module.css'
import { formatFullDay } from '@/lib/format-date'

/**
 * On a phone the site header steps aside on ticker pages and this band carries
 * the identity, watchlist star, search and menu above the tabs (PRD-84).
 * The graph node links home. From tablet width up the site header handles
 * home, search and the menu.
 */
function TickerBar({ identity, controls }: { identity: ReactNode; controls: ReactNode }) {
  return (
    <div className={styles.bar}>
      <div className={styles.identity}>{identity}</div>
      {controls}
    </div>
  )
}

export function StockTickerChromeFallback({
  ticker,
  isOverview,
  assistant,
}: {
  ticker: string
  isOverview: boolean
  assistant: boolean
}) {
  const identityColor = tickerIdentityColor(ticker)

  return (
    <section className={styles.chrome} data-ticker-hero="" data-ticker-chrome="loading" aria-label={`${ticker} research`}>
      <div className={styles.content}>
        <TickerBar
          identity={(
            <StockTickerIdentity
              ticker={ticker}
              displayName={ticker}
              currency=""
              price={null}
              dailyMoveAmount={null}
              dailyMovePercent={null}
              identityColor={identityColor}
              nameAsHeading={isOverview}
              loading
            />
          )}
          controls={<TickerMobileControls ticker={ticker} />}
        />
        <div className={styles.navigation} data-ticker-navigation="" data-chrome-collision=""><StockResearchNav ticker={ticker} assistant={assistant} /></div>
      </div>
    </section>
  )
}

function formatRateDay(value: unknown): string | null {
  return typeof value === 'string' ? formatFullDay(value.slice(0, 10)) : null
}

/**
 * The chrome lives in the layout, which never sees the page's `?currency=`, so
 * it reads the converted price from the local route. Until it arrives, or when
 * there is no conversion, the header shows the reported price alone.
 */
function useConvertedPrice(ticker: string, currency: string | null): ConvertedPrice | null {
  const [state, setState] = useState<{ key: string; price: ConvertedPrice | null } | null>(null)
  const key = `${ticker}:${currency ?? ''}`
  useEffect(() => {
    if (!currency) return
    let active = true
    fetch(`/api/stocks/${encodeURIComponent(ticker)}/quote?currency=${encodeURIComponent(currency)}`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as {
          currency?: unknown
          converted?: { value?: unknown; currency?: unknown; rateDate?: unknown } | null
        } | null
        if (!response.ok || !payload || payload.currency !== currency) throw new Error('Converted price unavailable.')
        const converted = payload.converted
        if (!converted || converted.currency !== currency || typeof converted.value !== 'number' || !Number.isFinite(converted.value)) return null
        return { text: formatMoney(converted.value, currency), currency, rateDate: formatRateDay(converted.rateDate) }
      })
      .then((price) => { if (active) setState({ key, price }) })
      .catch(() => { if (active) setState({ key, price: null }) })
    return () => { active = false }
  }, [key, ticker, currency])
  return currency && state?.key === key ? state.price : null
}

export default function StockTickerChrome({
  data,
  isOverview,
  assistant,
}: {
  data: Promise<StockTickerChromeData>
  isOverview: boolean
  assistant: boolean
}) {
  const resolved = use(data)
  const { ticker, kind, displayName } = resolved
  useEffect(() => setJumpState({ company: { ticker, kind, name: displayName } }), [ticker, kind, displayName])
  const requestedCurrency = useDisplayCurrencyParam()
  // The listing's own currency is no conversion.
  const displayCurrency = resolved.price !== null && requestedCurrency && requestedCurrency !== isoCurrency(resolved.currency) ? requestedCurrency : null
  const converted = useConvertedPrice(resolved.ticker, displayCurrency)

  return (
    <section className={styles.chrome} data-ticker-hero="" data-ticker-chrome="ready" aria-label={`${resolved.ticker} research`}>
      <div className={styles.content}>
        <TickerBar
          identity={(
            <StockTickerIdentity
              ticker={resolved.ticker}
              displayName={resolved.displayName}
              currency={resolved.currency}
              price={resolved.price}
              dailyMoveAmount={resolved.dailyMoveAmount}
              dailyMovePercent={resolved.dailyMovePercent}
              identityColor={resolved.identityColor}
              nameAsHeading={isOverview}
              converted={converted}
              listingMark={resolved.listingMark}
              actions={(
                <>
                  {/* On a phone these two move into the menu; the star stays in the band. */}
                  <span className={styles.wideActions}>
                    {resolved.price === null ? null : (
                      <DisplayCurrencySelect
                        ticker={resolved.ticker}
                        listingCurrency={resolved.currency}
                        listings={resolved.listings}
                        hasScore={resolved.hasScore}
                      />
                    )}
                    <StockDataExportButton key={resolved.ticker} ticker={resolved.ticker} signedIn={resolved.watchlist.signedIn} />
                  </span>
                  <WatchlistButton
                    ticker={resolved.ticker}
                    name={resolved.displayName}
                    initialInWatchlist={resolved.watchlist.initialInWatchlist}
                    signedIn={resolved.watchlist.signedIn}
                    unavailable={resolved.watchlist.unavailable}
                  />
                </>
              )}
            />
          )}
          controls={(
            <TickerMobileControls
              ticker={resolved.ticker}
              tickerActions={(
                <>
                  {resolved.price === null ? null : (
                    <DisplayCurrencySelect
                      ticker={resolved.ticker}
                      listingCurrency={resolved.currency}
                      listings={resolved.listings}
                      hasScore={resolved.hasScore}
                      appearance="row"
                    />
                  )}
                  <StockDataExportButton
                    key={`${resolved.ticker}-row`}
                    ticker={resolved.ticker}
                    signedIn={resolved.watchlist.signedIn}
                    appearance="row"
                  />
                </>
              )}
            />
          )}
        />
        <div className={styles.navigation} data-ticker-navigation="" data-chrome-collision=""><StockResearchNav ticker={resolved.ticker} assistant={assistant} /></div>
      </div>
    </section>
  )
}
