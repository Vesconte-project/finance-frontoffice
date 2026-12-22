'use client'

import type { FiledYear } from '../apple-accounts'
import { LINES, READINGS, lineOf, percent, shareOf, type LineId } from './record'
import styles from './Record.module.css'

/** Where the year stands among the twenty, line by line, in the rows of our key readings. */
export default function Readings({ year, shares, line, onLine }: {
  year: FiledYear
  /** Where each line's mark is now, on its way to the year. */
  shares: readonly number[]
  line: LineId
  onLine: (id: LineId) => void
}) {
  return (
    <div className={styles.readingsCard}>
      <h3 className={styles.asideTitle}>Key readings <span>% of sales</span></h3>
      <ul className={styles.readings} aria-label="Key readings">
        {READINGS.map(({ id, low, high, usual }) => {
          const at = (value: number) => ((value - low) / (high - low)) * 100
          const now = shares[LINES.findIndex((item) => item.id === id)]
          return (
            <li key={id}>
              <button type="button" className={styles.reading} aria-pressed={line === id} onClick={() => onLine(line === id ? 'sales' : id)}>
                <strong>{lineOf(id).reading}</strong>
                <span className={styles.place}>
                  <i style={{ left: `calc(${at(usual[0])}% - 5px)`, right: `calc(${100 - at(usual[1])}% - 5px)` }} />
                  <b style={{ transform: `translate(calc(${at(now).toFixed(2)}cqw - 50%), -50%)` }} />
                  <span className="sr-only">, range {percent(low)} to {percent(high)}: </span>
                </span>
                <span className={styles.readingValue}>{percent(shareOf(year, id))}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className={styles.key}><i aria-hidden="true" />Usual range, 20 years</p>
    </div>
  )
}
