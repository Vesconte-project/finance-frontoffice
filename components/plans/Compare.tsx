'use client'

import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import styles from './Compare.module.css'
import { COMPARE_TITLE } from './words'

/**
 * The comparison: always open from a tablet up, where the table's own first cell is its title, and on
 * a phone one row that opens it.
 */
export default function Compare({ children }: Readonly<{ children: ReactNode }>) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <section className={styles.compare} data-open={open || undefined}>
      <h2 className={styles.fold}>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((now) => !now)}>
          {COMPARE_TITLE}
          <ChevronDown size={20} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </h2>
      <div id={id} className={styles.body}>{children}</div>
    </section>
  )
}
