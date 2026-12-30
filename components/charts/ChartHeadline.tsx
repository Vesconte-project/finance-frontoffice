import { changeTone, formatInstrumentChange, formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { HeadlineGap, HeadlineView } from '@/lib/instruments/headline'
import styles from './SeriesChart.module.css'

/** The first line carries the measure's colour; the others are ink, told apart by weight and dash. */
export const LINE_LOOKS = ['measure', 'ink', 'quiet', 'dashed'] as const

/**
 * The large figure over a line chart: a level with its date and its change second, or a return.
 * Which one is decided by the chart's `headline` (`lib/instruments/headline.ts`).
 *
 * Usage: `<ChartHeadline view={headlineOf({ headline: 'level', series, range, unit })} named={series.length > 1} />`
 */
export default function ChartHeadline({ view, named = false, gap, counts }: { view: HeadlineView | null; /** Each row says its line's name. */ named?: boolean; /** The difference between the lines, for a chart that is about it. */ gap?: HeadlineGap; /** What a level counts, where its unit does not say: "per 1,000 residents". */ counts?: string }) {
  if (!view) return <span />
  const { rows, date, period, basis } = view
  const alone = rows.length === 1
  const levels = date !== null || rows.some((row) => row.otherDate)
  return (
    <p className={styles.changes} aria-live="polite" data-chart-headline={levels ? 'level' : 'return'}>
      {gap ? <span className={styles.gapToday}><strong>{formatSignedInstrumentValue(gap.value, gap.unit)}</strong> <span className={styles.period}>{gap.label}</span></span> : null}
      {rows.map(({ key, label, line, draw, level, otherDate, change, basis: ownBasis }) => (
        <span key={key} className={styles.change}>
          {named ? <span className={styles.changeName}><i className={styles.swatch} data-line={LINE_LOOKS[line]} data-draw={draw} aria-hidden="true" />{label}{' '}</span> : null}
          {level ? <strong>{level}</strong> : change ? <strong data-tone={changeTone(formatInstrumentChange(change), change.tone)}>{formatInstrumentChange(change)}</strong> : null}
          {otherDate ? <span className={styles.period}> {formatInstrumentDate(otherDate)}</span> : null}
          {alone && (date || (counts && level)) ? <span className={styles.period}> {[level ? counts : null, date ? formatInstrumentDate(date) : null].filter(Boolean).join(', ')}</span> : null}
          {levels && change ? <span className={styles.second}> {alone ? 'change ' : ''}<b data-tone={changeTone(formatInstrumentChange(change), change.tone)}>{formatInstrumentChange(change)}</b></span> : null}
          {change && (alone || !period) ? <span className={styles.period}> {change.period}</span> : null}
          {ownBasis || (alone && basis) ? <span className={styles.period}>, {ownBasis ?? basis}</span> : null}
        </span>
      ))}
      {!alone && (date || period || counts) ? (
        <span className={styles.period}>{[counts, date ? formatInstrumentDate(date) : null, period ? `${levels ? 'change ' : ''}${period}` : null, basis].filter(Boolean).join(', ')}</span>
      ) : null}
    </p>
  )
}
