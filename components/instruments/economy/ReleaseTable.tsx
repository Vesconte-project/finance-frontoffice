import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { EARLY, type ReleaseRow } from '@/lib/instruments/indicator'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Releases.module.css'

const FULL = 'Full figures'
type Cell = ReleaseRow['now']
/** What a figure is, in a list that knows early estimates. In one without them there is nothing to tell apart. */
const kindOf = (cell: Cell) => ('value' in cell ? (cell.early ? EARLY : FULL) : null)

/** What most figures of a column are: said once in its head, so that a row says it only where it differs. */
function mostOf(cells: readonly Cell[]): string | null {
  const kinds = cells.flatMap((cell) => kindOf(cell) ?? []), early = kinds.filter((kind) => kind === EARLY).length
  return !kinds.length ? null : early * 2 >= kinds.length ? EARLY : FULL
}

/**
 * What an indicator published for each month: the first figure with its day, and the figure of today,
 * or of the past day the page is read on. Newest first, one line for each month where there is room.
 *
 * Usage: `<ReleaseTable rows={rows} unit={unit} now="Today" />`
 */
export default function ReleaseTable({ rows, unit, now }: { rows: readonly ReleaseRow[]; unit: InstrumentUnit; /** The head of the last column: "Today", or the day. */ now: string }) {
  const told = rows.some((row) => row.full || kindOf(row.first) === EARLY || kindOf(row.now) === EARLY)
  const first = told ? mostOf(rows.map((row) => row.first)) : null, last = told ? mostOf(rows.map((row) => row.now)) : null
  return (
    <div className={styles.releases}>
      <table className={styles.table}>
        <caption className="sr-only">Published figures by month</caption>
        <thead><tr><th scope="col">Month</th><Head kind={first}>First figure</Head><Head kind={last}>{now}</Head></tr></thead>
        <tbody>
          {rows.map((row) => {
            const month = formatInstrumentDate(row.period)
            return (
              <tr key={row.period}>
                <th scope="row">{month}</th>
                <Figure of={row.first} day={row.date} own={told && kindOf(row.first) !== first} unit={unit} subject={`First figure of ${month}`} />
                <Figure of={row.now} day={row.full} own={told && kindOf(row.now) !== last} unit={unit} subject={`${now}, ${month}`} />
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const Head = ({ kind, children }: { kind: string | null; children: string }) => <th scope="col">{children}{kind ? <small>{kind}</small> : null}</th>

function Figure({ of, day, own, unit, subject }: { of: Cell; day: string | null; /** It is not what the head of its column says. */ own: boolean; unit: InstrumentUnit; subject: string }) {
  const kind = own ? kindOf(of) : null
  return (
    <td>
      <div className={styles.figure}>
        {'value' in of ? <strong>{formatInstrumentValue(of.value, unit)}</strong> : <MissingValue variant="label" tip reason={of.missing} detail={of.detail} subject={subject} />}
        {kind || day ? <small>{kind}{kind && day ? ' ' : null}{day ? <time dateTime={day}>{formatInstrumentDate(day)}</time> : null}</small> : null}
      </div>
    </td>
  )
}
