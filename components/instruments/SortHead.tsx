import type { ReactNode, ThHTMLAttributes } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import styles from './SortHead.module.css'

/**
 * The head of a column that puts its table in order: a button, with an arrow on the column in
 * use. The table keeps the order itself.
 *
 * Usage: `<SortHead sorted={key === 'yield' ? 'down' : null} onSort={() => sortBy('yield')}>Yield</SortHead>`
 */
export default function SortHead({ sorted, onSort, label, children, ...cell }: {
  /** `down` is the largest first. Null for a column that is not in use. */
  sorted: 'down' | 'up' | null
  onSort: () => void
  /** The full name, when a phone shows a shorter one. */
  label?: string
  children: ReactNode
} & Omit<ThHTMLAttributes<HTMLTableCellElement>, 'scope' | 'aria-sort' | 'children'>) {
  const Arrow = sorted === 'down' ? ArrowDown : ArrowUp
  return (
    <th scope="col" aria-sort={sorted ? (sorted === 'down' ? 'descending' : 'ascending') : undefined} {...cell}>
      <button type="button" className={styles.button} aria-label={label} onClick={onSort}>{children}{sorted ? <Arrow size={13} aria-hidden="true" /> : null}</button>
    </th>
  )
}
