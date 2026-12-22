'use client'

import type { CSSProperties } from 'react'
import { pointed, useAccountsReading } from './AccountsReading'
import { HEIGHT, LINES, RANGE, YEARS, amountOf, money, percent, shareOf } from './accounts'
import { ROWS } from './YearSplit'
import styles from './YearReadings.module.css'

/** The year's five lines as key readings: the amount, and where its share of sales stands among twenty years. */
export default function YearReadings() {
  const { shown, line, setLine, setNear } = useAccountsReading()
  const year = YEARS[shown]

  return (
    <div className={styles.panel}>
      <ul className={styles.readings} aria-label={`Fiscal year ${year.fiscalYear}, by line`}>
        {LINES.map(({ key, name, role }, row) => {
          const share = shareOf(year, key)
          const { low, high, from, to } = RANGE[key]
          return (
            <li key={key} style={{ '--y': `${(ROWS[row] / HEIGHT) * 100}%` } as CSSProperties}>
              <button type="button" className={styles.reading} data-role={role} aria-pressed={key === line} onClick={() => setLine(key)} onPointerMove={(event) => pointed(event) && setNear(key)} onPointerLeave={() => setNear(null)}>
                <span className={styles.name}>{name}</span>
                <span className={styles.amount}>{money(amountOf(year, key))}</span>
                <span className={styles.place} aria-hidden="true" style={{ '--from': `${from * 100}%`, '--to': `${to * 100}%`, '--now': `${((share - low) / (high - low)) * 100}%` } as CSSProperties}><i /><b /></span>
                <span className={styles.share}>{percent(share)}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className={styles.usual}><i aria-hidden="true" />Usual range, 20 years</p>
    </div>
  )
}
