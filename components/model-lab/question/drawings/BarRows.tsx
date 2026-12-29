import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import styles from './BarRows.module.css'

export type BarRow = Readonly<{ key: string; name: ReactNode; /** Null: no bar, and the word of what is missing. */ value: number | null; word: string; own?: boolean }>

/** Rows in the order given, on one scale with zero: this result in the accent, what it is compared with in grey. */
export default function BarRows({ rows, label }: { rows: readonly BarRow[]; label: string }) {
  const values = rows.flatMap((row) => row.value ?? []), low = Math.min(0, ...values), span = Math.max(0, ...values) - low || 1
  return (
    <ul className={styles.rows} aria-label={label} data-bar-rows="">
      {rows.map(({ key, name, value, word, own }) => (
        <li key={key} data-own={own ? '' : undefined}>
          <span className={styles.name}>{name}</span>
          <span className={styles.track}>
            {value === null ? <MissingValue variant="label" reason={word} /> : (
              <>
                <span className={styles.space} style={{ flexBasis: `${((Math.min(0, value) - low) / span) * 100}%` }} />
                <i className={styles.bar} style={{ flexBasis: `${(Math.abs(value) / span) * 100}%` }} aria-hidden="true" />
                <span className={styles.value}>{word}</span>
                <span className={styles.space} style={{ flexBasis: `${((Math.max(0, ...values) - Math.max(0, value)) / span) * 100}%` }} />
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
