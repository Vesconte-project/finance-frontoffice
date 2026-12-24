import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { EARLY, type ReleaseRow } from '@/lib/instruments/indicator'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Releases.module.css'

/**
 * What an indicator published for each month: the first figure with its day, and the figure of today,
 * or of the past day the page is read on. Newest first.
 *
 * Usage: `<ReleaseTable rows={rows} unit={unit} now="Today" />`
 */
export default function ReleaseTable({ rows, unit, now }: { rows: readonly ReleaseRow[]; unit: InstrumentUnit; /** The head of the last column: "Today", or the day. */ now: string }) {
  return (
    <table className={styles.table}>
      <caption className="sr-only">Published figures by month</caption>
      <thead><tr><th scope="col">Month</th><th scope="col">First figure</th><th scope="col">{now}</th></tr></thead>
      <tbody>
        {rows.map((row) => {
          const month = formatInstrumentDate(row.period), early = 'value' in row.now && row.now.early
          return (
            <tr key={row.period}>
              <th scope="row">{month}</th>
              <td>
                <Figure of={row.first} unit={unit} subject={`First figure of ${month}`} />
                {'value' in row.first && row.first.early ? <small>{EARLY}</small> : null}
                {row.date ? <small><time dateTime={row.date}>{formatInstrumentDate(row.date)}</time></small> : null}
              </td>
              <td>
                <Figure of={row.now} unit={unit} subject={`${now}, ${month}`} />
                {early ? <small>{EARLY}</small> : row.full ? <><small>Full figures</small><small><time dateTime={row.full}>{formatInstrumentDate(row.full)}</time></small></> : null}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Figure({ of, unit, subject }: { of: ReleaseRow['now']; unit: InstrumentUnit; subject: string }) {
  return 'value' in of ? <strong>{formatInstrumentValue(of.value, unit)}</strong> : <MissingValue variant="label" tip reason={of.missing} detail={of.detail} subject={subject} />
}
