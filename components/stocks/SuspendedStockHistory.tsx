import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { ChapterCard, ChapterNote, LeadStat } from '@/components/stocks/research/ResearchChapter'
import PausedPriceHistory from '@/components/stocks/lifecycle/PausedPriceHistory'
import PauseTimeline from '@/components/stocks/lifecycle/PauseTimeline'
import styles from '@/components/stocks/lifecycle/PausedListing.module.css'
import { formatMoney } from '@/lib/currency'
import { BACKEND_HISTORY_PERIOD_DAYS_MAX, getHistoricalData } from '@/lib/finance'
import { formatFullDay } from '@/lib/format-date'
import { historyThrough, pauseEvents, type LifecycleView } from '@/lib/listing-lifecycle'
import type { TickerPageSummary } from '@/lib/ticker-data'

type Suspended = Extract<LifecycleView, { state: 'suspended' }>

/**
 * Every tab of a suspended listing: its current figures are paused for review, so
 * the page answers what the reader can still use. The state (an `inline` PromptPanel
 * with the hourglass) sits where the current figures would, with the pause beside it
 * (last session, paused, today, review by); under them, the price history up to the
 * last session. Nothing current is shown, and no reason from the source reaches the
 * reader.
 */
export default async function SuspendedStockHistory({ ticker, summary, lifecycle }: {
  ticker: string; summary: TickerPageSummary; lifecycle: Suspended
}) {
  let points: { date: string; value: number }[] = []
  let failed = false
  try {
    points = historyThrough(await getHistoricalData(ticker, BACKEND_HISTORY_PERIOD_DAYS_MAX), lifecycle.since)
      .map((point) => ({ date: point.date, value: point.close }))
  } catch { failed = true }

  const currency = summary.asset?.currency ?? summary.fundamentalsSummary?.currency ?? null
  const last = points.at(-1) ?? null
  const noHistory = !failed && points.length === 0
  const today = new Date().toISOString().slice(0, 10)
  const events = pauseEvents({ lastSession: last?.date ?? null, since: lifecycle.since, reviewBy: lifecycle.reviewBy, today })
  const lastClose = last ? formatMoney(last.value, currency) : null
  const timeline = <ChapterCard title="Pause"><PauseTimeline events={events} /></ChapterCard>

  return (
    // Every tab shows this same view, so a sideways swipe has nowhere to go.
    <div className={styles.root} data-suspended-ticker="" data-swipe-ignore="">
      <div className={styles.status}>
        {/* Under the company name (the page's h1 on every tab while paused). */}
        <StatePrompt
          id="company.paused"
          headingLevel="h2"
          actions={(copy) => (
            <HeaderSearchButton variant="primary" size="sm" analyticsId="suspended_find_company">{copy.primary}</HeaderSearchButton>
          )}
        />
        {timeline}
      </div>
      {noHistory ? null : (
        <PausedPriceHistory
          points={points}
          currency={currency}
          ticker={ticker}
          through={today}
          lead={lastClose && last ? (
            <LeadStat label="Last close" value={lastClose} context={`on ${formatFullDay(last.date)}`} />
          ) : undefined}
          note={<ChapterNote>Adjusted prices{currency ? `, in ${currency}` : ''}.</ChapterNote>}
        >
          {failed ? (
            <StatePrompt
              id="company.prices.failed"
              params={{ ticker }}
              actions={(copy) => (
                <RetryButton feedback={false} variant="primary" size="sm" analyticsId="suspended_history_retry">{copy.primary}</RetryButton>
              )}
            />
          ) : undefined}
        </PausedPriceHistory>
      )}
    </div>
  )
}
