import Link from 'next/link'
import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import type { CorporateActionsPayload, DisclosurePayload, EventCalendarPayload } from '@/lib/canonical-research'
import { nextResults, normalizeEarningsHistory } from '@/lib/event-research'
import { companyEvents, eventMarker, resultsTitle, withNext } from '@/lib/event-markers'
import type { TimelineClose } from '@/lib/event-timeline'
import { eventDetails } from '@/lib/event-details'
import { describeFiling } from '@/lib/filing-labels'
import { formatCompactMoney } from '@/lib/currency'
import SourceLines from '@/components/instruments/SourceLines'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { LastReported } from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import TimeLeft from '@/components/ui/TimeLeft'
import { MISSING_REASON } from '@/lib/missing-value'
import { lifecycleView, showsLastSession } from '@/lib/listing-lifecycle'
import EventTimeline from '@/components/stocks/events/EventTimeline'
import EarningsAgainstEstimate from '@/components/stocks/events/EarningsAgainstEstimate'
import FilingsList, { type Filing } from '@/components/stocks/events/FilingsList'
import type { Answer } from '@/lib/instruments/answer'
import { companyHref } from '@/lib/instruments/href'
import type { Times } from '@/lib/instruments/times'
import type { StockResearchIdentity } from '@/lib/stock-research'
import styles from './StockEventsResearch.module.css'
import { formatWeekday } from '@/lib/format-date'
import { onDay, readWhen, whenWords } from '@/lib/when'

function formatNumber(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return ''
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

export default function StockEventsResearch({
  data,
  events,
  disclosures,
  actions,
  closes,
  times,
  timesHere,
}: {
  data: StockResearchIdentity
  events: EventCalendarPayload | null
  disclosures: DisclosurePayload | null
  /** Dividends and splits with their amounts and dates, for the chosen event's detail. */
  actions: CorporateActionsPayload | null
  /** Closes, one a week, oldest first; empty when prices are unavailable. */
  closes: TimelineClose[]
  /** What the share did in each large fall of shares, and its returns by period. */
  times: Promise<Answer<Times | null>>
  /** The same, when it was here as the page was laid out. */
  timesHere: Answer<Times | null> | null
}) {
  const isFund = data.kind === 'fund'
  const read = new Date(), now = read.getTime(), today = read.toISOString().slice(0, 10)
  // Results, dividends and splits, one for each event.
  const happenings = companyEvents(events?.rows ?? [])

  const earnings = data.summary.nextEarnings
  const nextWhen = isFund ? null : nextResults(earnings)
  // A fund's next event is its next dividend.
  const next = isFund ? happenings.find((event) => event.category === 'dividends' && event.state === 'to_come') ?? null
    : nextWhen && eventMarker('next-results', 'earnings', resultsTitle(earnings?.fiscalPeriod), nextWhen, { resultId: earnings?.resultId })
  const facts = [
    earnings?.fiscalPeriod ? { label: 'Period', value: earnings.fiscalPeriod } : null,
    earnings?.epsEstimate === null || earnings?.epsEstimate === undefined ? null : { label: 'EPS estimate', value: formatNumber(earnings.epsEstimate) },
    earnings?.revenueEstimate === null || earnings?.revenueEstimate === undefined ? null : { label: 'Revenue estimate', value: formatCompactMoney(earnings.revenueEstimate, data.revenueCurrency) },
  ].filter((fact): fact is { label: string; value: string } => fact !== null)

  const both = { name: data.ticker, page: companyHref(data.ticker, 'events'), limit: 'company', times, here: timesHere } as const
  const shown = withNext(happenings, next)

  // Every filed document, newest first, with plain names.
  const filings: Filing[] = (disclosures?.rows ?? [])
    .flatMap((row, index) => {
      const when = row.domain === 'filings' && row.documentUrl && row.occursAt ? readWhen(row.when) ?? onDay(row.occursAt.slice(0, 10)) : null
      return when ? [{ key: row.eventId ?? String(index), date: when.day, technical: whenWords(when, 'filing').technical, url: row.documentUrl!, ...describeFiling(row.documentType, row.title) }] : []
    })
    .sort((left, right) => right.date.localeCompare(left.date))

  const history = normalizeEarningsHistory(data.summary.earningsHistory).rows
  const lifecycle = lifecycleView(data.summary)
  // Where a paused or not-tracked listing's events stop: its latest reported results or past event.
  const lastReported = [...history.map((row) => row.earningsDate.slice(0, 10)).filter((day) => day <= today), ...happenings.filter((event) => event.state === 'out').map((event) => event.date)]
    .sort().at(-1) ?? null
  const details = eventDetails(shown, {
    earnings: history,
    next: nextWhen ? {
      resultId: earnings?.resultId ?? null,
      date: nextWhen.day,
      fiscalPeriod: earnings?.fiscalPeriod ?? null,
      epsEstimate: earnings?.epsEstimate ?? null,
      revenueEstimate: earnings?.revenueEstimate ?? null,
    } : null,
    actions: actions?.available !== false ? actions?.rows ?? [] : [],
    documents: filings.map((filing) => ({ date: filing.date, label: filing.label, url: filing.url })),
    // Earnings figures carry no label of their own: they are in the currency of the revenue the company reports.
    compactMoney: (value) => formatCompactMoney(value, data.revenueCurrency),
  })

  // The next results, small, at the top of the timeline's side column. A fund shows it only when a dividend is to come.
  const nextCard = isFund && !next ? null : (
    <section id="next-event" className={styles.next} aria-labelledby="next-event-label" data-next-event={next ? '' : undefined}>
      <h3 id="next-event-label" className={styles.nextLabel}>{isFund ? 'Next dividend' : 'Next earnings'}</h3>
      {next ? (
        <>
          <div className={styles.nextWhen}>
            <time className={styles.date} dateTime={next.words.stamp}>{[next.words.lead, next.words.day].filter(Boolean).join(' ')}</time>
            {next.left ? <TimeLeft when={next.left} now={now} className={styles.countdown} /> : null}
          </div>
          {/* Of several days, any of which it can be, there is no weekday to say. */}
          <p className={styles.weekday}>{[next.words.lead ? null : formatWeekday(next.date, 'long'), next.words.rest].filter(Boolean).join(' · ')}</p>
          {facts.length ? (
            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : isFund ? <p className={styles.weekday}>{next.title}</p> : null}
        </>
      ) : lifecycle.state === 'ended' ? (
        <p className={styles.weekday}><MissingValue reason={MISSING_REASON.notTracked} subject="Next earnings" variant="label" /></p>
      ) : (
        <BeingBuilt size="inline">The date of {data.ticker}’s next results is being added.</BeingBuilt>
      )}
    </section>
  )

  return (
    // No page header: the tab above already says Events.
    <ResearchViewShell title={isFund ? 'Fund Events' : 'Earnings & Events'} showHeader={false}>
      {showsLastSession(lifecycle) ? <LastReported date={lastReported} /> : null}
      <div className={styles.page} data-events-research="">
        <ResearchChapter
          id="timeline"
          label="Events on the price"
          actions={<Link prefetch={false} href="/calendar" className={styles.action}>Open the full calendar →</Link>}
        >
          {shown.length ? (
            <EventTimeline ticker={data.ticker} closes={closes} events={shown} today={today} now={now} details={details} side={nextCard} />
          ) : (
            <div className={styles.withoutTimeline}>
              {nextCard}
              <BeingBuilt size="chart">{isFund ? `${data.ticker}’s dividends are being added.` : `${data.ticker}’s results, dividends and splits are being added.`}</BeingBuilt>
            </div>
          )}
        </ResearchChapter>

        {!isFund ? (
          <ResearchChapter id="reported-against-estimate" label="Reported against estimate" band>
            <EarningsAgainstEstimate rows={history} currency={data.revenueCurrency} />
          </ResearchChapter>
        ) : null}

        <FallsBlock {...both} chapter="falls" band={isFund} waiting={<BeingBuilt height={240}>{`Each large fall of shares, and what ${data.ticker} did from the same high to the same low.`}</BeingBuilt>} />
        {/* What stops both, as the reader's limit, is said by the first alone. */}
        <ReturnsBlock {...both} chapter="returns" band={!isFund} first={times} waiting={<BeingBuilt height={280}>{`The return of ${data.ticker} after inflation: in recent years, since the first one and in years of high inflation.`}</BeingBuilt>} />

        {filings.length > 0 ? (
          <ResearchChapter id="documents" label="Filings and documents" band={isFund}>
            <FilingsList filings={filings} />
          </ResearchChapter>
        ) : null}

        <SourceLines answers={[times]} />
        <ResearchAdPlacement />
      </div>
    </ResearchViewShell>
  )
}
