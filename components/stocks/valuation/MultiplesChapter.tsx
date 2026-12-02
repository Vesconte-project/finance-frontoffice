'use client'

import { useState } from 'react'
import BeingBuilt, { BeingBuiltBadge } from '@/components/stocks/research/BeingBuilt'
import ReportedLine from '@/components/stocks/research/ReportedLine'
import ResearchChapter, { ChapterCard, LeadStat } from '@/components/stocks/research/ResearchChapter'
import { VALUATION_MULTIPLES, formatMultiple, type MultipleKey, type MultiplePoint } from '@/lib/valuation-reading'
import styles from './Valuation.module.css'
import { formatFullDay } from '@/lib/format-date'

/**
 * Multiples: the reported history of the chosen multiple, with its highest
 * point and today's value written on the line. The usual range, the median,
 * history and the sector come from the backend (ENG-89, ENG-91)
 * and are being built.
 */
export default function MultiplesChapter({
  series,
  ticker,
  lastSession = false,
}: {
  series: Record<MultipleKey, MultiplePoint[]>
  ticker: string
  /** Paused or not tracked: the figures are the last session's, never today's (FV-22). */
  lastSession?: boolean
}) {
  const [selected, setSelected] = useState<MultipleKey>('pe')
  const chosen = VALUATION_MULTIPLES.find((multiple) => multiple.key === selected)!
  const points = series[selected]
  const latest = points.at(-1) ?? null

  return (
    <ResearchChapter
      id="multiples"
      label="Multiples over time"
      lead={latest ? (
        <>
          <LeadStat value={formatMultiple(latest.value)} context={lastSession ? `${chosen.label} at the last session · ${formatFullDay(latest.date) ?? latest.date}` : `${chosen.label} today · as of ${formatFullDay(latest.date) ?? latest.date}`} />
          <p className={styles.leadNote}><BeingBuiltBadge /> Its usual range and median are being added.</p>
        </>
      ) : (
        <BeingBuilt size="inline">{chosen.label} {lastSession ? 'at the last session' : 'today'}, its usual range and its median are being added.</BeingBuilt>
      )}
      aside={(
        <ChapterCard title="All four" meta="Available history">
          <ul className={styles.multipleList} aria-label="Valuation multiples">
            {VALUATION_MULTIPLES.map((multiple) => {
              const today = series[multiple.key].at(-1) ?? null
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
                    {today ? (
                      <span className={styles.multipleValue}>{formatMultiple(today.value)}</span>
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
            format={formatMultiple}
            ariaLabel={`${chosen.full} for ${ticker}, ${formatFullDay(points[0].date) ?? points[0].date} to ${formatFullDay(points.at(-1)!.date) ?? points.at(-1)!.date}, with the highest point and ${lastSession ? 'the last session’s' : 'today’s'} value written on the line`}
          />
          <p className={styles.chartNote}>
            <BeingBuiltBadge /> The usual band and median line are being added.
          </p>
        </>
      ) : (
        <BeingBuilt size="chart">
          {chosen.full} for {ticker} over the available history, with its usual band, median and peak, is being added.
        </BeingBuilt>
      )}
    </ResearchChapter>
  )
}
