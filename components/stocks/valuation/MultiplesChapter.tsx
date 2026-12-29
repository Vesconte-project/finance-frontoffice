'use client'

import { useState } from 'react'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import ReportedLine from '@/components/stocks/research/ReportedLine'
import ResearchChapter, { ChapterCard, LeadStat, MissingLead } from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import { formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { VALUATION_MULTIPLES, formatMultiple, type MultipleKey, type MultipleReading } from '@/lib/valuation-reading'
import styles from './Valuation.module.css'

const dayOf = (date: string) => formatFullDay(date) ?? date

/**
 * Multiples: the reported history of the chosen multiple, with its highest
 * point and today's value written on the line. A multiple without a value
 * today says why in that value's place and keeps its history. The usual range,
 * the median, history and the sector come from the backend (ENG-89, ENG-91)
 * and are being built.
 */
export default function MultiplesChapter({
  multiples,
  ticker,
  lastSession = false,
}: {
  multiples: Record<MultipleKey, MultipleReading>
  ticker: string
  /** Paused or not tracked: the figures are the last session's, never today's (FV-22). */
  lastSession?: boolean
}) {
  const [selected, setSelected] = useState<MultipleKey>('pe')
  const chosen = VALUATION_MULTIPLES.find((multiple) => multiple.key === selected)!
  const { points, now } = multiples[selected]
  const when = lastSession ? 'at the last session' : 'today'

  return (
    <ResearchChapter
      id="multiples"
      label="Multiples over time"
      lead={now.state === 'never' ? (
        <BeingBuilt size="inline">{chosen.label} {when}, its usual range and its median are being added.</BeingBuilt>
      ) : (
        <>
          {now.state === 'value'
            ? <LeadStat value={formatMultiple(now.point.value)} context={lastSession ? `${chosen.label} at the last session · ${dayOf(now.point.date)}` : `${chosen.label} today · as of ${dayOf(now.point.date)}`} />
            : <MissingLead label={`${chosen.label} ${when}`} subject={`${chosen.label} ${when}`} reason={now.reason} />}
          <p className={styles.leadNote}><BeingBuiltBadge /> Its usual range and median are being added.</p>
        </>
      )}
      aside={(
        <ChapterCard title="All four" meta="Available history">
          <ul className={styles.multipleList} aria-label="Valuation multiples">
            {VALUATION_MULTIPLES.map((multiple) => {
              const current = multiples[multiple.key].now
              return (
                <li key={multiple.key}>
                  <button
                    type="button"
                    className={styles.multipleRow}
                    aria-pressed={selected === multiple.key}
                    data-multiple={multiple.key}
                    onClick={() => setSelected(multiple.key)}
                  >
                    <span className={styles.multipleName}>
                      <strong>{multiple.label}</strong>
                      <span>{multiple.full}</span>
                    </span>
                    {current.state === 'value' ? (
                      <span className={styles.multipleValue}>{formatMultiple(current.point.value)}</span>
                    ) : current.state === 'unavailable' ? (
                      <>
                        <MissingValue variant="label" reason={MISSING_REASON.notAvailableNow} />
                        {current.reason ? <span className={styles.multipleReason}>{current.reason}</span> : null}
                      </>
                    ) : (
                      <BeingBuiltBadge />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          <p className={styles.cardNote}>
            <BeingBuiltBadge /> Each multiple’s historical range, usual band, median and sector are being added.
          </p>
        </ChapterCard>
      )}
    >
      {points.length >= 2 ? (
        <>
          <ReportedLine
            points={points}
            ended={now.state !== 'value'}
            format={formatMultiple}
            ariaLabel={`${chosen.full} for ${ticker}, ${dayOf(points[0].date)} to ${dayOf(points.at(-1)!.date)}, with the highest point ${now.state !== 'value' ? 'written on the line and the last known value under it' : `and ${lastSession ? 'the last session’s' : 'today’s'} value written on the line`}`}
          />
          <p className={styles.chartNote}>
            <BeingBuiltBadge /> The usual band and median line are being added.
          </p>
        </>
      ) : now.state === 'unavailable' ? (
        <p className={styles.chartNote} data-multiple-past="">
          {points.length === 0 ? `We have no ${chosen.label} from earlier days.` : `The only earlier ${chosen.label} we have is ${formatMultiple(points[0].value)}, from ${dayOf(points[0].date)}.`}
        </p>
      ) : (
        <BeingBuilt size="chart">
          {chosen.full} for {ticker} over the available history, with its usual band, median and peak, is being added.
        </BeingBuilt>
      )}
    </ResearchChapter>
  )
}
