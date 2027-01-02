'use client'

import Link from 'next/link'
import { useMemo, useState, type ReactNode } from 'react'
import type { PriceHistory } from '@/components/charts/price/usePriceHistory'
import styles from '@/components/charts/price/PriceChart.module.css'
import { buttonClass } from '@/components/ui/Button'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { technicalBaseNotice } from '@/lib/stock-history-state'
import { latestReadings, technicalBars, technicalHistory, type TechnicalTimeframe } from '@/lib/technical-readings'
import TechnicalsChapter from './TechnicalsChapter'

/** The technical readings of a listing, from its reported prices whatever currency the page is shown in, by the timeframe that is chosen. */
export function useTechnicals({ currency, firstState, fullState, fullLoaded, fullResolution, completeOhlcData, dailyOhlcData, dailyResolution, dailyIsWholeHistory }: PriceHistory) {
  const [timeframe, setTimeframe] = useState<TechnicalTimeframe>('1D')
  const prices = useMemo(
    () => technicalBars(timeframe, fullLoaded ? { rows: completeOhlcData, resolution: fullResolution } : null, { rows: dailyOhlcData, resolution: dailyResolution }),
    [timeframe, fullLoaded, completeOhlcData, fullResolution, dailyOhlcData, dailyResolution],
  )
  const history = useMemo(() => technicalHistory(prices.rows, timeframe, prices.midway), [prices, timeframe])
  const readings = useMemo(() => latestReadings(history), [history])
  return {
    history, readings, timeframe, setTimeframe, currency,
    through: prices.rows.at(-1)?.date ?? null,
    weekly: fullResolution === 'weekly' && dailyResolution !== 'daily',
    olderWeekly: fullResolution === 'weekly',
    // What a timeframe reads did not load: its readings are missing for that, not for a short history.
    failed: (prices.rows.length === 0 && firstState === 'error') || (timeframe !== '1D' && fullState === 'error'),
    notice: dailyIsWholeHistory ? null : technicalBaseNotice(fullState, timeframe),
  }
}

/** The Technicals of a listing. `short`: where the reader goes when its history is too short for them. Usage: `<ListingTechnicals ticker={ticker} technicals={useTechnicals(history)} />`. */
export default function ListingTechnicals({ ticker, technicals: { setTimeframe, notice, ...technicals }, short, children }: { ticker: string; technicals: ReturnType<typeof useTechnicals>; short?: string; children?: ReactNode }) {
  return (
    <TechnicalsChapter
      {...technicals}
      onTimeframe={setTimeframe}
      unavailable={technicals.failed ? (
        <StatePrompt
          id="company.prices.failed"
          params={{ ticker }}
          actions={(copy) => (
            <RetryButton feedback={false} variant="primary" size="sm" analyticsId="ticker_technicals_retry">
              {copy.primary}
            </RetryButton>
          )}
        />
      ) : (
        <StatePrompt
          id="company.technicals.short"
          actions={(copy) => (short ? (
            <Link prefetch={false} href={short} className={buttonClass({ variant: 'primary', size: 'sm' })}>
              {copy.primary}
            </Link>
          ) : null)}
        />
      )}
    >
      {notice ? <p className={styles.status} role="status" data-technical-base="">{notice}</p> : null}
      {children}
    </TechnicalsChapter>
  )
}
