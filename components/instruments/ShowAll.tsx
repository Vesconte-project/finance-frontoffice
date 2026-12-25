'use client'

import { useState, type ReactNode } from 'react'
import type { Late } from '@/lib/instruments/rows'
import styles from './ShowAll.module.css'

/**
 * A long list that opens short, with one button for the rest. The list marks its later rows
 * itself, with `data-late` from the same `late`: they are not drawn until asked for, so the
 * keyboard never meets a row nobody sees. A phone shows 5 rows of a list and 8 of a table;
 * a wide screen shows them all, unless `lateRows` was told how many (`wide`).
 *
 * Usage: `const late = lateRows(rows.length)`, `<ShowAll late={late}><ol>{rows.map((row, index) => <li key={row.key} data-late={late[index]}>…</li>)}</ol></ShowAll>`
 */
export default function ShowAll({ late, onFewer, more, newest = false, children }: {
  /** One for each row the list may shorten, from `lateRows`; the row for the rest does not count. */
  late: readonly Late[]
  /** The list is short again: a chart moves its tab stop back to a row that is drawn. */
  onFewer?: () => void
  /** For a list whose end is not here yet: how to read on, drawn while all that came is shown. */
  more?: ReactNode
  /** The list holds the newest alone, and what is older cannot be read on. */
  newest?: boolean
  children: ReactNode
}) {
  const [all, setAll] = useState(false)
  const from = late.includes('always') ? 'always' : late.includes('phone') ? 'phone' : null
  return (
    <div className={styles.root} data-spread-path="" data-all={all || undefined}>
      {children}
      {from ? (
        <button type="button" className={styles.button} data-from={from} aria-expanded={all} onClick={() => { if (all) onFewer?.(); setAll(!all) }}>
          {all ? 'Show fewer' : `Show ${more || newest ? '' : 'all '}${late.length.toLocaleString('en-US')}${newest ? ' most recent' : ''}`}
        </button>
      ) : null}
      {all || !from ? more : null}
    </div>
  )
}
