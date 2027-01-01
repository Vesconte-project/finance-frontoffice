'use client'

import { useState, type ReactNode } from 'react'
import styles from './ChartTable.module.css'

/** A reader can open it before the page's scripts are there to hear of it: looked at once they are. */
export const openedBefore = (set: (open: true) => void) => (root: HTMLDetailsElement | null) => { if (root?.open) set(true) }

/**
 * A chart's figures as a table behind a disclosure: the text equivalent for a screen reader,
 * and the exact values for anyone. The first cell of a row names it. The rows are built when
 * it is first opened, since a long series has thousands.
 *
 * Usage: `<ChartTable caption="Weight by company" head={['Company', 'Weight']} rows={() => rows} />`
 */
export default function ChartTable({ caption, label = 'Table', head, rows }: {
  caption: string
  /** What opens it: the exact figures behind plain words. */
  label?: string
  head: readonly string[]
  rows: () => readonly { key: string; cells: readonly ReactNode[] }[]
}) {
  const [open, setOpen] = useState(false)
  return (
    <details ref={openedBefore(setOpen)} className={styles.root} data-chart-table="" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className={styles.summary}>{label}</summary>
      {open ? (
        <div className={styles.scroll} tabIndex={0} role="region" aria-label={caption} data-swipe-ignore="" data-lenis-prevent="">
          <table className={styles.table}>
            <caption className="sr-only">{caption}</caption>
            <thead><tr>{head.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>
              {rows().map((row) => (
                <tr key={row.key}>
                  {row.cells.map((cell, index) => (index === 0
                    ? <th key={head[index]} scope="row">{cell}</th>
                    : <td key={head[index]}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </details>
  )
}
