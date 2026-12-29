import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { ChapterCard, ChapterNote, LeadStat } from '@/components/stocks/research/ResearchChapter'
import PausedPriceHistory from '@/components/stocks/lifecycle/PausedPriceHistory'
import PauseTimeline from '@/components/stocks/lifecycle/PauseTimeline'
import styles from '@/components/stocks/lifecycle/PausedListing.module.css'
import { currencyUnit, formatMoney, priceLabel } from '@/lib/currency'
import { BACKEND_HISTORY_PERIOD_DAYS_MAX, getHistoricalData } from '@/lib/finance'
import { formatFullDay } from '@/lib/format-date'
import { calendarDay, endedEvents, historyThrough, pauseEvents, type LifecycleView } from '@/lib/listing-lifecycle'
import type { TickerPageSummary } from '@/lib/ticker-data'

type Closed = Extract<LifecycleView, { state: 'suspended' } | { state: 'ended' }>

/**
 * The Overview of a listing whose current figures are not shown: suspended (paused for
 * review) or not tracked any more (`inactive`, `removed`, `rejected`). The other tabs
 * keep their own content and dates (FV-22). The page answers what the reader can still use. The state (an `inline` PromptPanel with the
 * hourglass) sits where the current figures would, with its dates beside it (the
 * pause: last session, paused, today, review by; or the coverage: first and last
 * session, today); under them, the price history up to the last session. Nothing
 * current is shown, and no reason from the source reaches the reader.
 */
export default async function SuspendedStockHistory({ ticker, summary, lifecycle }: {
  ticker: string; summary: TickerPageSummary; lifecycle: Closed
}) {
  const paused = lifecycle.state === 'suspended'
  let points: { date: string; value: number }[] = []
  let lastSession: string | null = null
  let failed = false
  try {
    const rows = await getHistoricalData(ticker, BACKEND_HISTORY_PERIOD_DAYS_MAX)
    const kept = paused ? historyThrough(rows, lifecycle.since) : rows, bar = kept.at(-1)
    points = kept.map((point) => ({ date: point.date, value: point.close }))
    // The last bar can hold the sessions of a week, and has the close of the last of them.
    lastSession = bar ? bar.lastDay ?? bar.date : null
  } catch { failed = true }

  const currency = priceLabel(ticker, summary.asset?.currency)
  const last = points.at(-1) ?? null
  const noHistory = !failed && points.length === 0
  const today = new Date().toISOString().slice(0, 10)
  // A history that did not load leaves the coverage's own days, when it has them.
  const events = paused
    ? pauseEvents({ lastSession, since: lifecycle.since, reviewBy: lifecycle.reviewBy, today })
    : endedEvents({
      firstSession: points[0]?.date ?? (failed ? calendarDay(summary.coverage?.firstPriceDate) : null),
      lastSession: lastSession ?? (failed ? calendarDay(summary.coverage?.lastPriceDate) : null),
      today,
    })
  const lastClose = last ? formatMoney(last.value, currency) : null
  // No stored history: its sessions do not exist, so they are left out rather than marked
  // "Not known". The pause keeps its own days; a coverage card with only today goes.
  const shownEvents = noHistory ? events.filter((event) => event.key !== 'first-session' && event.key !== 'last-session') : events
  const timeline = paused || !noHistory
    ? <ChapterCard title={paused ? 'Pause' : 'Coverage'}><PauseTimeline events={shownEvents} label={paused ? 'Pause' : 'Coverage'} /></ChapterCard>
    : null

  return (
    <div className={styles.root} {...(paused ? { 'data-suspended-ticker': '' } : { 'data-ended-ticker': '' })}>
      <div className={styles.status} {...(timeline ? { 'data-timeline': '' } : {})}>
        {/* Under the company name (the page's h1 on every tab in this state). */}
        <StatePrompt
          id={paused ? 'company.paused' : 'company.ended'}
          headingLevel="h2"
          actions={(copy) => (
            <HeaderSearchButton variant="primary" size="sm" analyticsId={paused ? 'suspended_find_company' : 'ended_find_company'}>{copy.primary}</HeaderSearchButton>
          )}
        />
        {timeline}
      </div>
      {noHistory ? null : (
        <div id="price" className={styles.price}>
          <PausedPriceHistory
            points={points}
            currency={currency}
            ticker={ticker}
            through={today}
            tailLabel={paused ? 'Paused' : 'Not tracked'}
            analyticsId={paused ? 'suspended_history_range' : 'ended_history_range'}
            lead={lastClose && lastSession ? (
              <LeadStat label="Last close" value={lastClose} context={`on ${formatFullDay(lastSession)}`} />
            ) : undefined}
            note={<ChapterNote>Adjusted prices{currency ? `, in ${currencyUnit(currency)?.currency ?? currency}` : ''}.</ChapterNote>}
          >
            {failed ? (
              <StatePrompt
                id="company.prices.failed"
                params={{ ticker }}
                actions={(copy) => (
                  <RetryButton feedback={false} variant="primary" size="sm" analyticsId={paused ? 'suspended_history_retry' : 'ended_history_retry'}>{copy.primary}</RetryButton>
                )}
              />
            ) : undefined}
          </PausedPriceHistory>
        </div>
      )}
    </div>
  )
}
