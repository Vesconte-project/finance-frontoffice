import type { ReactNode } from 'react'
import Link from 'next/link'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import DocumentLink from '@/components/ui/DocumentLink'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { formatDayRange, formatFullDay } from '@/lib/format-date'
import { insiderNames, insiderRole, shareWords, tradeWords, type InsiderPeriod, type InsiderSide, type InsiderTrade, type InsiderTrades } from '@/lib/insider-trades'
import { MISSING_REASON } from '@/lib/missing-value'
import styles from './Insiders.module.css'
import { companyHref } from '@/lib/instruments/href'

/**
 * What insiders bought and sold: how many filed, who and for how much, and the newest trades with their form.
 * No colour tells the two sides apart, because neither is good or bad news, and no amount is added up over filers.
 */
export default function InsidersChapter({ ticker, trades }: { ticker: string; trades: InsiderTrades }) {
  return (
    <ResearchChapter
      id="insiders"
      label="What insiders bought and sold"
      band
      aside={trades.state === 'read' && trades.latest.length ? <ChapterCard title="Latest trades"><Latest trades={trades.latest} /></ChapterCard> : undefined}
    >
      {trades.state === 'read' ? <Periods {...trades} /> : trades.state === 'failed' ? (
        <StatePrompt id="company.insiders.failed" actions={(copy) => <RetryButton feedback={false} variant="primary" size="sm" analyticsId="company_insiders_retry">{copy.primary}</RetryButton>} />
      ) : trades.state === 'not_there' ? (
        <StatePrompt id="company.insiders.none" params={{ ticker }} actions={(copy) => <Link prefetch={false} href={companyHref(ticker, 'events')} className={buttonClass({ size: 'sm' })}>{copy.primary}</Link>} />
      ) : (
        <BeingBuilt size="chart">How many directors, officers and large owners bought or sold, and each trade, are being added.</BeingBuilt>
      )}
    </ResearchChapter>
  )
}

function Periods({ periods, sourceName }: Extract<InsiderTrades, { state: 'read' }>) {
  const by = (read: (period: InsiderPeriod) => ReactNode) => Object.fromEntries(periods.map((period) => [period.key, read(period)]))
  return (
    <SwitchPanel
      choices={[{ key: 'period', label: 'Period', options: periods.map(({ key, label }) => ({ key, label })), defaultValue: periods.at(-1)!.key }]}
      metas={by(({ from, until }) => formatDayRange(from, until))}
      views={by((period) => <Sides period={period} />)}
      notes={by(({ unread, doubted }) => ['Shares only, without options, grants or gifts.', unread && 'A form could not be read.', doubted && AMENDED, sourceName].filter(Boolean).join(' '))}
    />
  )
}

/** Said of a trade, and of a period with one, or into which the amendment may bring one. */
const AMENDED = 'A later amendment may change this.'

/** Both sides on one scale. */
function Sides({ period: { unread, bought, sold } }: { period: InsiderPeriod }) {
  const max = Math.max(0, ...[...bought.byFiler, ...sold.byFiler].map(({ value }) => value ?? 0))
  return (
    <div className={styles.sides} data-insider-sides="">
      <Side name="Bought" side={bought} unread={unread} max={max} />
      <Side name="Sold" side={sold} unread={unread} max={max} />
    </div>
  )
}

/** With a form that could not be read, nobody knows that there was none: zero is then not said. */
function Side({ name, side: { filers, trades, more, byFiler }, unread, max }: { name: string; side: InsiderSide; unread: boolean; max: number }) {
  return (
    <section className={styles.side} aria-label={name} data-insider-side={name.toLowerCase()}>
      <h3 className={styles.name}>{name}</h3>
      <p className={styles.filers}>{unread && !filers ? 'None found' : `${filers.toLocaleString('en-US')} ${filers === 1 ? 'filer' : 'filers'}`}</p>
      {filers ? <p className={styles.trades}>{trades.toLocaleString('en-US')} {trades === 1 ? 'trade' : 'trades'}</p> : null}
      {byFiler.length ? (
        <RankedBars
          even
          wide={5}
          ariaLabel={`${name}, by filer`}
          unit={{ kind: 'money-compact', currency: 'USD' }}
          max={max}
          rows={byFiler.map(({ insiders, shares, value }, index) => ({
            key: String(index), name: insiderNames(insiders), value, missing: MISSING_REASON.notReported,
            basis: [insiderRole(insiders[0]), shares === null ? null : shareWords(shares)].filter(Boolean).join(' · ') || undefined,
          }))}
        />
      ) : null}
      {more ? <p className={styles.trades}>Largest {byFiler.length} of {filers.toLocaleString('en-US')} listed</p> : null}
    </section>
  )
}

function Latest({ trades }: { trades: readonly InsiderTrade[] }) {
  return (
    <ol className={styles.latest} data-insider-latest="">
      {trades.map((trade) => (
        <li key={trade.id}>
          <p className={styles.said}>{tradeWords(trade)}</p>
          <p className={styles.who}>{insiderNames(trade.insiders)}</p>
          <p className={styles.who}><time dateTime={trade.tradedOn}>{formatFullDay(trade.tradedOn)}</time> · <DocumentLink href={trade.documentUrl} of={`filed by ${insiderNames(trade.insiders)}`}>Form {trade.form}</DocumentLink></p>
          {trade.doubted ? <p className={styles.who} data-insider-doubted="">{AMENDED}</p> : null}
        </li>
      ))}
    </ol>
  )
}
