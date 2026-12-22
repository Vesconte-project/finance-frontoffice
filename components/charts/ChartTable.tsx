import type { ReactNode } from 'react'
import styles from './ChartTable.module.css'

/**
 * A chart's figures as a table behind a disclosure: the text equivalent for a screen reader,
 * and the exact values for anyone. The first cell of a row names it.
 *
 * Usage: `<ChartTable caption="Weight by company" head={['Company', 'Weight']} rows={rows} />`
 */
export default function ChartTable({ caption, head, rows }: {
  caption: string
  head: readonly string[]
  rows: readonly { key: string; cells: readonly ReactNode[] }[]
}) {
  return (
    <details className={styles.root} data-chart-table="">
      <summary className={styles.summary}>Table</summary>
      <div className={styles.scroll} tabIndex={0} role="region" aria-label={caption} data-swipe-ignore="">
        <table className={styles.table}>
          <caption className="sr-only">{caption}</caption>
          <thead><tr>{head.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                {row.cells.map((cell, index) => (index === 0
                  ? <th key={head[index]} scope="row">{cell}</th>
                  : <td key={head[index]}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
