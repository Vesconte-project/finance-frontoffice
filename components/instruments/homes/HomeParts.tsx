import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import type { HomeStat } from '@/lib/instruments/home-costs'
import styles from './Homes.module.css'

/** What the panels of buying and letting are made of. */

export const Panels = ({ children }: { children: ReactNode }) => <div className={styles.panels}>{children}</div>
/** A chart, and its figures beside it; under it where there is no width for both. */
export const Split = ({ side, children }: { side: ReactNode; children: ReactNode }) => <div className={styles.split}><div className={styles.main}>{children}</div><div className={styles.side}>{side}</div></div>
export const Headline = ({ children }: { children: ReactNode }) => <p className={styles.headline} aria-live="polite">{children}</p>

export const Stats = ({ items }: { items: readonly HomeStat[] }) => (
  <dl className={styles.stats}>
    {items.map(({ label, value, note, down }) => <div key={label}><dt>{label}</dt><dd className={styles.figure} data-down={down || undefined}>{value}</dd>{note ? <dd className={styles.small}>{note}</dd> : null}</div>)}
  </dl>
)

/** Amounts that add up, a bar to each. `minus`: they are taken away. */
export function Amounts({ rows, most, amount, quiet, minus, total }: { rows: readonly { label: string; value: number }[]; most: number; amount: (value: number) => string; quiet?: boolean; minus?: boolean; total?: { label: string; value: number } }) {
  return (
    <ul className={styles.amounts}>
      {rows.map(({ label, value }) => <li key={label}><span>{label}</span><span className={styles.track} aria-hidden="true"><i data-quiet={quiet || undefined} style={{ width: `${most > 0 ? (100 * Math.abs(value)) / most : 0}%` }} /></span><span className={styles.number}>{amount(minus ? -value : value)}</span></li>)}
      {total ? <li className={styles.total} data-down={total.value < 0 || undefined}><span>{total.label}</span><span /><span className={styles.number}>{amount(total.value)}</span></li> : null}
    </ul>
  )
}

/** In the place of the past where it cannot be worked out: why, and what there is. */
export const NoPast = ({ reason, also, subject }: { reason: string; also: string | null; subject: string }) => <div className={styles.none}><MissingValue variant="label" subject={subject} reason={reason} />{also ? <p>{also}</p> : null}</div>
