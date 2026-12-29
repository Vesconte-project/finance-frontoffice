import styles from './CompareTable.module.css'
import { Dash, Tick } from './marks'
import { COMPARE, COMPARE_COLUMNS, COMPARE_TITLE, INCLUDED, NOT_INCLUDED, PLAN_BOXES, type Cell } from './words'

const COLUMNS = ['visitor', 'free', 'pro', 'premium'] as const

/**
 * Ruled as a printed table: heavy over the plans' names, plain between the groups, light between the
 * rows. The names stay in sight while the rows go by. The roles are written out because a phone lays
 * the rows out as grids, which would drop them.
 */
export default function CompareTable() {
  return (
    <table className={styles.table} role="table" aria-label={COMPARE_TITLE}>
      <colgroup>
        <col className={styles.groups} />
        <col className={styles.labels} />
        <col span={4} />
      </colgroup>
      <thead role="rowgroup">
        <tr role="row">
          <td role="cell" colSpan={2} className={styles.corner}><h2>{COMPARE_TITLE}</h2></td>
          {COLUMNS.map((column) => {
            const box = PLAN_BOXES.find(({ id }) => id === column)
            return (
              <th key={column} role="columnheader" scope="col">
                <span className={styles.plan}>{COMPARE_COLUMNS[column]}</span>
                {box ? <span className={styles.cost}>{[box.price, box.period?.replace(' ', '\u00a0')].filter(Boolean).join(' ')}</span> : null}
              </th>
            )
          })}
        </tr>
      </thead>
      {COMPARE.map((group) => (
        <tbody key={group.title} role="rowgroup">
          {group.rows.map((row, index) => (
            <tr key={row.label} role="row">
              {index === 0 ? (
                <th role="rowheader" scope="rowgroup" rowSpan={group.rows.length} className={styles.group}>
                  {group.title}
                  {group.status ? <span className={styles.status}>{group.status}</span> : null}
                </th>
              ) : null}
              <th role="rowheader" scope="row" className={styles.label}>
                {row.label}
                {row.note ? <span className={styles.note}>{row.note}</span> : null}
              </th>
              {COLUMNS.map((column) => <td key={column} role="cell" data-closed={row[column] === null || undefined}><Value cell={row[column]} /></td>)}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  )
}

function Value({ cell }: Readonly<{ cell: Cell }>) {
  if (typeof cell === 'string') return cell
  return (
    <>
      {cell ? <Tick /> : <Dash />}
      <span className="sr-only">{cell ? INCLUDED : NOT_INCLUDED}</span>
    </>
  )
}
