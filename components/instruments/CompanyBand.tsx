'use client'

import { Suspense, use, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { readJumpState, setJumpState } from '@/components/arrival/jump-trail'
import BandShell from '@/components/instruments/BandShell'
import InstrumentTabs from '@/components/instruments/InstrumentTabs'
import ExploreThis from '@/components/model-lab/question/measures/ExploreThis'
import DisplayCurrencySelect from '@/components/stocks/DisplayCurrencySelect'
import StockTickerIdentity, { type ConvertedPrice } from '@/components/stocks/StockTickerIdentity'
import WatchlistButton from '@/components/WatchlistButton'
import StockDataExportButton from '@/components/stocks/StockDataExportButton'
import TickerMobileControls from '@/components/stocks/TickerMobileControls'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { currencyUnit, formatMoney } from '@/lib/currency'
import styles from '@/components/instruments/BandShell.module.css'
import { readInstrumentPath } from '@/lib/instruments/href'
import type { StockTickerChromeData } from '@/lib/stock-ticker-chrome'
import { explorePage } from '@/lib/model-lab/question/explore'
import { tickerIdentityColor } from '@/lib/ticker-identity-color'
import { formatFullDay } from '@/lib/format-date'

/** The band until the company's answer comes: its ticker stands where its name will. */
function CompanyBandSoon({ ticker, basePath, isOverview }: { ticker: string; basePath: string; isOverview: boolean }) {
  return (
    <BandShell
      label={ticker}
      state="loading"
      identity={(
        <StockTickerIdentity
          ticker={ticker}
          displayName={ticker}
          currency=""
          price={null}
          dailyMoveAmount={null}
          dailyMovePercent={null}
          identityColor={tickerIdentityColor(ticker)}
          nameAsHeading={isOverview}
          loading
        />
      )}
      controls={<TickerMobileControls ticker={ticker} />}
      tabs={<InstrumentTabs kind="company" name={ticker} basePath={basePath} />}
    />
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

function CompanyBandReady({ data, basePath, isOverview }: { data: Promise<StockTickerChromeData>; basePath: string; isOverview: boolean }) {
  const resolved = use(data)
  const { ticker, loaded, displayName } = resolved
  useEffect(() => setJumpState({ company: { ticker, known: loaded, name: displayName } }), [ticker, loaded, displayName])
  const requestedCurrency = useDisplayCurrencyParam()
  // The listing's own currency is no conversion.
  const displayCurrency = resolved.price !== null && requestedCurrency && requestedCurrency !== currencyUnit(resolved.currency)?.currency ? requestedCurrency : null
  const converted = useConvertedPrice(resolved.ticker, displayCurrency)
  const explore = explorePage({ kind: 'company', slug: resolved.ticker })

  return (
    <BandShell
      label={resolved.ticker}
      state="ready"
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
                {explore ? <ExploreThis page={explore} as="button" /> : null}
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
      tabs={<InstrumentTabs kind="company" name={resolved.ticker} basePath={basePath} />}
    />
  )
}

/**
 * The band of a company. It streams: the page does not wait for the company's answer. Its name is the page's heading on the overview alone,
 * because each other tab has headings of its own. Usage: as `band` of the page's content.
 */
export default function CompanyBand({ ticker, basePath, data }: { ticker: string; basePath: string; data: Promise<StockTickerChromeData> }) {
  const isOverview = readInstrumentPath(usePathname())?.tab === null
  // The company on the page, for what sits outside its layout; its kind follows with its data.
  useEffect(() => {
    if (readJumpState().company?.ticker !== ticker) setJumpState({ company: { ticker, known: false, name: ticker } })
    return () => setJumpState({ company: null })
  }, [ticker])
  return (
    <Suspense fallback={<CompanyBandSoon ticker={ticker} basePath={basePath} isOverview={isOverview} />}>
      <CompanyBandReady data={data} basePath={basePath} isOverview={isOverview} />
    </Suspense>
  )
}
